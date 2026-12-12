import {Vector3,Quaternion,Euler,Matrix4} from 'three'
const {abs,min,max,PI,sin,cos,sqrt,atan2,hypot,exp}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const ease=v=>{v=clamp(v);return v*v*(3-2*v)}
const mix=(a,b,t)=>a+(b-a)*t
const turn=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t
const G=19, K=235, MASS_Y=1.004, REST=G/K, TAU=2*PI

// Clumsier, weighty roll phase curve: clear windup curl -> heavy barrel roll -> lumbering settle
const phases=[[0,0,0],[.18,-.035,0],[.28,.045,1.08],[.44,.28,1.25],
 [.60,.51,.72],[.68,.58,.86],[.83,.80,1.42],[.955,1,0.92],[1,1.028,0]]
function revolution(t){
 let i=1;while(i<phases.length-1&&t>phases[i][0])i++
 const [a,p,m]=phases[i-1],[b,q,n]=phases[i],d=b-a,u=clamp((t-a)/d)
 return TAU*(p+(q-p)*ease(u)+d*u*(1-u)*(m*(1-u)-n*u))
}

export class Motion {
 constructor(geometry){
  const P=geometry.attributes.position,points=[]
  const stride=geometry.parameters.widthSegments+1
  for(let j=0;j<=geometry.parameters.heightSegments;j+=2){
   for(let i=0;i<stride-1;i+=3){
    let k=j*stride+i
    points.push(P.getX(k),P.getY(k)-MASS_Y,P.getZ(k))
   }
  }
  this.points=new Float32Array(points);this.vert=new Float32Array(points.length)
  this.rot=new Quaternion();this.axis=new Vector3();this.extra=new Quaternion();this.euler=new Euler()
  this.mat=new Matrix4();this.scale=new Vector3()
  this.jiggle=[0,0,0,0]
  this.reset()
 }
 reset(startFace=.128){
  this.h=.81;this.v=0;this.press=0;this.gap=0;this.pending=this.lagX=this.lagZ=0
  this.lx=this.lz=this.lastVX=this.lastVZ=0
  this.drip=this.dripV=this.recoil=this.recoilV=0
  this.jBase=this.jBaseV=this.jMid=this.jMidV=this.jTop=this.jTopV=this.jWig=this.jWigV=0
  this.jiggle=[0,0,0,0]
  this.trick=null;this.load=0;this.lastImpact=9;this.lastHit=0;this.landing=0
  this.gather=0;this.angle=0;this.axis.set(0,0,1)
  this.jump=0;this.inFlight=false;this.suspension=0;this.spring=0
  this.cx=this.cz=0;this.width=1;this.depth=.84;this.skew=0
  this.falling=false;this.splashed=false
  this.stepPose(0,{time:0,face:startFace,vx:0,vz:0,step:0,lean:0,holding:false,charge:0,bank:0})
 }
 get busy(){return !!this.trick}
 get available(){return !this.busy&&!this.inFlight&&!this.pending&&!this.falling&&this.gap<.057}
 impulse(v){
  this.dripV+=v
  this.jBaseV+=v*2.15
 }
 wiggle(v){this.jWigV+=v}
 leap(power){
  // Slightly heavier clumsy windup before leaving the snow
  this.jump=power;this.pending=.095+.045*(1-power)
  this.impulse(1.35*(1-power*.5))
 }

 // Clumsy directional sumo barrel roll — NO invisible walls! Commits to current facing direction;
 // if aimed carelessly near the cliff, the chubby seal will genuinely tumble into the ocean!
 beginRoll(x,z,face){
  const dirX=sin(face),dirZ=cos(face)
  const dist=3.75
  // Roll axis perpendicular to forward travel direction (rolls forward-ish / slightly oblique barrel tumble)
  this.axis.set(dirZ,0,-dirX).normalize()
  this.trick={
   dirX,dirZ,dist,
   start:face,t:0,duration:1.38,
   prevFrac:0
  }
  this.lagX=this.lagZ=this.lx=this.lz=0;this.lastImpact=9
  this.recoil=this.recoilV=0
  this.impulse(1.45)
 }

 cancelRoll(){
  if(!this.trick)return
  this.trick=null
  this.angle=0;this.gather=0;this.load=0
  this.recoil=.04*TAU;this.recoilV=-.22
 }

 // Advance roll angular travel & emit velocity impulse along roll direction (physics integrates position freely)
 advanceRoll(dt){
  const r=this.trick,prev=r.t
  r.t=min(1,r.t+dt/r.duration)
  const t=r.t,theta=revolution(t)
  this.angle=theta
  const frac=(theta-.06*sin(2*theta))/TAU
  const travel=(frac-r.prevFrac)/max(dt,1e-4)
  r.prevFrac=frac
  const wind=ease(t/.14)*(1-ease((t-.14)/.14))
  const draw=ease((t-.16)/.18)*(1-ease((t-.74)/.24))
  this.gather=draw
  let event=''
  if(prev<.21&&t>=.21)event='push'
  if(prev<.42&&t>=.42)event='shoulder'
  if(prev<.56&&t>=.56)event='back'
  if(prev<.81&&t>=.81)event='side'
  if(prev<.93&&t>=.93)event='belly'
  if(event==='shoulder'||event==='back'||event==='side'){
   this.v-=event==='back'?1.35:.95
   this.impulse(event==='back'?1.12:.76)
  }
  if(event==='belly'){this.v-=2.25;this.impulse(2.35);this.landing=.78}
  this.load=wind*.24
  let speed=travel*r.dist
  if(t===1){
   this.trick=null;this.angle=0;this.gather=0;this.load=0
   this.recoil=.028*TAU;this.recoilV=-.16
   speed=.85
  }
  return {vx:r.dirX*speed,vz:r.dirZ*speed,face:r.start,event,active:t>.20&&t<.92}
 }

 stepPose(dt,s){
  const {time,vx,vz,step,lean,charge,bank}=s
  let face=s.face,hop=clamp(this.gap*2.3),speed=clamp(hypot(vx,vz)/2.8),r=this.trick
  const a=this.angle,tuck=this.gather,air=this.inFlight
  this.lastImpact+=dt
  this.landing=max(0,this.landing-4.8*dt)
  let hit=0,takeoff=false

  // Falling off the iceberg into the Arctic sea!
  if(this.falling){
   const waterLevel=-.56
   const inSea=this.h<waterLevel+.32
   if(inSea){
    // Buoyant bobbing & flailing in the freezing ocean!
    const buoy=(waterLevel+.12-this.h)*26-this.v*3.6
    this.v+=dt*(buoy-4.5)
   }else{
    this.v-=G*dt
   }
   this.h+=dt*this.v
   this.press=0;this.gap=max(0,this.h)
   this.squeeze=0;this.vertical=1;this.horizontal=1
   this.rot.setFromEuler(this.euler.set(
    -.18+sin(time*8.5)*.32,
    face+sin(time*4.2)*.25,
    cos(time*7.2)*.28,'YXZ'
   ))
   this.scale.set(1.02,.86,.93)
   if(dt>0){
    this.jBaseV+=dt*(-195*this.jBase-7.4*this.jBaseV);this.jBase=clamp(this.jBase+this.jBaseV*dt,-1,1)
    this.jMidV+=dt*((this.jBase*.9-this.jMid)*220-7.1*this.jMidV);this.jMid=clamp(this.jMid+this.jMidV*dt,-1,1)
    this.jTopV+=dt*((this.jMid*.85-this.jTop)*245-6.6*this.jTopV);this.jTop=clamp(this.jTop+this.jTopV*dt,-1,1)
   }
   this.jiggle[0]=this.jBase;this.jiggle[1]=this.jMid;this.jiggle[2]=this.jTop;this.jiggle[3]=0
   return {hit:0,takeoff:false,splashNow:!this.splashed&&this.h<waterLevel+.25}
  }

  if(this.pending){
   this.pending=max(0,this.pending-dt)
   if(!this.pending){
    // Heavier, bouncier Sumo jump arc
    this.v=4.35+3.15*this.jump;this.inFlight=true;takeoff=true
    this.dripV=-1.75-.82*this.jump
    this.jBaseV-=4.0+2.8*this.jump
    this.jTopV+=2.3+1.9*this.jump
   }
  }
  const push=this.pending>0
  const target=(.055+.34*charge)*+(s.holding||push)+this.load
  const snap=this.inFlight&&this.v>1
  this.spring+=dt*((target-this.suspension)*(snap?500:265)-this.spring*(snap?27:22))
  this.suspension+=this.spring*dt
  const thump=clamp(this.suspension,0,.39)
  this.dripV+=dt*(-265*this.drip-10.5*this.dripV)
  this.drip=clamp(this.drip+this.dripV*dt,-.14,.18)
  this.recoilV+=dt*(-195*this.recoil-10.4*this.recoilV)
  this.recoil+=this.recoilV*dt

  if(dt>0){
   this.jBaseV+=dt*(-190*this.jBase-7.2*this.jBaseV)
   this.jBase=clamp(this.jBase+this.jBaseV*dt,-1.15,1.15)
   this.jMidV+=dt*((this.jBase*.92-this.jMid)*215-6.9*this.jMidV)
   this.jMid=clamp(this.jMid+this.jMidV*dt,-1.15,1.15)
   this.jTopV+=dt*((this.jMid*.88-this.jTop)*240-6.4*this.jTopV)
   this.jTop=clamp(this.jTop+this.jTopV*dt,-1.15,1.15)
   this.jWigV+=dt*(-160*this.jWig-6.6*this.jWigV)
   this.jWig=clamp(this.jWig+this.jWigV*dt,-1.0,1.0)
  }
  const dampRoll=r?.28:1
  this.jiggle[0]=this.jBase*dampRoll
  this.jiggle[1]=this.jMid*dampRoll
  this.jiggle[2]=this.jTop*dampRoll
  this.jiggle[3]=this.jWig*dampRoll

  const track=(r?.12:1)
  this.lx+=clamp((this.lastVX-vx)*.45*track,-2.8,2.8)
  this.lz+=clamp((this.lastVZ-vz)*.45*track,-2.8,2.8)
  this.lastVX=vx;this.lastVZ=vz
  this.lx+=dt*(-145*this.lagX-12*this.lx)
  this.lz+=dt*(-145*this.lagZ-12*this.lz)
  this.lagX=clamp(this.lagX+dt*this.lx,-.18,.18)
  this.lagZ=clamp(this.lagZ+dt*this.lz,-.18,.18)

  const sway=sin(time*2.6)*.015,bob=sin(step)*speed*(r||air?0:1)
  const stretch=hop*(.112+.108*clamp(abs(this.v)/4.9))
  const height=.858+sway+stretch-thump-.59*this.drip+.036*bob
  const width=1.027*powBound(.858/height,.379)
  this.scale.set(mix(width,.81,tuck),mix(height,.982,tuck),mix(.93*powBound(.858/height,.23),.94,tuck))
  let pitch=-.135-hop*(.038+.030*this.v)+.048*bob-.075*this.landing
  pitch+=tuck*(.42+.18*cos(a*2-.47))
  // Heavier waddling roll when lumbering around on the snow!
  const banking=lean+.085*bob+bank+sin(time*55)*charge*.020
  this.rot.setFromEuler(this.euler.set(pitch,face+.065*bob+.018*sin(time*1.72),banking*(1-tuck),'YXZ'))
  this.rot.premultiply(this.extra.setFromAxisAngle(this.axis,a+this.recoil))
  this.mat.makeRotationFromQuaternion(this.rot).scale(this.scale)

  const m=this.mat.elements,P=this.points,Q=this.vert
  let ground=0
  for(let i=0;i<P.length;i+=3){
   const u=P[i],v=P[i+1],w=P[i+2]
   const h=Q[i+1]=m[1]*u+m[5]*v+m[9]*w
   if(h<ground)ground=h
  }
  let radius=-ground
  if(!dt)this.h=radius-REST
  let surfaceV=dt?clamp((radius-this.radius)/dt,-4,4):0
  this.radius=radius
  const sink=radius-this.h
  if(this.inFlight&&this.v<0&&sink>=-.003){
   this.inFlight=false
   this.lastImpact=0;hit=clamp(-this.v/6.35);this.landing=this.lastHit=hit
   this.impulse(.78+1.85*hit)
  }
  const springK=r?280:K
  const returning=this.lastImpact<.31&&this.v>surfaceV
  const damp=r?16.8:returning?11.5-8.5*this.lastHit:11.18
  let force=max(0,springK*max(sink,0)-damp*(this.v-surfaceV)*ease((sink+.018)/.073))
  if(this.inFlight&&this.v>0)force=0
  this.v+=dt*(force-G)
  this.h+=dt*this.v
  if(!this.inFlight&&(r||this.lastImpact>.62)){
   const hi=radius-(r?.024:.016)
   if(this.h>hi){this.h=hi;this.v=min(surfaceV,this.v)}
  }
  if(this.h<radius-.355){this.h=radius-.355;this.v=max(this.v,0)}
  this.press=max(0,radius-this.h);this.gap=max(0,this.h-radius)
  this.squeeze=clamp((this.press-.028)*.84+max(0,this.drip)*.36,0,.31)
  this.vertical=1-this.squeeze*.53
  this.horizontal=1/sqrt(this.vertical)
  this.footprint(m,ground)
  return {hit,takeoff,splashNow:false}
 }
 footprint(m,floor){
  let P=this.points,Q=this.vert,sx=0,sz=0,xx=0,zz=0,xz=0,total=0
  const threshold=.192+this.press*.78
  for(let i=0;i<P.length;i+=3){
   let k=1-(Q[i+1]-floor)/threshold
   if(k<=0)continue
   const u=P[i],v=P[i+1],w=P[i+2]
   const x=m[0]*u+m[4]*v+m[8]*w,z=m[2]*u+m[6]*v+m[10]*w
   k*=.14+sqrt(max(.001,1-((v+.084)/1.184)**2))
   sx+=x*k;sz+=z*k;xx+=x*x*k;zz+=z*z*k;xz+=x*z*k;total+=k
  }
  const x=sx/total,z=sz/total
  this.cx=x;this.cz=z
  this.width=clamp(sqrt(max(.02,xx/total-x*x))*2.44,.34,1.3)
  this.depth=clamp(sqrt(max(.02,zz/total-z*z))*2.44,.32,1.19)
  this.skew=clamp((xz/total-x*z)*5.95/(this.width*this.depth),-.78,.78)
 }
}
function powBound(x,n){return Math.pow(clamp(x,.56,1.79),n)}
