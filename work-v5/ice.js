import * as T from 'three'
import {V} from './seal.mjs'
import {rnd} from './plush'

export const WATER_Y=-0.52
const MAX_RIPPLES=28
const MAX_SHOCKS=4
const SUN_DIR=V(-.62,.22,-.75).normalize()

// Enlarged arena iceberg radius (~5.25m, nearly 2x area for 2-player Sumo battles!)
export function floeRadius(a){
 return 5.25+.14*Math.sin(a*3.0+.4)+.10*Math.sin(a*5.0-1.1)+.065*Math.cos(a*8.0+.7)+.035*Math.sin(a*13.0)
}

export function world(scene){
 const ripples=Array.from({length:MAX_RIPPLES},()=>new T.Vector4(0,0,-99,0))
 const shocks=Array.from({length:MAX_SHOCKS},()=>new T.Vector4(0,0,-99,0))
 let rippleHead=0,shockHead=0

 const U={
  clock:{value:0},
  sunDir:{value:SUN_DIR.clone()},
  waterY:{value:WATER_Y},
  scale:{value:new T.Vector2(1.0,1.0)},
  floeHeave:{value:0},
  floeTilt:{value:new T.Vector2(0,0)},
  // Dual-seal dynamic shadows & arena ground rings in floe-local coordinates
  spots:{value:[V(-2.2,0,0),V(2.2,0,0)]},
  tails:{value:[V(-2.2,0,-1.3),V(2.2,0,-1.3)]},
  sws:{value:new T.Vector2(1,1)},
  aliveMask:{value:new T.Vector2(1,1)},
  charges:{value:new T.Vector2(0,0)},
  foots:{value:[new T.Vector4(0,0,1,1),new T.Vector4(0,0,1,1)]},
  pressures:{value:[new T.Vector2(0,0),new T.Vector2(0,0)]},
  pads:{value:[V(),V(),V(),V()]},
  ripples:{value:ripples},
  shocks:{value:shocks}
 }

 // =========================================================================
 // 1. 3D GOLDEN-HOUR ARCTIC SKY DOME
 // =========================================================================
 const sky=new T.Mesh(
  new T.SphereGeometry(190,48,32),
  new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:U,
   vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
    uniform float clock;uniform vec3 sunDir;varying vec3 dir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float fbm(vec2 p){
     float v=0.,a=.5;mat2 m=mat2(.8,-.6,.6,.8);
     for(int i=0;i<5;i++){v+=a*noise(p);p=m*p*2.03+vec2(17.1,9.3);a*=.5;}
     return v;
    }
    void main(){
     vec3 d=normalize(dir),sun=normalize(sunDir);
     float y=clamp(d.y,0.,1.),sDot=max(0.,dot(d,sun));
     vec3 zenith=vec3(.025,.085,.24);
     vec3 midSky=vec3(.18,.22,.42);
     vec3 horizon=vec3(.92,.38,.22);
     vec3 col=mix(horizon,midSky,smoothstep(0.,.20,y));
     col=mix(col,zenith,smoothstep(.14,.62,y));
     col+=vec3(.62,.24,.08)*pow(sDot,3.2)*(1.-.65*y);
     col+=vec3(1.35,.68,.28)*pow(sDot,20.)*.75;
     col+=vec3(3.2,2.1,1.15)*smoothstep(.9965,.9992,sDot);
     if(d.y>.01){
      vec2 cuv=d.xz/(d.y+.16)*1.45+vec2(clock*.009,-clock*.004);
      float c1=fbm(cuv*1.12);
      float c2=fbm(cuv*2.35+vec2(c1*1.3,-c1*.8)+vec2(clock*.005,0.));
      float cloud=smoothstep(.45,.80,c1*.66+c2*.38)*smoothstep(.01,.10,d.y)*smoothstep(.75,.20,d.y);
      float cSun=fbm(cuv*1.12+sun.xz*.14);
      float rim=clamp((c1-cSun)*2.5+.5,0.,1.);
      vec3 cloudDark=mix(vec3(.14,.16,.30),vec3(.42,.22,.28),pow(sDot,1.5));
      vec3 cloudLit=mix(vec3(.88,.48,.36),vec3(1.65,.88,.44),pow(sDot,2.4));
      col=mix(col,mix(cloudDark,cloudLit,smoothstep(.15,.85,rim)),cloud*.86);
     }
     if(d.y<0.)col=mix(col,vec3(.012,.05,.12),smoothstep(0.,-.06,d.y));
     gl_FragColor=vec4(col,1.);
    }`
  })
 )
 sky.frustumCulled=false;sky.renderOrder=-100
 scene.add(sky)

 // =========================================================================
 // 2. DISTANT 3D ARCTIC FJORD MOUNTAINS, TABULAR ICEBERGS & LIGHTHOUSE
 // =========================================================================
 const envGroup=new T.Group()
 scene.add(envGroup)

 const bergMat=new T.ShaderMaterial({
  uniforms:U,
  vertexShader:`varying vec3 vN,vW;void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`
   uniform vec3 sunDir;varying vec3 vN,vW;
   void main(){
    vec3 fN=normalize(cross(dFdx(vW),dFdy(vW)));
    vec3 n=normalize(mix(normalize(vN),fN,.55));
    vec3 sun=normalize(sunDir);
    float lit=smoothstep(-.22,.82,dot(n,sun));
    vec3 snowShadow=vec3(.07,.15,.30),snowLit=vec3(.98,.58,.42);
    vec3 rockShadow=vec3(.035,.07,.15),rockLit=vec3(.28,.19,.24);
    float snowMask=smoothstep(.26,.62,n.y+.12*sin(vW.x*.16+vW.z*.12));
    vec3 col=mix(mix(rockShadow,rockLit,lit),mix(snowShadow,snowLit,lit),snowMask);
    col=mix(col,vec3(.05,.28,.38),smoothstep(2.2,-.5,vW.y)*.45);
    float dist=length(vW.xz);
    vec3 v=normalize(vW-cameraPosition);
    vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(max(0.,dot(v,sun)),2.2));
    col=mix(col,fogCol,clamp(1.-exp(-pow(max(0.,dist-28.)*.013,1.4)),0.,.80));
    gl_FragColor=vec4(col,1.);
   }`
 })

 function addMountainRange(){
  const g=new T.PlaneGeometry(240,42,150,24)
  g.rotateX(-Math.PI/2)
  const P=g.attributes.position
  for(let i=0;i<P.count;i++){
   let x=P.getX(i),z=P.getZ(i)
   const arcZ=-78+Math.pow(x*.012,2)*24+z
   const normZ=(z+21)/42
   const profileEnv=Math.sin(Math.PI*Math.min(1,Math.max(0,normZ)))
   const r1=Math.abs(Math.sin(x*.044+.6))*13.5
   const r2=Math.abs(Math.cos(x*.10-1.2))*6.5
   const r3=Math.sin(x*.22+z*.18)*2.2+Math.cos(x*.39-z*.25)*1.1
   const pass=1-.48*Math.exp(-Math.pow((x+14)/20,2))
   const h=Math.max(-1.8,(r1+r2+r3)*profileEnv*pass-1.2)
   P.setXYZ(i,x,h,arcZ)
  }
  g.computeVertexNormals()
  const range=new T.Mesh(g,bergMat)
  range.position.y=WATER_Y
  envGroup.add(range)

  const bergs=[
   {x:-38,z:-44,rx:12.5,ry:4.0,rz:8.0,seed:2.1},
   {x:-20,z:-56,rx:10.5,ry:3.0,rz:7.0,seed:4.7},
   {x:32,z:-46,rx:13.5,ry:4.4,rz:8.5,seed:7.9}
  ]
  for(const b of bergs){
   const bg=new T.CylinderGeometry(.68,1.05,1,24,6)
   const bp=bg.attributes.position
   for(let i=0;i<bp.count;i++){
    let x=bp.getX(i),y=bp.getY(i)+.5,z=bp.getZ(i)
    const a=Math.atan2(z,x)
    const n=1+.22*Math.sin(a*3+b.seed)+.14*Math.cos(a*5-b.seed)+.08*Math.sin(y*6+a*4)
    const slope=1+.25*Math.sin(a*2+b.seed)*y
    bp.setXYZ(i,x*b.rx*n,y*b.ry*slope-.8,z*b.rz*n)
   }
   bg.computeVertexNormals()
   const m=new T.Mesh(bg,bergMat)
   m.position.set(b.x,WATER_Y,b.z)
   envGroup.add(m)
  }
 }
 addMountainRange()

 function addLighthouse(){
  const skerry=new T.Group()
  skerry.position.set(17.5,WATER_Y,-26.5)
  skerry.scale.setScalar(.82)
  const rockG=new T.DodecahedronGeometry(4.2,2)
  const rp=rockG.attributes.position
  for(let i=0;i<rp.count;i++){
   let x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i)
   const n=1+.18*Math.sin(x*1.3+z*.9)+.12*Math.cos(z*1.7-x)
   rp.setXYZ(i,x*1.32*n,y*.38*n+.05,z*1.02*n)
  }
  rockG.computeVertexNormals()
  skerry.add(new T.Mesh(rockG,bergMat))

  const towerMat=new T.ShaderMaterial({
   uniforms:U,
   vertexShader:`varying vec3 vN,vW;varying float vH;void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);vH=position.y;gl_Position=projectionMatrix*viewMatrix*wp;}`,
   fragmentShader:`
    uniform vec3 sunDir;varying vec3 vN,vW;varying float vH;
    void main(){
     vec3 n=normalize(vN),sun=normalize(sunDir);
     float stripe=step(.5,fract(vH*.52+.12));
     vec3 base=mix(vec3(.65,.06,.05),vec3(.86,.80,.74),stripe);
     float lit=smoothstep(-.25,.85,dot(n,sun));
     vec3 col=base*mix(vec3(.18,.24,.40),vec3(1.18,.78,.56),lit);
     float dist=length(vW.xz);
     vec3 v=normalize(vW-cameraPosition);
     vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(max(0.,dot(v,sun)),2.2));
     col=mix(col,fogCol,clamp(1.-exp(-pow(max(0.,dist-28.)*.013,1.4)),0.,.72));
     gl_FragColor=vec4(col,1.);
    }`
  })
  const tower=new T.Mesh(new T.CylinderGeometry(.56,.96,4.5,18),towerMat)
  tower.position.set(0,2.85,0);skerry.add(tower)

  const lanternMat=new T.ShaderMaterial({
   uniforms:U,
   vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float clock;void main(){float p=.88+.12*sin(clock*2.2);gl_FragColor=vec4(vec3(2.8,1.75,.72)*p,1.);}`
  })
  const lantern=new T.Mesh(new T.CylinderGeometry(.52,.52,.82,16),lanternMat)
  lantern.position.set(0,5.42,0);skerry.add(lantern)
  const roof=new T.Mesh(new T.ConeGeometry(.76,.95,16),towerMat)
  roof.position.set(0,6.28,0);skerry.add(roof)
  const cabin=new T.Mesh(new T.BoxGeometry(1.75,1.12,1.45),towerMat)
  cabin.position.set(-2.05,1.45,.5);cabin.rotation.y=.28;skerry.add(cabin)
  const win=new T.Mesh(new T.PlaneGeometry(.42,.42),lanternMat)
  win.position.set(-1.82,1.42,1.24);win.rotation.y=.28;skerry.add(win)

  envGroup.add(skerry)
 }
 addLighthouse()

 // =========================================================================
 // 3. ENLARGED HERO SUMO ICEBERG (Circular 5.25m Dohyo + Deep Glowing Underwater Hull!)
 // =========================================================================
 const floeRig=new T.Group()
 scene.add(floeRig)
 const floeScale=new T.Group()
 floeRig.add(floeScale)

 function buildHeroIceberg(){
  const segs=96
  const rings=[
   [0.000,  0.008, 1.0, 0.0],
   [0.340,  0.006, 1.0, 0.0],
   [0.680,  0.003, 1.0, 0.0],
   [0.880,  0.000, 1.0, 0.0],
   [0.958, -0.028, 1.0, 0.0],
   [1.005, -0.125, 0.96, 0.12],
   [1.016, -0.240, 0.52, 0.68],
   [0.985, -0.380, 0.04, 1.00],
   [0.955, -0.510, 0.00, 1.00], // Wave-cut notch right at WATER_Y = -0.52
   [1.060, -0.760, 0.00, 0.85], // Wide glowing underwater ice shelf!
   [1.175, -1.180, 0.00, 0.60],
   [1.140, -1.720, 0.00, 0.45],
   [0.985, -2.420, 0.00, 0.30],
   [0.720, -3.180, 0.00, 0.20],
   [0.360, -3.860, 0.00, 0.10],
   [0.000, -4.220, 0.00, 0.00]
  ]
  const pts=[],uvs=[],meta=[],idx=[]
  const rn=rings.length
  for(let i=0;i<=segs;i++){
   const a=Math.PI*2*i/segs
   const baseR=floeRadius(a)
   const facet1=Math.sin(a*10.0+.5)*.036+Math.cos(a*17.0-1.2)*.020
   const facet2=Math.sin(a*6.0+2.1)*.078+Math.cos(a*11.0+.4)*.044
   const c=Math.cos(a),s=Math.sin(a)
   for(let j=0;j<rn;j++){
    const [rs,ry,sm,cm]=rings[j]
    let rad=baseR*rs,y=ry
    if(j>=6&&j<=8){
     rad+=facet1*baseR
     y+=Math.sin(a*12+j*1.7)*.03
    }else if(j>=9&&j<=14){
     rad+=facet2*baseR*(1-Math.abs(j-10.5)*.14)
     y+=Math.cos(a*7-j*1.3)*.09
    }
    pts.push(c*rad,y,s*rad)
    uvs.push(rs,a/(Math.PI*2))
    meta.push(sm,cm)
   }
  }
  for(let i=0;i<segs;i++){
   for(let j=0;j<rn-1;j++){
    const p=i*rn+j,k=(i+1)*rn+j
    idx.push(p,k+1,p+1,p,k,k+1)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geo.setAttribute('aMeta',new T.Float32BufferAttribute(meta,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const N=geo.attributes.normal
  for(let j=0;j<rn;j++){
   const a=j,b=segs*rn+j
   const m=V().fromBufferAttribute(N,a).add(V().fromBufferAttribute(N,b)).normalize()
   N.setXYZ(a,...m);N.setXYZ(b,...m)
  }

  const mat=new T.ShaderMaterial({
   uniforms:U,
   vertexShader:`
    attribute vec2 aMeta;
    varying vec3 vLocal,vW,vN;varying vec2 vUv,vMeta;
    void main(){
     vLocal=position;vUv=uv;vMeta=aMeta;
     vec4 wp=modelMatrix*vec4(position,1.);
     vW=wp.xyz;
     vN=normalize(mat3(modelMatrix)*normal);
     gl_Position=projectionMatrix*viewMatrix*wp;
    }`,
   fragmentShader:`
    uniform float clock,waterY;
    uniform vec3 sunDir,spots[2],tails[2],pads[4];
    uniform vec4 foots[2],shocks[${MAX_SHOCKS}];
    uniform vec2 pressures[2],scale,sws,aliveMask,charges;
    varying vec3 vLocal,vW,vN;varying vec2 vUv,vMeta;

    float hash(vec2 p){return fract(sin(dot(p,vec2(41.27,289.61)))*978.823);}
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float caustics(vec2 p,float t){
     vec2 p1=p*1.45+vec2(t*.26,-t*.20);
     vec2 p2=p*2.05+vec2(-t*.21,t*.28);
     float w1=abs(sin(p1.x+sin(p1.y*1.4+t*.6))+.6*cos(p1.y-sin(p1.x*1.2-t*.5)));
     float w2=abs(cos(p2.x-sin(p2.y*1.3-t*.55))+.6*sin(p2.y+cos(p2.x*1.5+t*.45)));
     return pow(1.-clamp(min(w1,w2)*.55,0.,1.),3.4);
    }

    void main(){
     vec3 smoothN=normalize(vN);
     vec3 flatN=normalize(cross(dFdx(vW),dFdy(vW)));
     float cliffFactor=smoothstep(.15,.85,vMeta.y);
     vec3 n=normalize(mix(smoothN,flatN,cliffFactor*.58));

     vec3 v=normalize(cameraPosition-vW);
     vec3 sun=normalize(sunDir);
     vec3 key=normalize(vec3(-.58,.82,.42));
     vec2 P=vLocal.xz;
     float ndl=dot(n,sun),ndKey=dot(n,key);

     // --- A. TOP SNOW ARENA (Sumo Dohyo ring + traditional Shikiri starting lines + slippery outer edge) ---
     float grain=noise(P*3.4)*.036+noise(P*1.1)*.064+noise(22.*P)*.022;
     float snowLit=smoothstep(-.30,.95,ndKey);
     vec3 snowCool=vec3(.20,.38,.58);
     vec3 snowWarm=vec3(.68,.63,.62);
     vec3 snowCol=mix(snowCool,snowWarm,snowLit)+grain-.046;
     float warmBias=clamp(.48-.09*P.x-.06*P.y,0.,1.);
     snowCol+=vec3(.13,.052,.016)*warmBias*smoothstep(-.2,.85,ndl);

     float rad=length(P);
     float theta=atan(P.y,P.x);
     // Slight glacial-blue tint on the dangerous outer rim outside the Dohyo rope so players feel the cliff edge!
     float rimDanger=smoothstep(4.42,5.15,rad);
     snowCol=mix(snowCol,vec3(.24,.56,.76),rimDanger*.36);

     // Sumo Dohyo ceremonial ring (r = 4.35 & woven rope at 4.52)
     float wear=.74+.22*noise(P*28.);
     float innerGroove=1.-smoothstep(.028,.075,abs(rad-4.35));
     float outerStraw=(1.-smoothstep(.045,.082,abs(rad-4.53)))*smoothstep(-.68,-.22,sin(theta*64.));
     // Traditional Sumo starting lines (Shikiri-sen) on left & right of center!
     float shikiri=(1.-smoothstep(.025,.055,abs(abs(P.x)-1.35)))*(1.-smoothstep(.78,.88,abs(P.y)));
     // Subtle center diamond emblem
     float centerMark=1.-smoothstep(.02,.05,abs(abs(P.x)+abs(P.y)-.42));

     snowCol*=1.-.15*smoothstep(.015,.055,rad-4.29)*(1.-smoothstep(.055,.095,rad-4.29));
     snowCol=mix(snowCol,vec3(.96,.74,.40),wear*(innerGroove*.90+outerStraw*.78));
     snowCol=mix(snowCol,vec3(.92,.88,.80),wear*(shikiri*.62+centerMark*.38));

     // Crisp sparkling snow crystals
     vec2 spGrid=floor(P*28.);
     float spRnd=hash(spGrid);
     float sparkle=smoothstep(.948,1.,spRnd)*pow(max(0.,sin(clock*2.6+spRnd*95.+v.x*8.)),10.);
     snowCol+=vec3(1.60,1.22,.86)*sparkle*.90;

     // --- B. ABOVE-WATER GLACIAL ICE CLIFF ---
     float iceVeins=noise(vec2(theta*15.,vLocal.y*10.))*.18+noise(P*4.5)*.10;
     float cliffLit=smoothstep(-.35,.9,ndl);
     vec3 iceDeep=vec3(.028,.24,.44),iceMid=vec3(.14,.56,.74),iceRim=vec3(.95,.68,.52);
     vec3 cliffCol=mix(iceDeep,iceMid,clamp(.28+.58*cliffLit+iceVeins,0.,1.));
     float sss=pow(clamp(dot(-v,sun)*.5+.5,0.,1.),3.)*.34+pow(1.-max(0.,dot(n,v)),2.2)*.24;
     cliffCol+=vec3(.04,.38,.48)*sss;
     cliffCol=mix(cliffCol,iceRim,smoothstep(.52,.98,ndl)*.35);
     float wetBand=smoothstep(.28,.0,abs(vW.y-waterY));
     cliffCol+=vec3(1.35,.82,.48)*pow(max(0.,dot(reflect(-v,n),sun)),34.)*(.25+.75*wetBand);

     float snowBlend=smoothstep(.24,.82,vMeta.x+(grain-.052)*1.8);
     vec3 base=mix(cliffCol,snowCol,snowBlend);

     // --- C. DUAL-SEAL SHADOWS, SUBTLE P1/P2 PLAYER RINGS & IMPACT SHOCKWAVES ---
     if(vLocal.y>-.22){
      vec2 floeXZ=P*scale;
      float totalShade=0.,totalCore=0.;
      for(int s=0;s<2;s++){
       float alive=s==0?aliveMask.x:aliveMask.y;
       if(alive<.01)continue;
       vec3 sp=spots[s];
       vec2 d=floeXZ-sp.xz;
       float h=max(0.,sp.y);
       float swv=s==0?sws.x:sws.y;
       vec4 ft=foots[s];
       vec2 pr=pressures[s];
       vec2 F=(d-ft.xy)/max(ft.zw,vec2(.05));
       float rho=pr.x;
       float ellipse=max(0.,(dot(F,F)-2.*F.x*F.y*rho)/max(.1,1.-rho*rho));
       float density=exp(-ellipse*.96);
       vec2 castOff=vec2(.56,.44)*(1.+h*.46);
       float castDist=length((d-castOff)*vec2(.82,1.));
       float broad=.40*exp(-pow(castDist/(swv*1.12+.22*h),2.3))/(1.+h*.55);
       float occlusion=.26*exp(-dot(d,d)*.95/(swv*swv)-h*2.5);
       float contact=(.70+pr.y*.38)*density*exp(-h*10.5);
       for(int j=0;j<2;j++){
        vec3 pd=pads[s*2+j];
        vec2 diff=floeXZ-pd.xz;
        contact+=.34*exp(-11.*dot(diff,diff)-4.8*max(0.,pd.y));
       }
       totalShade+=alive*(broad+occlusion+contact);
       totalCore+=alive*(1.-smoothstep(.46,1.02,ellipse))*exp(-13.*h);
       vec2 st=floeXZ-tails[s].xz;
       totalShade+=alive*.32*exp(-4.0*dot(st,st)-4.*max(0.,tails[s].y-.14));

       // Subtle high-readability P1 (sky cyan) / P2 (coral sunset) player ring on snow + charge pulse!
       float ch=s==0?charges.x:charges.y;
       float pDist=length(d);
       float ringR=1.36+ch*.24;
       float ring=(1.-smoothstep(.02,.095,abs(pDist-ringR)))*exp(-h*1.8)*alive;
       vec3 pCol=s==0?vec3(.24,.78,1.15):vec3(1.18,.44,.32);
       base=mix(base,pCol,ring*(.30+.48*ch)*snowBlend);
      }
      base=mix(base,vec3(.07,.16,.34),min(.86,totalShade)*snowBlend);
      base=mix(base,vec3(.04,.09,.22),min(.68,.60*totalCore)*snowBlend);

      // Expanding icy shockwave rings on charged jump slams!
      for(int i=0;i<${MAX_SHOCKS};i++){
       vec4 sk=shocks[i];
       float age=clock-sk.z;
       if(age>0.&&age<.75&&sk.w>.01){
        float rNow=.75+age*5.8;
        float distS=length(floeXZ-sk.xy);
        float band=exp(-pow((distS-rNow)*4.2,2.))*pow(1.-age/.75,1.5)*sk.w;
        base+=vec3(.65,1.15,1.45)*band*snowBlend;
       }
      }
     }

     // --- D. SUBMERGED ICEBERG HULL (Beer-Lambert depth absorption + caustics!) ---
     float subDepth=waterY-vW.y;
     if(subDepth>-.04){
      float subMask=smoothstep(-.04,.08,subDepth);
      float dClamped=max(0.,subDepth);
      vec3 absorption=exp(-vec3(1.25,.36,.22)*dClamped*1.05);
      vec3 brightSubIce=vec3(.12,.88,.90)*(.68+.42*smoothstep(-.4,.85,ndl));
      vec3 deepSea=vec3(.006,.042,.11);
      vec3 subCol=mix(deepSea,brightSubIce,absorption);
      float cWeb=caustics(vW.xz*.85+vW.y*.32,clock)*exp(-dClamped*.65)*smoothstep(-.2,.75,n.y+.38);
      subCol+=vec3(.32,.98,.94)*cWeb*.76;
      subCol+=vec3(.06,.52,.62)*pow(1.-max(0.,dot(n,v)),2.2)*exp(-dClamped*.68)*.28;
      base=mix(base,subCol,subMask);
     }

     gl_FragColor=vec4(base,1.);
    }`
  })

  const iceberg=new T.Mesh(geo,mat)
  iceberg.renderOrder=1
  floeScale.add(iceberg)
 }
 buildHeroIceberg()

 // Snow pebbles along outer cornice (sparse & low so they never block gameplay sightlines)
 const pebbleMat=new T.ShaderMaterial({
  uniforms:U,
  vertexShader:`varying vec3 vN,vW;void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`uniform vec3 sunDir;varying vec3 vN,vW;void main(){vec3 n=normalize(vN);float l=smoothstep(-.3,.9,dot(n,normalize(sunDir)));vec3 col=mix(vec3(.14,.36,.56),vec3(.88,.76,.68),clamp(n.y*.55+l*.55,0.,1.));gl_FragColor=vec4(col,1.);}`
 })
 for(let j=0;j<14;j++){
  const a=j*2.39996+.2
  const r=floeRadius(a)-.24+rnd()*.08
  for(let i=0;i<2;i++){
   const stone=new T.Mesh(new T.IcosahedronGeometry(.07+rnd()*.065,1),pebbleMat)
   stone.position.set(Math.cos(a+.055*i)*r,-.015,Math.sin(a+.055*i)*r)
   stone.scale.set(.92,.40+rnd()*.42,.92).multiplyScalar(1-i*.28)
   stone.rotation.set(rnd(),rnd()*3,rnd())
   stone.renderOrder=2
   floeScale.add(stone)
  }
 }

 // =========================================================================
 // 4. MIDGROUND DRIFTING SATELLITE ICE FLOES (Pushed wide around enlarged arena!)
 // =========================================================================
 const satellites=[]
 const satConfigs=[
  {x:-12.8,z:-7.8,r:1.85,h:.24,d:1.25,ph:.4},
  {x:13.2,z:-9.2,r:2.10,h:.28,d:1.40,ph:1.7},
  {x:-16.8,z:-17.5,r:2.65,h:.38,d:1.65,ph:2.9},
  {x:16.5,z:-19.2,r:2.35,h:.34,d:1.50,ph:4.1},
  {x:-7.5,z:-22.5,r:1.95,h:.26,d:1.25,ph:5.3},
  {x:6.5,z:-26.0,r:2.75,h:.44,d:1.80,ph:.9},
  {x:-17.2,z:2.5,r:1.55,h:.20,d:1.05,ph:2.2},
  {x:17.0,z:3.2,r:1.45,h:.19,d:1.00,ph:3.6}
 ]
 const satMat=new T.ShaderMaterial({
  uniforms:U,
  vertexShader:`varying vec3 vN,vW;void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`
   uniform vec3 sunDir;uniform float waterY;varying vec3 vN,vW;
   void main(){
    vec3 flatN=normalize(cross(dFdx(vW),dFdy(vW)));
    vec3 n=normalize(mix(normalize(vN),flatN,.5));
    vec3 sun=normalize(sunDir);
    float l=smoothstep(-.3,.9,dot(n,sun));
    vec3 col=mix(vec3(.12,.34,.52),vec3(.88,.68,.56),clamp(n.y*.62+l*.48,0.,1.));
    float sub=waterY-vW.y;
    if(sub>0.){
     vec3 absrp=exp(-vec3(1.4,.42,.26)*sub*1.25);
     col=mix(vec3(.006,.042,.11),vec3(.10,.76,.80),absrp);
    }
    float dist=length(vW.xz);
    vec3 v=normalize(vW-cameraPosition);
    vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(max(0.,dot(v,sun)),2.2));
    col=mix(col,fogCol,clamp(1.-exp(-pow(max(0.,dist-24.)*.014,1.4)),0.,.75));
    gl_FragColor=vec4(col,1.);
   }`
 })
 for(const sc of satConfigs){
  const g=new T.CylinderGeometry(sc.r*.88,sc.r*.52,sc.h+sc.d,14,5)
  const P=g.attributes.position
  for(let i=0;i<P.count;i++){
   let x=P.getX(i),y=P.getY(i),z=P.getZ(i)
   const ang=Math.atan2(z,x)
   const bulge=y<0&&y>-sc.d*.45?1.16:1.0
   const n=(1+.22*Math.sin(ang*3+sc.ph)+.12*Math.cos(ang*5-sc.ph))*bulge
   P.setXYZ(i,x*n,y-(sc.d-sc.h)*.5,z*n)
  }
  g.computeVertexNormals()
  const m=new T.Mesh(g,satMat)
  m.position.set(sc.x,WATER_Y,sc.z)
  m.renderOrder=1
  scene.add(m)
  satellites.push({mesh:m,cfg:sc})
 }

 // =========================================================================
 // 5. FULL 3D INTERACTIVE OCEAN SURFACE (28 Live Ripples + Organic Shoreline Foam)
 // =========================================================================
 function buildOcean(){
  const radial=98,angular=144
  const pos=[],idx=[]
  for(let j=0;j<=radial;j++){
   const t=j/radial
   const r=2.0+12.5*t+155.0*Math.pow(t,3.4)
   for(let i=0;i<=angular;i++){
    const a=Math.PI*2*i/angular
    pos.push(Math.cos(a)*r,WATER_Y,Math.sin(a)*r)
   }
  }
  const stride=angular+1
  for(let j=0;j<radial;j++){
   for(let i=0;i<angular;i++){
    const p=j*stride+i
    idx.push(p,p+1,p+stride,p+1,p+stride+1,p+stride)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx)

  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:U,
   vertexShader:`
    uniform float clock;uniform vec4 ripples[${MAX_RIPPLES}];
    varying vec3 vW;varying float vRippleCrest;
    void main(){
     vec3 p=position;
     float dist=length(p.xz);
     float atten=smoothstep(160.,20.,dist);
     float w=.052*sin(p.x*.48+p.z*.36-clock*1.45)+.036*sin(p.x*-.42+p.z*.70-clock*1.85)+.020*sin(p.x*1.05-p.z*.88+clock*2.25);
     w*=atten;
     float rSum=0.,crest=0.;
     for(int i=0;i<${MAX_RIPPLES};i++){
      vec4 rp=ripples[i];
      float age=clock-rp.z;
      if(age>0.&&age<5.4&&rp.w>.001){
       float d=length(p.xz-rp.xy);
       float diff=d-age*3.35;
       float env=exp(-diff*diff*.68)*exp(-age*.78)/(1.+d*.15);
       float wave=sin(diff*5.0-age*2.2)*env*rp.w;
       rSum+=wave*.185;
       crest+=max(0.,wave)*rp.w;
      }
     }
     p.y+=w+rSum;
     vW=p;vRippleCrest=crest;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    uniform float clock,floeHeave;
    uniform vec3 sunDir;
    uniform vec2 scale,floeTilt;
    uniform vec4 ripples[${MAX_RIPPLES}];
    varying vec3 vW;varying float vRippleCrest;

    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float fbm(vec2 p){
     float v=0.,a=.5;
     for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.04+vec2(11.3,7.7);a*=.5;}
     return v;
    }
    float heroR(float a){
     return 5.25+.14*sin(a*3.+.4)+.10*sin(a*5.-1.1)+.065*cos(a*8.+.7)+.035*sin(a*13.);
    }
    float waterH(vec2 xz){
     float h=.052*sin(xz.x*.48+xz.y*.36-clock*1.45)+.036*sin(xz.x*-.42+xz.y*.70-clock*1.85)+.020*sin(xz.x*1.05-xz.y*.88+clock*2.25);
     h+=.018*fbm(xz*.92+vec2(clock*.28,-clock*.19))+.010*fbm(xz*2.3+vec2(-clock*.36,clock*.24));
     for(int i=0;i<${MAX_RIPPLES};i++){
      vec4 rp=ripples[i];
      float age=clock-rp.z;
      if(age>0.&&age<5.4&&rp.w>.001){
       float d=length(xz-rp.xy);
       float diff=d-age*3.35;
       float env=exp(-diff*diff*.68)*exp(-age*.78)/(1.+d*.15);
       h+=sin(diff*5.0-age*2.2)*env*rp.w*.22;
      }
     }
     return h;
    }

    void main(){
     vec2 xz=vW.xz;
     float dist=length(xz);
     vec2 floeP=xz/max(scale,vec2(.2));
     float ang=atan(floeP.y,floeP.x);
     float edgeDist=length(floeP)-heroR(ang);
     if(edgeDist<-.08)discard;

     float eps=.058+dist*.0015;
     float h0=waterH(xz);
     vec3 n=normalize(vec3(h0-waterH(xz+vec2(eps,0.)),eps*.92,h0-waterH(xz+vec2(0.,eps))));

     vec3 v=normalize(cameraPosition-vW);
     vec3 sun=normalize(sunDir);
     float ndv=max(0.,dot(n,v));
     float fresnel=.035+.965*pow(1.-ndv,4.2);

     vec3 reflDir=reflect(-v,n);
     float ry=clamp(reflDir.y,0.,1.),rSun=max(0.,dot(reflDir,sun));
     vec3 skyRefl=mix(vec3(.82,.38,.24),vec3(.08,.18,.38),smoothstep(0.,.38,ry));
     skyRefl+=vec3(.95,.46,.18)*pow(rSun,5.)*(1.-.45*ry);

     float shelfNear=exp(-max(0.,edgeDist)*.68);
     vec3 bodyCol=mix(vec3(.006,.042,.115),vec3(.025,.26,.34),shelfNear*.76);
     vec3 col=mix(bodyCol,skyRefl,clamp(fresnel*1.08,0.,.88));

     vec3 hVec=normalize(sun+v);
     float ndh=max(0.,dot(n,hVec));
     col+=vec3(1.65,.88,.42)*(pow(ndh,180.)*3.4+pow(ndh,32.)*.52);

     float localDip=clamp(-floeHeave*3.0+(floeTilt.x*floeP.y-floeTilt.y*floeP.x)*1.6,-.35,1.25);
     float foamNoise=fbm(xz*1.95+vec2(clock*.32,-clock*.22));
     float foamMicro=fbm(xz*5.2-vec2(clock*.45,clock*.38));
     float wavePulse=.10*sin(ang*4.-clock*2.4)+.07*cos(ang*7.+clock*1.9);
     float foamReach=.42+.28*max(0.,localDip)+wavePulse;
     float shoreMask=1.-smoothstep(-.02,foamReach,edgeDist);
     float organicFoam=smoothstep(.34,.72,shoreMask*1.28+foamNoise*.62+foamMicro*.28-.42)*smoothstep(.76,-.04,edgeDist);

     float rippleFoam=smoothstep(.10,.45,vRippleCrest+foamMicro*.16-.06)*smoothstep(16.,1.,edgeDist);
     float totalFoam=clamp(organicFoam*.86+rippleFoam*.76,0.,1.);
     vec3 foamCol=mix(vec3(.45,.66,.78),vec3(1.05,.76,.62),smoothstep(.1,.8,pow(max(0.,dot(v,sun)),1.4)+.28));
     col=mix(col,foamCol,totalFoam*.84);

     float sDot=max(0.,dot(normalize(vW-cameraPosition),sun));
     vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(sDot,2.1));
     float fog=1.-exp(-pow(max(0.,dist-26.)*.0135,1.45));
     col=mix(col,fogCol,clamp(fog,0.,.96));

     float shelfClear=smoothstep(1.85,.04,edgeDist);
     float alpha=mix(.95,mix(.28,.72,clamp(fresnel*1.32,0.,1.)),shelfClear);
     alpha=max(alpha,totalFoam*.92);
     alpha=mix(alpha,1.,clamp(fog,0.,1.));
     gl_FragColor=vec4(col,alpha);
    }`
  })

  const ocean=new T.Mesh(geo,mat)
  ocean.renderOrder=5
  scene.add(ocean)
 }
 buildOcean()

 // =========================================================================
 // 6. 3D DRIFTING SNOWFLAKES
 // =========================================================================
 const snowCount=340
 const snowGeo=new T.BufferGeometry()
 const snowPos=new Float32Array(snowCount*3),snowPhase=new Float32Array(snowCount)
 for(let i=0;i<snowCount;i++){
  snowPos[i*3]=(rnd()-.5)*34
  snowPos[i*3+1]=rnd()*14
  snowPos[i*3+2]=(rnd()-.5)*28-4
  snowPhase[i]=rnd()*6.283
 }
 snowGeo.setAttribute('position',new T.BufferAttribute(snowPos,3))
 snowGeo.setAttribute('aPhase',new T.BufferAttribute(snowPhase,1))
 const snowPoints=new T.Points(snowGeo,new T.ShaderMaterial({
  uniforms:U,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float clock;attribute float aPhase;varying float vA;
   void main(){
    vec3 p=position;
    p.y=mod(p.y-clock*(.38+.18*sin(aPhase)),14.)-.5;
    p.x+=sin(clock*.65+aPhase)*.65;
    p.z+=cos(clock*.52+aPhase*1.3)*.45;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(38./max(2.,-mv.z),1.4,3.8);
    vA=smoothstep(-.4,.8,p.y)*smoothstep(13.5,11.,p.y);
   }`,
  fragmentShader:`varying float vA;void main(){float m=1.-smoothstep(.15,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.05,.90,.82,m*vA*.48);}`
 }))
 snowPoints.renderOrder=12
 scene.add(snowPoints)

 function emitRipple(wx,wz,strength=1){
  ripples[rippleHead].set(wx,wz,U.clock.value,Math.min(2.1,strength))
  rippleHead=(rippleHead+1)%MAX_RIPPLES
 }

 function emitShock(lx,lz,power=1){
  shocks[shockHead].set(lx,lz,U.clock.value,power)
  shockHead=(shockHead+1)%MAX_SHOCKS
 }

 function pulseShore(localX,localZ,strength=1,allAround=false){
  const sx=U.scale.value.x,sz=U.scale.value.y
  if(allAround){
   const n=6
   for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n+rnd()*.35
    const r=floeRadius(a)
    emitRipple(Math.cos(a)*r*sx,Math.sin(a)*r*sz,strength*(.8+.35*rnd()))
   }
  }else{
   const baseA=Math.atan2(localZ/sz,localX/sx)
   for(const off of [-.38,0,.38]){
    const a=baseA+off
    const r=floeRadius(a)
    emitRipple(Math.cos(a)*r*sx,Math.sin(a)*r*sz,strength*(off===0?1.1:.68))
   }
  }
 }

 function updateEnvironment(t){
  U.clock.value=t
  for(const {mesh,cfg} of satellites){
   mesh.position.y=WATER_Y+Math.sin(t*1.15+cfg.ph)*.05
   mesh.rotation.x=Math.sin(t*.85+cfg.ph)*.022
   mesh.rotation.z=Math.cos(t*.92+cfg.ph*1.3)*.022
  }
 }

 U.floeRig=floeRig
 U.floe=floeScale
 U.emitRipple=emitRipple
 U.emitShock=emitShock
 U.pulseShore=pulseShore
 U.floeRadius=floeRadius
 U.updateEnvironment=updateEnvironment
 return U
}
