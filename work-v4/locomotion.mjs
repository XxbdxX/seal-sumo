import {Vector3,Quaternion,Euler,Matrix4} from 'three'
const {abs,min,max,PI,sin,cos,sqrt,atan2,hypot,exp}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const ease=v=>{v=clamp(v);return v*v*(3-2*v)}
const mix=(a,b,t)=>a+(b-a)*t
const turn=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t
const G=19, K=245, MASS_Y=1.004, REST=G/K, TAU=2*PI
// Angular travel, in turns. Slower over the back; quick rotations on the two sides.
// PCHIP style Hermite segments preserve a smooth speed at the load transfers.
const phases=[[0,0,0],[.132,-.031,0],[.222,.035,1.22],[.38,.264,1.37],
 [.548,.494,.77],[.63,.558,.92],[.796,.77,1.65],[.947,1,1.03],[1,1.027,0]]
function revolution(t){
 let i=1;while(i<phases.length-1&&t>phases[i][0])i++
 const [a,p,m]=phases[i-1],[b,q,n]=phases[i],d=b-a,u=clamp((t-a)/d)
 return TAU*(p+(q-p)*ease(u)+d*u*(1-u)*(m*(1-u)-n*u))
}

export class Motion {
 constructor(geometry){
  // Subsample actual body rings, without fur. The lowest support changes continuously
  // with pose, width, curl, and tilt. Limb tips yield locally rather than lifting the seal.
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
 reset(){
  this.h=.81;this.v=0;this.press=0;this.gap=0;this.pending=this.lagX=this.lagZ=0
  this.lx=this.lz=this.lastVX=this.lastVZ=0
  this.drip=this.dripV=this.recoil=this.recoilV=0
  // Multi-band secondary mochi jelly oscillators (bottom -> mid -> crown + lateral wiggle)
  this.jBase=this.jBaseV=this.jMid=this.jMidV=this.jTop=this.jTopV=this.jWig=this.jWigV=0
  this.jiggle=[0,0,0,0]
  this.trick=null;this.load=0;this.lastImpact=9;this.lastHit=0;this.landing=0
  this.gather=0;this.angle=0;this.axis.set(0,0,1)
  this.jump=0;this.inFlight=false;this.suspension=0;this.spring=0
  this.cx=this.cz=0;this.width=1;this.depth=.84;this.skew=0
  this.stepPose(0,{time:0,face:.128,vx:0,vz:0,step:0,lean:0,charge:0,bank:0})
 }
 get busy(){return !!this.trick}
 get available(){return !this.busy&&!this.inFlight&&!this.pending&&this.gap<.057}
 impulse(v){
  this.dripV+=v
  this.jBaseV+=v*2.1
 }
 wiggle(v){
  this.jWigV+=v
 }
 leap(power){
  this.jump=power;this.pending=.047+.031*(1-power)
  this.impulse(1.18*(1-power))
 }
 // Start by choosing a chord of the playable ellipse. If too close to an edge,
 // use the inward shoulder. No mid-turn teleport, even on a narrow phone viewport.
 begin(x,z,vx,vz,face,choice,rx,rz){
  const side=choice||((abs(vx)>1.3&&abs(x)<rx*.47)?Math.sign(vx):(x>.02?-1:1))
  let sign=side
  if(x*sign>rx*.32)sign=-sign
  let endX=clamp(x+sign*4.53,-rx*.904,rx*.904)
  let away=(z>=-.21)?1:-1
  let endZ=-away*rz*.76
  const outside=max(1,hypot(endX/rx,endZ/rz)/.91)
  endX/=outside;endZ/=outside
  const dx=endX-x,dz=endZ-z,d=hypot(dx,dz)
  // Driving with the trailing paddle gives the roll a bias across the glide.
  const oblique=clamp(Math.atan2(abs(dz),abs(dx))+.21,.692,.904)
  this.axis.set(-away*sin(oblique),0,-sign*cos(oblique))
  this.trick={x,z,dx,dz,d,sign,away,oblique,start:face,t:0,duration:1.035+.081*d}
  this.lagX=this.lagZ=this.lx=this.lz=0;this.lastImpact=9
  this.recoil=this.recoilV=0
  this.impulse(1.37)
 }
 advance(dt){
  const r=this.trick,prev=r.t
  r.t=min(1,r.t+dt/r.duration)
  const t=r.t,theta=revolution(t),prevA=this.angle
  this.angle=theta
  // The seal contracts across the rolling axis while tumbling. Slip on the ice
  // shortens the arc; the horizontal motion still follows angular displacement.
  const fraction=a=>(a-.067*sin(2*a))/TAU
  const p=fraction(theta),travel=(p-fraction(prevA))/dt
  const wind=ease(t/.094)*(1-ease((t-.094)/.128))
  const draw=ease((t-.119)/.192)*(1-ease((t-.743)/.235))
  this.gather=draw
  const lift=r.away>0?t:1-t
  const swivel=.89-.71*ease((lift-.518)/.226)
  const yaw=r.sign*r.away*(r.oblique-swivel)
  const face=turn(turn(r.start,yaw,ease(t/.264)),.13*r.sign,ease((t-.775)/.225))
  let event=''
  if(prev<.17&&t>=.17)event='push'
  if(prev<.375&&t>=.375)event='shoulder'
  if(prev<.505&&t>=.505)event='back'
  if(prev<.788&&t>=.788)event='side'
  if(prev<.921&&t>=.921)event='belly'
  if(event==='shoulder'||event==='back'||event==='side'){
   this.v-=event==='back'?1.32:.92
   this.impulse(event==='back'?1.08:.72)
  }
  if(event==='belly'){this.v-=2.15;this.impulse(2.25);this.landing=.74}
  this.load=wind*.204
  // Allow a short, damped overshoot of the last turn rather than cutting rotation.
  let speed=travel*r.d
  if(t===1){
   this.trick=null;this.angle=0;this.gather=0;this.load=0
   this.recoil=.027*TAU;this.recoilV=-.15
   speed=.74
  }
  return {x:r.x+r.dx*p,z:r.z+r.dz*p,vx:r.dx/r.d*speed,vz:r.dz/r.d*speed,face,event}
 }
 stepPose(dt,s){
  const {time,vx,vz,step,lean,charge,bank}=s
  let face=s.face,hop=clamp(this.gap*2.3),speed=clamp(hypot(vx,vz)/3.4),r=this.trick
  const a=this.angle,tuck=this.gather,air=this.inFlight
  this.lastImpact+=dt
  this.landing=max(0,this.landing-4.8*dt)
  let hit=0,takeoff=false
  if(this.pending){
   this.pending=max(0,this.pending-dt)
   if(!this.pending){
    this.v=4.18+2.98*this.jump;this.inFlight=true;takeoff=true
    this.dripV=-1.65-.74*this.jump
    this.jBaseV-=3.8+2.6*this.jump
    this.jTopV+=2.2+1.8*this.jump
   }
  }
  const push=this.pending>0
  const target=(.047+.302*charge)*+(s.holding||push)+this.load
  const snap=this.inFlight&&this.v>1
  this.spring+=dt*((target-this.suspension)*(snap?530:289)-this.spring*(snap?28:23))
  this.suspension+=this.spring*dt
  const thump=clamp(this.suspension,0,.37)
  // Relative movement of the heavier belly, and softer tissue that trails a stop.
  this.dripV+=dt*(-272*this.drip-10.8*this.dripV)
  this.drip=clamp(this.drip+this.dripV*dt,-.139,.175)
  this.recoilV+=dt*(-201*this.recoil-10.7*this.recoilV)
  this.recoil+=this.recoilV*dt

  // Multi-stage mochi wave propagation: base -> mid -> crown with underdamped squishy overshoot
  if(dt>0){
   this.jBaseV+=dt*(-195*this.jBase-7.4*this.jBaseV)
   this.jBase=clamp(this.jBase+this.jBaseV*dt,-1.15,1.15)
   this.jMidV+=dt*((this.jBase*.92-this.jMid)*220-7.1*this.jMidV)
   this.jMid=clamp(this.jMid+this.jMidV*dt,-1.15,1.15)
   this.jTopV+=dt*((this.jMid*.88-this.jTop)*245-6.6*this.jTopV)
   this.jTop=clamp(this.jTop+this.jTopV*dt,-1.15,1.15)
   this.jWigV+=dt*(-165*this.jWig-6.8*this.jWigV)
   this.jWig=clamp(this.jWig+this.jWigV*dt,-1.0,1.0)
  }
  const dampRoll=r?.28:1
  this.jiggle[0]=this.jBase*dampRoll
  this.jiggle[1]=this.jMid*dampRoll
  this.jiggle[2]=this.jTop*dampRoll
  this.jiggle[3]=this.jWig*dampRoll

  const track=(r?.12:1)
  this.lx+=clamp((this.lastVX-vx)*.42*track,-2.8,2.8)
  this.lz+=clamp((this.lastVZ-vz)*.42*track,-2.8,2.8)
  this.lastVX=vx;this.lastVZ=vz
  this.lx+=dt*(-148*this.lagX-12*this.lx)
  this.lz+=dt*(-148*this.lagZ-12*this.lz)
  this.lagX=clamp(this.lagX+dt*this.lx,-.18,.18)
  this.lagZ=clamp(this.lagZ+dt*this.lz,-.18,.18)
  const sway=sin(time*2.6)*.015,bob=sin(step)*speed*(r||air?0:1)
  const stretch=hop*(.112+.108*clamp(abs(this.v)/4.9))
  const height=.858+sway+stretch-thump-.59*this.drip+.031*bob
  // Keep area in the lateral section and keep the eyes round at rest.
  const width=1.027*powBound(.858/height,.379)
  this.scale.set(mix(width,.802,tuck),mix(height,.982,tuck),mix(.93*powBound(.858/height,.23),.94,tuck))
  let pitch=-.146-hop*(.038+.030*this.v)+.038*bob-.071*this.landing
  pitch+=tuck*(.456+.192*cos(a*2-.47))
  const banking=lean+.052*bob+bank+sin(time*55)*charge*.017
  this.rot.setFromEuler(this.euler.set(pitch,face+.052*bob+.018*sin(time*1.72),banking*(1-tuck),'YXZ'))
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
  // Vertical mass on a unilateral, damped spring. Relative closing speed includes
  // changes in the support radius as the animal rocks from shoulder to back.
  let surfaceV=dt?clamp((radius-this.radius)/dt,-4,4):0
  this.radius=radius
  const sink=radius-this.h
  if(this.inFlight&&this.v<0&&sink>=-.003){
   this.inFlight=false
   this.lastImpact=0;hit=clamp(-this.v/6.35);this.landing=this.lastHit=hit
   this.impulse(.75+1.78*hit)
  }
  const springK=r?286:K
  // Energy loss on the way back out is smaller on the first rebound.
  // A small jump can settle on the ice, a hard landing may leave it again.
  const returning=this.lastImpact<.31&&this.v>surfaceV
  const damp=r?16.8:returning?11.5-8.5*this.lastHit:11.18
  let force=max(0,springK*max(sink,0)-damp*(this.v-surfaceV)*ease((sink+.018)/.073))
  if(this.inFlight&&this.v>0)force=0
  this.v+=dt*(force-G)
  this.h+=dt*this.v
  // During sustained contact the seal actively draws in its limbs and follows the
  // support. Limit excessive separation when the rounded back rotates underneath.
  if(!this.inFlight&&(r||this.lastImpact>.62)){
   const hi=radius-(r?.024:.016)
   if(this.h>hi){this.h=hi;this.v=min(surfaceV,this.v)}
  }
  if(this.h<radius-.355){this.h=radius-.355;this.v=max(this.v,0)}
  this.press=max(0,radius-this.h);this.gap=max(0,this.h-radius)
  this.squeeze=clamp((this.press-.028)*.84+max(0,this.drip)*.36,0,.305)
  this.vertical=1-this.squeeze*.53
  this.horizontal=1/sqrt(this.vertical)
  this.footprint(m,ground)
  return {hit,takeoff}
 }
 footprint(m,floor){
  // Area-weighted low section, aligned to the contact patch rather than to the origin.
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
