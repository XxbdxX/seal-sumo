import {makeModel} from './seal.mjs'
import {Motion} from './locomotion.mjs'
const M=makeModel(()=>undefined,()=>{})
const b=new Motion(M.body.geometry)
const s={time:0,face:.128,vx:0,vz:0,step:0,lean:0,charge:0,bank:0}
const round=x=>Number(x.toFixed(3))
const width=()=>{let minX=0,maxX=0,maxY=-999
 const v=b.points,m=b.mat.elements
 for(let j=0;j<v.length;j+=3){
 const x=m[0]*v[j]+m[4]*v[j+1]+m[8]*v[j+2]
 minX=Math.min(minX,x);maxX=Math.max(maxX,x);maxY=Math.max(maxY,m[1]*v[j]+m[5]*v[j+1]+m[9]*v[j+2]+b.h)
 }
 return [maxX-minX,maxY*b.vertical]
}
let stats=()=>[s.x||0,b.angle,b.h,b.radius,b.press,b.gap,b.v,b.width,b.depth,b.cx,b.cz,...width()].map(round).join(' ')
const dt=1/120
console.log('x angle h radius press gap vel w d footX footZ sizeX sizeY')
for(let i=0;i<3;i++){
 b.reset();Object.assign(s,{time:0,face:.128,vx:0,vz:0,x:0,z:0,holding:i===2,charge:i===2?1:0})
 if(i===0)b.begin(0,0,0,0,.128,0,2.87,1.91)
 for(let j=0;j<260;j++){
  s.time+=dt
  let event=''
  if(b.busy){let p=b.advance(dt);Object.assign(s,p);event=p.event}
  else {s.vx*=.97;s.vz*=.97}
  if(j===60&&i>0){b.leap(i-1);s.holding=false}
  const ev=b.stepPose(dt,s)
  if(j%9===0&&(i===0||j>48)&&j<215||event||ev.takeoff||ev.hit)console.log(j,stats(),event,ev.hit||'')
 }
}
