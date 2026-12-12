import * as T from 'three'
import {V,makeModel} from './seal.mjs'

const finMid={value:V(1,.64,1)},finEnd={value:V(1,.36,1)},wob={value:0}
const dent={value:new T.Vector4(0,0,0,0)},blushPower={value:0}
export const jiggle={value:new T.Vector4(0,0,0,0)}
export const floeFrame={
 floeMatrix:{value:new T.Matrix4()},
 floeInvMatrix:{value:new T.Matrix4()},
 sunDir:{value:V(-.72,.28,-.63).normalize()}
}
export const floorShape={
 centre:{value:V()},strain:{value:new T.Vector4()},drift:{value:new T.Vector2()},
 touch:{value:new T.Vector2()}
}

const cache={}
function material(kind,hair=false){
 const id=kind+hair
 if(cache[id])return cache[id]
 // True linear-space colors (calibrated for ACES Filmic -> Gamma 2.2 output without washout!)
 const rgb={
  glass:'0.006,0.004,0.008',
  shine:'1.55,1.50,1.42',
  nose:'0.022,0.009,0.009',
  whisk:'0.085,0.042,0.036',
  lip:'0.075,0.026,0.020',
  mouth:'0.22,0.024,0.030',
  tongue:'0.82,0.16,0.20'
 }
 return cache[id]=new T.ShaderMaterial({
  uniforms:{...floorShape,...floeFrame,finMid,finEnd,dent,wob,blushPower,jiggle},
  side:hair?T.DoubleSide:T.FrontSide,
  vertexShader:`
   uniform mat4 floeMatrix,floeInvMatrix;
   uniform vec3 centre;uniform vec2 drift,touch;uniform vec4 strain,jiggle;
   uniform vec4 dent;uniform float wob;
   varying vec3 pObj,N,wPos;varying float fiber,height,clumpVar;
   ${hair?'attribute float strand; attribute float clump;':''}
   void main(){
    pObj=position;
    vec3 p=position,n=normal;
    fiber=${hair?'strand':'0.0'};
    clumpVar=${hair?'clump':'0.0'};
    ${kind=='coat'?`
     vec3 diff=p-dent.xyz;
     float w=dent.w*exp(-dot(diff,diff)*10.2);
     p-=n*w;
     float yLow=exp(-pow((p.y-.42)*2.4,2.));
     float yMid=exp(-pow((p.y-1.02)*2.1,2.));
     float yTop=smoothstep(.95,2.05,p.y);
     float radial=(wob+jiggle.x*.095)*yLow+jiggle.y*.068*yMid-jiggle.z*.042*yTop;
     p.xz*=1.+radial;
     p.y+=jiggle.z*.055*yTop-jiggle.x*.04*yLow;
     p.x+=jiggle.w*.055*yTop;
     n=normalize(n-diff*20.*w);
    `:`
     float yTopF=smoothstep(.92,2.0,p.y);
     float yMidF=exp(-pow((p.y-1.02)*2.1,2.));
     p.xz*=1.+jiggle.y*.035*yMidF;
     p.y+=jiggle.z*.048*yTopF;
     p.x+=jiggle.w*.045*yTopF;
    `}
    mat4 toFloe=floeInvMatrix*modelMatrix;
    vec4 fpos=toFloe*vec4(p,1.);
    vec3 fn=normalize(mat3(toFloe)*n);

    float clear=strain.x, squeeze=strain.y;
    vec2 offset=fpos.xz-centre.xz;
    float h=fpos.y-clear;
    float zone=h-.26;
    float swell=exp(-5.2*zone*zone);
    float weight=smoothstep(.04,1.62,h);
    float bulge=strain.w*swell;
    vec2 dir=offset-touch;
    vec2 lateral=dir*bulge;
    vec2 inertial=drift*(weight*1.38-.14);
    fpos.xz=centre.xz+offset*strain.z+lateral+inertial;

    float b=.108+.34*squeeze;
    float H=h*(1.-.54*squeeze);
    float k=clamp(.5+.5*H/b,0.,1.);
    fpos.y=clear+.003+mix(H,0.,1.-k)+b*k*(1.-k);

    vec2 tangent=-10.4*zone*lateral+drift*(5.1*weight*(1.-weight));
    fn.xz/=max(.4,strain.z+bulge);
    fn.y=(fn.y-dot(tangent,fn.xz))/max(.14,k*(1.-.54*squeeze));
    fn=normalize(fn);

    height=fpos.y;
    vec4 wp=floeMatrix*fpos;
    wPos=wp.xyz;
    N=normalize(mat3(floeMatrix)*fn);
    gl_Position=projectionMatrix*viewMatrix*wp;
   }`,
  fragmentShader:`
   uniform float blushPower;uniform vec3 finMid,finEnd,sunDir;
   varying vec3 pObj,N,wPos;varying float fiber,height,clumpVar;
   float bell(vec3 q){return exp2(-1.44269*dot(q,q));}
   void main(){
    vec3 n=normalize(N);
    vec3 v=normalize(cameraPosition-wPos);
    vec3 sun=normalize(sunDir);
    vec3 key=normalize(vec3(-.66,.74,.48));
    float nd=clamp(dot(n,v),0.,1.);
    float ndKey=dot(n,key);
    float ndSun=dot(n,sun);
    vec3 col;
    ${rgb[kind]?`
     col=vec3(${rgb[kind]});
     ${kind=='glass'||kind=='nose'?`
      vec3 r=reflect(-v,n);
      vec3 skyRefl=mix(vec3(.07,.14,.28),vec3(.95,.46,.24),smoothstep(-.1,.45,dot(r,sun)));
      float specKey=pow(max(0.,dot(r,key)),${kind=='glass'?'76.':'34.'});
      float specSun=pow(max(0.,dot(r,sun)),${kind=='glass'?'46.':'22.'});
      col+=skyRefl*(.12+.22*pow(1.-nd,2.5));
      col+=vec3(1.15,.98,.86)*specKey*${kind=='glass'?'.72':'.28'};
      col+=vec3(1.45,.82,.42)*specSun*${kind=='glass'?'.45':'.22'};
      col+=vec3(.05,.14,.22)*smoothstep(.15,.92,-r.y);
     `:''}
    `:`
     // Calibrated LINEAR plush fur lighting: rich sculptural form, creamy highlights, rosy-lavender shadows!
     float wrapKey=clamp((ndKey+.52)/1.52,0.,1.);
     float lit=smoothstep(.04,.94,wrapKey);
     vec3 shadowCol=vec3(.24,.28,.44);
     vec3 midCol=vec3(.64,.59,.57);
     vec3 warmCol=vec3(.92,.82,.72);
     col=mix(shadowCol,midCol,smoothstep(0.,.56,lit));
     col=mix(col,warmCol,smoothstep(.42,1.,lit));

     // Warm peach subsurface scattering at shadow terminator
     float sssTerminator=exp(-pow((ndKey-.04)*2.5,2.));
     col+=vec3(.13,.048,.032)*sssTerminator;

     // Velvet plush rim halo: crisp sunset gold on backlit edge, soft polar sky blue on opposite rim
     float grazing=pow(1.-nd,2.35);
     float sunRim=smoothstep(-.18,.88,ndSun)*pow(1.-nd,2.45);
     vec3 skyRimCol=vec3(.14,.28,.50);
     vec3 sunRimCol=vec3(1.32,.66,.28);
     col+=mix(skyRimCol,sunRimCol,smoothstep(-.2,.78,ndSun))*grazing*.52;
     col+=vec3(1.18,.56,.22)*sunRim*.42;

     // Cool glacial bounce light from snow beneath
     col+=vec3(.045,.105,.165)*smoothstep(.06,.92,-n.y);
     col+=vec3(.035,.042,.065)*smoothstep(.25,.95,n.y);

     vec3 q=vec3(abs(pObj.x),pObj.yz);
     ${kind=='coat'?`
      // Sweet juicy peach-pink blush cheeks (vivid & natural in linear space!)
      float cheek=bell((q-vec3(.645,1.158,.96))*vec3(4.0,7.0,2.1));
      col=mix(col,col*vec3(1.18,.46,.50)+vec3(.16,.01,.02),clamp(cheek*(.72+.48*blushPower),0.,.92));
      // Warm rosy-brown occlusion pockets around eyes & whisker pads for crisp cute facial read
      col*=1.-vec3(.16,.21,.22)*bell((q-vec3(.438,1.385,1.02))*vec3(6.2,5.8,4.0));
      col*=1.-vec3(.18,.22,.23)*bell((q-vec3(.075,1.135,1.19))*vec3(4.3,5.8,4.0));
      // Soft flipper contact shadow on torso
      float shadow=bell((q-finMid+vec3(0.,.03,.06))*vec3(4.1,3.6,3.5));
      shadow+=.68*bell((q-finEnd+vec3(0.,.042,.068))*vec3(4.1,3.9,3.6));
      col*=1.-vec3(.24,.24,.20)*clamp(shadow,0.,.75);
      // Soft creamy belly highlight
      col+=vec3(.04,.032,.024)*bell((q-vec3(.20,.64,1.13))*vec3(1.6,1.9,2.0));
     `:kind=='cream'?'col=col*vec3(1.06,.98,.91)+vec3(.035,.024,.014);':kind=='flipper'?'col*=vec3(1.02,.99,.97);col*=1.-vec3(.14,.13,.10)*smoothstep(-.38,.0,pObj.y);':`
      // Subtle shading along rear tail root & between the paired hind-flipper fan lobes so the heart shape pops!
      float rootCrease=smoothstep(-.22,.02,pObj.z);
      col*=mix(vec3(1.03,.98,.95),vec3(.78,.79,.86),rootCrease*.65);
     `}

     // Rich cool-blue ambient occlusion where belly kisses snow
     float groundAO=1.-smoothstep(.005,.38,height);
     col=mix(col,col*vec3(.52,.60,.78),groundAO*.68);

     // Plush fiber highlight & soft macro clump variation
     float yarn=fract(sin(dot(floor((pObj.xz+pObj.y*.25)*320.),vec2(2.13,77.1)))*1384.39);
     col+=fiber*(.11+.05*grazing)+clumpVar*.045+(yarn-.5)*.015;
    `}
    gl_FragColor=vec4(max(col,vec3(0.)),1.);
   }`
 })
}

let seed=2010
export const rnd=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296

function fuzz(o,count,len){
 const geo=o.geometry,P=geo.attributes.position,N=geo.attributes.normal,I=geo.index.array
 const a=V(),b=V(),c=V(),dir=V(),s=V(),r=V(),root=V(),n=V()
 let area=0,cdf=[]
 for(let i=0;i<I.length;i+=3){
  a.fromBufferAttribute(P,I[i]);b.fromBufferAttribute(P,I[i+1]);c.fromBufferAttribute(P,I[i+2])
  area+=b.sub(a).cross(c.sub(a)).length()
  cdf.push(area)
 }
 let pos=new Float32Array(9*count),normal=new Float32Array(9*count)
 let fiber=new Float32Array(count*3),clump=new Float32Array(count*3)
 const isCoat=o.userData.kind==='coat'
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
  const cx=Math.sin(root.x*11.5+root.y*4.2+Math.cos(root.z*9.1))
  const cy=Math.cos(root.y*13.2-root.z*7.4+Math.sin(root.x*8.3))
  const cz=Math.sin(root.z*10.7+root.x*6.8)

  dir.set(rnd()-.5,rnd()-.5,rnd()-.5)
  s.crossVectors(dir,n).normalize().multiplyScalar(len*.155)

  let coordX=root.x,t=root.y
  let flow=isCoat?.28*Math.sin(7.5*coordX+2*t)+.14*Math.sin(13*t-7*coordX):.05
  r.set((isCoat?.36*coordX+flow:.025)+cx*.16,-.82+cy*.14,-.22+cz*.15)
  r.addScaledVector(n,-r.dot(n)).addScaledVector(dir,.28).addScaledVector(n,.54)

  let localLen=len*(.46+rnd()*.78)
  if(isCoat&&root.z>.72&&t>.95&&t<1.62)localLen*=.66
  else if(isCoat&&t>1.48)localLen*=1.08

  root.toArray(pos,j*9)
  a.copy(root).add(s).toArray(pos,j*9+3)
  b.copy(root).addScaledVector(r,localLen).toArray(pos,j*9+6)

  let l=.68*(rnd()-.62)+.10*Math.sin(54*root.x+6*root.y+3.5*Math.sin(root.y*8))
  let cv=.45*cx+.35*cy+.2*cz
  for(let i=0;i<3;i++){
   n.toArray(normal,j*9+i*3)
   fiber[j*3+i]=l+(i==2?.46:0)
   clump[j*3+i]=cv*(i==2?1:.45)
  }
 }
 let f=new T.BufferGeometry()
 for(let [k,val,size] of [['position',pos,3],['normal',normal,3],['strand',fiber,1],['clump',clump,1]]){
  f.setAttribute(k,new T.BufferAttribute(val,size))
 }
 let hairs=new T.Mesh(f,material(o.userData.kind,true))
 o.add(hairs)
}

export const model=makeModel(material,fuzz)
export {finMid,finEnd,wob,dent,blushPower}
