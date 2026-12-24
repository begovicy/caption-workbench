"""Record actual application states using deterministic media seeks, not a mockup."""
from pathlib import Path
import subprocess
import tempfile
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
def main():
    with tempfile.TemporaryDirectory() as d,sync_playwright() as p:
        d=Path(d)
        chrome=Path("C:/Program Files/Google/Chrome/Application/chrome.exe")
        b=p.chromium.launch(executable_path=str(chrome) if chrome.exists() else None,headless=True)
        page=b.new_page(viewport={"width":1440,"height":1000},device_scale_factor=1)
        page.goto((ROOT/"index.html").as_uri())
        page.click("#sample")
        page.locator("#media").set_input_files(str(ROOT/"examples/studio-sample.webm"))
        expect(page.locator("#duration")).to_have_text("Duration 00:00:16.000")
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        for i in range(64):
            t=.6+i*.15
            if i==28:
                page.locator(".cue").nth(2).click()
                page.select_option("#zoom","2")
                page.click("#show-cue")
            if i==48:
                page.select_option("#zoom","1")
                page.locator(".cue").nth(3).click()
            page.locator("#video").evaluate("(v,t)=>new Promise(resolve=>{if(Math.abs(v.currentTime-t)<0.0001)return resolve();v.addEventListener('seeked',resolve,{once:true});v.currentTime=t;})",t)
            page.screenshot(path=str(d/f"{i:04d}.png"),animations="disabled")
        page.locator(".cue").first.click()
        page.locator(".cue-tools summary").click()
        page.fill("#split-time","00:00:01.600")
        page.locator("#text").evaluate("(t)=>{t.focus();t.setSelectionRange(12,12)}")
        page.locator(".cue-tools").scroll_into_view_if_needed()
        for i in range(64,76):page.screenshot(path=str(d/f"{i:04d}.png"),animations="disabled")
        page.click("#split-cue")
        expect(page.locator("#count")).to_have_text("7")
        page.locator(".cue-tools").scroll_into_view_if_needed()
        page.screenshot(path=str(ROOT/"docs/split-cue.png"),animations="disabled")
        for i in range(76,92):page.screenshot(path=str(d/f"{i:04d}.png"),animations="disabled")
        page.click("#merge-cue")
        expect(page.locator("#count")).to_have_text("6")
        for i in range(92,104):page.screenshot(path=str(d/f"{i:04d}.png"),animations="disabled")
        assert not errors,errors
        b.close()
        base=["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate","8","-i",str(d/"%04d.png")]
        subprocess.run(base+["-vf","scale=960:-2","-c:v","libx264","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",str(ROOT/"docs/studio-demo.mp4")],check=True)
        subprocess.run(base+["-filter_complex","scale=900:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer","-loop","0",str(ROOT/"docs/studio-demo.gif")],check=True)
        for name in ("studio-demo.mp4","studio-demo.gif"):
            print(name,(ROOT/"docs"/name).stat().st_size)
if __name__=="__main__":main()
