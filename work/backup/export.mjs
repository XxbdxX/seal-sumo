import {makeModel} from './seal.mjs'
import fs from 'node:fs'
const m=makeModel(()=>undefined,()=>{})
const objects=[]
m.seal.updateMatrixWorld()
m.seal.traverseVisible(o=>{
 if(!o.isMesh)return
 let g=o.geometry.clone().applyMatrix4(o.matrixWorld)
 objects.push({name:o.name,k:o.userData.kind,v:Array.from(g.attributes.position.array),f:Array.from(g.index.array)})
})
fs.writeFileSync('model.json',JSON.stringify(objects))
