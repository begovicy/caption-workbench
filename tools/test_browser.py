"""Exercise the real offline HTML application with generated media."""
import math
import time
import struct
import tempfile
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
def main():
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        tmp=Path(tmp)
        media=tmp/"sample.wav"
        with wave.open(str(media),"wb") as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(8000)
            f.writeframes(struct.pack("<"+"h"*128000,*[int(900*math.sin(2*math.pi*440*i/8000)) for i in range(128000)]))
        chrome=Path("C:/Program Files/Google/Chrome/Application/chrome.exe")
        browser=p.chromium.launch(executable_path=str(chrome) if chrome.exists() else None,headless=True)
        page=browser.new_page(viewport={"width":1440,"height":1050},accept_downloads=True)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto((ROOT/"index.html").as_uri())
        page.click("#sample")
        expect(page.locator("#count")).to_have_text("6")
        page.locator("#media").set_input_files(str(ROOT/"examples/studio-sample.webm"))
        expect(page.locator("#duration")).to_have_text("Duration 00:00:16.000")
        page.click("#seek")
        expect(page.locator("#overlay")).to_have_text("Every voice deserves to be heard.")
        page.click("#forward")
        assert 1.59 < page.locator("#video").evaluate("(v)=>v.currentTime") < 1.61
        page.click("#back")
        assert .59 < page.locator("#video").evaluate("(v)=>v.currentTime") < .61
        page.select_option("#speed","2")
        assert page.locator("#video").evaluate("(v)=>v.playbackRate")==2
        page.locator("#loop-cue").check()
        page.locator("#video").evaluate("(v)=>v.currentTime=2.65")
        page.click("#transport-play")
        expect(page.locator("#transport-play")).to_have_text("Pause")
        deadline=time.monotonic()+5
        while page.locator("#video").evaluate("(v)=>v.currentTime")>=1.5 and time.monotonic()<deadline:
            page.wait_for_timeout(40)
        assert page.locator("#video").evaluate("(v)=>v.currentTime")<1.5
        page.click("#transport-play")
        expect(page.locator("#transport-play")).to_have_text("Play")
        page.locator("#loop-cue").uncheck()
        page.select_option("#speed","1")
        page.click("#seek")
        page.locator("#only-issues").check()
        assert 0<page.locator(".cue").count()<6
        page.locator("#only-issues").uncheck()
        page.fill("#offset","250");page.click("#shift")
        expect(page.locator("#start")).to_have_value("00:00:00.850")
        page.click("#undo");expect(page.locator("#start")).to_have_value("00:00:00.600")
        page.fill("#text","Draft should survive filtering.")
        page.fill("#search","Every")
        expect(page.locator("#text")).to_have_value("Draft should survive filtering.")
        page.fill("#search","")
        page.locator(".cue").nth(1).click()
        expect(page.locator("#selected-title")).to_have_text("Edit cue 1")
        expect(page.locator("#draft-state")).to_have_text("Draft not applied")
        expect(page.locator("#status")).to_contain_text("Apply or discard")
        page.click("#discard-draft")
        expect(page.locator("#text")).to_have_value("Every voice deserves to be heard.")
        page.select_option("#zoom","4")
        expect(page.locator("#timeline-pan")).to_be_enabled()
        assert int(page.locator("#timeline-pan").get_attribute("max"))==12000
        page.locator("#timeline-pan").fill("10000")
        assert page.locator("#timeline rect[data-cue='0']").count()==0
        page.click("#show-cue")
        assert page.locator("#timeline rect[data-cue='0']").count()==1
        page.select_option("#zoom","1")
        page.fill("#text","A <literal> & test.")
        page.locator("#text").press("Control+Enter")
        with page.expect_download() as d:page.click("#save-vtt")
        text=Path(d.value.path()).read_text(encoding="utf-8")
        assert "&lt;literal&gt; &amp; test." in text
        page.locator("#source").set_input_files({"name":"roundtrip.vtt","mimeType":"text/vtt","buffer":text.encode()})
        expect(page.locator("#text")).to_have_value("A <literal> & test.")
        page.click("#sample");page.click("#seek")
        expect(page.locator("#overlay")).to_have_text("Every voice deserves to be heard.")
        page.locator(".cue-tools summary").click()
        page.fill("#split-time","00:00:01.600")
        page.locator("#text").evaluate("(t)=>{t.focus();t.setSelectionRange(12,12)}")
        page.click("#split-cue")
        expect(page.locator("#count")).to_have_text("7")
        expect(page.locator("#end")).to_have_value("00:00:01.600")
        expect(page.locator("#text")).to_have_value("Every voice")
        page.click("#merge-cue")
        expect(page.locator("#count")).to_have_text("6")
        expect(page.locator("#text")).to_have_value("Every voice\ndeserves to be heard.")
        page.click("#undo")
        expect(page.locator("#count")).to_have_text("7")
        page.click("#undo")
        expect(page.locator("#count")).to_have_text("6")
        expect(page.locator("#text")).to_have_value("Every voice deserves to be heard.")
        page.locator(".cue-tools summary").click()
        (ROOT/"docs").mkdir(exist_ok=True)
        page.screenshot(path=str(ROOT/"docs/workbench.png"))
        page.select_option("#zoom","4")
        page.click("#show-cue")
        page.screenshot(path=str(ROOT/"docs/timeline-detail.png"))
        page.set_viewport_size({"width":390,"height":844})
        for selector in ['#only-issues', 'summary', '#timeline-pan']:
            target=page.locator(selector).first
            assert target.evaluate('(el)=>el.getBoundingClientRect().height>=24'),selector
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        page.screenshot(path=str(ROOT/"docs/mobile.png"),full_page=True)
        assert not errors,errors
        browser.close()
        print("Offline file launch, media seek, flags, shift/undo, edit/export/import and mobile layout passed.")
if __name__=="__main__":main()
