import bank from './sounds.json'
let ctx,master,enabled=true,cache={},chargeVoice,lastVoice=-1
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
function play(k,level,rate=1,t=0){
 if(!ctx||!enabled)return
 let source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
 source.buffer=buffer(k);source.playbackRate.value=rate
 gain.gain.value=level*random(.07);pan.pan.value=sfx.pan
 source.connect(gain).connect(pan).connect(master)
 source.start(ctx.currentTime+t)
 return {source,gain}
}
function voice(k,l,p=1,t=0){
 if(!ctx||!enabled||ctx.currentTime+t-lastVoice<.21)return
 play(k,l,p*random(.062),t);lastVoice=ctx.currentTime+t
}
function stopCharge(){
 if(!chargeVoice)return
 chargeVoice.gain.gain.setTargetAtTime(0,ctx.currentTime,.017);chargeVoice=null
}
export const sfx={
 unlock:ready,pan:0,stopCharge,
 toggle(){
  enabled=!enabled;ready()
  if(ctx)master.gain.setTargetAtTime(enabled?1:0,ctx.currentTime,.012)
  if(enabled)this.reset()
  return enabled
 },
 reset(){play('pop1',.19);play('bell',.094,.75,.045);play('bell',.074,1.125,.162)},
 pat(n){
  const p=[1,1.12,.96,1.21][n]*random()
  play('pat'+[0,1,2,0][n],.42,p);play('rub',.117,1.58*random(),.014)
  if(n===3)voice(choose(['hm','coo']),.192,1.06,.067)
 },
 clap(n){
  play('clap'+[0,1,0,2][n],.329,random(.091))
  play('pat1',.172,random() * 1.33,.008)
  if(n===1||n===3)play('bell',.041,n===1?1:1.5,.02)
  if(n===3)voice(choose(['pip','oh']),.153,1.14,.082)
 },
 wind(){play('tuck',.17,random());chargeVoice=play('sniff',.092,.57,.105)},
 charge(n){
  if(n===2)chargeVoice=play('coo',.12,.84)
  if(n===5){play('bell',.086,.75);play('bell',.063,1.125,.092)}
 },
 leap(t){
  stopCharge();play('puff',.268,1.18-.39*t);play('swoop',.105,1.12-.36*t)
  voice(t>.55?'ah':choose(['hm','pip','oh']),.211,1.08-t*.05,.039)
 },
 land(t){
  play('land'+choose([0,1,2]),.368+.17*t,random()*(1.04-.23*t));play('snow',.14+.08*t,random(),.021)
  play('pat2',.048+.069*t,random(),.132)
 },
 settle(){play('pat2',.104,.79);play('snow',.047,1.23)},
 dash(){play('zip',.224,.81);play('slide',.206,1.3,.027);play('snow',.125,1.22,.086)},
 roll(){play('tuck',.14,1.06);play('rub',.106,1.12)},
 tumble(phase){
  if(phase==='push'){play('swoop',.13,.91);play('slide',.18,.86)}
  if(phase==='shoulder'){play('pat1',.205,.78);play('snow',.11,1.15)}
  if(phase==='back'){play('land1',.18,1.16);voice('oh',.16,.97,.025)}
  if(phase==='side'){play('pat2',.158,1.04);play('rub',.126,.98)}
  if(phase==='belly'){this.land(.5);voice('hm',.086,.95,.14)}
 },
 step(v,n){play(n%2?'slide':'rub',.072*v,random(.095)*(.92+.33*v));play('pat2',.052*v,random(.07)*1.12,.047)},
 poke(n,face){
  play('pop'+(n-1)%3,.314,random(.067)*(face?1.096:.864));play('pat0',.145,random())
  if(n%3===0){
   voice('ah',.194,1.1,.062);play('bell',.089,1,.125);play('bell',.063,1.5,.23)
  }else voice(choose(face?['pip','hm','oh']:['coo','oh','hm']),.17,face?1.1:.97,.058)
 }
}
