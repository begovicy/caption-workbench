"""Publish Caption Workbench SRT tracks as MP4 with selectable or burned-in captions."""
import argparse
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

STAMP = re.compile(r"^(\d{2}):([0-5]\d):([0-5]\d),(\d{3})$")
MAX_BYTES = 8 * 1024 * 1024
MAX_DURATION = 14400
VIDEO_SUFFIXES = {".mp4", ".mov", ".mkv", ".webm"}

def millis(text):
    m=STAMP.fullmatch(text)
    if not m: raise ValueError("Expected SRT timestamp HH:MM:SS,mmm.")
    h,mn,s,ms=map(int,m.groups())
    return ((h*60+mn)*60+s)*1000+ms

def read_track(path):
    with path.open("rb") as f: raw=f.read(MAX_BYTES+1)
    if len(raw)>MAX_BYTES: raise ValueError("Subtitle exceeds 8 MiB.")
    text=raw.decode("utf-8-sig").replace("\r\n","\n").replace("\r","\n").strip()
    blocks=re.split(r"\n[ \t]*\n+",text)
    if not 1<=len(blocks)<=20000: raise ValueError("Expected 1–20,000 cues.")
    end=0
    for i,block in enumerate(blocks,1):
        lines=block.split("\n")
        if len(lines)<3 or not lines[0].isdigit(): raise ValueError(f"Invalid SRT cue {i}. Export SRT from the editor.")
        times=lines[1].split(" --> ")
        if len(times)!=2: raise ValueError(f"Invalid timing at cue {i}.")
        a,b=map(millis,times)
        if a<end or b<=a: raise ValueError(f"Overlapping, unordered or empty cue {i}. Review timing before publishing.")
        content="\n".join(lines[2:])
        if not content.strip() or len(content)>32768 or any(ord(c)<32 and c not in "\n\t" for c in content):
            raise ValueError(f"Invalid cue text at {i}.")
        if re.search(r"[<>{}\\]|&(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z]+);",content):
            raise ValueError(f"Cue {i} contains markup or subtitle escape characters. Use plain text for video export.")
        end=b
    return text+"\n",len(blocks),end

def executable(name):
    p=shutil.which(name)
    if not p: raise ValueError(f"{name} not found on PATH. Install FFmpeg with ffprobe and libass/libx264.")
    return p

def probe(path,ffprobe):
    command=[ffprobe,"-v","error","-protocol_whitelist","file,pipe","-show_entries",
        "format=duration,format_name:stream=index,codec_type,codec_name,width,height,disposition:stream_disposition=attached_pic",
        "-of","json",str(path)]
    r=subprocess.run(command,check=True,capture_output=True,timeout=30)
    data=json.loads(r.stdout)
    fmt=set(data.get("format",{}).get("format_name","").split(","))
    if not fmt.intersection({"mov","mp4","matroska","webm"}): raise ValueError("Unsupported media container.")
    duration=float(data["format"]["duration"])
    if not math.isfinite(duration) or not 0<duration<=MAX_DURATION: raise ValueError("Media duration must be positive and at most four hours.")
    video=[s for s in data["streams"] if s["codec_type"]=="video" and not s.get("disposition",{}).get("attached_pic")]
    audio=[s for s in data["streams"] if s["codec_type"]=="audio"]
    if not video: raise ValueError("No ordinary video stream found.")
    v=video[0]
    if not 1<=v["width"]<=4096 or not 1<=v["height"]<=4096: raise ValueError("Video dimensions exceed 4096 pixels per axis.")
    return duration,v,audio[0] if audio else None,data

def publish(media,track,output,mode="selectable",language="und",size=24):
    media,track,output=(Path(x).resolve() for x in (media,track,output))
    if mode not in ("selectable","burned"): raise ValueError("Unknown export mode.")
    if not re.fullmatch(r"[a-z]{3}",language): raise ValueError("Language must be a three-letter code, e.g. tur or eng.")
    if type(size) is not int or not 12<=size<=48: raise ValueError("Font size must be 12–48.")
    if media.suffix.lower() not in VIDEO_SUFFIXES or not media.is_file() or not track.is_file():
        raise ValueError("Select a local MP4, MOV, MKV or WebM video and SRT file.")
    if media.stat().st_size>8*1024**3: raise ValueError("Media exceeds 8 GiB.")
    if output.suffix.lower()!=".mp4" or not output.parent.is_dir() or output.exists():
        raise ValueError("Choose a new MP4 output in an existing directory.")
    subtitle,count,end=read_track(track)
    ffmpeg,ffprobe=executable("ffmpeg"),executable("ffprobe")
    duration,v,a,_=probe(media,ffprobe)
    if end>math.floor(duration*1000+1): raise ValueError("Last cue ends after the media duration.")
    if mode=="selectable" and (v["codec_name"]!="h264" or (a and a["codec_name"]!="aac")):
        raise ValueError("Selectable mode requires H.264 video and optional AAC audio for stream copying. Use burned mode otherwise.")
    # Fixed temporary filenames keep user paths out of filter syntax. Render on
    # the output filesystem, then publish with an exclusive hard link.
    with tempfile.TemporaryDirectory(prefix=".caption-export-",dir=output.parent) as td:
        td=Path(td)
        (td/"captions.srt").write_text(subtitle,encoding="utf-8",newline="\n")
        cmd=[ffmpeg,"-nostdin","-hide_banner","-loglevel","error","-n","-protocol_whitelist","file,pipe","-i",str(media)]
        if mode=="selectable":cmd+=["-f","srt","-i","captions.srt"]
        cmd+=["-map",f"0:{v['index']}"]
        if a:cmd+=["-map",f"0:{a['index']}"]
        if mode=="selectable":
            cmd+=["-map","1:0","-c:v","copy","-c:a","copy","-c:s","mov_text",
                "-metadata:s:s:0",f"language={language}","-disposition:s:0","default"]
        else:
            cmd+=["-vf",f"subtitles=captions.srt:force_style='FontSize={size},Outline=2,Shadow=0,MarginV=22',pad=ceil(iw/2)*2:ceil(ih/2)*2",
                "-c:v","libx264","-preset","medium","-crf","19","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k"]
        cmd+=["-map_metadata","-1","-map_chapters","-1","-movflags","+faststart","render.mp4"]
        subprocess.run(cmd,cwd=td,check=True,timeout=7200)
        rendered=td/"render.mp4"
        _,_,_,verified=probe(rendered,ffprobe)
        subs=[s for s in verified["streams"] if s["codec_type"]=="subtitle"]
        if mode=="selectable" and (len(subs)!=1 or subs[0]["codec_name"]!="mov_text"):raise ValueError("Output subtitle track verification failed.")
        if mode=="burned" and subs:raise ValueError("Unexpected separate subtitle track.")
        # No overwrite, even if the destination appeared after validation.
        os.link(rendered,output)
    return {"mode":mode,"cues":count,"duration_seconds":duration,"output_bytes":output.stat().st_size}

def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("video",type=Path)
    p.add_argument("subtitles",type=Path)
    p.add_argument("output",type=Path)
    p.add_argument("--mode",choices=("selectable","burned"),default="selectable")
    p.add_argument("--language",default="und",help="ISO 639-2 code, e.g. tur or eng")
    p.add_argument("--font-size",type=int,default=24)
    a=p.parse_args(argv)
    try:
        print(json.dumps(publish(a.video,a.subtitles,a.output,a.mode,a.language,a.font_size),indent=2))
        return 0
    except (ValueError,OSError,KeyError,UnicodeError,subprocess.SubprocessError) as exc:
        print(f"Video export: {exc}",file=sys.stderr)
        return 2
if __name__=="__main__":sys.exit(main())
