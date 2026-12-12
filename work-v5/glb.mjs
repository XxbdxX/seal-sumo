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
 let x=P.getX(i),y=P.getY(i),z=P.getZ(i)
 let ax=Math.abs(x)
 let blush=Math.exp(-(((ax-.645)*4.0)**2+((y-1.158)*7.0)**2+((z-.96)*2.1)**2))
 // Bake subtle spotted-seal markings onto vertex colors for Blender/GLB preview too
 let spot=Math.max(0,Math.sin(x*9.2+z*7.1)*Math.cos(y*10.4-x*6.3)-.55)*1.4
 let faceClear=Math.exp(-((x*1.2)**2+((y-1.24)*1.5)**2+((z-1.02)*1.4)**2))
 let sp=Math.min(.6,spot*(1-faceClear)*(y>.45?1:.2))
 a.push(1-sp*.55,1-blush*.52-sp*.50,1-blush*.46-sp*.42)
}
g.setAttribute('color',new T.Float32BufferAttribute(a,3))
model.seal.name='Seal Sumo V5 Spotted'
model.seal.scale.set(1.027,.858,.93)
for(const s of [-1,1]) model['eye'+s].scale.y=1.123
model.seal.position.y=-new T.Box3().setFromObject(model.seal,true).min.y
const buffer=await new GLTFExporter().parseAsync(model.seal,{binary:true})
fs.writeFileSync('../outputs/Seal Sumo - V5 Battle.glb',Buffer.from(buffer))
console.log('Exported ../outputs/Seal Sumo - V5 Battle.glb', buffer.byteLength, 'bytes')
