import fs from 'node:fs'
import js from '/opt/homebrew/lib/node_modules/vercel/node_modules/esbuild/lib/main.js'
const {outputFiles}=js.buildSync({entryPoints:['audio.js'],write:false,bundle:true,format:'esm'})
const {sfx}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
let ctx,events=[]
const node=()=>({connect(b){return b},gain:{setTargetAtTime(){}},pan:{},threshold:{},knee:{},attack:{},ratio:{},release:{}})
global.window={AudioContext:class{
 constructor(){ctx=this;this.state='running';this.currentTime=0}
 createBuffer(n,len,s){return {samples:new Float32Array(len),getChannelData(){return this.samples}}}
 createGain=node
 createStereoPanner=node
 createDynamicsCompressor=node
 createBufferSource(){
  return {playbackRate:{value:1},connect(g){this.g=g;return g},start(t){
    if(!Number.isFinite(this.playbackRate.value+t+this.g.gain.value))throw Error()
    events.push([t,this.playbackRate.value,this.g.gain.value,Buffer.from(this.buffer.samples.buffer).toString('base64')])
  }}
 }
}}
sfx.unlock()
for(let i=0;i<4;i++){ctx.currentTime=.31*i;sfx.pat(i)}
for(let i=0;i<4;i++){ctx.currentTime=1.77+.31*i;sfx.clap(i)}
ctx.currentTime=3.49;sfx.wind()
ctx.currentTime=3.9;sfx.charge(2)
ctx.currentTime=4.55;sfx.charge(5)
ctx.currentTime=4.72;sfx.leap(1)
ctx.currentTime=5.41;sfx.land(1)
for(let n=1;n<4;n++){ctx.currentTime=6.03+n*.37;sfx.poke(n,n===3)}
ctx.currentTime=8;sfx.roll()
ctx.currentTime=9.06;sfx.land(.19)
fs.writeFileSync('sequence.json',JSON.stringify(events))
console.log(events.length+' layers')
