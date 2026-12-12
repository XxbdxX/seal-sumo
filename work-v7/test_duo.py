"""Keyboard-only scenarios. Drive the browser at fixed simulation intervals."""
from pathlib import Path
import os
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

out=TemporaryDirectory()
shots=Path(os.getenv("SEAL_SHOTS",out.name))
target=Path(__file__).resolve().parents[1]/"public/index.html"
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--disable-background-networking"])
    try:
        p=browser.new_page(viewport={"width":1200,"height":750})
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
        p.add_init_script("""let callback,time;
          window.requestAnimationFrame=fn=>{callback=fn}
          window.stepGame=n=>{
            time??=performance.now()
            for(let i=0;i<n;i++){time+=50;callback(time)}
          }""")
        p.goto(target.as_uri(),wait_until="networkidle")
        assert not errors,errors[:2]
        def frames(n):
            for i in range(0,n,6):
                p.evaluate("n=>stepGame(n)",min(n-i,6))
            assert not errors,errors[:2]
        def snap(name):
            p.screenshot(path=str(shots/(name+".jpg")),quality=94)
            print(name,p.evaluate("""[document.querySelector('#ice-cue').style.cssText,document.querySelector('#streak').dataset.hits,document.querySelector('#banner').innerText]"""))
        def start():
            p.locator("#mode-2p").evaluate("b=>b.click()")
            frames(27)
        def home():
            p.locator("#home").evaluate("b=>b.click()")
        def move(*keys):
            for key in keys:p.keyboard.down(key)
        def stop(*keys):
            for key in keys:p.keyboard.up(key)
        start()
        move("d","ArrowLeft")
        frames(47)
        snap("noses")
        assert p.locator("#streak .lit").count()==4
        assert p.locator("canvas").get_attribute("data-balloon")=="false"
        for i in range(40):
            frames(1)
            if p.locator("#streak").is_hidden():break
        frames(12)
        assert p.locator("canvas").get_attribute("data-balloon")=="true"
        snap("balloon")
        frames(17)
        snap("rise")
        stop("d","ArrowLeft")
        frames(55)
        assert p.locator("canvas").get_attribute("data-balloon")=="false"
        home()
        start()
        move("s","ArrowDown")
        frames(25)
        stop("s","ArrowDown")
        frames(83)
        snap("lean")
        assert p.locator("#ice-cue").is_visible()
        frames(18)
        snap("plunge")
        frames(17)
        snap("draw")
        assert p.locator(".win").count()==0
        assert "双双落水" in p.locator("#banner").inner_text()
        frames(52)
        assert "第 1 局" in p.locator("#round").inner_text()
        home()
        start()
        move("a","ArrowRight")
        frames(15)
        stop("a","ArrowRight")
        frames(44)
        snap("opposite")
        assert p.locator("#ice-cue").is_visible()
        move("d")
        frames(24)
        stop("d")
        frames(26)
        snap("rescue")
        assert p.locator("#ice-cue").is_hidden()
        assert p.locator(".win").count()==0
        print("PASS",errors)
    finally:
        browser.close()
