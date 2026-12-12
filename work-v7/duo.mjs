// A little hysteresis prevents ordinary foot shuffles from cancelling the warning.
export const TIP_SECONDS=2.65
export const KISS_GOAL=5
const {hypot,cos,sin,min,max,exp}=Math

export class RimBalance {
 constructor(){this.reset()}
 reset(){
  this.load=0;this.x=0;this.z=0;this.onRim=false;this.warning=0
 }
 step(dt,a,b){
  const ra=hypot(a.x,a.z),rb=hypot(b.x,b.z)
  const limit=this.onRim?4.1:4.35
  this.onRim=[a,b].every(f=>!f.out&&!f.body.inFlight&&f.body.gap<.1)&&min(ra,rb)>=limit
  const before=this.load
  this.load=max(0,min(1,this.load+dt*(this.onRim?1:-2.65)/TIP_SECONDS))
  if(this.onRim){
   const ax=a.x/ra,az=a.z/ra
   const mx=ax+b.x/rb,mz=az+b.z/rb
   const length=hypot(mx,mz)
   // Neighbours tip their side down. Opposite loads seesaw instead of cancelling.
   const shared=min(1,length/.85)
   const rock=(1-shared)*sin(8.2*this.load+.5)
   const k=1-exp(-dt*9)
   this.x+=(mx/max(.85,length)+ax*rock-this.x)*k
   this.z+=(mz/max(.85,length)+az*rock-this.z)*k
  }
  const stage=this.load>=.79?3:this.load>=.54?2:this.load>=.19?1:0
  const chime=stage>this.warning
  this.warning=stage
  return {chime,tip:before<1&&this.load===1}
 }
}

export class NoseCombo {
 constructor(){this.reset()}
 reset(){this.count=0;this.time=0;this.separated=true;this.rest=0}
 step(dt,distance){
  this.time=max(0,this.time-dt)
  this.rest=max(0,this.rest-dt)
  if(!this.time)this.count=0
  if(distance>2.16)this.separated=true
  if(distance>3.55)this.count=this.time=0
 }
 touch(a,b,nx,nz){
  const facing=(f,x,z)=>!f.out&&!f.body.busy&&!f.rollingActive&&!f.holding&&
   !f.body.inFlight&&!f.body.pending&&f.body.gap<.10&&
   sin(f.face)*x+cos(f.face)*z>.81&&f.vx*x+f.vz*z>.13
  if(!this.separated||this.rest)return 0
  this.separated=false
  if(!facing(a,nx,nz)||!facing(b,-nx,-nz)){
   this.time=this.count=0
   return 0
  }
  const n=++this.count
  this.time=1.65
  if(n===KISS_GOAL){
   this.count=this.time=0
   this.rest=1.35
  }
  return n
 }
}
