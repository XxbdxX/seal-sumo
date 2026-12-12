from pathlib import Path
p=Path('game.js')
s=Path('sumo-v2/game.js').read_text().replace('import {V,poseFin}',"import {Motion} from './locomotion.mjs'\nimport {V,poseFin}").replace('M,finMid','M,floorShape,finMid')
s=s.replace('scene.add(player);player.add(M.seal)','scene.add(player);player.add(M.seal)\nconst body=new Motion(M.body.geometry)')
s=s.replace('radiusX=4.23*span-1.36;radiusZ=1.905','radiusX=4.23*span-1.36;radiusZ=1.91')
s=s.replace("let x=0,z=0,vx=0,vz=0,y=0,vy=0,","let x=0,z=0,vx=0,vz=0,").replace('compress=0,cv=0,','').replace('roll=1,','').replace('air=0,impact=0,','')
a=s.index('function release()');b=s.index('function action(id)',a)
s=s[:a]+'''function release(){
 if(!holding)return
 holding=false;btn.jump.classList.remove('on')
 body.leap(clamp(q));q=0;charge.style.opacity=0
}
function dust(n,strength,kind='ground'){
 const {cx,cz,width,depth}=body
 for(let i=0;i<n;i++){
   const theta=(i+Math.random())/n*2*PI
   const c=cos(theta),s=sin(theta)
   const sp=new T.Sprite(new T.SpriteMaterial({map:stamps.puff,transparent:true,depthWrite:false}))
   const amp=(.42+.7*Math.random())*strength
   sp.position.set(x+cx+1.08*width*c,.021,z+cz+1.08*depth*s)
   const vel=V(c*amp,.56+.87*amp,s*amp)
   sparkles.push({sp,vel,age:0,d:.21+.13*amp,size:.078+.125*Math.random()*strength,kind})
   scene.add(sp)
 }
}
''' +s[b:]
s=s.replace('if(holding||y>.01||roll<1)return','if(holding||!body.available)return').replace('holding=true;q=0;cv+=2.6;', 'holding=true;q=0;body.impulse(1.6);')
s=s.replace('if(dash>0||roll<1)return','if(dash>0||body.busy)return')
s=s.replace("""   if(roll<1||holding||y>0)return
   roll=0;act='';sfx.roll()
 }else if(!holding&&roll===1){""","""   if(!body.available||holding)return
   const input=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft'))+jx
   act='';dash=look=0
   body.begin(x,z,vx,vz,face,abs(input)>.22?Math.sign(input):0,radiusX,radiusZ)
   sfx.roll()
 }else if(!holding&&!body.busy){""")
s=s.replace("clear();x=z=vx=vz=vy=y=lean=lv=compress=cv=impact=dash=look=step=pokes=0;face=.128;roll=1;act='';poked=9;","""clear();x=z=vx=vz=lean=lv=dash=look=step=pokes=0;face=.128;body.reset();act='';poked=9
 for(let a of sparkles){a.sp.material.dispose();scene.remove(a.sp)}
 sparkles.length=0;""")
s=s.replace('cv=2;lv=-p.x*3.6','body.impulse(2.05);lv=-p.x*2.72')
a=s.index(' const ground=');b=s.index(' elapsed+=dt',a)
s=s[:a]+''' const ground=body.gap<.038&&!body.inFlight
 if(body.busy){
  const f=body.advance(dt)
  x=f.x;z=f.z;vx=f.vx;vz=f.vz;face=f.face
  lean=lv=0
  if(f.event){
    sfx.pan=clamp(.5*x/radiusX,-.74,.74)
    sfx.tumble(f.event)
    if(f.event==='belly')dust(11,1.19)
    else if(f.event!=='push')dust(4,.64)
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
    if(v>1.6){body.impulse(1.35);sfx.land(.06);if(ground)dust(6,.86)}
   }
  }
 }
 if(holding){
  q=Math.min(1.15,q+dt*.92);charge.style.opacity=q>.14?1:0;fill.style.width=clamp(q)*100+'%'
  if(q<1.04&&Math.floor(q*5)!==Math.floor((q-dt*.92)*5))sfx.charge(Math.floor(q*5))
 }
''' +s[b:]
s=s.replace("beat=n;cv=act==='pat'?1.65:.6","beat=n;body.impulse(act==='pat'?1.58:.56)")
a=s.index(' let target=holding');b=s.index(' let p=clamp(elapsed',a)
s=s[:a]+''' const lastStep=Math.floor(step/PI)
 const speed=hypot(vx,vz)
 if(ground&&!body.busy)step+=speed*dt*4.6
 sfx.pan=clamp(.46*x/radiusX,-.75,.75)
 if(ground&&dash<=0&&!body.busy&&Math.floor(step/PI)!==lastStep){
   sfx.step(clamp(speed/3),lastStep)
   body.impulse(.58*clamp(speed/3))
 }
 lv+=((-.026*(vx*cos(face)-vz*sin(face))-lean)*99-lv*9)*dt;lean+=lv*dt
 if(body.busy)lean=lv=0
 const bank=pokes>=3?.157*clamp(look)*sin(look*2):0
 const ev=body.stepPose(dt,{time,face,vx,vz,step,lean,holding,charge:body.pending?body.jump:clamp(q),bank})
 if(ev.takeoff){
   const j=body.jump
   vx+=sin(face)*(.73+4.26*j);vz+=cos(face)*(.73+4.26*j)
   sfx.leap(j);dust(7,.82+j*.35)
 }
 if(ev.hit){
   const force=ev.hit
   sfx.land(force);dust(5+Math.floor(10*force),.56+1.04*force)
   vx*=1-.19*force;vz*=1-.19*force
 }
 blink-=dt;if(blink<-.17)blink=2.4+rnd()*3.8
}

function draw(dt){
 const {press,drip,lagX,lagZ,angle,gather,landing,gap,scale}=body
 const speed=clamp(hypot(vx,vz)/3),hop=clamp(gap*3)
 const effort=body.pending?body.jump:clamp(q)
 wob.value=clamp(.36*drip+.009*sin(step)*speed+.006*sin(time*2.72-.87),-.059,.058)
 player.position.set(x+sin(time*55)*effort*.012,body.h,z)
 player.quaternion.copy(body.rot)
 M.seal.scale.copy(scale);M.seal.position.y=-1.004*scale.y
 const F=floorShape
 F.centre.value.copy(player.position);F.touch.value.set(body.cx,body.cz)
 F.strain.value.set(gap,body.squeeze,body.horizontal,clamp(.44*press+.17*drip,-.018,.153))
 F.drift.value.set(lagX,lagZ)
''' +s[b:]
s=s.replace("let reach=hop+.49*speed*(.5+.5*sin(step*s))","""let reach=(hop+.49*speed*(.5+.5*sin(step*s)))*(1-gather)
   const push=clamp(press*3.65+effort*.59)""")
s=s.replace('-.19*clamp(q)','-.14*effort+.15*max(0,push-.32)').replace('-.155*clamp(q)','-.157*effort-.23*max(0,push-.32)').replace('+.092*clamp(q)','+.092*effort')
s=s.replace('   poseFin(fin,s,endX,endY,endZ)','''   // Fold the leading flipper out of the contact patch, release the trailing one later.
   const leading=(body.trick?.sign||1)*s
   const tuck=clamp(gather*(1.08+.21*leading*cos(angle-.41)))
   endX+=tuck*(.36+.104*sin(angle*2.1+s)-endX)
   endY+=tuck*(.531+.142*leading*cos(angle)-endY)
   endZ+=tuck*(1.287+.092*sin(angle+s)-endZ)
   poseFin(fin,s,endX,endY,endZ)
   U.pads.value[(s+1)/2].set(s*endX,endY,endZ)''')
s=s.replace('+.184*clamp(q)','+.193*effort+.584*gather+.18*drip+.14*gather*sin(angle*2+s)')
s=s.replace('clamp((q-.19)*3),clamp(1-poked*5),impact*.65,tap*.86,sin(PI*roll)','clamp((effort-.19)*3),clamp(1-poked*5),landing*1.21,tap*.86,gather')
s=s.replace('eye.scale.y=1-.938*sleepy','eye.scale.y=(1-.938*sleepy)*(1+.123*(1-gather))')
s=s.replace('y>.06||clap>.35||poked<.39','gap>.06||clap>.35||poked<.39||(gather>.43&&cos(angle)<-.47)')
s=s.replace("a.sp.position.addScaledVector(a.vel,dt);a.vel.y-=", """a.sp.position.addScaledVector(a.vel,dt)
   if(a.kind==='ground'){a.vel.y-=8*dt;if(a.sp.position.y<.015){a.sp.position.y=.015;a.vel.y=abs(a.vel.y)*.23}}
   a.vel.y-=""")
s=s.replace("(a.kind==='puff'?3:1.98)","(a.kind==='puff'?3:1.98)")
a=s.index(' U.tail.value.set(');b=s.index(' gl.render(scene',a)
s=s[:a]+''' U.tail.value.set(0,.36,-1.35).applyMatrix4(M.seal.matrixWorld)
 for(let pad of U.pads.value)pad.applyMatrix4(M.seal.matrixWorld)
 U.clock.value=time;U.spot.value.set(x,gap,z)
 U.sw.value=scale.x*body.horizontal
 U.foot.value.set(body.cx,body.cz,body.width*body.horizontal,body.depth*body.horizontal)
 U.pressure.value.set(body.skew,clamp(press*3))
''' +s[b:]
p.write_text(s)
