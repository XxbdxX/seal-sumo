import * as T from 'three'
import {V,makeModel} from './seal.mjs'
const wob={value:0};const dent={value:new T.Vector4(0,0,0,0)}, blushPower={value:0}
const cache={}
function material(kind,hair=false){
 const id=kind+hair
 if(cache[id])return cache[id]
 const rgb={glass:'0.064,0.048,0.065',shine:'1.,1.,1.',nose:'.125,.068,.065',whisk:'.28,.18,.16',lip:'.204,.10,.06',mouth:'.36,.105,.10',tongue:'1.,.42,.412'}
 return cache[id]=new T.ShaderMaterial({
  uniforms:{dent,wob,blushPower},side:hair?T.DoubleSide:T.FrontSide,
  vertexShader:`
   uniform vec4 dent;uniform float wob;
   varying vec3 pObj,N,V;varying float fiber;
   ${hair?'attribute float strand;':''}
   void main(){
    pObj=position;
    vec3 p=position,n=normal;
    fiber=${hair?'strand':'0.0'};
    ${kind=='coat'?`
      vec3 diff=p-dent.xyz;
      float w=dent.w*exp(-dot(diff,diff)*11.);
      p-=n*w;
      p.xz*=1.+wob*exp(-pow(abs(p.y-.52)*2.68,2.));
      n=normalize(n-diff*22.*w);
    `:''}
    N=normalize(normalMatrix*n)*mat3(viewMatrix);
    vec4 wpos=modelMatrix*vec4(p,1.);
    V=cameraPosition-wpos.xyz;
    gl_Position=projectionMatrix*viewMatrix*wpos;
   }`,
  fragmentShader:`
   uniform float blushPower;
   varying vec3 pObj,N,V;varying float fiber;
   float bell(vec3 q){return exp2(-1.44269*dot(q,q));}
   void main(){
    vec3 n=normalize(N),v=normalize(V),l=normalize(vec3(-.65,1.,.1));
    float nd=clamp(dot(n,v),0.,1.);
    vec3 col;
    ${rgb[kind]?`
      col=vec3(${rgb[kind]});
      ${kind=='glass'||kind=='nose'?`
       vec3 r=reflect(-v,n);
       col+=vec3(.17,.195,.24)*smoothstep(.08,1.,r.y)+.16*pow(1.-nd,2.);
       col+=.08*smoothstep(.24,.98,-r.y);
      `:''}
    `:`
     float lit=clamp(.47+.49*dot(n,l),0.,1.);
     col=mix(vec3(.723,.677,.667),vec3(1.044,.978,.894),lit);
     col+=vec3(.014,.062,.105)*smoothstep(.0,.88,-n.y);
     float rim=pow(1.-nd,2.)*(.32+.68*smoothstep(-.1,.5,n.y));
     col+=vec3(.29,.24,.137)*rim;
     float halo=pow(1.-nd,1.32)*smoothstep(-.52,.65,n.y-.34*n.x);
     col+=vec3(.234,.185,.11)*halo;
     col+=vec3(.117,.06,.013)*smoothstep(.27,.95,dot(n,normalize(vec3(-.7,.58,-.53))));
     vec3 q=vec3(abs(pObj.x),pObj.yz);
     ${kind=='coat'?`
     float cheek=bell((q-vec3(.678,1.186,.925))*vec3(4.3,8.,2.));
     col+=vec3(.115,-.325,-.285)*cheek*(.73+.42*blushPower);
     col-=vec3(.142,.184,.19)*bell((q-vec3(.45,1.42,1.))*vec3(6.3,6.,4.));
     col-=vec3(.15,.17,.18)*bell((q-vec3(.075,1.17,1.17))*vec3(4.4,6.,4.));
     col-=vec3(.118,.14,.14)*bell((q-vec3(1.005,.624,.747))*vec3(5.,2.6,5.));
     col-=vec3(.205,.165,.126)*(1.-smoothstep(.0,.36,q.y));
     `:kind=='cream'?'col=col*vec3(1.03,.986,.937)+.018;':'col+=.018;'}
     float yarn=fract(sin(dot(floor((pObj.xz+pObj.y*.25)*390.),vec2(2.13,77.1)))*1384.39);
     col+=fiber*.155+(yarn-.5)*.031;
    `}
    gl_FragColor=vec4(col,1.);
   }`
 })
}
let seed=2010
export const rnd=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
function fuzz(o,count,len){
 const geo=o.geometry,P=geo.attributes.position,N=geo.attributes.normal,I=geo.index.array
 const a=V(),b=V(),c=V(),dir=V(),s=V(),r=V(),root=V(),n=V()
 let area=0,cdf=[]
 for(let i=0;i<I.length;i+=3){
  a.fromBufferAttribute(P,I[i]);b.fromBufferAttribute(P,I[i+1]);c.fromBufferAttribute(P,I[i+2])
  area+=b.sub(a).cross(c.sub(a)).length()
  cdf.push(area)
 }
 let pos=new Float32Array(9*count),normal=new Float32Array(9*count),fiber=new Float32Array(count*3)
 for(let j=0;j<count;j++){
   let lo=0,hi=cdf.length-1,sample=rnd()*area
   while(lo<hi){let mid=(lo+hi)>>1;if(cdf[mid]<sample)lo=mid+1;else hi=mid}
   let u=rnd(),v=rnd()
   if(u+v>1){u=1-u;v=1-v}
   function interp(out,A){
    out.copy(a.fromBufferAttribute(A,I[3*lo])).multiplyScalar(1-u-v)
    out.addScaledVector(b.fromBufferAttribute(A,I[3*lo+1]),u).addScaledVector(c.fromBufferAttribute(A,I[3*lo+2]),v)
   }
   interp(root,P);interp(n,N);n.normalize()
   dir.set(rnd()-.5,rnd()-.5,rnd()-.5);s.crossVectors(dir,n).normalize().multiplyScalar(len*.107)
   r.copy(n).multiplyScalar(.80).addScaledVector(dir,.64);r.y-=.65;r.z-=.24
   root.toArray(pos,j*9);a.copy(root).add(s).toArray(pos,j*9+3)
   b.copy(root).addScaledVector(r,len*(.4+rnd()*.86)).toArray(pos,j*9+6)
   let l=rnd()-.6
   for(let i=0;i<3;i++){n.toArray(normal,j*9+i*3);fiber[j*3+i]=l+(i==2?.51:0)}
 }
 let f=new T.BufferGeometry()
 for(let [k,val,size] of [['position',pos,3],['normal',normal,3],['strand',fiber,1]])f.setAttribute(k,new T.BufferAttribute(val,size))
 let hairs=new T.Mesh(f,material(o.userData.kind,true));o.add(hairs)
}
export const model=makeModel(material,fuzz)
export {wob,dent,blushPower}
