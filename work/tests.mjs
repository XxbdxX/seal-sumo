import assert from 'node:assert/strict'
import {Motion} from './locomotion.mjs'
import {makeModel} from './seal.mjs'
const {body}=makeModel(()=>undefined,()=>{})
const init=()=>({time:0,face:.128,vx:0,vz:0,step:0,lean:0,holding:false,charge:0,bank:0})
let test=new Motion(body.geometry),runs=0
let maxRollGap=0
for(const hz of [120,144,180])for(let rx of [1.39,2.87]){
 const dt=1/hz,rz=1.91
 for(let ang=0;ang<6.28;ang+=.628)for(let f of [0,.7,1])for(let dir of [1,-1]){
  const x=rx*f*Math.cos(ang),z=rz*f*Math.sin(ang),s=init()
  test.reset();test.begin(x,z,0,0,ang,dir,rx,rz)
  let j=0,last=0,ex,ez
  let tags=[]
  while(test.busy){
   let b=test.advance(dt);Object.assign(s,b)
   s.time+=dt
   test.stepPose(dt,s);j++
   if(b.event)tags.push(b.event)
   assert(test.h>0&&test.h<1.75&&Number.isFinite(test.width)&&Number.isFinite(test.depth))
   assert(Math.hypot(s.x/rx,s.z/rz)<1.081)
   assert(Math.abs(test.angle-last)<.19||!test.busy)
   maxRollGap=Math.max(maxRollGap,test.gap)
   last=test.angle;ex=s.x;ez=s.z
   assert(j<2*hz)
  }
  assert(Math.hypot(x-ex,z-ez)>.91)
  assert.deepEqual(tags,['push','shoulder','back','side','belly'])
  runs++
 }
}
assert(maxRollGap<.005)
console.log(runs,'roll trajectories; max clearance',maxRollGap)
for(let power of [0,.38,1]){
 const s=init()
 test.reset()
 let hits=0,takeoffs=0,peak=0,rebound=0,compression=0
 for(let i=0;i<480;i++){
  s.time=i/120;s.holding=i<144;s.charge=power
  if(i===144)test.leap(power)
  let ev=test.stepPose(1/120,s)
  if(ev.takeoff)takeoffs++
  if(ev.hit)hits++
  if(hits){rebound=Math.max(rebound,test.gap);compression=Math.max(test.press,compression)}
  else peak=Math.max(peak,test.gap)
 }
 assert(hits===1&&takeoffs===1&&test.gap===0)
 console.log('power',power,{peak,rebound,compression})
}
