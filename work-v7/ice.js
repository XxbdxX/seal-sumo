import {festival} from './festival'
import {edgeGLSL,floeRadius} from './rules.mjs'
import * as T from 'three'
import {V} from './seal.mjs'
import {rnd} from './plush'

export const WATER_Y=-0.52
const MAX_RIPPLES=28
const MAX_SHOCKS=4
const SUN_DIR=V(-.62,.22,-.75).normalize()

export function world(scene){
 const ripples=Array.from({length:MAX_RIPPLES},()=>new T.Vector4(0,0,-99,0))
 const shocks=Array.from({length:MAX_SHOCKS},()=>new T.Vector4(0,0,-99,0))
 let rippleHead=0,shockHead=0

 const U={
  clock:{value:0},risk:{value:0},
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
 const updateFans=festival(scene,WATER_Y)
 U.ready={value:new T.Vector2()}
 U.cheer=0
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
    uniform float clock,waterY,risk;
    uniform vec3 sunDir,spots[2],tails[2],pads[4];
    uniform vec4 foots[2],shocks[${MAX_SHOCKS}];
    uniform vec2 pressures[2],scale,sws,aliveMask,charges,ready;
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
     float grain=noise(P*3.4)*.05+noise(P*1.1)*.10+noise(44.*P)*.053-.045;
     float snowLit=smoothstep(-.30,.95,ndKey);
     vec3 snowCool=vec3(.20,.38,.58);
     vec3 snowWarm=vec3(.31,.57,.79);
     vec3 snowCol=mix(snowCool,snowWarm,snowLit)+grain-.046;
     float warmBias=clamp(.48-.09*P.x-.06*P.y,0.,1.);
     snowCol+=vec3(.16,.058,.012)*warmBias*smoothstep(-.2,.85,ndl);

     float rad=length(P);
     float theta=atan(P.y,P.x);
     // Slight glacial-blue tint on the dangerous outer rim outside the Dohyo rope so players feel the cliff edge!
     float frost=noise(P*2.)*.48+noise(P*6.)*.28+noise(P*12.)*.24;
     snowCol+=vec3(.19,.16,.12)*smoothstep(.48,.83,frost);
     snowCol+=vec3(.08,.12,.12)*smoothstep(.87,.99,abs(cos(theta*24.)))*smoothstep(4.7,5.,rad);
     float rimDanger=smoothstep(4.42,5.15,rad);
     snowCol=mix(snowCol,vec3(.66,.90,1.16),rimDanger*.65);

     // Sumo Dohyo ceremonial ring (r = 4.35 & woven rope at 4.52)
     float wear=.74+.22*noise(P*28.);
     float innerGroove=1.-smoothstep(.028,.075,abs(rad-4.35));
     float outerStraw=(1.-smoothstep(.045,.082,abs(rad-4.53)))*smoothstep(-.68,-.22,sin(theta*64.));
     // Traditional Sumo starting lines (Shikiri-sen) on left & right of center!
     float shikiri=(1.-smoothstep(.025,.055,abs(abs(P.x)-1.35)))*(1.-smoothstep(.78,.88,abs(P.y)));
     // Subtle center diamond emblem
     float centerMark=1.-smoothstep(.02,.05,abs(abs(P.x)+abs(P.y)-.42));

     snowCol*=1.-.15*smoothstep(.015,.055,rad-4.29)*(1.-smoothstep(.055,.095,rad-4.29));
     snowCol=mix(snowCol,vec3(1.3,.65,.12),wear*(innerGroove*.90+outerStraw*.78));
     snowCol=mix(snowCol,vec3(1.32,1.28,1.1),wear*(shikiri*.82+centerMark*.85));

     if(risk>.01){
      float blink=.76+.24*sin(clock*(7.+risk*5.));
      float danger=smoothstep(4.23,4.62,rad)*smoothstep(.04,.96,risk);
      vec3 ember=mix(vec3(1.4,.49,.052),vec3(1.18,.067,.015),risk);
      snowCol=mix(snowCol,ember,danger*blink*.72);
      snowCol+=ember*outerStraw*blink*risk;
      // Hairline cracks spread inwards from the lip as the ice tips.
      float branch=abs(sin(theta*12.+.76*noise(P*3.3)+.37*noise(P*13.)));
      float crack=(1.-smoothstep(.015,.074,branch))*smoothstep(5.32-risk*1.7,5.34-risk*.9,rad);
      snowCol=mix(snowCol,vec3(.02,.15,.28),crack*risk);
     }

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
       float broad=.56*exp(-pow(castDist/(swv*1.12+.22*h),2.3))/(1.+h*.55);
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
       float full=s==0?ready.x:ready.y;
       float pDist=length(d);
       float ringR=1.53+ch*.23+full*.07*sin(7.*clock);
       float ring=(1.-smoothstep(.036,.102,abs(pDist-ringR)))*exp(-h*1.8)*alive;
       vec3 pCol=s==0?vec3(.005,.43,1.28):vec3(1.5,.094,.023);
       base=mix(base,pCol,ring*(.82+.16*ch)*snowBlend);
       base+=vec3(2.,.96,.13)*full*ring*(.68+.32*sin(atan(d.y,d.x)*8.-clock*6.));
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
        float band=exp(-pow(abs(distS-rNow)*4.2,2.))*pow(1.-age/.75,1.5)*sk.w;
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
     return ${edgeGLSL};
    }
    float waterH(vec2 xz){
     float h=.052*sin(xz.x*.48+xz.y*.36-clock*1.45)+.036*sin(xz.x*-.42+xz.y*.70-clock*1.85)+.020*sin(xz.x*1.05-xz.y*.88+clock*2.25);
     h+=.018*fbm(xz*.92+vec2(clock*.28,-clock*.19))+.010*fbm(xz*2.3+vec2(-clock*.36,clock*.24));
     return h;
    }

    // Differentiate each live ripple once instead of resampling the entire
    // wave queue at all three offsets used for micro-surface normals.
    vec2 rippleSlope(vec2 xz){
     vec2 slope=vec2(0.);
     for(int i=0;i<${MAX_RIPPLES};i++){
      vec4 rp=ripples[i];
      float age=clock-rp.z;
      if(age<=0.||age>=5.4||rp.w<=.001)continue;
      vec2 delta=xz-rp.xy;
      float d=max(.001,length(delta));
      float diff=d-age*3.35;
      if(abs(diff)>3.35)continue;
      float env=exp(-diff*diff*.68-age*.78)*rp.w*.22/(1.+d*.15);
      float a=diff*5.-age*2.2;
      float gradient=5.*cos(a)-sin(a)*(1.36*diff+.15/(1.+d*.15));
      slope+=delta*(gradient*env/d);
     }
     return slope;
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
     vec2 gradient=(vec2(waterH(xz+vec2(eps,0.)),waterH(xz+vec2(0.,eps)))-h0)/eps+rippleSlope(xz);
     vec3 n=normalize(vec3(-gradient.x,.92,-gradient.y));

     vec3 v=normalize(cameraPosition-vW);
     vec3 sun=normalize(sunDir);
     float ndv=max(0.,dot(n,v));
     float fresnel=.035+.965*pow(1.-ndv,4.2);

     vec3 reflDir=reflect(-v,n);
     float ry=clamp(reflDir.y,0.,1.),rSun=max(0.,dot(reflDir,sun));
     vec3 skyRefl=mix(vec3(.82,.38,.24),vec3(.08,.18,.38),smoothstep(0.,.38,ry));
     skyRefl+=vec3(.95,.46,.18)*pow(rSun,5.)*(1.-.45*ry);

     float shelfNear=exp(-max(0.,edgeDist)*.68);
     vec3 bodyCol=mix(vec3(.004,.067,.178),vec3(.008,.39,.50),shelfNear*.88);
     float shoal=fbm(xz*.57+n.xz*.44+clock*.026);
     bodyCol+=vec3(.021,.143,.185)*smoothstep(.28,.83,shoal);
     float nearIce=min(length((vec2(abs(xz.x),xz.y)-vec2(7.7,2.5))*vec2(.82,1.)),length((vec2(abs(xz.x),xz.y)-vec2(7.7,-4.7))*vec2(.56,1.)));
     bodyCol*=.55+.45*smoothstep(.62,1.99,nearIce);
     bodyCol+=vec3(.03,.095,.10)*exp(-pow(abs(nearIce-1.19+shoal*.22)*3.,2.));
     vec3 col=mix(bodyCol,skyRefl,clamp(fresnel*1.08,0.,.88));

     float glint=noise(xz*vec2(4.6,17.)+vec2(clock*.74,clock*1.3)+n.xz*4.);
     col+=vec3(.72,1.03,1.22)*smoothstep(.845,.995,glint)*smoothstep(.37,.75,shoal);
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
     float totalFoam=clamp(organicFoam*.86+rippleFoam*.49,0.,1.);
     vec3 foamCol=mix(vec3(.45,.66,.78),vec3(1.05,.76,.62),smoothstep(.1,.8,pow(max(0.,dot(v,sun)),1.4)+.28));
     col=mix(col,foamCol,totalFoam*.84);

     float sDot=max(0.,dot(normalize(vW-cameraPosition),sun));
     vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(sDot,2.1));
     float fog=1.-exp(-pow(max(0.,dist-26.)*.0135,1.45));
     col=mix(col,fogCol,clamp(fog,0.,.96));

     float shelfClear=smoothstep(1.85,.04,edgeDist);
     float alpha=mix(.95,mix(.39,.72,clamp(fresnel*1.32,0.,1.)),shelfClear);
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
 const snowCount=510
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
  updateFans(t,U.cheer)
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
