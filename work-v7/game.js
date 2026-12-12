import {RimBalance,NoseCombo,KISS_GOAL} from './duo.mjs'
import {heartBalloon} from './balloon'
import {floeRadius,MAX_POWER,knockback,gainForHit} from './rules.mjs'
import * as T from 'three'
import {sfx} from './audio'
import {Motion} from './locomotion.mjs'
import {V,poseFin} from './seal.mjs'
import {createSeal,floeFrame,rnd} from './plush'
import {world,WATER_Y} from './ice'
import {createPost} from './post'

const $=id=>document.querySelector(id),canvas=$('canvas')
const {sin,cos,abs,max,min,PI,atan2,exp,hypot,pow}=Math,clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v)),mix=(a,b,t)=>a+(b-a)*t

if(!canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance'})){
 $('main').innerHTML='<div style="text-align:center;padding:25vh 16px;color:#fff">这里没有可用的 WebGL 2。请用开启硬件加速的 Safari 或 Chrome 打开。</div>'
 throw Error('WebGL2 unavailable')
}

const gl=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
gl.autoClear=true
const post=createPost(gl)
const scene=new T.Scene()
// High-angle party-brawler perspective camera: shows the ENTIRE enlarged circular arena clearly
// while leaving space for the audience on either side.
const cam=new T.PerspectiveCamera(31,1,.5,320)
const U=world(scene)
const balance=new RimBalance(),combo=new NoseCombo(),balloon=heartBalloon(scene)
const cue=$('#ice-cue'),hearts=$('#streak'),projected=V()
const SLIDE=.55
function clearDuo(){
 balance.reset();combo.reset();balloon.clear()
 cue.hidden=hearts.hidden=true
 hearts.dataset.hits='0'
 canvas.dataset.balloon='false'
 for(const a of sparkles){a.parent.remove(a.sp);a.sp.material.dispose()}
 sparkles.length=0
 for(const ripple of U.ripples.value)ripple.w=0
}
floeFrame.sunDir.value.copy(U.sunDir.value)

// Buoyant iceberg spring driven by BOTH seals' combined weights & Sumo impacts!
const floePhys={heave:0,heaveV:0,tx:0,txV:0,tz:0,tzV:0,shake:0}
function bumpFloe(localX,localZ,force,allAround=false){
 floePhys.heaveV-=force*1.25
 floePhys.txV+=localZ*force*.052
 floePhys.tzV-=localX*force*.052
 floePhys.shake=min(1,floePhys.shake+force*.48)
 U.pulseShore(localX,localZ,clamp(force*1.18,.28,1.75),allAround)
 splash(localX,localZ,force,allAround)
}

let aspect=1,showcase=1,wideShot=0
const baseFocus=V(0,-.25,-.45),camOffset=V(0,13.6,19.4),camPosSmooth=V(0,14,19.4),camLookSmooth=V(0,-.25,-.45)

function menuZoom(){return clamp(.044+(aspect-1.22)*.32,.044,.165)}
function resize(){
 aspect=innerWidth/innerHeight
 const dpr=min(devicePixelRatio,2,Math.sqrt(3686400/(innerWidth*innerHeight)))
 gl.setPixelRatio(dpr)
 gl.setSize(innerWidth,innerHeight,false)
 post.resize(innerWidth*dpr,innerHeight*dpr)

 // Keep full circular iceberg arena comfortably visible across all aspect ratios!

 cam.fov=2*Math.atan(Math.max(.272,.31/aspect))*180/PI
 cam.aspect=aspect
 cam.updateProjectionMatrix()

 // Keep the iceberg genuinely circular (no flattened oval squashing!)
 U.floe.scale.set(1.0,1.0,1.0)
 U.scale.value.set(1.0,1.0)

 baseFocus.set(0,0,.02)
 camOffset.set(0,13.4,19.0)
}
onresize=resize;resize()
camPosSmooth.copy(baseFocus).add(camOffset)
camLookSmooth.copy(baseFocus)

// =========================================================================
// PARTICLES (Stars, Hearts, Snow Puffs on Floe, & Big Ocean Water Splashes)
// =========================================================================
const sparkles=[]
function stamp(kind){
 const c=document.createElement('canvas');c.width=c.height=96
 const a=c.getContext('2d');a.translate(48,48)
 if(kind==='drop'){
  const g=a.createRadialGradient(-8,-10,4,0,0,34)
  g.addColorStop(0,'rgba(255,255,255,0.96)')
  g.addColorStop(.55,'rgba(195,244,255,0.78)')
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
  let rad=kind==='puff'?.85:.08
  sp.position.copy(pos);sp.position.x+=rad*cos(a);sp.position.z+=rad*sin(a)
  let vel=V(cos(a)*force,1.1+2.1*rnd(),sin(a)*force)
  if(kind==='puff')vel.y*=.55
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:kind==='puff'?.45:.78,size:(.22+rnd()*.20)*(kind==='puff'?.65:1),kind,parent})
  parent.add(sp)
 }
}

function dust(fighter,n,strength,kind='ground'){
 const {cx,cz,width,depth}=fighter.body
 for(let i=0;i<n;i++){
  const theta=(i+Math.random())/n*2*PI
  const c=cos(theta),s=sin(theta)
  const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.puff,transparent:true,depthWrite:false}))
  const amp=(.48+.78*Math.random())*strength
  sp.position.set(fighter.x+cx+1.05*width*c,.025,fighter.z+cz+1.05*depth*s)
  const vel=V(c*amp,.58+.92*amp,s*amp)
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:.25+.16*amp,size:.08+.12*Math.random()*strength,kind,parent:U.floeRig})
  U.floeRig.add(sp)
 }
}

function splash(localX,localZ,force,allAround=false){
 const count=Math.min(28,Math.floor(7+force*15))
 const baseA=atan2(localZ,localX)
 for(let i=0;i<count;i++){
  const a=allAround?(i+rnd())/count*2*PI:baseA+(rnd()-.5)*1.4
  const r=floeRadius(a)
  const wx=cos(a)*r,wz=sin(a)*r
  const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.drop,transparent:true,depthWrite:false}))
  sp.position.set(wx*(1.01+rnd()*.04),WATER_Y+.06,wz*(1.01+rnd()*.04))
  const outSpeed=(.85+rnd()*1.75)*clamp(force,.35,1.5)
  const vel=V(cos(a)*outSpeed,(1.6+rnd()*2.2)*clamp(force,.35,1.4),sin(a)*outSpeed)
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:.48+.30*rnd(),size:.16+.24*rnd()*clamp(force,.4,1.35),kind:'splash',parent:scene})
  scene.add(sp)
 }
}

// Huge splash plume when a chubby seal plunges into the ocean!
function bigPlungeSplash(wx,wz){
 U.emitRipple(wx,wz,2.0)
 U.emitRipple(wx+.4,wz-.3,1.4)
 for(let i=0;i<46;i++){
  const a=(i+rnd())/46*2*PI
  const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.drop,transparent:true,depthWrite:false}))
  sp.position.set(wx+cos(a)*.55,WATER_Y+.12,wz+sin(a)*.55)
  const vel=V(cos(a)*(1.2+rnd()*2.8),2.6+rnd()*3.6,sin(a)*(1.2+rnd()*2.8))
  sp.renderOrder=11
  sparkles.push({sp,vel,age:0,d:.62+.38*rnd(),size:.26+.34*rnd(),kind:'splash',parent:scene})
  scene.add(sp)
 }
}

// =========================================================================
// DUAL SPOTTED-SEAL FIGHTER CLASS
// =========================================================================
class SealFighter {
 constructor(index,cfg){
  this.index=index
  this.name=cfg.name
  this.startX=cfg.startX
  this.startFace=cfg.startFace
  const built=createSeal(cfg.coat)
  this.M=built.model
  this.U=built.uniforms
  this.group=new T.Group()
  this.group.add(this.M.seal)
  U.floeRig.add(this.group)
  this.body=new Motion(this.M.body.geometry)
  this.resetRound()
 }

 resetRound(){
  this.x=this.startX;this.z=0
  this.vx=0;this.vz=0
  this.face=this.startFace
  this.holding=false;this.q=0
  this.lean=0;this.lv=0;this.step=0
  this.hitFlash=9;this.dentMax=0;this.kissed=0
  this.act='';this.elapsed=0;this.beat=-1
  this.blink=1.8+rnd()*3.2
  this.power=0;this.flash=0;this.denied=0;this.trail=0;this.buffer=0
  this.rollingActive=false
  this.stun=0
  this.out=false;this.slam=0
  this.gazeX=0;this.gazeY=0
  this.body.reset(this.startFace)
 }

 startJump(){
  if(this.out||this.holding||this.buffer>0||!this.body.available||this.stun>0)return
  this.holding=true;this.q=0;this.act=''
  this.body.impulse(1.65)
  sfx.wind(this.pan)
 }

 releaseJump(){
  if(!this.holding)return
  this.holding=false
  this.body.leap(clamp(this.q))
  this.q=0
 }

 gain(amount){
  if(this.out||this.power>=MAX_POWER||phase!=='fight')return
  this.power=min(MAX_POWER,this.power+amount)
  if(amount>1)this.flash=.24
  if(this.power===MAX_POWER){
   this.denied=0
   pop('star',7,V(this.x,1.65,this.z),1.58)
   sfx.full(this.pan)
  }
 }

 startRoll(){
  if(this.out||this.body.busy)return
  if(this.power<MAX_POWER){
   if(!this.denied)sfx.empty(this.pan)
   this.denied=.52
   return
  }
  if(this.holding)return
  if(this.stun>0||!this.body.available){this.buffer=.32;return}
  this.buffer=0
  this.act=''
  this.power=0;this.trail=0;this.flash=0
  pop('star',9,V(this.x,1.25,this.z),2.3)
  sfx.burst(this.pan)
  this.body.beginRoll(this.x,this.z,this.face)
  sfx.roll(this.pan)
  bumpFloe(this.x,this.z,.22,false)
 }

 emote(kind){
  if(this.out||this.body.busy||this.holding)return
  this.act=kind;this.elapsed=0;this.beat=-1
 }

 get pan(){return clamp(this.x/5.2,-.75,.75)}

 takeImpact(nx,nz,knockSpeed,hitStrength,received=1){
  this.gain(gainForHit(knockSpeed,hitStrength)*received)
  this.vx+=nx*knockSpeed
  this.vz+=nz*knockSpeed
  if(this.holding){this.holding=false;this.q=0}
  if(this.body.busy)this.body.cancelRoll()
  this.stun=max(this.stun,.14+.16*hitStrength)
  this.body.impulse(1.8+1.6*hitStrength)
  this.body.wiggle((nx*cos(this.face)-nz*sin(this.face))*5.2)
  this.lv=-nx*3.6
  // Dent body locally on the side facing the opponent's belly!
  const localHit=V(-nx,0.82,-nz).applyQuaternion(this.group.quaternion.clone().invert()).normalize()
  this.U.dent.value.set(localHit.x*1.15,.85,localHit.z*1.05,0)
  this.dentMax=.18+.16*hitStrength
  this.hitFlash=0
 }

 plunge(){
  this.out=true
  this.holding=false;this.q=0;this.act='';this.buffer=0
  this.body.cancelRoll()
  this.body.falling=true
  const dist=hypot(this.x,this.z)
  const nx=this.x/dist,nz=this.z/dist
  const speed=phase==='tipping'?1.48:max(1.4,this.vx*nx+this.vz*nz)
  const drift=phase==='tipping'?.11:.35
  this.vx=nx*speed+this.vx*drift
  this.vz=nz*speed+this.vz*drift
 }

 tick(dt,input,opponent,canAct){
  this.kissed=max(0,this.kissed-dt)
  this.hitFlash+=dt
  this.flash=max(0,this.flash-dt)
  this.denied=max(0,this.denied-dt)
  if(canAct&&!this.body.busy)this.gain(dt*2.6)
  this.stun=max(0,this.stun-dt)
  if(canAct&&this.buffer>0){
   this.buffer-=dt
   if(this.stun===0&&this.body.available)this.startRoll()
  }
  this.blink-=dt;if(this.blink<-.17)this.blink=2.4+rnd()*3.6

  const ix=canAct&&!this.out&&this.stun<=0?input.x:0
  const iz=canAct&&!this.out&&this.stun<=0?input.z:0
  const mag=hypot(ix,iz),ax=ix/max(1,mag),az=iz/max(1,mag)
  const ground=!this.out&&this.body.gap<.045&&!this.body.inFlight

  this.rollingActive=false

  if(this.out){
   // Drifting & flailing clumsily in the cold ocean water!
   this.vx*=exp(-dt*2.4);this.vz*=exp(-dt*2.4)
   this.x+=dt*this.vx;this.z+=dt*this.vz
  }else if(phase==='tipping'){
   const t=clamp(1-phaseTimer/SLIDE)
   const r=mix(this.slideFrom,this.slideTo,t*t)
   this.vx=this.slideX*2*t*(this.slideTo-this.slideFrom)/SLIDE
   this.vz=this.slideZ*2*t*(this.slideTo-this.slideFrom)/SLIDE
   this.x=this.slideX*r;this.z=this.slideZ*r
   this.lv=sin(t*14)*1.8
   if(phaseTimer<=0)this.plunge()
  }else if(this.body.busy){
   const f=this.body.advanceRoll(dt)
   this.rollingActive=f.active
   this.trail-=dt
   if(f.active&&this.trail<=0){
    this.trail=.075
    dust(this,3,1.08)
    pop('star',1,V(this.x-sin(this.face),.7,this.z-cos(this.face)),.6)
   }
   // Blend committed clumsy barrel-roll velocity smoothly with external knockback momentum!
   const rollBlend=1-exp(-dt*9.5)
   this.vx+=(f.vx-this.vx)*rollBlend
   this.vz+=(f.vz-this.vz)*rollBlend
   this.x+=dt*this.vx;this.z+=dt*this.vz
   this.lean=this.lv=0
   if(f.event){
    sfx.tumble(f.event,this.pan)
    if(f.event==='belly'){
     dust(this,10,1.15)
     bumpFloe(this.x,this.z,.52,true)
    }else if(f.event!=='push'){
     dust(this,4,.62)
     bumpFloe(this.x,this.z,.20,false)
    }
   }
  }else{
   // Deliberately weighty, clumsy seal turning & waddling (no snappy arcade zig-zags!)
   if(phase==='matchEnd'&&!this.out){
    this.face+=atan2(-sin(this.face),cos(this.face))*(1-exp(-dt*5.8))
   }else if(phase==='title'){
    this.face=(this.index===0?1:-1)*(.36+.09*sin(simTime*1.2))
   }else if(mag>.08){
    const delta=atan2(ax,az)-this.face
    this.face+=atan2(sin(delta),cos(delta))*(1-exp(-dt*(this.holding?3.2:5.8)))
   }else if(!canAct&&opponent&&!opponent.out){
    // Face rival during intro countdown!
    const delta=atan2(opponent.x-this.x,opponent.z-this.z)-this.face
    this.face+=atan2(sin(delta),cos(delta))*(1-exp(-dt*6.5))
   }

   const rNow=hypot(this.x,this.z)
   const edgeR=floeRadius(atan2(this.z,this.x))
   // Slippery glacial rim near cliff edge (tension rises as you approach the drop-off!)
   const rimSlip=smoothstep(edgeR-1.05,edgeR-.1,rNow)
   const maxSpeed=this.holding?.24:2.62
   const grip=!ground?.45:this.stun>0?1.78:mix(mag>.08?4.4:2.35,1.25,rimSlip)
   const traction=ground?clamp(1+.75*(this.body.press-.08),.84,1.24):1
   this.vx+=(ax*maxSpeed-this.vx)*(1-exp(-dt*grip*traction))
   this.vz+=(az*maxSpeed-this.vz)*(1-exp(-dt*grip*traction))

   if(ground&&canAct&&balance.load>0){
    const pull=balance.load**2*dt
    this.vx+=balance.x*pull
    this.vz+=balance.z*pull
   }
   // Slight outward slope slide when hanging right on the rounded snow cornice!
   if(ground&&rNow>edgeR-.42&&rNow>.01){
    const outPush=(rNow-(edgeR-.42))*4.2
    this.vx+=(this.x/rNow)*outPush*dt
    this.vz+=(this.z/rNow)*outPush*dt
   }
   this.x+=dt*this.vx;this.z+=dt*this.vz
  }

  if(canAct&&!this.out&&hypot(this.x,this.z)>floeRadius(atan2(this.z,this.x))+.10)this.plunge()

  if(this.holding){
   const prevQ=this.q
   this.q=min(1.12,this.q+dt*.92)
   if(this.q<1.04&&Math.floor(this.q*5)!==Math.floor(prevQ*5))sfx.chargeTick(Math.floor(this.q*5),this.pan)
  }

  this.elapsed+=dt
  if(this.act){
   const n=Math.floor(this.elapsed/.31)
   if(n>=4){this.act=''}else if(n!==this.beat&&this.elapsed%.31>.123){
    this.beat=n;this.body.impulse(this.act==='pat'?1.75:.65)
    if(this.act==='pat')sfx.pat(n,this.pan)
    else{sfx.clap(n,this.pan);pop('star',2,V(this.x+sin(this.face)*1.25,.92,this.z+cos(this.face)*1.25),1.1,U.floeRig)}
   }
  }

  const lastStep=Math.floor(this.step/PI)
  const speed=hypot(this.vx,this.vz)
  if(ground&&!this.body.busy)this.step+=speed*dt*4.8
  if(ground&&!this.body.busy&&Math.floor(this.step/PI)!==lastStep&&speed>.4){
   sfx.step(clamp(speed/2.6),lastStep,this.pan)
   this.body.impulse(.55*clamp(speed/2.6))
  }

  this.lv+=((-.032*(this.vx*cos(this.face)-this.vz*sin(this.face))-this.lean)*92-this.lv*8.5)*dt
  this.lean+=this.lv*dt
  if(this.body.busy)this.lean=this.lv=0

  const ev=this.body.stepPose(dt,{
   time:simTime,face:this.face,vx:this.vx,vz:this.vz,step:this.step,
   lean:this.lean,holding:this.holding,charge:this.body.pending?this.body.jump:clamp(this.q),bank:0
  })

  if(ev.splashNow){
   this.body.splashed=true
   const wp=this.group.getWorldPosition(V())
   bigPlungeSplash(wp.x,wp.z)
   sfx.splash(this.pan)
  }
  if(ev.takeoff){
   const j=this.body.jump
   // Clumsy forward-lunge hop proportional to charge
   this.vx+=sin(this.face)*(.85+3.55*j)
   this.vz+=cos(this.face)*(.85+3.55*j)
   sfx.leap(j,this.pan);dust(this,7,.85+j*.35)
   bumpFloe(this.x,this.z,.28+.44*j,j>.4)
  }
  if(ev.hit){
   const force=ev.hit
   const jPower=this.body.jump
   sfx.land(force,this.pan)
   dust(this,6+Math.floor(11*force),.65+1.1*force)
   this.vx*=1-.25*force;this.vz*=1-.25*force
   bumpFloe(this.x,this.z,.42+.95*force,true)

   // Charged Sumo belly-slam shockwave pushes nearby grounded rival outward!
   if(jPower>.16&&!this.out)this.slam=jPower
  }
 }

 draw(dt,opponent){
  const {press,drip,lagX,lagZ,angle,gather,landing,gap,scale}=this.body
  const speed=clamp(hypot(this.vx,this.vz)/2.6),hop=clamp(gap*2.8)
  const effort=this.body.pending?this.body.jump:clamp(this.q)

  this.U.wob.value=clamp(.36*drip+.012*sin(this.step)*speed+.008*sin(simTime*2.6+this.index*1.5),-.065,.065)
  this.U.jiggle.value.set(this.body.jiggle[0],this.body.jiggle[1],this.body.jiggle[2],this.body.jiggle[3])

  this.group.position.set(this.x+sin(simTime*55)*effort*.014,this.body.h,this.z)
  this.group.quaternion.copy(this.body.rot)
  this.M.seal.scale.copy(scale)
  this.M.seal.position.y=-1.004*scale.y

  // Disable ground squash once falling off the iceberg cliff (push virtual floor far underground!)
  const F=this.U.floorShape
  F.centre.value.copy(this.group.position)
  F.touch.value.set(this.body.cx,this.body.cz)
  F.strain.value.set(
   this.out?-20.0:gap,
   this.out?0:this.body.squeeze,
   this.out?1:this.body.horizontal,
   this.out?0:clamp(.375*press+.165*drip,-.02,.165)
  )
  F.drift.value.set(lagX,lagZ)

  // Eyes naturally lock onto the rival seal!
  let tGX=0,tGY=0
  if(opponent&&!this.out){
   const toOpp=V(opponent.x-this.x,opponent.body.h-this.body.h,opponent.z-this.z)
    .applyQuaternion(this.group.quaternion.clone().invert()).normalize()
   tGX=clamp(toOpp.x*.85,-.72,.72)
   tGY=clamp(toOpp.y*.5,-.45,.5)
  }
  this.gazeX+=(tGX-this.gazeX)*(1-exp(-dt*8))
  this.gazeY+=(tGY-this.gazeY)*(1-exp(-dt*8))

  this.M.nose.scale.set(1+.035*sin(simTime*3.2+this.index),1+.045*cos(simTime*6.4)*.5*(sin(simTime*1.3+this.index)>.6?1:0),1)

  let p=clamp(this.elapsed*10)*clamp((1.24-this.elapsed)*9),tap=this.act==='pat'?p:0,clap=this.act==='clap'?p:0
  let flap=.5-.5*cos(this.elapsed*PI*2/.31)

  const flick=clamp(-cos(angle))*gather
  this.M.tailRoot.position.z=-1.05+.10*gather
  this.M.tailRoot.rotation.x=.10+.06*sin(simTime*2.6+this.index)+.28*hop+.14*effort+.48*gather-.42*flick+.26*drip+(this.out?.35*sin(simTime*14):0)
  this.M.tailNub.rotation.x=.30+.18*sin(simTime*4.5)+.28*hop+.25*clap

  for(let s of [-1,1]){
   let fin=this.M['fin'+s]
   // GROUND-HUGGING FORE-FLIPPERS: rest low against the snow (endY ~ 0.11), paddling forward clumsily on waddle!
   const sail=clamp(.8+this.body.v*.06,.5,1.05)
   let reach=(hop*sail+.52*speed*(.5+.5*sin(this.step*s))*(1-hop))*(1-gather)
   const panic=this.out||phase==='tipping'?.45*sin(simTime*18+s*2.2):0
   const flapLag=hop*(.14*sin(simTime*14+s*.38)+.09*clamp(this.body.v/3))+panic
   const push=clamp(press*3.4+effort*.55)
   const arc=clamp(reach),snap=clamp(1.46*flap*flap)

   let endX=1.14+arc*.38+.025*sin(simTime*2.5)-.10*effort+.12*max(0,push-.32)
   let endY=.11+.54*hop+.18*speed*(.5+.5*sin(this.step*s))*(1-hop)+flapLag-.12*drip-.06*effort-.05*max(0,push-.32)+.012*sin(simTime*2.6)
   let endZ=.94+.22*arc*(1-hop)-.18*hop+.28*drip+.08*effort
   endX+=tap*(.54-.22*flap-endX)+clap*(.64-.62*snap-endX)
   endY+=tap*(.42+.04*flap-endY)+clap*(.58+.18*flap-endY)
   endZ+=tap*(1.44-.24*snap-endZ)+clap*(1.36-.09*snap-endZ)
   const tuck=clamp(gather*(1.08+.20*s*cos(angle-.41)))
   endX+=tuck*(.40+.10*sin(angle*2.1+s)-endX)
   endY+=tuck*(.38+.18*s*cos(angle)-endY)
   endZ+=tuck*(1.24+.11*sin(angle+s)-endZ)
   poseFin(fin,s,endX,endY,endZ)
   U.pads.value[this.index*2+(s+1)/2].set(s*endX,endY,endZ)
   if(s>0){
    this.U.finEnd.value.set(endX,endY,endZ)
    this.U.finMid.value.copy(fin.position).lerp(this.U.finEnd.value,.56)
    this.U.finMid.value.add(V(0,0,.09).applyQuaternion(fin.quaternion))
   }

   const tailFan=this.M['tail'+s]
   const flutter=.065*sin(simTime*5.2+s*1.3)*(.35+speed+hop*1.4+clap*1.2+(this.out?2.5:0))
   tailFan.scale.z=1-.30*gather+.16*flick
   tailFan.rotation.y=-s*(.14+.14*hop+.18*flick+.08*clap)+flutter*.5
   tailFan.rotation.x=.14+.14*sin(simTime*3.2+s)*(.3+speed)+.24*hop+.22*gather-.28*flick+flutter
   tailFan.rotation.z=s*(.06+.08*hop)

   let close=this.blink<0?sin(-this.blink/.17*PI):0
   let sleepy=max(close,clamp(this.kissed*5),clamp((effort-.19)*3),clamp(1-this.hitFlash*4.2),landing*1.34,tap*.86,gather,this.body.busy?.94*clamp((this.body.trick.t-.068)*17)*clamp((1.027-this.body.trick.t)*24):0)
   let eye=this.M['eye'+s]
   this.M['lid'+s].visible=sleepy>.68&&!this.out
   eye.scale.y=(1-.913*sleepy)*(1+.125*(1-gather))
   eye.rotation.z=s*(-.34*clamp(this.q)+.22*tap)
   const gaze=this.M['gaze'+s]
   if(gaze){
    gaze.position.set(this.gazeX*.024,this.gazeY*.022,0)
    for(let child of gaze.children)child.visible=sleepy<.62
   }
  }

  this.M.mouth.visible=this.M.tongue.visible=this.out||phase==='tipping'||gap>.08||clap>.35||(this.hitFlash<.42&&!this.kissed)||(gather>.43&&cos(angle)<-.47)
  for(let s of [-1,1])this.M['smile'+s].visible=!this.M.mouth.visible
  this.U.dent.value.w=this.dentMax*exp(-this.hitFlash*6.2)*sin(this.hitFlash*20)*1.72
  this.U.blushPower.value=max(clamp(this.q),clamp(1-this.hitFlash*.9),clamp(this.kissed*3.6))
 }
}

// Instantiate the two adorable rival spotted seals!
// P1: Snowy cream harbor seal with cool slate-grey dappled spots (left)
// P2: Warm oat-latte spotted seal with rich cocoa-caramel spots (right)
const p1=new SealFighter(0,{
 name:'雪斑 P1',startX:-2.15,startFace:PI/2,
 coat:{
  coatTint:new T.Color(.88,.97,1.09),
  shadowTint:new T.Color(0.22,0.28,0.46),
  spotCol:new T.Color(0.085,0.18,0.32),
  spotStrength:1.08,spotSeed:2.1,furScale:1.0
 }
})
const p2=new SealFighter(1,{
 name:'焦糖斑 P2',startX:2.15,startFace:-PI/2,
 coat:{
  coatTint:new T.Color(1.07,0.525,0.242),
  shadowTint:new T.Color(0.32,0.24,0.34),
  spotCol:new T.Color(0.24,0.081,0.028),
  spotStrength:1.15,spotSeed:14.7,furScale:1.0
 }
})
const fighters=[p1,p2]

// Two tapering arcs tumble with the active roll, keeping the face unobscured.
for(const f of fighters){
 const swirl=new T.Group()
 U.floeRig.add(swirl)
 for(let i=0;i<2;i++){
  const points=[]
  for(let j=0;j<=32;j++){
   const a=j/32*PI*1.18+i*PI
   points.push(V((i-.5)*1.18,cos(a)*1.23,sin(a)*1.27))
  }
  const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.061,6,false)
  const pos=geo.attributes.position
  for(let k=0;k<pos.count;k++){
   const j=Math.floor(k/7)
   const q=V().fromBufferAttribute(pos,k).lerp(points[j],1-Math.sin(PI*j/32)**.68)
   pos.setXYZ(k,q.x,q.y,q.z)
  }
  const mat=new T.MeshBasicMaterial({color:new T.Color(3.6,1.65,.19),transparent:true,depthWrite:false})
  swirl.add(new T.Mesh(geo,mat))
 }
 f.swirl=swirl
}

// =========================================================================
// MATCH STATE, SCOREBOARD (BO5 — FIRST TO 3 WINS) & CLUMSY AI OPPONENT
// =========================================================================
const WIN_ROUNDS=3
let mode='2p' // '2p' (same keyboard) or 'ai' (1P vs Clumsy CPU)
let phase='title' // 'title' | 'intro' | 'fight' | 'roundEnd' | 'matchEnd'
let phaseTimer=0,simTime=0,hitstop=0,shoreRippleTimer=0,bumpCooldown=0
const scores=[0,0]
let slow=0,roundNo=0,champion=null
const controls=[1,2].map(i=>$('#meter'+i))
const aiState={chargeGoal:0,decisionTimer:0,dodge:0,side:1,read:false}
const keys=new Set()
const pendingSlams=[]

const uiTitle=$('#title-screen'),uiBanner=$('#banner'),uiEnd=$('#end-screen')
const uiEndTitle=$('#end-title'),uiEndSub=$('#end-sub')
const p1Dots=document.querySelectorAll('#p1-dots i'),p2Dots=document.querySelectorAll('#p2-dots i')
const p1Bar=$('#p1-charge b'),p2Bar=$('#p2-charge b')

function syncScoreUI(){
 p1Dots.forEach((el,i)=>el.classList.toggle('win',i<scores[0]))
 p2Dots.forEach((el,i)=>el.classList.toggle('win',i<scores[1]))
 $('#p2-tag').textContent=mode==='ai'?'焦糖斑 · AI':'焦糖斑 · 2P'
 $('#p2-hint').hidden=mode==='ai'
 $('#meter2 kbd').textContent=mode==='ai'?'AI':'L'
 $('#round').textContent='第 '+roundNo+' 局'
}

function showBanner(text,sub=''){
 uiBanner.innerHTML=`<strong>${text}</strong>${sub?`<span>${sub}</span>`:''}`
 uiBanner.classList.add('show')
}
function hideBanner(){uiBanner.classList.remove('show')}

function startRound(){
 clearDuo()
 p1.resetRound();p2.resetRound()
 roundNo++;champion=null;syncScoreUI()
 Object.assign(aiState,{decisionTimer:.3+rnd()*.4,dodge:0,read:false,chargeGoal:0,side:rnd()<.5?-1:1})
 bumpCooldown=hitstop=slow=0
 pendingSlams.length=0
 U.shocks.value.forEach(q=>q.w=0)
 floePhys.heave=floePhys.heaveV=floePhys.tx=floePhys.txV=floePhys.tz=floePhys.tzV=floePhys.shake=0
 phase='intro';phaseTimer=1.25
 p1.emote('pat');p2.emote('pat')
 showBanner(`第 ${roundNo} 局`,roundNo===1?'挤出冰缘 · 先赢三局':'各就各位！')
 sfx.gong()
}

function startMatch(){
 sfx.unlock()
 roundNo=0;keys.clear()
 document.body.classList.remove('menu','over','clean')
 $('#photo').setAttribute('aria-pressed','false')
 scores[0]=scores[1]=0
 syncScoreUI()
 uiTitle.classList.add('hide')
 uiEnd.classList.add('hide')
 startRound()
 canvas.focus()
}

function settleRound(){
 if((phase!=='fight'&&phase!=='tipping')||(!p1.out&&!p2.out))return
 combo.reset()
 slow=.43
 if(p1.out&&p2.out){
  phase='roundEnd';phaseTimer=2.16
  showBanner('双双落水！','平局 · 重新开打')
  roundNo--
  return
 }
 const winner=p1.out?p2:p1
 scores[winner.index]++
 syncScoreUI()
 winner.body.cancelRoll()
 winner.holding=false;winner.q=0;winner.buffer=0
 winner.vx=winner.vz=0
 winner.emote('clap')
 pop('heart',8,V(winner.x,1.5,winner.z),1.3,U.floeRig)
 sfx.victory()
 const final=scores[winner.index]>=WIN_ROUNDS
 phase=final?'matchEnd':'roundEnd'
 phaseTimer=final?1.82:1.98
 showBanner(winner.name.split(' ')[0]+(final?'夺冠！':'得分！'),scores.join('  :  '))
}

function choose(m){
 mode=m
 $('#mode-2p').classList.toggle('active',mode==='2p')
 $('#mode-ai').classList.toggle('active',mode==='ai')
}
for(const m of ['2p','ai']){
 const b=$('#mode-'+m)
 b.onfocus=()=>choose(m)
 b.onclick=()=>{choose(m);startMatch()}
}
$('#rematch-btn').onclick=startMatch
function home(){
 clearDuo()
 keys.clear();phase='title'
 p1.resetRound();p2.resetRound()
 champion=null;slow=hitstop=0;canvas.focus()
 document.body.classList.add('menu')
 document.body.classList.remove('clean','over')
 $('#photo').setAttribute('aria-pressed','false')
 uiTitle.classList.remove('hide');uiEnd.classList.add('hide')
 hideBanner()
}
$('#home').onclick=home
$('#end-mode').onclick=home
$('#audio').onclick=()=>{
 const on=sfx.toggle()
 $('#audio').setAttribute('aria-pressed',on)
 $('#wave').setAttribute('d',on?'M16 8q3.6 4 0 8M19 5q6 7 0 14':'M16 9l6 6m-6 0 6-6')
 canvas.focus()
}
$('#help').onclick=()=>{
 keys.clear()
 $('dialog').showModal()
}
$('dialog').onclick=e=>{if(e.target===$('dialog')||e.target.closest('button'))$('dialog').close()}
$('dialog').onclose=()=>canvas.focus()
$('#photo').onclick=()=>{
 const clean=document.body.classList.toggle('clean')
 $('#photo').setAttribute('aria-pressed',clean)
 canvas.focus()
}

const P1_JUMP=new Set(['KeyF'])
const P1_ROLL=new Set(['KeyG'])
const P2_JUMP=new Set(['KeyK','Period','Numpad1'])
const P2_ROLL=new Set(['KeyL','Slash','Numpad2'])
const GAME_KEYS=new Set([
 'KeyW','KeyA','KeyS','KeyD','KeyF','KeyG',
 'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyK','KeyL','Period','Slash','Numpad1','Numpad2','Space','Enter'
])

onkeydown=e=>{
 if($('dialog').open||e.metaKey||e.ctrlKey||e.altKey)return
 if(phase==='title'&&['ArrowLeft','ArrowRight'].includes(e.code)){
  e.preventDefault();canvas.focus();choose(e.code==='ArrowLeft'?'2p':'ai');return
 }
 if(e.code==='Escape'&&!e.repeat&&phase!=='title'){e.preventDefault();$('#help').click();return}
 if(e.code==='KeyH'&&phase!=='title'&&!e.repeat){e.preventDefault();$('#photo').click();return}
 if(!GAME_KEYS.has(e.code))return
 e.preventDefault()
 sfx.unlock()

 // Space or Enter starts/restarts cleanly from Title or Match End
 if((e.code==='Space'||e.code==='Enter')&&!e.repeat){
  if(e.target?.tagName==='BUTTON')return e.target.click()
  if(phase==='title'||(phase==='matchEnd'&&phaseTimer<=0)){startMatch();return}
 }

 const first=!keys.has(e.code)
 keys.add(e.code)
 if(!first||phase!=='fight'||e.repeat)return

 if(P1_JUMP.has(e.code))p1.startJump()
 if(P1_ROLL.has(e.code))p1.startRoll()
 if(mode==='2p'){
  if(P2_JUMP.has(e.code))p2.startJump()
  if(P2_ROLL.has(e.code))p2.startRoll()
 }
}

onkeyup=e=>{
 keys.delete(e.code)
 if(P1_JUMP.has(e.code))p1.releaseJump()
 if(mode==='2p'&&P2_JUMP.has(e.code))p2.releaseJump()
}

onblur=()=>{
 keys.clear()
 for(const f of fighters){
  if(f===p2&&mode==='ai')continue
  f.holding=false;f.q=0;f.buffer=0
 }
 if((phase==='fight'||phase==='tipping')&&!$('dialog').open)$('dialog').showModal()
}

// Read a visible wind-up only once. A committed dodge can be baited.
function getAIInput(dt){
 const idle={x:0,z:0}
 if(phase!=='fight'||p2.out||p1.out)return idle
 const r=hypot(p2.x,p2.z),edge=floeRadius(atan2(p2.z,p2.x))
 const dx=p1.x-p2.x,dz=p1.z-p2.z,d=max(.01,hypot(dx,dz)),nx=dx/d,nz=dz/d
 const ai=aiState
 if(r>edge-1.30){
  if(p2.holding)p2.releaseJump()
  return {x:-p2.x/r,z:-p2.z/r}
 }
 const threat=p1.body.busy||p1.q>.48||p1.body.pending>0
 if(!threat)ai.read=false
 if(threat&&!ai.read&&d<5.25){
  ai.read=true
  if(rnd()<.67){
   ai.dodge=.64+rnd()*.30
   ai.side=(p2.x*nz-p2.z*nx)>0?1:-1
  }
 }
 ai.dodge-=dt
 if(ai.dodge>0&&!p2.holding)return {x:-nz*ai.side,z:nx*ai.side}
 if(p2.holding){
  if(p2.q>=ai.chargeGoal||d>4.6)p2.releaseJump()
 }else if((ai.decisionTimer-=dt)<=0){
  ai.decisionTimer=.29+rnd()*.42
  const aligned=sin(p2.face)*nx+cos(p2.face)*nz>.89
  if(p2.power>=MAX_POWER&&aligned&&d>2.3&&d<5.4&&rnd()<.8)p2.startRoll()
  else if(d<4.1&&aligned&&rnd()<.52){
   ai.chargeGoal=.22+rnd()*.62;p2.startJump()
  }else ai.side=rnd()<.5?-1:1
 }
 const weave=p2.holding||p2.power>=MAX_POWER?0:ai.side*.42*sin(simTime*1.83)
 return {x:nx-nz*weave,z:nz+nx*weave}
}

// Both actors move before attacks resolve, so equal inputs stay symmetric.
function resolveSlams(){
 for(const f of fighters){
  const power=f.slam
  f.slam=0
  if(!power||f.out)continue
  U.emitShock(f.x,f.z,min(1.25,.38+power*.95))
  sfx.shockwave(power,f.pan)
  const target=fighters[1-f.index]
  const dx=target.x-f.x,dz=target.z-f.z,d=hypot(dx,dz),reach=2.75+1.95*power
  if(target.out||target.body.gap>.28||d>=reach||d<.01)continue
  const falloff=pow(1-d/reach,.72)
  pendingSlams.push({f,target,nx:dx/d,nz:dz/d,force:(2.1+3.75*power)*falloff,falloff})
 }
 for(const {f,target,nx,nz,force,falloff} of pendingSlams){
  target.takeImpact(nx,nz,force,falloff)
  f.gain(9);pop('star',5,V(target.x,1.1,target.z),1.5)
  bumpCooldown=.14
 }
 pendingSlams.length=0
}

// DUAL-SEAL SUMO COLLISION PHYSICS (Bouncy Belly Knockback + Roll Ramming!)
// =========================================================================
function kiss(n,x,z){
 p1.kissed=p2.kissed=.39
 const pos=V(x,1.43,z)
 sfx.kiss(n,clamp(x/5,-.7,.7))
 if(n===KISS_GOAL){
  balloon.release(U.floeRig.localToWorld(pos.clone()))
  pop('heart',10,pos,2.18)
  pop('star',6,pos,1.56)
 }else pop('heart',n>2?3:2,pos,.9)
}

function resolveSumoCollision(){
 if(p1.out||p2.out||bumpCooldown>0)return
 // Can hop clean OVER a rolling rival if airborne high enough!
 if(abs(p1.body.h-p2.body.h)>1.12)return
 const dx=p2.x-p1.x,dz=p2.z-p1.z
 const dist=hypot(dx,dz)
 const minDist=2.12
 if(dist>=minDist||dist<.0001)return

 const nx=dx/dist,nz=dz/dist
 const overlap=minDist-dist
 // Separate plump bellies smoothly
 p1.x-=nx*overlap*.52;p1.z-=nz*overlap*.52
 p2.x+=nx*overlap*.52;p2.z+=nz*overlap*.52

 // A committed roll braces through a normal shove during its wind-up.
 if(!p1.rollingActive&&!p2.rollingActive&&fighters.some(f=>f.body.trick?.t<=.20))return
 const rvx=p2.vx-p1.vx,rvz=p2.vz-p1.vz
 const closing=-(rvx*nx+rvz*nz)
 if(closing<=-.4)return

 // Heavy Sumo momentum exchange: rolling seal delivers huge knockback; charging seal is lighter on its feet!
 const kisses=combo.touch(p1,p2,nx,nz)
 const [impulse1,impulse2]=knockback(closing,p1.rollingActive,p2.rollingActive,p1.holding,p2.holding)
 const impactStrength=clamp((closing+(p1.rollingActive||p2.rollingActive?3.0:0))/5.8,.25,1.25)
 const incoming1=max(0,-p2.vx*nx-p2.vz*nz)
 const incoming2=max(0,p1.vx*nx+p1.vz*nz)
 // A moving attacker earns little from recoil. Equal drives earn equal meter.
 const share1=(incoming1+.18)/(incoming1+incoming2+.36)
 p1.takeImpact(-nx,-nz,impulse1,impactStrength,p1.rollingActive?0:.2+.95*share1)
 p2.takeImpact(nx,nz,impulse2,impactStrength,p2.rollingActive?0:.2+.95*(1-share1))

 const mx=(p1.x+p2.x)*.5,mz=(p1.z+p2.z)*.5
 if(kisses)kiss(kisses,mx,mz)
 else pop('star',impactStrength>.6?6:3,V(mx,1.08,mz),1.15+impactStrength*.75,U.floeRig)
 dust(p1,5,.7+impactStrength*.4)
 dust(p2,5,.7+impactStrength*.4)
 bumpFloe(mx,mz,.22+impactStrength*.35,impactStrength>.7)
 if(!kisses)sfx.bump(impactStrength,clamp(mx/5.2,-.75,.75))

 if(p1.rollingActive||p2.rollingActive){
  U.emitShock(mx,mz,1.65)
  pop('star',9,V(mx,1.32,mz),3.35)
  hitstop=.078
 }else if(impactStrength>.58)hitstop=.038
 bumpCooldown=.11
}

// =========================================================================
// MAIN PHYSICS TICK (120Hz substeps)
// =========================================================================
function smoothstep(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}

function updateBalance(dt){
 const {tip,chime}=balance.step(dt,p1,p2)
 if(chime){
  sfx.creak(balance.warning)
  floePhys.shake=max(floePhys.shake,.25+.09*balance.warning)
  for(const f of fighters)U.pulseShore(f.x,f.z,.38+balance.load*.5)
 }
 if(!tip)return
 phase='tipping';phaseTimer=SLIDE
 floePhys.shake=1
 sfx.crack()
 for(const f of fighters){
  f.body.cancelRoll()
  f.holding=false;f.q=f.buffer=f.body.pending=0
  f.slideFrom=hypot(f.x,f.z)
  f.slideTo=floeRadius(atan2(f.z,f.x))+.38
  f.slideX=f.x/f.slideFrom;f.slideZ=f.z/f.slideFrom
  f.body.impulse(1.6);dust(f,14,1.24)
 }
}

function tick(dt){
 simTime+=dt
 bumpCooldown=max(0,bumpCooldown-dt)

 if(phase==='intro'){
  phaseTimer-=dt
  if(phaseTimer<=0){
   phase='fight';phaseTimer=.50
   showBanner('推！');sfx.gong()
  }
 }else if(phase==='fight'&&phaseTimer>0){
  phaseTimer-=dt
  if(phaseTimer<=0)hideBanner()
 }else if(phase==='tipping'){
  phaseTimer-=dt
 }else if(phase==='roundEnd'){
  phaseTimer-=dt
  if(phaseTimer<=0)startRound()
 }else if(phase==='matchEnd'){
  phaseTimer-=dt
  if(phaseTimer<=0&&uiEnd.classList.contains('hide')){
   hideBanner()
   const w=scores[0]>=WIN_ROUNDS?p1:p2
   champion=w
   w.emote('clap')
   pop('star',14,V(w.x,1.7,w.z),2.32)
   uiEndTitle.textContent=w.name.split(' ')[0]+'夺冠！'
   document.body.classList.add('over')
   uiEndSub.textContent=`最终比分 ${scores[0]} : ${scores[1]} · 冰上大横纲`
   uiEnd.classList.remove('hide')
  }
 }

 const canAct=phase==='fight'
 const in1={
  x:+(keys.has('KeyD'))-+(keys.has('KeyA')),
  z:+(keys.has('KeyS'))-+(keys.has('KeyW'))
 }
 const in2=mode==='2p'?{
  x:+(keys.has('ArrowRight'))-+(keys.has('ArrowLeft')),
  z:+(keys.has('ArrowDown'))-+(keys.has('ArrowUp'))
 }:getAIInput(dt)

 p1.tick(dt,in1,p2,canAct)
 p2.tick(dt,in2,p1,canAct)
 settleRound()
 if(phase==='fight'){
  combo.step(dt,hypot(p2.x-p1.x,p2.z-p1.z))
  resolveSlams();resolveSumoCollision()
  updateBalance(dt)
 }else if(phase!=='tipping')balance.reset()

 // --- COMBINED BUOYANT ICEBERG FLOE PHYSICS (Tilts under BOTH chubby seals!) ---
 let wSum=0,momentX=0,momentZ=0
 for(const f of fighters){
  if(!f.out&&!f.body.inFlight){
   wSum+=1
   momentX+=f.z
   momentZ-=f.x
  }
 }
 // Tilt the ice about its centre of buoyancy, then let it kick back
 // as both bodies leave the rim. The rising side clears the sea.
 const risk=balance.load
 const slope=risk**1.6*.18
 const targetHeave=sin(simTime*1.15)*.028-wSum*.022-.116*risk*risk
 const targetTx=momentX*.0105+sin(simTime*.85)*.007+slope*balance.z
 const targetTz=momentZ*.0105+cos(simTime*.76)*.007-slope*balance.x
 floePhys.heaveV+=dt*((targetHeave-floePhys.heave)*24-floePhys.heaveV*3.0)
 floePhys.heave=clamp(floePhys.heave+floePhys.heaveV*dt,-.42,.26)
 floePhys.txV+=dt*((targetTx-floePhys.tx)*(20+56*risk)-floePhys.txV*(2.7+9*risk))
 floePhys.tx=clamp(floePhys.tx+floePhys.txV*dt,-.259,.259)
 floePhys.tzV+=dt*((targetTz-floePhys.tz)*(20+56*risk)-floePhys.tzV*(2.7+9*risk))
 floePhys.tz=clamp(floePhys.tz+floePhys.tzV*dt,-.259,.259)
 floePhys.shake=max(0,floePhys.shake-dt*3.8)
 if(phase==='tipping'&&phaseTimer<SLIDE*.66&&phaseTimer+dt>=SLIDE*.66){
  for(const f of fighters)splash(f.x,f.z,.87)
 }

 // Continuous shoreline wave response as seals skirmish near the edge
 shoreRippleTimer-=dt
 if(shoreRippleTimer<=0){
  let emitted=false
  for(const f of fighters){
   const sp=hypot(f.vx,f.vz),dist=hypot(f.x,f.z)
   if(!f.out&&sp>.6&&dist>2.4&&f.body.gap<.05){
    U.pulseShore(f.x,f.z,clamp(sp*.12,.18,.48),false)
    emitted=true
   }
  }
  if(!emitted){
   const a=simTime*1.25,r=floeRadius(a)
   U.emitRipple(cos(a)*r,sin(a)*r,.20)
   shoreRippleTimer=.62
  }else shoreRippleTimer=.28
 }
}

// =========================================================================
// RENDER FRAME
// =========================================================================
const eyeViewTmp=V(),camGoal=V(),lookGoal=V()
function draw(dt){
 showcase+=((phase==='title'?1:0)-showcase)*(1-exp(-dt*5.6))
 U.cheer=phase==='roundEnd'||phase==='matchEnd'||balloon.active?1:max(floePhys.shake*.9,balance.load)
 U.risk.value=balance.load
 cue.hidden=balance.load<.17||phase!=='fight'||!balance.onRim
 if(!cue.hidden){
  cue.style.setProperty('--danger',balance.load)
  cue.classList.toggle('urgent',balance.warning>=3)
 }
 U.ready.value.set(...fighters.map(f=>+(f.power>=MAX_POWER||f.body.busy)))
 U.floeRig.position.set(0,floePhys.heave,0)
 U.floeRig.rotation.set(floePhys.tx,0,floePhys.tz)
 U.floeRig.updateMatrixWorld(true)
 floeFrame.floeMatrix.value.copy(U.floeRig.matrixWorld)
 floeFrame.floeInvMatrix.value.copy(U.floeRig.matrixWorld).invert()
 U.floeHeave.value=floePhys.heave
 U.floeTilt.value.set(floePhys.tx,floePhys.tz)

 p1.draw(dt,p2)
 p2.draw(dt,p1)

 for(const [i,f] of fighters.entries()){
  f.swirl.visible=f.rollingActive&&!f.out
  if(f.swirl.visible){
   f.swirl.position.set(f.x,f.body.h,f.z)
   f.swirl.rotation.set(f.body.angle*1.68,f.face,0,'YXZ')
  }
  const meter=controls[i],full=f.power>=MAX_POWER
  const value=Math.floor(f.power)
  if(meter.value!==value){
   meter.value=value
   meter.style.setProperty('--power',value+'%')
   meter.classList.toggle('full',full)
   meter.querySelector('em').textContent=full?'翻滚就绪':value+'%'
  }
  meter.classList.toggle('flash',f.flash>0)
  meter.classList.toggle('denied',f.denied>0)
 }
 p1Bar.style.transform='scaleX('+clamp(p1.q)+')'
 p2Bar.style.transform='scaleX('+clamp(p2.q)+')'

 // Update particles
 for(let i=sparkles.length-1;i>=0;i--){
  const a=sparkles[i];a.age+=dt;let l=a.age/a.d
  if(l>=1){a.parent.remove(a.sp);a.sp.material.dispose();sparkles.splice(i,1);continue}
  a.sp.position.addScaledVector(a.vel,dt)
  if(a.kind==='ground'){
   a.vel.y-=8*dt
   if(a.sp.position.y<.015){a.sp.position.y=.015;a.vel.y=abs(a.vel.y)*.23}
  }else if(a.kind==='splash'){
   a.vel.y-=9.6*dt
  }else{
   a.vel.y-=dt*(a.kind==='puff'?3:1.98)
  }
  a.sp.scale.setScalar(a.size*Math.pow(sin(l*PI),.52))
  a.sp.material.opacity=min(1,2.2-l*2.2)
  a.sp.material.rotation=.23*sin(a.age*7)
 }

 // High-angle cinema camera: shows entire circular arena cleanly + subtle impact shake
 const shakeX=floePhys.shake*sin(simTime*48)*.08
 const shakeY=floePhys.shake*cos(simTime*56)*.07
 const midX=(p1.x+p2.x)*.05
 const widen=phase==='tipping'||(phase==='roundEnd'&&p1.out&&p2.out)?1:balance.load
 wideShot+=(widen-wideShot)*(1-exp(-dt*6))
 camGoal.copy(baseFocus).addScaledVector(camOffset,1-menuZoom()*showcase+.119*wideShot)
 camGoal.y-=showcase*1.54
 camGoal.x+=midX+sin(simTime*.38)*.16+shakeX
 camGoal.y+=cos(simTime*.32)*.09+shakeY
 lookGoal.copy(baseFocus)
 lookGoal.y+=showcase*.71-.41*wideShot
 lookGoal.x+=midX*.5
 if(champion){
  lookGoal.set(champion.x,.83,champion.z)
  camGoal.copy(lookGoal).addScaledVector(camOffset,.52)
  camGoal.y-=2.5
 }
 const camLerp=dt>0?1-exp(-dt*(champion?2.65:4.5)):0
 camPosSmooth.lerp(camGoal,camLerp)
 camLookSmooth.lerp(lookGoal,camLerp)
 cam.position.copy(camPosSmooth)
 cam.lookAt(camLookSmooth)
 cam.updateMatrixWorld()

 balloon.update(dt,cam)
 if(canvas.dataset.balloon!==String(balloon.active))canvas.dataset.balloon=String(balloon.active)
 hearts.hidden=!combo.count||phase!=='fight'
 if(!hearts.hidden){
  projected.set((p1.x+p2.x)/2,2.52,(p1.z+p2.z)/2)
  projected.applyMatrix4(U.floeRig.matrixWorld).project(cam)
  hearts.style.left=(projected.x+1)*50+'%'
  hearts.style.top=max(15,(1-projected.y)*50)+'%'
  hearts.style.opacity=clamp(combo.time*3)
  if(+hearts.dataset.hits!==combo.count){
   hearts.dataset.hits=combo.count
   Array.from(hearts.children).forEach((el,i)=>el.classList.toggle('lit',i<combo.count))
  }
 }
 // Eye occlusion + dual-seal shadow uniforms in floe-local space
 U.floeRig.updateMatrixWorld(true)
 const invFloe=floeFrame.floeInvMatrix.value
 for(let idx=0;idx<2;idx++){
  const f=fighters[idx]
  const wq=new T.Quaternion()
  f.group.getWorldQuaternion(wq)
  eyeViewTmp.copy(cam.position).sub(f.group.getWorldPosition(V())).normalize().applyQuaternion(wq.invert())
  for(let s of [-1,1]){
   const eye=f.M['eye'+s]
   const edge=clamp((.412*eyeViewTmp.x*s+.37*eyeViewTmp.y+.835*eyeViewTmp.z-.031)/.42)
   eye.scale.z=.42+.58*edge
   eye.visible=edge>.035&&!f.M['lid'+s].visible
   f.M['lid'+s].visible=f.M['lid'+s].visible&&edge>.16
  }

  const localMat=invFloe.clone().multiply(f.M.seal.matrixWorld)
  U.tails.value[idx].set(0,.30,-1.38).applyMatrix4(localMat)
  for(let j=0;j<2;j++)U.pads.value[idx*2+j].applyMatrix4(localMat)
  U.spots.value[idx].set(f.x,f.body.gap,f.z)
  U.foots.value[idx].set(f.body.cx,f.body.cz,f.body.width*f.body.horizontal,f.body.depth*f.body.horizontal)
  U.pressures.value[idx].set(f.body.skew,clamp(f.body.press*3))
 }
 U.sws.value.set(p1.body.scale.x*p1.body.horizontal,p2.body.scale.x*p2.body.horizontal)
 U.aliveMask.value.set(p1.out?0:1,p2.out?0:1)
 U.charges.value.set(p1.holding?clamp(p1.q):0,p2.holding?clamp(p2.q):0)
 U.updateEnvironment(simTime)

 post.render(scene,cam)
}

syncScoreUI()
camPosSmooth.copy(baseFocus).addScaledVector(camOffset,1-menuZoom())
camPosSmooth.y-=1.54
camLookSmooth.copy(baseFocus);camLookSmooth.y+=.71
p1.face=.36;p2.face=-.36
p1.body.reset(p1.face);p2.body.reset(p2.face)
let then=performance.now()
function frame(now){
 let dt=clamp((now-then)/1000,.0001,.055);then=now
 if(!$('dialog').open&&!document.hidden){
  if(hitstop>0){
   hitstop=max(0,hitstop-dt)
   draw(0)
  }else{
   let n=Math.ceil(dt*120)
   const delta=slow>0?dt*.48:dt
   slow=max(0,slow-dt)
   for(let i=0;i<n;i++)tick(delta/n)
   draw(delta)
  }
 }
 requestAnimationFrame(frame)
}
draw(0);requestAnimationFrame(frame)
