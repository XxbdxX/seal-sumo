from pathlib import Path
import os, shutil, subprocess
here = Path(__file__).resolve().parent
root = here.parent
os.chdir(here)
bundler = os.environ.get("ESBUILD") or shutil.which("esbuild") or "/opt/homebrew/lib/node_modules/vercel/node_modules/esbuild/bin/esbuild"
js = subprocess.check_output([bundler, "game.js", "--bundle", "--minify"], text=True)
html = Path("base.html").read_text().replace("/*GAME*/",js.replace("</script","<\\/script"))
html += "\n<!-- "+Path("node_modules/three/LICENSE").read_text()+" -->"
for target in [root/"outputs/Seal Sumo - V7.html",root/"public/index.html"]:
    target.write_text(html)
print("Built V7",len(html.encode()),"bytes")
