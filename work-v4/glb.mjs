import * as T from 'three'
import {makeModel} from './seal.mjs'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import fs from 'fs'
global.FileReader=class{
 async readAsArrayBuffer(b){this.result=await b.arrayBuffer();if(this.onloadend)this.onloadend()}
}
const mats={}
const model=makeModel(k=>{
 if(!mats[k])mats[k]=new T.MeshStandardMaterial({name:k,color:({coat:0xfff6e9,cream:0xffebd8,glass:0x180f16,shine:0xffffff,whisk:0x644844,lip:0x432720,nose:0x301c1b,mouth:0x8f3437,tongue:0xf88b93})[k]||0xfff1e2,roughness:k==='glass'?.13:k==='nose'?.26:.87,emissive:k==='shine'?0xffffff:0,vertexColors:k==='coat'})
 return mats[k]
},()=>{})
const a=[],g=model.body.geometry,P=g.attributes.position
for(let i=0;i<P.count;i++){
 let x=Math.abs(P.getX(i)),y=P.getY(i),z=P.getZ(i)
 let w=Math.exp(-(((x-.655)*4.1)**2+((y-1.158)*7.4)**2+((z-.955)*2.1)**2))
 a.push(1,1-w*.55,1-w*.47)
}
g.setAttribute('color',new T.Float32BufferAttribute(a,3))
model.seal.name='Seal Sumo V4'
model.seal.scale.set(1.027,.858,.93)
for(const s of [-1,1]) model['eye'+s].scale.y=1.123
model.seal.position.y=-new T.Box3().setFromObject(model.seal,true).min.y
const buffer=await new GLTFExporter().parseAsync(model.seal,{binary:true})
fs.writeFileSync('../outputs/Seal Sumo - V4 3A.glb',Buffer.from(buffer))
console.log('Exported ../outputs/Seal Sumo - V4 3A.glb', buffer.byteLength, 'bytes')
