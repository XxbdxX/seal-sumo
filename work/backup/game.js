import * as T from 'three'
import {V} from './seal.mjs'
import {model as M,wob,dent,blushPower,rnd} from './plush'
import {world} from './ice'
import {buttons as btn} from './actions'
const $=id=>document.querySelector(id),canvas=$('canvas'),dialog=$('dialog')
const {sin,cos,abs,max,min,PI,atan2,exp,hypot,pow}=Math,clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v))
if(!canvas.getContext('webgl2',{antialias:true})){
 $('main').innerHTML='<div style="text-align:center;padding:25vh 16px">这里没有可用的 WebGL 2。请用开启硬件加速的 Safari 或 Chrome 打开。</div>'
 throw Error('WebGL2 unavailable')
}
const gl=new T.WebGLRenderer({canvas,antialias:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.06,60),U=world(scene),player=new T.Group()
scene.add(player);player.add(M.seal)
let aspect=1
function resize(){
 aspect=innerWidth/innerHeight
 gl.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(3456000/(innerWidth*innerHeight))))
 gl.setSize(innerWidth,innerHeight,false)
 cam.aspect=aspect;cam.updateProjectionMatrix();U.ratio.value=aspect
}
onresize=resize;resize()
let ctx,sound=true
function unlock(){
 if(!sound)return
 try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()}catch{}
}
function note(a,b,d,level=.12,delay=0,type='sine'){
 if(!ctx||!sound)return
 const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
 o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d)
 g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(level,t+.009);g.gain.exponentialRampToValueAtTime(.00001,t+d)
 o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+d+.008)
}
addEventListener('pointerdown',unlock,true)
$('#audio').onclick=()=>{sound=!sound;$('#audio').setAttribute('aria-pressed',sound);$('#wave').setAttribute('d',sound?'M16 8q3.6 4 0 8M19 5q6 7 0 14':'M16 9l6 6m-6 0 6-6');unlock();note(590,930,.17)}
const charge=$('#charge'),fill=$('#charge b'),keys=new Set(),joy=$('.stick')
let yaw=0,pitch=.192,zoom=1,x=0,z=0,vx=0,vz=0,y=0,vy=0,face=.18,tx=0,tz=0,time=0,fx=0,fz=0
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
 vy=3.4+t*3.42;vx+=sin(face)*(.85+4.55*t);vz+=cos(face)*(.85+4.55*t)
 air=t;compress=-.085;cv=-.94;q=0;charge.style.opacity=0
 note(185,790+t*490,.29,.18);note(330,950,.18,.044,.048,'triangle')
 pop('puff',10,V(x,.075,z),1.84)
}
function action(id){
 if(dialog.open)return
 unlock()
 if(id==='jump'){
   if(holding||y>.01||roll<1)return
   holding=true;q=0;cv+=2.6;act=''
   note(310,495,.145,.071)
 }else if(id==='dash'){
   if(dash>0||roll<1)return
   dash=.44;vx+=cos(yaw)*9*(fx<0?-1:1);vz-=sin(yaw)*9*(fx<0?-1:1);lv=4;note(780,130,.24,.075,0,'triangle');pop('puff',10,V(x,.12,z),2)
 }else if(id==='roll'){
   if(roll<1||holding||y>0)return
   roll=0;act='';note(370,190,.4,.082);note(240,480,.31,.086,.28)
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
 taps.clear();keys.clear();jx=jz=0;joy.firstChild.style.transform='';holding=false;q=0;btn.jump.classList.remove('on');charge.style.opacity=0
}
onblur=clear
$('#help').onclick=()=>{clear();dialog.showModal()}
dialog.onclick=e=>{if(e.target===dialog||e.target.nodeName==='BUTTON'){dialog.close();canvas.focus()}}
$('#home').onclick=()=>{
 clear();yaw=x=z=tx=tz=vx=vz=vy=y=lean=lv=compress=cv=impact=dash=look=step=pokes=0;pitch=.192;face=.18;zoom=roll=1;act='';poked=9;note(390,570,.2);note(730,800,.18,.09,.1);canvas.focus()
}
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);stick(e)}
function stick(e){
 if(!joy.hasPointerCapture(e.pointerId))return
 let b=joy.getBoundingClientRect(),u=e.clientX-b.left-b.width/2,v=e.clientY-b.top-b.height/2,r=max(27,hypot(u,v))
 jx=u/r;jz=v/r;joy.firstChild.style.transform='translate('+jx*24+'px,'+jz*24+'px)'
}
joy.onpointermove=stick;joy.onlostpointercapture=()=>{jx=jz=0;joy.firstChild.style.transform=''}
const ray=new T.Raycaster(),points=new Map()
let pinch=0
const spread=()=>{let [a,b]=points.values();return hypot(a.u-b.u,a.v-b.v)}
function poke(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 const hit=ray.intersectObjects(M.seal.children,false)[0];if(!hit)return
 const p=M.seal.worldToLocal(hit.point.clone())
 pokes=poked<1.35?pokes+1:1;poked=0;dent.value.set(p.x,p.y,p.z,0)
 dentMax=p.y>1.03?.118:.24;cv=2;lv=-p.x*3.6
 if(pokes>=3)look=1.75
 if(pokes%3===0){note(755,480,.125,.066,.09);note(955,1220,.17,.067,.185)}
 pop(pokes%3===0?'heart':'star',pokes>=3?4:2,hit.point.clone().lerp(cam.position,.12),.82)
 note(310+80*(pokes%4),975,.13,.155);note(540,350,.18,.077,.041)
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{u:e.clientX,v:e.clientY,d:0})
 if(points.size===2){pinch=spread();for(let p of points.values())p.d=99}
}
canvas.onpointermove=e=>{
 let p=points.get(e.pointerId);if(!p)return
 let dx=e.clientX-p.u,dy=e.clientY-p.v;p.u=e.clientX;p.v=e.clientY;p.d+=hypot(dx,dy)
 if(points.size>1){let s=spread();zoom=clamp(zoom*pinch/max(1,s),.59,1.88);pinch=s}
 else if(p.d>4){yaw-=dx*.008;pitch=clamp(pitch+dy*.005,.065,1.14)}
}
canvas.onpointerup=e=>{let p=points.get(e.pointerId);if(points.size===1&&p?.d<7)poke(e);points.delete(e.pointerId)}
canvas.onlostpointercapture=e=>points.delete(e.pointerId)
canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*exp(e.deltaY*(e.ctrlKey?.009:.00138)),.59,1.88)}
function tick(dt){
 time+=dt;dash=max(0,dash-dt);look=max(0,look-dt);impact=max(0,impact-5*dt);poked+=dt
 const held=(a,b)=>+(keys.has(a)||keys.has(b)||taps.get(a)>time||taps.get(b)>time)
 fx=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+jx
 fz=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')+jz
 let mag=hypot(fx,fz),ax=(fx*cos(yaw)+fz*sin(yaw))/max(1,mag),az=(fz*cos(yaw)-fx*sin(yaw))/max(1,mag)
 const ground=y<=0&&vy<=0
 if(mag>.05||look>0){
  let delta=(mag>.05?atan2(ax,az):yaw)-face
  face+=atan2(sin(delta),cos(delta))*(1-exp(-dt*(holding?6:11)))
 }
 const run=holding?.32:3.45,grip=!ground?.46:dash>.20?3.1:mag>.05?9:3.95
 vx+=(ax*run-vx)*(1-exp(-dt*grip));vz+=(az*run-vz)*(1-exp(-dt*grip))
 x+=dt*vx;z+=dt*vz
 let radius=hypot(x,z)
 if(radius>2.88){
   let a=x/radius,b=z/radius,s=a*vx+b*vz
   x=a*2.88;z=b*2.88
   if(s>0){vx-=1.72*s*a;vz-=1.72*s*b;if(s>1.6){cv=2;note(244,83,.2,.11);pop('puff',6,V(x,.15,z),1.7)}}
 }
 if(!ground){
  vy-=17*dt;y+=dt*vy
  if(y<=0){
   y=0;impact=1;cv=3.9+air*2.7;vy=0;note(185,41,.235,.265);note(300,153,.205,.10,.04)
   pop('puff',11,V(x,.1,z),2.02)
  }
 }
 if(holding){
  q+=dt*.92;charge.style.opacity=q>.14?1:0;fill.style.width=clamp(q)*100+'%'
  if(q<1.04&&Math.floor(q*5)!==Math.floor((q-dt*.92)*5))note(460+450*q,480+450*q,.16,.046)
 }
 if(roll<1){
  roll=min(1,roll+dt/1.06)
  if(roll===1){cv=3.72;note(201,76,.185,.175);pop('puff',8,V(x,.1,z),1.6)}
 }
 elapsed+=dt
 if(act){
  const n=Math.floor(elapsed/.31)
  if(n>=4){act=''}else if(n!==beat&&elapsed%.31>.112){
   beat=n;cv=act==='pat'?1.65:.6
   if(act==='pat'){note(209+32*(n%2),83,.175,.19);note(492,285,.117,.066,.024)}
   else {note(815,280,.09,.084,0,'triangle');note(1030,630,.079,.05,.018);pop('star',2,V(x+sin(face)*1.35,.89,z+cos(face)*1.35),1.22)}
  }
 }
 let target=holding?.06+.374*clamp(q):0
 cv+=((target-compress)*238-cv*(holding?22:9))*dt;compress+=cv*dt
 lv+=((-.034*(vx*cos(face)-vz*sin(face))-lean)*99-lv*9)*dt;lean+=lv*dt
 step+=hypot(vx,vz)*dt*4.6
 let follow=clamp(.764+.43*(1.5-aspect)+(.99-zoom)*.59,.73,1)
 tx+=(x*follow-tx)*(1-exp(-dt*10));tz+=(z*follow-tz)*(1-exp(-dt*10))
 blink-=dt;if(blink<-.17)blink=2.4+rnd()*3.8
}

function draw(dt){
 wob.value=clamp(-.014*cv+.017*sin(step)*clamp(hypot(vx,vz)/3)+.008*sin(time*2.72-.87),-.083,.083);let speed=clamp(hypot(vx,vz)/3),hop=clamp(y*3),bounce=sin(time*2.72)*.015
 let r=roll*roll*(3-2*roll),flip=PI*2*r
 let sx=1.018+compress*.52-bounce*.54,sy=.974-compress+bounce
 let lift=abs(sin(flip))*.235+.12*sin(PI*roll)+.075*speed*abs(sin(step))
 let wobble=sin(time*55)*clamp(q)*.022
 player.position.set(x+wobble,y+lift+1.02*sy-.028,z)
 player.rotation.set(-hop*.14+.04*sin(step)*speed,face+.078*sin(step)*speed+.023*sin(time*1.72),lean-flip+.043*sin(step)*speed+wobble+(pokes>=3?.174*clamp(look)*sin(look*2):0),'YXZ')
 M.seal.scale.set(sx,sy,1+compress*.465-bounce*.63);M.seal.position.y=-1.02*sy
 let p=clamp(elapsed*10)*clamp((1.24-elapsed)*9),tap=act==='pat'?p:0,clap=act==='clap'?p:0
 let flap=.5-.5*cos(elapsed*PI*2/.31)
 for(let s of [-1,1]){
   let fin=M['fin'+s]
   let sweep=hop*1.34+speed*(.3+.4*sin(step*s))+.05*sin(time*2.72)
   fin.position.set(s*(.976-.222*tap-.413*clap),.937-.017*tap+.05*clap,.739+.245*tap+.349*clap)
   fin.rotation.set(-.47+tap*(.21-.62*(1-flap))-.32*clap,s*(.66-.64*tap-.60*clap),
   s*(.28+sweep-.27*clamp(q)-tap*(.86+.39*flap)-clap*(.54+.94*flap)),'YXZ')
   M['tail'+s].rotation.x=.05+.12*sin(time*3+s)*(.48+speed)+.34*hop
   let close=blink<0?sin(-blink/.17*PI):0
   let sleepy=max(close,clamp((q-.19)*3),clamp(1-poked*5),impact*.65,tap*.86,sin(PI*roll))
   let eye=M['eye'+s]
   eye.scale.y=1-.938*sleepy;eye.rotation.z=s*(-.36*clamp(q)+.21*tap)
   for(let child of eye.children)child.visible=sleepy<.38
 }
 M.mouth.visible=M.tongue.visible=y>.06||clap>.35||poked<.39
 dent.value.w=dentMax*exp(-poked*6.9)*sin(poked*19)*1.64;blushPower.value=max(clamp(q),clamp(1-poked))
 for(let i=sparkles.length-1;i>=0;i--){
   const a=sparkles[i];a.age+=dt;let l=a.age/a.d
   if(l>=1){scene.remove(a.sp);a.sp.material.dispose();sparkles.splice(i,1);continue}
   a.sp.position.addScaledVector(a.vel,dt);a.vel.y-=dt*(a.kind==='puff'?3:1.98);a.sp.scale.setScalar(a.size*sin(l*PI)**.5);a.sp.material.opacity=min(1,2.2-l*2.2);a.sp.material.rotation=.23*sin(a.age*7)
 }
 const dist=7.13*zoom*max(1,.79/aspect)*(1+.11*y)
 let focus=V(tx,.835+y*.635+.80*max(0,1-zoom),tz)
 cam.position.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(dist).add(focus)
 cam.lookAt(focus)
 // Fade the distant eye into the face as the camera passes its silhouette.
 player.updateMatrixWorld()
 const localEyeView=M.seal.worldToLocal(cam.position.clone()).sub(V(0,1,0)).normalize()
 for(let s of [-1,1]){
   const eye=M['eye'+s]
   const edge=clamp((.412*localEyeView.x*s+.37*localEyeView.y+.835*localEyeView.z-.031)/.42)
   eye.scale.z=.42+.58*edge
   eye.visible=edge>.035
 }
 U.angle.value=yaw;U.pitch.value=pitch;U.clock.value=time;U.spot.value.set(x,y,z);U.sw.value=sx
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
