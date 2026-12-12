from pathlib import Path
import subprocess
base=Path('game.js').read_text().split('let then=')[0]
base+="""
// Developer contact sheet. Time advances by exact physics substeps, shared with the game.
const atlas=document.createElement('canvas'),g=atlas.getContext('2d')
atlas.width=1600;atlas.height=1200
document.body.innerHTML=''
document.body.appendChild(atlas)
atlas.style.cssText='display:block;position:relative;object-fit:contain;width:100vw;height:100vh'
const mode=location.hash.slice(1)
async function review(){
 aspect=1.78;radiusX=2.87;radiusZ=1.91
 U.floe.scale.x=1.145;U.floe.scale.z=.837;U.scale.value.set(1.145,.837);U.ratio.value=aspect
 gl.setPixelRatio(1);gl.setSize(1280,720,false)
 cam.left=-5.56;cam.right=5.56;cam.top=3.13;cam.bottom=-3.13;cam.updateProjectionMatrix()
 if(mode=='left'){x=2.16;face=1.5;z=-1.06}
 if(mode=='jump')action('jump');else action('roll')
 let frames=mode=='jump'?[0,58,127,140,151,163,177,194,205,211,217,224,232,244,258,288]:[0,20,34,44,53,62,71,82,94,105,117,128,140,151,161,185]
 let prev=0
 for(let i=0;i<16;i++){
  let f=frames[i]
  for(let j=prev;j<f;j++){
   if(j==128&&mode=='jump')release()
   tick(1/120)
  }
  draw((f-prev)/120);prev=f
  const X=x*115+640,Y=360+.934*(.412-body.h)*115+.358*z*115
  const dx=(i%4)*400,dy=Math.floor(i/4)*300
  g.drawImage(canvas,X-212,Y-149,424,318,dx,dy,400,300)
  g.fillStyle='#224466';g.fillRect(dx,dy,62,25)
  g.font='bold 16px monospace';g.fillStyle='white';g.fillText(''+f,dx+8,dy+18)
 }
}
const ready=setInterval(()=>{if(U.map.value.image){clearInterval(ready);review()}},30)
"""
Path('sheet.js').write_text(base)
exec(Path('build.py').read_text().replace("'game.js'","'sheet.js'").replace("Path('index.html')","Path('review/sheet.html')").split("Path('../outputs/")[0])
