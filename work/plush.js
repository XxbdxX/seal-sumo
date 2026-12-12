import * as T from 'three'
import {V,makeModel} from './seal.mjs'
const finMid={value:V(1,.64,1)},finEnd={value:V(1,.36,1)},wob={value:0};const dent={value:new T.Vector4(0,0,0,0)}, blushPower={value:0}
// Every feature, including the fur and muzzle, uses the same world-space deformation.
export const floorShape={
 centre:{value:V()},strain:{value:new T.Vector4()},drift:{value:new T.Vector2()},
 touch:{value:new T.Vector2()}
}
const cache={}
function material(kind,hair=false){
 const id=kind+hair
 if(cache[id])return cache[id]
 const rgb={glass:'0.064,0.048,0.065',shine:'1.,1.,1.',nose:'.125,.068,.065',whisk:'.28,.18,.16',lip:'.204,.10,.06',mouth:'.36,.105,.10',tongue:'1.,.42,.412'}
 return cache[id]=new T.ShaderMaterial({
  uniforms:{...floorShape,finMid,finEnd,dent,wob,blushPower},side:hair?T.DoubleSide:T.FrontSide,
  vertexShader:`
   uniform vec3 centre;uniform vec2 drift,touch;uniform vec4 strain;
   uniform vec4 dent;uniform float wob;
   varying vec3 pObj,N,V;varying float fiber;varying float height;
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
    // Soft ground constraint in world space. Volume displaced at contact
    // escapes sideways and fades before reaching the face.
    float clear=strain.x, squeeze=strain.y;
    vec2 offset=wpos.xz-centre.xz;
    float h=wpos.y-clear;
    float zone=h-.28;
    float swell=exp(-5.6*zone*zone);
    float weight=smoothstep(.04,1.62,h);
    float bulge=strain.w*swell;
    vec2 dir=offset-touch;
    vec2 lateral=dir*bulge;
    vec2 inertial=drift*(weight*1.31-.13);
    wpos.xz=centre.xz+offset*strain.z+lateral+inertial;
    // Smooth maximum to avoid a sharp crease where the belly touches the ice.
    float b=.097+.32*squeeze;
    float H=h*(1.-.53*squeeze);
    float k=clamp(.5+.5*H/b,0.,1.);
    wpos.y=clear+.002+mix(H,0.,1.-k)+b*k*(1.-k);
    // Inverse transpose of the local strain, approximating the shear near the floor.
    vec2 tangent=-11.2*zone*lateral+drift*(4.97*weight*(1.-weight));
    N.xz/=strain.z+bulge;
    N.y=(N.y-dot(tangent,N.xz))/max(.12,k*(1.-.53*squeeze));
    N=normalize(N);
    height=wpos.y;
    V=vec3(.0,.358,.934);
    gl_Position=projectionMatrix*viewMatrix*wpos;
   }`,
  fragmentShader:`
   uniform float blushPower;uniform vec3 finMid,finEnd;
   varying vec3 pObj,N,V;varying float fiber;varying float height;
   float bell(vec3 q){return exp2(-1.44269*dot(q,q));}
   void main(){
    vec3 n=normalize(N),v=normalize(V),l=normalize(vec3(-.80,.84,.37));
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
     float light=dot(n,l);
     float lit=smoothstep(-.82,.96,light);
     // Photographic shoulder roll-off. Warm key from the left, blue ice bounce.
     vec3 cool=vec3(.619,.61,.672);
     vec3 warm=vec3(.952,.853,.776);
     col=mix(cool,warm,lit);
     col+=vec3(.045,.082,.107)*smoothstep(.04,.91,-n.y);
     col+=vec3(.056,.05,.043)*smoothstep(.25,.88,nd);
     float grazing=pow(1.-nd,2.12);
     float edge=smoothstep(-.38,.82,dot(n,normalize(vec3(-.69,.93,-.19))));
     col+=mix(vec3(.094,.146,.184),vec3(.21,.167,.095),edge)*grazing;
     col+=vec3(.054,.075,.11)*smoothstep(.24,.9,n.x)*smoothstep(.01,1.,n.y+.34);
     vec3 q=vec3(abs(pObj.x),pObj.yz);
     ${kind=='coat'?`
     float cheek=bell((q-vec3(.678,1.186,.925))*vec3(4.3,8.,2.));
     col+=vec3(.115,-.325,-.285)*cheek*(.73+.42*blushPower);
     col-=vec3(.142,.184,.19)*bell((q-vec3(.45,1.42,1.))*vec3(6.3,6.,4.));
     col-=vec3(.177,.197,.21)*bell((q-vec3(.075,1.17,1.17))*vec3(4.4,6.,4.));
     float shadow=bell((q-finMid+vec3(0.,.032,.061))*vec3(4.2,3.7,3.6));
     shadow+=.71*bell((q-finEnd+vec3(0.,.045,.07))*vec3(4.2,4.,3.7));
     col-=vec3(.165,.169,.186)*shadow;
     col+=vec3(.019,.015,.013)*bell((q-vec3(.22,.65,1.13))*vec3(1.6,2.,2.));
     
     `:kind=='cream'?'col=col*vec3(1.03,.986,.937)+.018;':kind=='flipper'?'col+=vec3(.015,.01,.003);col-=vec3(.092,.084,.069)*smoothstep(-.39,.0,pObj.y);':'col+=.008;'}
     col-=vec3(.212,.184,.14)*(1.-smoothstep(.006,.324,height));
     float yarn=fract(sin(dot(floor((pObj.xz+pObj.y*.25)*390.),vec2(2.13,77.1)))*1384.39);
     vec3 extra=max(col-.865,vec3(0.));
     col=min(col,vec3(.865))+.104*(1.-exp(-extra/.136));
     col+=fiber*.157+(yarn-.5)*.026;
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
   dir.set(rnd()-.5,rnd()-.5,rnd()-.5);s.crossVectors(dir,n).normalize().multiplyScalar(len*.125)
   // Tangent bundles flow down off the cheeks, then part around the belly.
   let g=o.userData.kind==='coat',coordX=root.x,t=root.y
   let flow=g?.32*Math.sin(8*coordX+2*t)+.16*Math.sin(14*t-8*coordX):.05
   r.set(g?.39*coordX+flow:.025,-.84,-.23)
   r.addScaledVector(n,-r.dot(n)).addScaledVector(dir,.365).addScaledVector(n,.58)
   if(g&&root.z>.72&&t>1&&t<1.63)r.multiplyScalar(.76)
   root.toArray(pos,j*9);a.copy(root).add(s).toArray(pos,j*9+3)
   b.copy(root).addScaledVector(r,len*(.4+rnd()*.86)).toArray(pos,j*9+6)
   let l=.78*(rnd()-.64)+.112*Math.sin(63*root.x+6*root.y+4*Math.sin(root.y*9))
   for(let i=0;i<3;i++){n.toArray(normal,j*9+i*3);fiber[j*3+i]=l+(i==2?.43:0)}
 }
 let f=new T.BufferGeometry()
 for(let [k,val,size] of [['position',pos,3],['normal',normal,3],['strand',fiber,1]])f.setAttribute(k,new T.BufferAttribute(val,size))
 let hairs=new T.Mesh(f,material(o.userData.kind,true));o.add(hairs)
}
export const model=makeModel(material,fuzz)
export {finMid,finEnd,wob,dent,blushPower}
