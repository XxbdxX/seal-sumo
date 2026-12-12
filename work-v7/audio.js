import bank from '../work-v5/sounds.json'
let ctx,master,enabled=true,cache={},lastVoice=-1
const choose=a=>a[Math.floor(Math.random()*a.length)]
const random=(r=.045)=>1+(2*Math.random()-1)*r

function ready(){
 if(!enabled)return
 if(!ctx){
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio)return
  ctx=new Audio()
  master=ctx.createGain()
  const comp=ctx.createDynamicsCompressor()
  comp.threshold.value=-10;comp.knee.value=9;comp.ratio.value=3;comp.attack.value=.004;comp.release.value=.18
  master.connect(comp).connect(ctx.destination)
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
function buffer(k){
 if(cache[k])return cache[k]
 const raw=atob(bank[k]),b=ctx.createBuffer(1,raw.length,32000),data=b.getChannelData(0)
 for(let i=0;i<data.length;i++){
  let v=(raw.charCodeAt(i)<<24)>>24
  data[i]=Math.sign(v)*(Math.pow(256,Math.abs(v)/127)-1)/255
 }
 return cache[k]=b
}
function play(k,level,rate=1,t=0,panVal=0){
 if(!ctx||!enabled)return
 let source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
 source.buffer=buffer(k);source.playbackRate.value=rate
 gain.gain.value=level*random(.07);pan.pan.value=Math.max(-.8,Math.min(.8,panVal))
 source.connect(gain).connect(pan).connect(master)
 source.start(ctx.currentTime+t)
 return {source,gain}
}
function voice(k,l,p=1,t=0,panVal=0){
 if(!ctx||!enabled||ctx.currentTime+t-lastVoice<.18)return
 play(k,l,p*random(.065),t,panVal);lastVoice=ctx.currentTime+t
}

export const sfx={
 unlock:ready,
 toggle(){
  enabled=!enabled;ready()
  if(ctx)master.gain.setTargetAtTime(enabled?1:0,ctx.currentTime,.012)
  if(enabled)this.gong()
  return enabled
 },
 empty(p){play("rub",.15,.7,0,p)},
 full(p){for(let i=0;i<3;i++)play("bell",.22,1.05+i*.26,i*.073,p)},
 burst(p){play("swoop",.67,.73,0,p);play("bell",.25,.66,.1,p)},
 kiss(n,pan){
  const pitch=[1,1.125,1.25,1.5,2][n-1]
  play('pop1',.37,pitch,0,pan)
  play('bell',.12,pitch,.04,pan)
  if(n===5){
   play('swoop',.29,1.36,.06,pan)
   for(let i=0;i<4;i++)play('bell',.16,1+i*.34,.11+i*.078,pan)
  }
 },
 creak(stage){
  play('rub',.42,.74-stage*.08)
  play('tuck',.33,.68+stage*.11,.05)
  play('bell',.12,.52+stage*.11,.06)
 },
 crack(){
  play('snow',.58,.45)
  play('land2',.75,.49,.08)
  play('swoop',.54,.78,.22)
 },
 gong(){
  play('pat0',.38,.66,0,0);play('bell',.22,.72,.02,0);play('bell',.16,1.08,.11,0)
 },
 victory(){
  play('bell',.22,1.0,0,0);play('bell',.20,1.25,.11,0);play('bell',.26,1.5,.22,0)
  play('clap0',.25,1.05,.08,-.3);play('clap1',.25,1.02,.20,.3)
  voice('ah',.24,1.12,.14,0)
 },
 pat(n,pan=0){
  const p=[1,1.12,.96,1.21][n%4]*random()
  play('pat'+[0,1,2,0][n%4],.34,p,0,pan);play('rub',.09,1.55*random(),.014,pan)
 },
 clap(n,pan=0){
  play('clap'+[0,1,0,2][n%4],.28,random(.09),0,pan)
  if(n%2===1)play('bell',.04,1.25,.02,pan)
 },
 wind(pan=0){play('tuck',.16,random(),0,pan)},
 chargeTick(n,pan=0){
  if(n===2)voice('hm',.12,.88,0,pan)
  if(n===5){play('bell',.08,.82,0,pan);play('bell',.06,1.18,.08,pan)}
 },
 leap(t,pan=0){
  play('puff',.25,1.15-.38*t,0,pan);play('swoop',.11,1.08-.34*t,0,pan)
  voice(t>.5?'ah':choose(['hm','pip','oh']),.20,1.06-t*.06,.03,pan)
 },
 land(t,pan=0){
  play('land'+choose([0,1,2]),.36+.20*t,random()*(1.02-.25*t),0,pan)
  play('snow',.15+.10*t,random(),.02,pan)
 },
 shockwave(power,pan=0){
  play('land2',.48+.18*power,.68-.12*power,0,pan)
  play('pat0',.32,.62,.015,pan)
  play('snow',.26,.85,.03,pan)
 },
 roll(pan=0){play('tuck',.18,.95,0,pan);play('rub',.12,1.05,0,pan)},
 tumble(phase,pan=0){
  if(phase==='push'){play('swoop',.14,.86,0,pan);play('slide',.17,.82,0,pan)}
  if(phase==='shoulder'){play('pat1',.20,.76,0,pan);play('snow',.10,1.1,0,pan)}
  if(phase==='back'){play('land1',.18,1.12,0,pan);voice('oh',.16,.96,.02,pan)}
  if(phase==='side'){play('pat2',.16,1.0,0,pan);play('rub',.12,.95,0,pan)}
  if(phase==='belly'){this.land(.55,pan)}
 },
 step(v,n,pan=0){play(n%2?'slide':'rub',.055*v,random(.09)*(.9+.3*v),0,pan);play('pat2',.045*v,random(.07)*1.08,.04,pan)},
 // Heavy bouncy belly-to-belly Sumo collision!
 bump(strength,pan=0){
  const s=Math.min(1.5,strength)
  play('pat'+choose([0,1,2]),.36+.26*s,.72+.18*random(),0,pan)
  play('pop'+choose([0,1,2]),.24+.16*s,.74-.12*s,.01,pan)
  if(s>.55){
   play('land0',.28*s,.82,.02,pan)
   voice(choose(['oh','hm','pip']),.22,1.02+.12*random(),.035,pan)
  }
 },
 // Falling off the ice floe into the ocean!
 splash(pan=0){
  play('land1',.52,.58,0,pan)
  play('snow',.44,.64,.02,pan)
  play('puff',.38,.66,.04,pan)
  play('slide',.30,.72,.08,pan)
  voice('oh',.28,.86,.03,pan)
  voice('pip',.20,1.14,.22,pan)
 }
}
