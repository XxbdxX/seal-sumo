import * as T from 'three'
import {sfx} from './audio'
import {Motion} from './locomotion.mjs'
import {V,poseFin} from './seal.mjs'
import {model as M,floorShape,floeFrame,finMid,finEnd,wob,dent,blushPower,jiggle,rnd} from './plush'
import {world,WATER_Y} from './ice'
import {createPost} from './post'
import {buttons as btn} from './actions'

const $=id=>document.querySelector(id),canvas=$('canvas'),dialog=$('dialog')
const {sin,cos,abs,max,min,PI,atan2,exp,hypot}=Math,clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v))

if(!canvas.getContext('webgl2',{antialias:true})){
 $('main').innerHTML='<div style="text-align:center;padding:25vh 16px;color:#fff">这里没有可用的 WebGL 2。请用开启硬件加速的 Safari 或 Chrome 打开。</div>'
 throw Error('WebGL2 unavailable')
}

const gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
gl.autoClear=true
const post=createPost(gl)
const scene=new T.Scene()
// Cinema telephoto-ish perspective camera (low FOV keeps cute diorama proportions while revealing true 3D depth & submerged ice!)
const cam=new T.PerspectiveCamera(25,1,.5,260)
const U=world(scene)
floeFrame.sunDir.value.copy(U.sunDir.value)

// Attach the hero seal directly to the buoyant iceberg rig so ground contact stays 100% locked as the floe tilts & heaves!
const player=new T.Group()
U.floeRig.add(player)
player.add(M.seal)
const body=new Motion(M.body.geometry)

// Buoyant iceberg spring state (heave + pitch/roll tilt driven by the seal's weight & impacts!)
const floePhys={heave:0,heaveV:0,tx:0,txV:0,tz:0,tzV:0,shake:0}
function bumpFloe(localX,localZ,force,allAround=false){
 floePhys.heaveV-=force*1.38
 floePhys.txV+=localZ*force*.085
 floePhys.tzV-=localX*force*.085
 floePhys.shake=min(1,floePhys.shake+force*.52)
 U.pulseShore(localX,localZ,clamp(force*1.15,.25,1.55),allAround)
 splash(localX,localZ,force,allAround)
}

let aspect=1,radiusX=2.82,radiusZ=1.94
const baseFocus=V(0,.95,0),camOffset=V(0,4.55,19.4),camPosSmooth=V(0,5.5,19.4),camLookSmooth=V(0,.95,0)

function resize(){
 aspect=innerWidth/innerHeight
 const dpr=min(devicePixelRatio,2,Math.sqrt(3686400/(innerWidth*innerHeight)))
 gl.setPixelRatio(dpr)
 gl.setSize(innerWidth,innerHeight,false)
 post.resize(innerWidth*dpr,innerHeight*dpr)

 // Cinema telephoto-ish perspective framing: shows sunset sky, arctic peaks, lighthouse,
 // ocean surface, submerged turquoise iceberg shelf, AND the chubby hero seal in one balanced frame!
 const narrow=aspect<1.05
 cam.fov=narrow?clamp(28+(1.05-aspect)*19,28,40):26.2
 cam.aspect=aspect
 cam.updateProjectionMatrix()

 const span=narrow?clamp(.72+aspect*.28,.76,1):1
 U.floe.scale.set(1.13*span,1,.85)
 U.scale.value.set(U.floe.scale.x,U.floe.scale.z)
 radiusX=4.15*span-1.30
 radiusZ=1.94

 baseFocus.set(0,narrow?1.18:1.12,0)
 camOffset.set(0,narrow?4.95:4.10,narrow?20.6:19.2)
}
onresize=resize;resize()
camPosSmooth.copy(baseFocus).add(camOffset)
camLookSmooth.copy(baseFocus)

// =========================================================================
// AUDIO & HUD CONTROLS
// =========================================================================
const unlock=sfx.unlock
addEventListener('pointerdown',unlock,true)
$('#audio').onclick=()=>{
 const on=sfx.toggle()
 $('#audio').setAttribute('aria-pressed',on)
 $('#wave').setAttribute('d',on?'M16 8q3.6 4 0 8M19 5q6 7 0 14':'M16 9l6 6m-6 0 6-6')
 canvas.focus()
}
let hudHidden=false
function toggleHud(){
 hudHidden=!hudHidden
 document.body.classList.toggle('clean',hudHidden)
 $('#photo').setAttribute('aria-pressed',hudHidden)
 canvas.focus()
}
$('#photo').onclick=toggleHud

const charge=$('#charge'),fill=$('#charge b'),keys=new Set(),joy=$('.stick')
let x=0,z=0,vx=0,vz=0,face=.128,time=0,fx=0,fz=0
const taps=new Map()
let q=0,holding=false,lean=0,lv=0,step=0,poked=9,pokes=0,dentMax=0,act='',elapsed=0,beat=0,dash=0,blink=2.3,look=0,jx=0,jz=0
let shoreRippleTimer=0
// Pointer gaze tracking for adorable alive eye contact!
let ptrX=0,ptrY=0,ptrFresh=0,gazeX=0,gazeY=0
addEventListener('pointermove',e=>{
 ptrX=(e.clientX/innerWidth)*2-1
 ptrY=1-(e.clientY/innerHeight)*2
 ptrFresh=3.2
})

// =========================================================================
// PARTICLES (Hearts, Stars, Snow Puffs on Floe, & 3D Ocean Water Splashes)
// =========================================================================
const sparkles=[]
function stamp(kind){
 const c=document.createElement('canvas');c.width=c.height=96
 const a=c.getContext('2d');a.translate(48,48)
 if(kind==='drop'){
  const g=a.createRadialGradient(-8,-10,4,0,0,34)
  g.addColorStop(0,'rgba(255,255,255,0.96)')
  g.addColorStop(.55,'rgba(195,242,255,0.75)')
  g.addColorStop(1,'rgba(140,220,248,0)')
  a.fillStyle=g;a.beginPath();a.arc(0,0,34,0,2*PI);a.fill()
 }else{
  a.fillStyle=kind==='heart'?'#ff7597':kind==='star'?'#ffe066':'#fffaf5'
  a.lineWidth=6;a.strokeStyle='#fff';a.beginPath()
  if(kind==='heart'){
   a.moveTo(0,36);a.bezierCurveTo(-78,-8,-23,-57,0,-21);a.bezierCurveTo(23,-57,78,-8,0,36)
  }else if(kind==='star'){
   a.moveTo(0,-43);a.quadraticCurveTo(4,-5,34,0);a.quadraticCurveTo(4,5,0,43);a.quadraticCurveTo(-4,5,-34,0);a.quadraticCurveTo(-4,-5,0,-43)
  }else a.arc(0,0,26,0,2*PI)
  a.stroke();a.fill()
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const stamps={heart:stamp('heart'),star:stamp('star'),puff:stamp('puff'),drop:stamp('drop')}

function pop(kind,n,pos,force=1,parent=U.floeRig){
 for(let i=0;i<n;i++){
  let a=(i+rnd())/n*PI*2,sp=new T.Sprite(new T.SpriteMaterial({map:stamps[kind],transparent:true,depthWrite:false}))
  let rad=kind==='puff'?.93:.07
  sp.position.copy(pos);sp.position.x+=rad*cos(a);sp.position.z+=rad*sin(a)
  let vel=V(cos(a)*force,.9+1.8*rnd(),sin(a)*force)
  if(kind==='puff')vel.y*=.53
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:kind==='puff'?.44:.85,size:(.18+rnd()*.19)*(kind==='puff'?.59:1),kind,parent})
  parent.add(sp)
 }
}

function dust(n,strength,kind='ground'){
 const {cx,cz,width,depth}=body
 for(let i=0;i<n;i++){
  const theta=(i+Math.random())/n*2*PI
  const c=cos(theta),s=sin(theta)
  const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.puff,transparent:true,depthWrite:false}))
  const amp=(.42+.7*Math.random())*strength
  sp.position.set(x+cx+1.03*width*c,.025,z+cz+1.03*depth*s)
  const vel=V(c*amp,.56+.87*amp,s*amp)
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:.23+.14*amp,size:.068+.105*Math.random()*strength,kind,parent:U.floeRig})
  U.floeRig.add(sp)
 }
}

// World-space ocean spray droplets bursting up along the iceberg waterline on impacts!
function splash(localX,localZ,force,allAround=false){
 const count=Math.min(26,Math.floor(6+force*14))
 const sx=U.scale.value.x,sz=U.scale.value.y
 const baseA=atan2(localZ/sz,localX/sx)
 for(let i=0;i<count;i++){
  const a=allAround?(i+rnd())/count*2*PI:baseA+(rnd()-.5)*1.45
  const r=U.floeRadius(a)
  const wx=cos(a)*r*sx,wz=sin(a)*r*sz
  const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.drop,transparent:true,depthWrite:false}))
  sp.position.set(wx*(1.01+rnd()*.04),WATER_Y+.06,wz*(1.01+rnd()*.04))
  const outSpeed=(.75+rnd()*1.65)*clamp(force,.35,1.5)
  const vel=V(cos(a)*outSpeed,(1.55+rnd()*2.15)*clamp(force,.35,1.35),sin(a)*outSpeed)
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:.46+.28*rnd(),size:.14+.22*rnd()*clamp(force,.4,1.3),kind:'splash',parent:scene})
  scene.add(sp)
 }
}

// =========================================================================
// ACTIONS & INPUT
// =========================================================================
function release(){
 if(!holding)return
 holding=false;btn.jump.classList.remove('on')
 body.leap(clamp(q));q=0;charge.style.opacity=0
}

function action(id){
 if(dialog.open)return
 unlock()
 if(id==='jump'){
  if(holding||!body.available)return
  holding=true;q=0;body.impulse(1.65);act=''
  sfx.wind()
 }else if(id==='dash'){
  if(dash>0||body.busy)return
  dash=.44;vx+=8*(fx<0?-1:1);lv=fx<0?-4:4;body.wiggle(fx<0?-4.2:4.2)
  sfx.dash();pop('puff',10,V(x,.12,z),2)
  bumpFloe(x,z,.24,false)
 }else if(id==='roll'){
  if(!body.available||holding)return
  const input=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft'))+jx
  act='';dash=look=0
  body.begin(x,z,vx,vz,face,abs(input)>.22?Math.sign(input):0,radiusX,radiusZ)
  sfx.roll()
  bumpFloe(x,z,.22,false)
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
 if(e.code==='KeyH'&&!e.repeat){e.preventDefault();toggleHud();return}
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
 floePhys.heave=floePhys.heaveV=floePhys.tx=floePhys.txV=floePhys.tz=floePhys.tzV=floePhys.shake=0
 for(let a of sparkles){a.sp.material.dispose();a.parent.remove(a.sp)}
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
 dentMax=p.y>1.03?.135:.265
 body.impulse(2.25)
 body.wiggle(-p.x*4.4)
 lv=-p.x*2.9
 if(pokes>=3)look=1.85
 const localHit=U.floeRig.worldToLocal(hit.point.clone())
 pop(pokes%3===0?'heart':'star',pokes>=3?5:2,localHit.add(V(0,.16,.30)),.86,U.floeRig)
 sfx.poke(pokes,p.y>1.03)
 bumpFloe(x,z,.14,false)
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{u:e.clientX,v:e.clientY})
}
canvas.onpointerup=e=>{
 const p=points.get(e.pointerId)
 if(p&&hypot(e.clientX-p.u,e.clientY-p.v)<12)poke(e)
 points.delete(e.pointerId)
}
canvas.onlostpointercapture=e=>points.delete(e.pointerId)

// =========================================================================
// PHYSICS TICK (120Hz substeps)
// =========================================================================
function tick(dt){
 time+=dt;dash=max(0,dash-dt);look=max(0,look-dt);poked+=dt;ptrFresh=max(0,ptrFresh-dt)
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
   if(f.event==='belly'){
    dust(11,1.19)
    bumpFloe(x,z,.64,true)
   }else if(f.event!=='push'){
    dust(4,.64)
    bumpFloe(x,z,.24,false)
   }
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
    if(v>1.4){
     body.impulse(1.45);body.wiggle(-a*3.2)
     sfx.land(.06);if(ground)dust(6,.86)
     bumpFloe(x,z,clamp(v*.18,.22,.65),false)
    }
   }
  }
 }

 if(holding){
  q=min(1.15,q+dt*.92);charge.style.opacity=q>.14?1:0;fill.style.width=clamp(q)*100+'%'
  if(q<1.04&&Math.floor(q*5)!==Math.floor((q-dt*.92)*5))sfx.charge(Math.floor(q*5))
 }
 elapsed+=dt
 if(act){
  const n=Math.floor(elapsed/.31)
  if(n>=4){act=''}else if(n!==beat&&elapsed%.31>.123){
   beat=n;body.impulse(act==='pat'?1.78:.64)
   if(act==='pat'){
    sfx.pat(n)
    bumpFloe(x,z,.14,false)
   }else{
    sfx.clap(n);pop('star',2,V(x+sin(face)*1.35,.89,z+cos(face)*1.35),1.22,U.floeRig)
   }
  }
 }

 const lastStep=Math.floor(step/PI)
 const speed=hypot(vx,vz)
 if(ground&&!body.busy)step+=speed*dt*4.6
 sfx.pan=clamp(.46*x/radiusX,-.75,.75)
 if(ground&&dash<=0&&!body.busy&&Math.floor(step/PI)!==lastStep){
  sfx.step(clamp(speed/3),lastStep)
  body.impulse(.62*clamp(speed/3))
 }

 lv+=((-.026*(vx*cos(face)-vz*sin(face))-lean)*99-lv*9)*dt;lean+=lv*dt
 if(body.busy)lean=lv=0
 const bank=pokes>=3?.165*clamp(look)*sin(look*2):0
 const wasGap=body.gap
 const ev=body.stepPose(dt,{time,face,vx,vz,step,lean,holding,charge:body.pending?body.jump:clamp(q),bank})

 if(ev.takeoff){
  const j=body.jump
  vx+=sin(face)*(.73+4.26*j);vz+=cos(face)*(.73+4.26*j)
  sfx.leap(j);dust(7,.82+j*.35)
  // Takeoff kick pushes the iceberg down and sends a ripple out!
  bumpFloe(x,z,.32+.48*j,j>.45)
 }
 if(wasGap>0&&body.gap===0&&!ev.hit&&body.lastImpact<.52&&body.v<-.5){
  sfx.settle();dust(3,.35)
  bumpFloe(x,z,.18,false)
 }
 if(ev.hit){
  const force=ev.hit
  sfx.land(force);dust(5+Math.floor(10*force),.56+1.04*force)
  vx*=1-.19*force;vz*=1-.19*force
  // Heavy plump landing slams the iceberg into the water and sends big waves!
  bumpFloe(x,z,.45+.95*force,true)
 }

 // --- BUOYANT ICEBERG FLOE PHYSICS ---
 const sealWeight=body.inFlight?0:1
 const targetHeave=sin(time*1.25)*.024-sealWeight*.018
 const targetTx=sealWeight*z*.0145+sin(time*.92)*.008
 const targetTz=-sealWeight*x*.0115+cos(time*.81)*.008
 floePhys.heaveV+=dt*((targetHeave-floePhys.heave)*28-floePhys.heaveV*3.1)
 floePhys.heave=clamp(floePhys.heave+floePhys.heaveV*dt,-.34,.22)
 floePhys.txV+=dt*((targetTx-floePhys.tx)*22-floePhys.txV*2.8)
 floePhys.tx=clamp(floePhys.tx+floePhys.txV*dt,-.11,.11)
 floePhys.tzV+=dt*((targetTz-floePhys.tz)*22-floePhys.tzV*2.8)
 floePhys.tz=clamp(floePhys.tz+floePhys.tzV*dt,-.11,.11)
 floePhys.shake=max(0,floePhys.shake-dt*3.8)

 // Gentle continuous shoreline ripples when the seal waddles near the edge or while the floe bobs
 shoreRippleTimer-=dt
 const edgeRatio=hypot(x/radiusX,z/radiusZ)
 if(shoreRippleTimer<=0){
  if(speed>.55&&ground&&edgeRatio>.38){
   U.pulseShore(x,z,clamp(speed*.12*edgeRatio,.16,.48),false)
   shoreRippleTimer=.26
  }else if(abs(floePhys.heaveV)>.09){
   U.pulseShore(x,z,clamp(abs(floePhys.heaveV)*.7,.15,.45),true)
   shoreRippleTimer=.34
  }else{
   // Ambient gentle arctic bay breathing wave off the iceberg hull
   const a=time*1.37
   const r=U.floeRadius(a)
   U.emitRipple(cos(a)*r*U.scale.value.x,sin(a)*r*U.scale.value.y,.18)
   shoreRippleTimer=.72
  }
 }

 blink-=dt;if(blink<-.17)blink=2.4+rnd()*3.8
}

// =========================================================================
// RENDER FRAME
// =========================================================================
const eyeViewTmp=V(),camGoal=V(),lookGoal=V()
function draw(dt){
 const {press,drip,lagX,lagZ,angle,gather,landing,gap,scale}=body
 const speed=clamp(hypot(vx,vz)/3),hop=clamp(gap*3)
 const effort=body.pending?body.jump:clamp(q)

 // Update buoyant iceberg rig transform first so both world & floe-local shaders stay 100% synced!
 U.floeRig.position.set(0,floePhys.heave,0)
 U.floeRig.rotation.set(floePhys.tx,0,floePhys.tz)
 U.floeRig.updateMatrixWorld(true)
 floeFrame.floeMatrix.value.copy(U.floeRig.matrixWorld)
 floeFrame.floeInvMatrix.value.copy(U.floeRig.matrixWorld).invert()
 U.floeHeave.value=floePhys.heave
 U.floeTilt.value.set(floePhys.tx,floePhys.tz)

 wob.value=clamp(.36*drip+.011*sin(step)*speed+.008*sin(time*2.6-.87),-.065,.065)
 jiggle.value.set(body.jiggle[0],body.jiggle[1],body.jiggle[2],body.jiggle[3])

 player.position.set(x+sin(time*55)*effort*.012,body.h,z)
 player.quaternion.copy(body.rot)
 M.seal.scale.copy(scale)
 M.seal.position.y=-1.004*scale.y

 const F=floorShape
 F.centre.value.copy(player.position)
 F.touch.value.set(body.cx,body.cz)
 F.strain.value.set(gap,body.squeeze,body.horizontal,clamp(.375*press+.165*drip,-.02,.165))
 F.drift.value.set(lagX,lagZ)

 // Adorable alive eye-tracking toward mouse pointer or movement direction
 const targetGX=ptrFresh>0?clamp(ptrX*.85,-.75,.75):clamp(vx*.22,-.65,.65)
 const targetGY=ptrFresh>0?clamp(ptrY*.7,-.55,.65):clamp(body.v*.08,-.45,.55)
 gazeX+=(targetGX-gazeX)*(1-exp(-dt*7.5))
 gazeY+=(targetGY-gazeY)*(1-exp(-dt*7.5))

 // Subtle playful idle nose twitch
 M.nose.scale.set(1+.035*sin(time*3.2),1+.045*cos(time*6.4)*.5*(sin(time*1.3)>.6?1:0),1)

 let p=clamp(elapsed*10)*clamp((1.24-elapsed)*9),tap=act==='pat'?p:0,clap=act==='clap'?p:0
 let flap=.5-.5*cos(elapsed*PI*2/.31)

 // Rear heart/W hind-flipper fan + tiny nub tail animation!
 const flick=clamp(-cos(angle))*gather
 M.tailRoot.position.z=-1.05+.10*gather
 M.tailRoot.rotation.x=.10+.06*sin(time*2.6)+.28*hop+.14*effort+.48*gather-.42*flick+.26*drip
 M.tailNub.rotation.x=.30+.18*sin(time*4.5)+.28*hop+.25*clap

 for(let s of [-1,1]){
  let fin=M['fin'+s]
  const sail=clamp(.8+body.v*.06,.5,1.05)
  let reach=(hop*sail+.44*speed*(.5+.5*sin(step*s))*(1-hop))*(1-gather)
  const flapLag=hop*(.134*sin(time*14.1+s*.38)+.087*clamp(body.v/3))
  const push=clamp(press*3.65+effort*.59)
  const arc=clamp(reach),snap=clamp(1.46*flap*flap)
  let endX=1.045+arc*.558+.027*sin(time*2.6)-.14*effort+.15*max(0,push-.32)
  let endY=.398+.68*arc+flapLag-.41*drip-.157*effort-.23*max(0,push-.32)+.015*sin(time*2.72)
  let endZ=1.065-arc*.234+.46*drip+.092*effort
  endX+=tap*(.50-.23*flap-endX)+clap*(.625-.635*snap-endX)
  endY+=tap*(.48+.03*flap-endY)+clap*(.65+.19*flap-endY)
  endZ+=tap*(1.48-.254*snap-endZ)+clap*(1.393-.091*snap-endZ)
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

  // Paired hind-flipper fan: stays snug & heart-shaped at rest, flutters gently during hop/walk/clap!
  const tailFan=M['tail'+s]
  const flutter=.065*sin(time*5.2+s*1.3)*(.35+speed+hop*1.4+clap*1.2)
  tailFan.scale.z=1-.30*gather+.16*flick
  tailFan.rotation.y=-s*(.135+.14*hop+.18*flick+.08*clap)+flutter*.5
  tailFan.rotation.x=.06+.14*sin(time*3.2+s)*(.3+speed)+.24*hop+.22*gather-.28*flick+flutter
  tailFan.rotation.z=s*(.055+.08*hop)

  // Expressive sleepy / happy squint eyes + live gaze glints
  let close=blink<0?sin(-blink/.17*PI):0
  let sleepy=max(close,clamp((effort-.19)*3),clamp(1-poked*4.6),landing*1.34,tap*.86,gather,body.busy?.94*clamp((body.trick.t-.068)*17)*clamp((1.027-body.trick.t)*24):0)
  let eye=M['eye'+s]
  M['lid'+s].visible=sleepy>.68
  eye.scale.y=(1-.913*sleepy)*(1+.125*(1-gather))
  eye.rotation.z=s*(-.34*clamp(q)+.22*tap)
  const gaze=M['gaze'+s]
  if(gaze){
   gaze.position.set(gazeX*.024,gazeY*.022,0)
   for(let child of gaze.children)child.visible=sleepy<.62
  }
 }

 M.mouth.visible=M.tongue.visible=gap>.06||clap>.35||poked<.42||(gather>.43&&cos(angle)<-.47)
 for(let s of [-1,1])M['smile'+s].visible=!M.mouth.visible
 dent.value.w=dentMax*exp(-poked*6.2)*sin(poked*20)*1.72
 blushPower.value=max(clamp(q),clamp(1-poked*.9))

 // Update particles (snow puffs, hearts, stars, & ocean water splash droplets)
 for(let i=sparkles.length-1;i>=0;i--){
  const a=sparkles[i];a.age+=dt;let l=a.age/a.d
  if(l>=1){a.parent.remove(a.sp);a.sp.material.dispose();sparkles.splice(i,1);continue}
  a.sp.position.addScaledVector(a.vel,dt)
  if(a.kind==='ground'){
   a.vel.y-=8*dt
   if(a.sp.position.y<.015){a.sp.position.y=.015;a.vel.y=abs(a.vel.y)*.23}
  }else if(a.kind==='splash'){
   a.vel.y-=9.2*dt
  }else{
   a.vel.y-=dt*(a.kind==='puff'?3:1.98)
  }
  a.sp.scale.setScalar(a.size*Math.pow(sin(l*PI),.52))
  a.sp.material.opacity=min(1,2.2-l*2.2)
  a.sp.material.rotation=.23*sin(a.age*7)
 }

 // Gentle cinematic camera breathing + subtle follow + micro impact shake
 const shakeX=floePhys.shake*sin(time*48)*.065
 const shakeY=floePhys.shake*cos(time*56)*.055
 camGoal.copy(baseFocus).add(camOffset)
 camGoal.x+=x*.14+sin(time*.42)*.14+shakeX
 camGoal.y+=cos(time*.35)*.08+floePhys.heave*.22+shakeY
 lookGoal.copy(baseFocus)
 lookGoal.x+=x*.09
 lookGoal.y+=floePhys.heave*.35+body.gap*.08
 const camLerp=dt>0?1-exp(-dt*4.5):1
 camPosSmooth.lerp(camGoal,camLerp)
 camLookSmooth.lerp(lookGoal,camLerp)
 cam.position.copy(camPosSmooth)
 cam.lookAt(camLookSmooth)
 cam.updateMatrixWorld()

 // Accurate world-camera eye occlusion check (handles subtle camera & floe motion seamlessly)
 U.floeRig.updateMatrixWorld(true)
 const sealWorldQuat=new T.Quaternion()
 player.getWorldQuaternion(sealWorldQuat)
 eyeViewTmp.copy(cam.position).sub(player.getWorldPosition(V())).normalize().applyQuaternion(sealWorldQuat.invert())
 for(let s of [-1,1]){
  const eye=M['eye'+s]
  const edge=clamp((.412*eyeViewTmp.x*s+.37*eyeViewTmp.y+.835*eyeViewTmp.z-.031)/.42)
  eye.scale.z=.42+.58*edge
  eye.visible=edge>.035&&!M['lid'+s].visible
  M['lid'+s].visible=M['lid'+s].visible&&edge>.16
 }

 // Compute hero seal shadows in floe-local space (exact even while the iceberg tilts!)
 const localMat=floeFrame.floeInvMatrix.value.clone().multiply(M.seal.matrixWorld)
 U.tail.value.set(0,.30,-1.38).applyMatrix4(localMat)
 for(let pad of U.pads.value)pad.applyMatrix4(localMat)
 U.spot.value.set(x,gap,z)
 U.sw.value=scale.x*body.horizontal
 U.foot.value.set(body.cx,body.cz,body.width*body.horizontal,body.depth*body.horizontal)
 U.pressure.value.set(body.skew,clamp(press*3))
 U.updateEnvironment(time)

 post.render(scene,cam)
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
