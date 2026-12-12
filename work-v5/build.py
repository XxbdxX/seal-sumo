import shutil,subprocess
from pathlib import Path
subprocess.run([shutil.which('esbuild') or '/opt/homebrew/lib/node_modules/vercel/node_modules/esbuild/bin/esbuild','game.js','--bundle','--minify','--outfile=pack.js'],check=True)
js=Path('pack.js').read_text().replace('</script','<\\/script')
out=Path('base.html').read_text().replace('/*GAME*/',js)
out+='\n<!-- '+Path('node_modules/three/LICENSE').read_text()+' -->'
Path('index.html').write_text(out)
Path('../outputs/Seal Sumo - V5 Battle.html').write_text(out)
print('Built ../outputs/Seal Sumo - V5 Battle.html', len(out), 'bytes')
