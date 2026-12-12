"""Local smoke test of the actual bundled V7, with keyboard input only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
import os

out=TemporaryDirectory()
shots=Path(os.getenv("SEAL_SHOTS",out.name))
target=Path(__file__).resolve().parents[1]/"public/index.html"

with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=["--disable-background-networking"])
    try:
        p=b.new_page(viewport={"width":1280,"height":800})
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
        p.set_default_timeout(35000)
        wait=p.wait_for_function
        kb=p.keyboard
        def shot(label):
            p.screenshot(path=str(shots/(label+".jpg")),quality=94)
            print(label,errors[:1])
        def fight():
            p.wait_for_selector('#banner.show')
            wait("document.querySelector('#meter1').value>0")
        p.goto(target.as_uri(),wait_until="networkidle")
        shot("start")
        kb.press("Space")
        fight()
        kb.press("g")
        p.wait_for_selector("#meter1.denied",timeout=3500)
        kb.press("Escape")
        assert p.locator("dialog[open]").count()==1
        kb.press("Escape")
        p.wait_for_selector("dialog",state="hidden")
        kb.down("d")
        wait("document.querySelector('#meter2').value>14")
        gains=p.evaluate("[meter1.value,meter2.value]")
        assert gains[1]>gains[0], gains
        print("first hit",gains)
        kb.up("d")
        p.locator("#home").click()
        kb.press("Space")
        fight()
        kb.down("d")
        kb.down("ArrowLeft")
        wait("meter1.value===100 && meter2.value===100")
        kb.up("d")
        kb.up("ArrowLeft")
        p.wait_for_timeout(570)
        shot("charged")
        kb.press("g")
        wait("meter1.value===0")
        p.wait_for_timeout(320)
        shot("ultimate")
        kb.press("h")
        assert p.locator("header").is_hidden()
        kb.press("h")
        p.locator("#home").click()
        p.set_viewport_size({"width":1366,"height":768})
        p.wait_for_timeout(1150)
        shot("wideTitle")
        kb.press("ArrowRight")
        kb.press("Enter")
        fight()
        assert p.locator("#p2-hint").is_hidden()
        kb.down("a")
        wait("document.querySelectorAll('#p2-dots .win').length===1")
        p.wait_for_timeout(650)
        shot("splash")
        p.wait_for_selector('#end-screen:not(.hide)',timeout=90000)
        kb.up("a")
        p.wait_for_timeout(1700)
        shot("end")
        print(p.locator('#end-sub').inner_text())
        assert p.locator('#p2-dots .win').count()==3
        kb.press("Space")
        fight()
        assert p.locator('.win').count()==0
        p.locator("#home").click()
        p.set_viewport_size({"width":960,"height":640})
        p.wait_for_timeout(1200)
        shot("small")
        p.locator("#mode-2p").click()
        fight()
        p.wait_for_timeout(450)
        shot("smallFight")
        assert not errors,errors[:2]
        print("OK")
    finally:
        b.close()
