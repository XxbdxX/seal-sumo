import assert from 'node:assert/strict'
import {floeRadius,knockback,gainForHit} from './rules.mjs'
import {Motion} from './locomotion.mjs'
import {makeModel} from './seal.mjs'

for(let i=0;i<720;i++){
 const a=i*Math.PI/360
 assert(Math.abs(floeRadius(a)-floeRadius(Math.PI-a))<1e-10)
 assert(Math.abs(floeRadius(a)-floeRadius(-a))<1e-10)
}
for(let closing=0;closing<15;closing+=.25){
 for(let mode=0;mode<16;mode++){
  const [a,b,c,d]=[1,2,4,8].map(i=>!!(mode&i))
  const first=knockback(closing,a,b,c,d)
  const mirrored=knockback(closing,b,a,d,c)
  assert.deepEqual(first,mirrored.reverse())
  assert(first.every(i=>Number.isFinite(i)&&i>0))
 }
}
assert(gainForHit(6,1)>gainForHit(3,.4))
const f=new Motion(makeModel(()=>undefined,()=>{}).body.geometry)
for(const hz of [120,132,144,150,165,180,200,220,240]){
 for(let side of [-1,1]){
  const face=side*Math.PI/2
  const state={time:0,face,vx:0,vz:0,step:0,lean:0,holding:false,charge:0,bank:0}
  f.reset(face)
  f.beginRoll(0,0,face)
  const events=[]
  let travel=0
  while(f.busy){
   const roll=f.advanceRoll(1/hz)
   if(roll.event)events.push(roll.event)
   travel+=roll.vx/hz
   state.time+=1/hz
   f.stepPose(1/hz,state)
   assert(Number.isFinite(f.h)&&Number.isFinite(f.width)&&state.time<2)
  }
  assert.deepEqual(events,['push','shoulder','back','side','belly'])
  assert(travel*side>3.7&&travel*side<4)
  for(const charge of [0,.4,1]){
   f.reset(face)
   f.leap(charge)
   let jump=0,hit=0
   for(let i=0;i<2*hz;i++){
    const e=f.stepPose(1/hz,{...state,charge,time:i/hz})
    if(e.takeoff)jump++
    if(e.hit)hit++
   }
   assert.equal(jump,1)
   assert.equal(hit,1)
  }
 }
}
console.log('PASS — 720 boundary angles, 960 mirrored collisions, 18 rolls, 54 jumps')

import {RimBalance,NoseCombo,TIP_SECONDS} from './duo.mjs'
const actor=(x,z,dir)=>({x,z,face:Math.PI/2*dir,vx:dir,vz:0,body:{gap:0}})
for(const hz of [60,120,144,240]){
 for(const sameSide of [true,false]){
  const a=actor(4.55,1,1),b=actor(sameSide?4.55:-4.55,-1,-1)
  const rim=new RimBalance()
  let events=0,warnings=0,tilt=0
  for(let j=1;j<=hz*3;j++){
   const {tip,chime}=rim.step(1/hz,a,b)
   tilt=Math.max(tilt,Math.hypot(rim.x,rim.z))
   if(chime)warnings++
   if(tip){
    events++
    assert(Math.abs(j/hz-TIP_SECONDS)<1.1/hz)
   }
  }
  assert.equal(events,1)
  assert.equal(warnings,3)
  assert(tilt>.62)
  a.x=0
  for(let i=0;i<hz*4;i++)rim.step(1/hz,a,b)
  assert.equal(rim.load,0)
  a.x=4.55;a.body.inFlight=true
  for(let i=0;i<hz*4;i++)rim.step(1/hz,a,b)
  assert.equal(rim.load,0)
 }
}
const combo=new NoseCombo(),a=actor(-1,0,1),b=actor(1,0,-1)
for(let n=1;n<=5;n++){
 combo.step(.42,2.4)
 assert.equal(combo.touch(a,b,1,0),n)
 assert.equal(combo.touch(a,b,1,0),0)
}
assert.equal(combo.count,0)
combo.step(.3,2.4)
assert.equal(combo.touch(a,b,1,0),0)
combo.step(1.42,2.4)
assert.equal(combo.touch(a,b,1,0),1)
combo.step(1.7,2.4)
assert.equal(combo.count,0)
for(const o of [{face:0},{vx:0},{body:{busy:true,gap:0}},{body:{inFlight:true,gap:0}},{holding:true}]){
 combo.step(.5,2.34)
 assert.equal(combo.touch({...a,...o},b,1,0),0)
}
console.log('PASS — shared rim pressure, opposite edges, recovery and five-contact heart')
