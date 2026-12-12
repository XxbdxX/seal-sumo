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
