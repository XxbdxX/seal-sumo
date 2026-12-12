import * as T from 'three'
import {sfx} from './audio'
import {Motion} from './locomotion.mjs'
import {V,poseFin} from './seal.mjs'
import {model as M,floorShape,finMid,finEnd,wob,dent,blushPower,rnd} from './plush'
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
const body=new Motion(M.body.geometry)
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
 radiusX=4.23*span-1.36;radiusZ=1.91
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
let x=0,z=0,vx=0,vz=0,face=.128,time=0,fx=0,fz=0
const taps=new Map()
let q=0,holding=false,lean=0,lv=0,step=0,poked=9,pokes=0,dentMax=0,act='',elapsed=0,beat=0,dash=0,blink=2.3,look=0,jx=0,jz=0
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
 body.leap(clamp(q));q=0;charge.style.opacity=0
}
function dust(n,strength,kind='ground'){
 const {cx,cz,width,depth}=body
 for(let i=0;i<n;i++){
   const theta=(i+Math.random())/n*2*PI
   const c=cos(theta),s=sin(theta)
   const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.puff,transparent:true,depthWrite:false}))
   const amp=(.42+.7*Math.random())*strength
   sp.position.set(x+cx+1.03*width*c,.021,z+cz+1.03*depth*s)
   const vel=V(c*amp,.56+.87*amp,s*amp)
   sparkles.push({sp,vel,age:0,d:.21+.13*amp,size:.066+.101*Math.random()*strength,kind})
   scene.add(sp)
 }
}
function action(id){
 if(dialog.open)return
 unlock()
 if(id==='jump'){
   if(holding||!body.available)return
   holding=true;q=0;body.impulse(1.6);act=''
   sfx.wind()
 }else if(id==='dash'){
   if(dash>0||body.busy)return
   dash=.44;vx+=8*(fx<0?-1:1);lv=fx<0?-4:4;sfx.dash();pop('puff',10,V(x,.12,z),2)
 }else if(id==='roll'){
   if(!body.available||holding)return
   const input=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft'))+jx
   act='';dash=look=0
   body.begin(x,z,vx,vz,face,abs(input)>.22?Math.sign(input):0,radiusX,radiusZ)
   sfx.roll()
 }else if(!holding&&!body.busy){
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
 clear();x=z=vx=vz=lean=lv=dash=look=step=pokes=0;face=.128;body.reset();act='';poked=9
 for(let a of sparkles){a.sp.material.dispose();scene.remove(a.sp)}
 sparkles.length=0;sfx.reset();canvas.focus()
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
 dentMax=p.y>1.03?.118:.24;body.impulse(2.05);lv=-p.x*2.72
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
 time+=dt;dash=max(0,dash-dt);look=max(0,look-dt);poked+=dt
 const held=(a,b)=>+(keys.has(a)||keys.has(b)||taps.get(a)>time||taps.get(b)>time)
 fx=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+jx
 fz=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')+jz
 let mag=hypot(fx,fz),ax=fx/max(1,mag),az=fz/max(1,mag)
 const ground=body.gap<.038&&!body.inFlight
 if(body.busy){
  const f=body.advance(dt)
  x=f.x;z=f.z;vx=f.vx;vz=f.vz;face=f.face
  lean=lv=0
  if(f.event){
    sfx.pan=clamp(.5*x/radiusX,-.74,.74)
    sfx.tumble(f.event)
    if(f.event==='belly')dust(11,1.19)
    else if(f.event!=='push')dust(4,.64)
  }
 }else{
  if(mag>.05||look>0){
    let delta=(mag>.05?atan2(ax,az):0)-face
    face+=atan2(sin(delta),cos(delta))*(1-exp(-dt*(holding?6:11)))
  }
  const run=holding?.32:3.38,grip=!ground?.43:dash>.20?3.1:mag>.05?8.1:3.48
  const traction=ground?clamp(1+.98*(body.press-.08),.84,1.32):1
  vx+=(ax*run-vx)*(1-exp(-dt*grip*traction));vz+=(az*run-vz)*(1-exp(-dt*grip*traction))
  x+=dt*vx;z+=dt*vz
  const radius=hypot(x/radiusX,z/radiusZ)
  if(radius>1){
   let a=x/radiusX**2,b=z/radiusZ**2,len=hypot(a,b);a/=len;b/=len
   let v=a*vx+b*vz;x/=radius;z/=radius
   if(v>0){
    vx-=1.59*v*a;vz-=1.59*v*b
    if(v>1.6){body.impulse(1.35);sfx.land(.06);if(ground)dust(6,.86)}
   }
  }
 }
 if(holding){
  q=Math.min(1.15,q+dt*.92);charge.style.opacity=q>.14?1:0;fill.style.width=clamp(q)*100+'%'
  if(q<1.04&&Math.floor(q*5)!==Math.floor((q-dt*.92)*5))sfx.charge(Math.floor(q*5))
 }
 elapsed+=dt
 if(act){
  const n=Math.floor(elapsed/.31)
  if(n>=4){act=''}else if(n!==beat&&elapsed%.31>.123){
   beat=n;body.impulse(act==='pat'?1.58:.56)
   if(act==='pat'){sfx.pat(n)}
   else {sfx.clap(n);pop('star',2,V(x+sin(face)*1.35,.89,z+cos(face)*1.35),1.22)}
  }
 }
 const lastStep=Math.floor(step/PI)
 const speed=hypot(vx,vz)
 if(ground&&!body.busy)step+=speed*dt*4.6
 sfx.pan=clamp(.46*x/radiusX,-.75,.75)
 if(ground&&dash<=0&&!body.busy&&Math.floor(step/PI)!==lastStep){
   sfx.step(clamp(speed/3),lastStep)
   body.impulse(.58*clamp(speed/3))
 }
 lv+=((-.026*(vx*cos(face)-vz*sin(face))-lean)*99-lv*9)*dt;lean+=lv*dt
 if(body.busy)lean=lv=0
 const bank=pokes>=3?.157*clamp(look)*sin(look*2):0
 const wasGap=body.gap
 const ev=body.stepPose(dt,{time,face,vx,vz,step,lean,holding,charge:body.pending?body.jump:clamp(q),bank})
 if(ev.takeoff){
   const j=body.jump
   vx+=sin(face)*(.73+4.26*j);vz+=cos(face)*(.73+4.26*j)
   sfx.leap(j);dust(7,.82+j*.35)
 }
 if(wasGap>0&&body.gap===0&&!ev.hit&&body.lastImpact<.52&&body.v<-.5){
   sfx.settle();dust(3,.35)
 }
 if(ev.hit){
   const force=ev.hit
   sfx.land(force);dust(5+Math.floor(10*force),.56+1.04*force)
   vx*=1-.19*force;vz*=1-.19*force
 }
 blink-=dt;if(blink<-.17)blink=2.4+rnd()*3.8
}

function draw(dt){
 const {press,drip,lagX,lagZ,angle,gather,landing,gap,scale}=body
 const speed=clamp(hypot(vx,vz)/3),hop=clamp(gap*3)
 const effort=body.pending?body.jump:clamp(q)
 wob.value=clamp(.36*drip+.009*sin(step)*speed+.006*sin(time*2.72-.87),-.059,.058)
 player.position.set(x+sin(time*55)*effort*.012,body.h,z)
 player.quaternion.copy(body.rot)
 M.seal.scale.copy(scale);M.seal.position.y=-1.004*scale.y
 const F=floorShape
 F.centre.value.copy(player.position);F.touch.value.set(body.cx,body.cz)
 F.strain.value.set(gap,body.squeeze,body.horizontal,clamp(.362*press+.154*drip,-.018,.153))
 F.drift.value.set(lagX,lagZ)
 let p=clamp(elapsed*10)*clamp((1.24-elapsed)*9),tap=act==='pat'?p:0,clap=act==='clap'?p:0
 let flap=.5-.5*cos(elapsed*PI*2/.31)
 for(let s of [-1,1]){
   let fin=M['fin'+s]
   const sail=clamp(.8+body.v*.06,.5,1.05)
   let reach=(hop*sail+.44*speed*(.5+.5*sin(step*s))*(1-hop))*(1-gather)
   const flapLag=hop*(.134*sin(time*14.1+s*.38)+.087*clamp(body.v/3))
   const push=clamp(press*3.65+effort*.59)
   // Shoulder never slides around on the surface. Only the tip reaches forward.
   const arc=clamp(reach),snap=clamp(1.46*flap*flap)
   let endX=1.045+arc*.558+.027*sin(time*2.6)-.14*effort+.15*max(0,push-.32)
   let endY=.398+.68*arc+flapLag-.41*drip-.157*effort-.23*max(0,push-.32)+.015*sin(time*2.72)
   let endZ=1.065-arc*.234+.46*drip+.092*effort
   endX+=tap*(.50-.23*flap-endX)+clap*(.625-.635*snap-endX)
   endY+=tap*(.48+.03*flap-endY)+clap*(.65+.19*flap-endY)
   endZ+=tap*(1.48-.254*snap-endZ)+clap*(1.393-.091*snap-endZ)
   // Fold the leading flipper out of the contact patch, release the trailing one later.
   const leading=(body.trick?.sign||1)*s
   const tuck=clamp(gather*(1.08+.21*leading*cos(angle-.41)))
   endX+=tuck*(.36+.104*sin(angle*2.1+s)-endX)
   endY+=tuck*(.531+.204*leading*cos(angle)-endY)
   endZ+=tuck*(1.318+.113*sin(angle+s)-endZ)
   poseFin(fin,s,endX,endY,endZ)
   U.pads.value[(s+1)/2].set(s*endX,endY,endZ)
   if(s>0){
    finEnd.value.set(endX,endY,endZ)
    finMid.value.copy(fin.position).lerp(finEnd.value,.56)
    finMid.value.add(V(0,0,.103).applyQuaternion(fin.quaternion))
   }
   const flick=clamp(-cos(angle))*gather
   M['tail'+s].scale.z=1-.37*gather+.188*flick
   M['tail'+s].rotation.y=-s*(.41+.37*flick)
   M['tail'+s].position.z=-.944+.109*gather
   M['tail'+s].rotation.x=.052+.076*sin(time*3+s)*(.55+speed)+.37*hop+.193*effort+.61*gather-.51*flick+.29*drip+.16*gather*sin(angle*2+s)
   let close=blink<0?sin(-blink/.17*PI):0
   let sleepy=max(close,clamp((effort-.19)*3),clamp(1-poked*5),landing*1.34,tap*.86,gather,body.busy?.94*clamp((body.trick.t-.068)*17)*clamp((1.027-body.trick.t)*24):0)
   let eye=M['eye'+s]
   M['lid'+s].visible=sleepy>.7
   eye.scale.y=(1-.913*sleepy)*(1+.123*(1-gather));eye.rotation.z=s*(-.36*clamp(q)+.21*tap)
   for(let child of eye.children)child.visible=sleepy<.62
 }
 M.mouth.visible=M.tongue.visible=gap>.06||clap>.35||poked<.39||(gather>.43&&cos(angle)<-.47)
 for(let s of [-1,1])M['smile'+s].visible=!M.mouth.visible
 dent.value.w=dentMax*exp(-poked*6.9)*sin(poked*19)*1.64;blushPower.value=max(clamp(q),clamp(1-poked))
 for(let i=sparkles.length-1;i>=0;i--){
   const a=sparkles[i];a.age+=dt;let l=a.age/a.d
   if(l>=1){scene.remove(a.sp);a.sp.material.dispose();sparkles.splice(i,1);continue}
   a.sp.position.addScaledVector(a.vel,dt)
   if(a.kind==='ground'){a.vel.y-=8*dt;if(a.sp.position.y<.015){a.sp.position.y=.015;a.vel.y=abs(a.vel.y)*.23}}
   a.vel.y-=dt*(a.kind==='puff'?3:1.98);a.sp.scale.setScalar(a.size*sin(l*PI)**.5);a.sp.material.opacity=min(1,2.2-l*2.2);a.sp.material.rotation=.23*sin(a.age*7)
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
 U.tail.value.set(0,.36,-1.35).applyMatrix4(M.seal.matrixWorld)
 for(let pad of U.pads.value)pad.applyMatrix4(M.seal.matrixWorld)
 U.clock.value=time;U.spot.value.set(x,gap,z)
 U.sw.value=scale.x*body.horizontal
 U.foot.value.set(body.cx,body.cz,body.width*body.horizontal,body.depth*body.horizontal)
 U.pressure.value.set(body.skew,clamp(press*3))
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
