from pathlib import Path
import subprocess
import sys
import tempfile
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from publish_video import publish
with tempfile.TemporaryDirectory() as d:
    d=Path(d)
    video=d/"sample.mp4"
    srt=d/"sample.srt"
    srt.write_text("1\n00:00:00,300 --> 00:00:02,400\nEvery voice deserves to be heard.\n\n2\n00:00:02,600 --> 00:00:05,800\nAltyazılar içeriği daha erişilebilir kılar.\n",encoding="utf-8")
    subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=c=0x203441:s=960x540:r=24:d=6","-c:v","libx264","-pix_fmt","yuv420p",str(video)],check=True)
    for mode in ("burned","selectable"):
        out=ROOT/"docs"/("example-"+mode+".mp4")
        if out.exists(): raise FileExistsError(out)
        print(publish(video,srt,out,mode,language="tur"))
