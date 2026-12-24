"""Generate a short original synthetic motion-graphics clip for the sample captions.
Requires Pillow and FFmpeg. No external images, music, or personal data."""
from pathlib import Path
import math
import shutil
import subprocess
import tempfile
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[1]
def main():
    ffmpeg=shutil.which("ffmpeg")
    if not ffmpeg:raise RuntimeError("FFmpeg required")
    w,h,fps=960,540,24
    with tempfile.TemporaryDirectory() as td:
        td=Path(td)
        for i in range(16*fps):
            t=i/fps
            im=Image.new("RGB",(w,h),"#181827")
            d=ImageDraw.Draw(im)
            for x in range(0,w,48):d.line((x,0,x,h),fill="#25263a")
            for y in range(0,h,48):d.line((0,y,w,y),fill="#25263a")
            # abstract signal/voice rings and rotating dot pattern, no stock footage
            cx,cy=480,214
            for j in range(4):
                r=50+j*29+7*math.sin(t*1.3+j*.7)
                d.ellipse((cx-r,cy-r,cx+r,cy+r),outline=("#686493" if j%2 else "#ad9fe0"),width=2)
            for j in range(18):
                a=t*.36+2*math.pi*j/18
                r=155+13*math.sin(t*.9+j*.6)
                x,y=cx+r*math.cos(a),cy+r*.64*math.sin(a)
                rr=3+2*(j%3)
                d.ellipse((x-rr,y-rr,x+rr,y+rr),fill="#c7b9f7")
            for j in range(29):
                x=225+j*18
                a=8+35*abs(math.sin(j*.28+t*2.4))*abs(math.sin(j*.15+t*.8))
                d.rounded_rectangle((x,214-a,x+5,214+a),radius=3,fill="#e2d7ff")
            d.rectangle((0,0,w,46),fill="#151620")
            d.text((22,17),"CAPTION WORKBENCH   /   SYNTHETIC MEDIA",fill="#c7b9f7",font=ImageFont.load_default())
            d.text((w-150,17),f"00:{int(t):02d}.{i%fps:02d}",fill="#c7b9f7",font=ImageFont.load_default())
            im.save(td/f"{i:04d}.png")
        out=ROOT/"examples"/"studio-sample.webm";out.parent.mkdir(exist_ok=True)
        if out.exists():raise FileExistsError(out)
        subprocess.run([ffmpeg,"-v","error","-framerate",str(fps),"-i",str(td/"%04d.png"),"-c:v","libvpx-vp9","-b:v","0","-crf","37","-pix_fmt","yuv420p",str(out)],check=True)
        print(out.name,out.stat().st_size)
if __name__=="__main__":main()
