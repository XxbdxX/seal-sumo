import * as T from 'three'
import {sfx} from './audio'
import {V,poseFin} from './seal.mjs'
import {model as M,finMid,finEnd,wob,dent,blushPower,rnd} from './plush'
import {world} from './ice'
import {buttons as btn} from './actions'
const $=id=>document.querySelector(id),canvas=$('canvas'),dialog=$('dialog')
const {sin,cos,abs,max,min,PI,atan2,exp,hypot,pow}=Math,clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v))
if(!canvas.getContext('webgl2',{antialias:true})){
 $('main').innerHTML='<div style="text-align:center;padding:25vh 16px">这里没有可用的 WebGL 2。请用开启硬件加速的 Safari 或 Chrome 打开。</div>'
 throw Error('WebGL2 unavailable')
}
const gl=new T.WebGLRenderer({canvas,antialias:true})
const scene=new T.Scene(),cam=new T.OrthographicCamera(-5,5,3,-3,.1,65),U=world(scene),player=new T.Group()
scene.add(player);player.add(M.seal)
let aspect=1,radiusX=2.74,radiusZ=1.91
function resize(){
 aspect=innerWidth/innerHeight
 gl.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(3456000/(innerWidth*innerHeight))))
 gl.setSize(innerWidth,innerHeight,false)
 // A locked broadcast view. Neither position nor field of view follows a player.
 const wMin=aspect<.92?Math.max(6.15,aspect*10.28):9.48
 const h=Math.max(6.26,wMin/aspect)
 const w=h*aspect
 const span=Math.min(1,w/9.45)
 U.floe.scale.x=1.145*span;U.floe.scale.z=.837
 radiusX=4.23*span-1.36;radiusZ=1.905
 const focus=V(0,aspect<.75?.72:aspect>1.39?.28:.412,0)
 cam.position.copy(focus).add(V(0,7.16,18.68))
 cam.lookAt(focus);cam.left=-w*.5;cam.right=w*.5;cam.top=h*.5;cam.bottom=-h*.5
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
 U.ratio.value=aspect;U.scale.value.set(U.floe.scale.x,U.floe.scale.z)
}
onresize=resize;resize()
const unlock=sfx.unlock
addEventListener('pointerdown',unlock,true)
$('#audio').onclick=()=>{
 const on=sfx.toggle()
 $('#audio').setAttribute('aria-pressed',on)
 $('#wave').setAttribute('d',on?'M16 8q3.6 4 0 8M19 5q6 7 0 14':'M16 9l6 6m-6 0 6-6')
 canvas.focus()
}
const charge=$('#charge'),fill=$('#charge b'),keys=new Set(),joy=$('.stick')
let x=0,z=0,vx=0,vz=0,y=0,vy=0,face=.128,time=0,fx=0,fz=0
const taps=new Map()
let q=0,holding=false,compress=0,cv=0,lean=0,lv=0,step=0,poked=9,pokes=0,dentMax=0,roll=1,act='',elapsed=0,beat=0,dash=0,air=0,impact=0,blink=2.3,look=0,jx=0,jz=0
const sparkles=[]
function stamp(kind){
 const c=document.createElement('canvas');c.width=c.height=96
 const a=c.getContext('2d');a.translate(48,48)
 a.fillStyle=kind==='heart'?'#ff7792':kind==='star'?'#ffd855':'#fafefe'
 a.lineWidth=6;a.strokeStyle='#fff';a.beginPath()
 if(kind==='heart'){
  a.moveTo(0,36);a.bezierCurveTo(-78,-8,-23,-57,0,-21);a.bezierCurveTo(23,-57,78,-8,0,36)
 }else if(kind==='star'){
  a.moveTo(0,-43);a.quadraticCurveTo(4,-5,34,0);a.quadraticCurveTo(4,5,0,43);a.quadraticCurveTo(-4,5,-34,0);a.quadraticCurveTo(-4,-5,0,-43)
 }else a.arc(0,0,26,0,2*PI)
 a.stroke();a.fill()
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const stamps={heart:stamp('heart'),star:stamp('star'),puff:stamp('puff')}
function pop(kind,n,pos,force=1){
 for(let i=0;i<n;i++){
  let a=(i+rnd())/n*PI*2,sp=new T.Sprite(new T.SpriteMaterial({map:stamps[kind],transparent:true,depthWrite:false}))
  let rad=kind==='puff'?.93:.07
  sp.position.copy(pos);sp.position.x+=rad*cos(a);sp.position.z+=rad*sin(a)
  let vel=V(cos(a)*force,.9+1.8*rnd(),sin(a)*force)
  if(kind==='puff')vel.y*=.53
  sparkles.push({sp,vel,age:0,d:kind==='puff'?.44:.85,size:(.18+rnd()*.19)*(kind==='puff'?.59:1),kind})
  scene.add(sp)
 }
}
function release(){
 if(!holding)return
 holding=false;btn.jump.classList.remove('on')
 let t=clamp(q)
 vy=3.2+t*2.7;vx+=sin(face)*(.75+4.65*t);vz+=cos(face)*(.75+4.65*t)
 air=t;compress=-.085;cv=-.94;q=0;charge.style.opacity=0
 sfx.leap(t)
 pop('puff',10,V(x,.075,z),1.84)
}
function action(id){
 if(dialog.open)return
 unlock()
 if(id==='jump'){
   if(holding||y>.01||roll<1)return
   holding=true;q=0;cv+=2.6;act=''
   sfx.wind()
 }else if(id==='dash'){
   if(dash>0||roll<1)return
   dash=.44;vx+=8*(fx<0?-1:1);lv=fx<0?-4:4;sfx.dash();pop('puff',10,V(x,.12,z),2)
 }else if(id==='roll'){
   if(roll<1||holding||y>0)return
   roll=0;act='';sfx.roll()
 }else if(!holding&&roll===1){
   act=id;elapsed=0;beat=-1;look=.5
 }
 btn[id].classList.add('on')
 if(id!=='jump')setTimeout(()=>btn[id].classList.remove('on'),235)
}
const mapping={Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyQ:'pat',KeyE:'clap',KeyR:'roll'}
const moves=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
onkeydown=e=>{
 if(dialog.open||e.metaKey||e.ctrlKey||e.altKey)return
 if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
 if(!mapping[e.code]&&!moves.includes(e.code))return
 e.preventDefault();keys.add(e.code);if(!e.repeat&&moves.includes(e.code))taps.set(e.code,time+.104);unlock()
 if(!e.repeat&&mapping[e.code])action(mapping[e.code])
}
onkeyup=e=>{keys.delete(e.code);if(e.code==='Space')release()}
for(let [id,b] of Object.entries(btn)){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);action(id)}
 b.onlostpointercapture=()=>{if(id==='jump')release()}
 b.onclick=e=>{if(e.detail===0){action(id);if(id==='jump')release()}}
}
function clear(){
 sfx.stopCharge();taps.clear();keys.clear();jx=jz=0;joy.firstChild.style.transform='';holding=false;q=0;btn.jump.classList.remove('on');charge.style.opacity=0
}
onblur=clear
$('#help').onclick=()=>{clear();dialog.showModal()}
dialog.onclick=e=>{if(e.target===dialog||e.target.nodeName==='BUTTON'){dialog.close();canvas.focus()}}
$('#home').onclick=()=>{
 clear();x=z=vx=vz=vy=y=lean=lv=compress=cv=impact=dash=look=step=pokes=0;face=.128;roll=1;act='';poked=9;sfx.reset();canvas.focus()
}
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);stick(e)}
function stick(e){
 if(!joy.hasPointerCapture(e.pointerId))return
 let b=joy.getBoundingClientRect(),u=e.clientX-b.left-b.width/2,v=e.clientY-b.top-b.height/2,r=max(27,hypot(u,v))
 jx=u/r;jz=v/r;joy.firstChild.style.transform='translate('+jx*24+'px,'+jz*24+'px)'
}
joy.onpointermove=stick;joy.onlostpointercapture=()=>{jx=jz=0;joy.firstChild.style.transform=''}
const ray=new T.Raycaster(),points=new Map()
function poke(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 const hit=ray.intersectObjects(M.seal.children,false)[0];if(!hit)return
 const p=M.seal.worldToLocal(hit.point.clone())
 pokes=poked<1.35?pokes+1:1;poked=0;dent.value.set(p.x,p.y,p.z,0)
 dentMax=p.y>1.03?.118:.24;cv=2;lv=-p.x*3.6
 if(pokes>=3)look=1.75

 pop(pokes%3===0?'heart':'star',pokes>=3?4:2,hit.point.clone().add(V(0,.16,.32)),.82)
 sfx.poke(pokes,p.y>1.03)
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{u:e.clientX,v:e.clientY,d:0})
}
canvas.onpointerup=e=>{
 const p=points.get(e.pointerId)
 if(p&&hypot(e.clientX-p.u,e.clientY-p.v)<12)poke(e)
 points.delete(e.pointerId)
}
canvas.onlostpointercapture=e=>points.delete(e.pointerId)
function tick(dt){
 time+=dt;dash=max(0,dash-dt);look=max(0,look-dt);impact=max(0,impact-5*dt);poked+=dt
 const held=(a,b)=>+(keys.has(a)||keys.has(b)||taps.get(a)>time||taps.get(b)>time)
 fx=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+jx
 fz=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')+jz
 let mag=hypot(fx,fz),ax=fx/max(1,mag),az=fz/max(1,mag)
 const ground=y<=0&&vy<=0
 if(mag>.05||look>0){
  let delta=(mag>.05?atan2(ax,az):0)-face
  face+=atan2(sin(delta),cos(delta))*(1-exp(-dt*(holding?6:11)))
 }
 const run=holding?.32:3.45,grip=!ground?.46:dash>.20?3.1:mag>.05?9:3.95
 vx+=(ax*run-vx)*(1-exp(-dt*grip));vz+=(az*run-vz)*(1-exp(-dt*grip))
 x+=dt*vx;z+=dt*vz
 let radius=hypot(x/radiusX,z/radiusZ)
 if(radius>1){
   let a=x/radiusX**2,b=z/radiusZ**2,len=hypot(a,b);a/=len;b/=len
   let s=a*vx+b*vz;x/=radius;z/=radius
   if(s>0){vx-=1.72*s*a;vz-=1.72*s*b;if(s>1.6){cv=2;sfx.land(.06);pop('puff',6,V(x,.15,z),1.7)}}
 }
 if(!ground){
  vy-=17*dt;y+=dt*vy
  if(y<=0){
   y=0;impact=1;cv=3.9+air*2.7;vy=0;sfx.land(air)
   pop('puff',11,V(x,.1,z),2.02)
  }
 }
 if(holding){
  q=Math.min(1.15,q+dt*.92);charge.style.opacity=q>.14?1:0;fill.style.width=clamp(q)*100+'%'
  if(q<1.04&&Math.floor(q*5)!==Math.floor((q-dt*.92)*5))sfx.charge(Math.floor(q*5))
 }
 if(roll<1){
  roll=min(1,roll+dt/1.06)
  if(roll===1){cv=3.72;sfx.land(.19);pop('puff',8,V(x,.1,z),1.6)}
 }
 elapsed+=dt
 if(act){
  const n=Math.floor(elapsed/.31)
  if(n>=4){act=''}else if(n!==beat&&elapsed%.31>.123){
   beat=n;cv=act==='pat'?1.65:.6
   if(act==='pat'){sfx.pat(n)}
   else {sfx.clap(n);pop('star',2,V(x+sin(face)*1.35,.89,z+cos(face)*1.35),1.22)}
  }
 }
 let target=holding?.06+.374*clamp(q):0
 cv+=((target-compress)*238-cv*(holding?22:9))*dt;compress+=cv*dt
 lv+=((-.034*(vx*cos(face)-vz*sin(face))-lean)*99-lv*9)*dt;lean+=lv*dt
 const lastStep=Math.floor(step/PI)
 step+=hypot(vx,vz)*dt*4.6
 sfx.pan=.46*x/radiusX
 if(ground&&dash<=0&&roll===1&&Math.floor(step/PI)!==lastStep)sfx.step(clamp(hypot(vx,vz)/3),lastStep)
 blink-=dt;if(blink<-.17)blink=2.4+rnd()*3.8
}

function draw(dt){
 wob.value=clamp(-.014*cv+.017*sin(step)*clamp(hypot(vx,vz)/3)+.008*sin(time*2.72-.87),-.083,.083);let speed=clamp(hypot(vx,vz)/3),hop=clamp(y*3),bounce=sin(time*2.72)*.015
 let r=roll*roll*(3-2*roll),flip=PI*2*r
 let sx=1.018+compress*.52-bounce*.54,sy=.974-compress+bounce
 let lift=abs(sin(flip))*.235+.12*sin(PI*roll)+.075*speed*abs(sin(step))
 let wobble=sin(time*55)*clamp(q)*.022
 player.position.set(x+wobble,y+lift+1.02*sy-.028,z)
 player.rotation.set(-.088-hop*.079+.04*sin(step)*speed,face+.078*sin(step)*speed+.023*sin(time*1.72),lean-flip+.043*sin(step)*speed+wobble+(pokes>=3?.174*clamp(look)*sin(look*2):0),'YXZ')
 M.seal.scale.set(sx,sy,1+compress*.465-bounce*.63);M.seal.position.y=-1.02*sy
 let p=clamp(elapsed*10)*clamp((1.24-elapsed)*9),tap=act==='pat'?p:0,clap=act==='clap'?p:0
 let flap=.5-.5*cos(elapsed*PI*2/.31)
 for(let s of [-1,1]){
   let fin=M['fin'+s]
   let reach=hop+.49*speed*(.5+.5*sin(step*s))
   // Shoulder never slides around on the surface. Only the tip reaches forward.
   const arc=clamp(reach),snap=clamp(1.46*flap*flap)
   let endX=1.045+arc*.558+.027*sin(time*2.6)-.19*clamp(q)
   let endY=.398+.63*arc-.155*clamp(q)+.015*sin(time*2.72)
   let endZ=1.065-arc*.205+.092*clamp(q)
   endX+=tap*(.50-.23*flap-endX)+clap*(.625-.635*snap-endX)
   endY+=tap*(.48+.03*flap-endY)+clap*(.65+.19*flap-endY)
   endZ+=tap*(1.48-.254*snap-endZ)+clap*(1.393-.091*snap-endZ)
   poseFin(fin,s,endX,endY,endZ)
   if(s>0){
    finEnd.value.set(endX,endY,endZ)
    finMid.value.copy(fin.position).lerp(finEnd.value,.56)
    finMid.value.add(V(0,0,.103).applyQuaternion(fin.quaternion))
   }
   M['tail'+s].rotation.x=.052+.076*sin(time*3+s)*(.55+speed)+.37*hop+.184*clamp(q)
   let close=blink<0?sin(-blink/.17*PI):0
   let sleepy=max(close,clamp((q-.19)*3),clamp(1-poked*5),impact*.65,tap*.86,sin(PI*roll))
   let eye=M['eye'+s]
   M['lid'+s].visible=sleepy>.7
   eye.scale.y=1-.938*sleepy;eye.rotation.z=s*(-.36*clamp(q)+.21*tap)
   for(let child of eye.children)child.visible=sleepy<.38
 }
 M.mouth.visible=M.tongue.visible=y>.06||clap>.35||poked<.39
 for(let s of [-1,1])M['smile'+s].visible=!M.mouth.visible
 dent.value.w=dentMax*exp(-poked*6.9)*sin(poked*19)*1.64;blushPower.value=max(clamp(q),clamp(1-poked))
 for(let i=sparkles.length-1;i>=0;i--){
   const a=sparkles[i];a.age+=dt;let l=a.age/a.d
   if(l>=1){scene.remove(a.sp);a.sp.material.dispose();sparkles.splice(i,1);continue}
   a.sp.position.addScaledVector(a.vel,dt);a.vel.y-=dt*(a.kind==='puff'?3:1.98);a.sp.scale.setScalar(a.size*sin(l*PI)**.5);a.sp.material.opacity=min(1,2.2-l*2.2);a.sp.material.rotation=.23*sin(a.age*7)
 }
 // Use the fixed view direction for eye occlusion.
 player.updateMatrixWorld()
 const localEyeView=V(0,.358,.934).applyQuaternion(player.quaternion.clone().invert())
 for(let s of [-1,1]){
   const eye=M['eye'+s]
   const edge=clamp((.412*localEyeView.x*s+.37*localEyeView.y+.835*localEyeView.z-.031)/.42)
   eye.scale.z=.42+.58*edge
   eye.visible=edge>.035&&!M['lid'+s].visible
   M['lid'+s].visible=M['lid'+s].visible&&edge>.16
 }
 U.tail.value.set(0,.32,-1.715).applyMatrix4(M.seal.matrixWorld);U.clock.value=time;U.spot.value.set(x,y,z);U.sw.value=sx
 gl.render(scene,cam)
}
let then=performance.now()
function frame(now){
 let dt=clamp((now-then)/1000,.0001,.062);then=now
 if(!dialog.open&&!document.hidden){
   let n=Math.ceil(dt*120)
   for(let i=0;i<n;i++)tick(dt/n)
   draw(dt)
 }
 requestAnimationFrame(frame)
}
draw(0);requestAnimationFrame(frame)
