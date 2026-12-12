import * as T from 'three'
import {V} from './seal.mjs'
import {rnd} from './plush'

export const WATER_Y=-0.46
const MAX_RIPPLES=24
// Low golden sunset from left-back over the arctic fjord
const SUN_DIR=V(-.62,.19,-.76).normalize()

function floeRadius(a){
 return 3.84+.11*Math.sin(a*3.0+.4)+.085*Math.sin(a*5.0-1.1)+.055*Math.cos(a*8.0+.7)+.03*Math.sin(a*13.0)
}

export function world(scene){
 const ripples=Array.from({length:MAX_RIPPLES},()=>new T.Vector4(0,0,-99,0))
 let rippleHead=0

 const U={
  clock:{value:0},
  sunDir:{value:SUN_DIR.clone()},
  waterY:{value:WATER_Y},
  scale:{value:new T.Vector2(1.12,.85)},
  floeHeave:{value:0},
  floeTilt:{value:new T.Vector2(0,0)},
  spot:{value:V()},
  tail:{value:V()},
  sw:{value:1},
  foot:{value:new T.Vector4(0,0,1,1)},
  pressure:{value:new T.Vector2(0,0)},
  pads:{value:[V(),V()]},
  ripples:{value:ripples}
 }

 // =========================================================================
 // 1. 3D GOLDEN-HOUR ARCTIC SKY DOME (Calibrated Linear HDR Sky + Sunset Clouds)
 // =========================================================================
 const sky=new T.Mesh(
  new T.SphereGeometry(160,48,32),
  new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:U,
   vertexShader:`
    varying vec3 dir;
    void main(){
     dir=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    uniform float clock;uniform vec3 sunDir;
    varying vec3 dir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float fbm(vec2 p){
     float v=0.,a=.5;
     mat2 m=mat2(.8,-.6,.6,.8);
     for(int i=0;i<5;i++){v+=a*noise(p);p=m*p*2.03+vec2(17.1,9.3);a*=.5;}
     return v;
    }
    void main(){
     vec3 d=normalize(dir);
     vec3 sun=normalize(sunDir);
     float y=clamp(d.y,0.,1.);
     float sDot=max(0.,dot(d,sun));

     // Rich LINEAR polar twilight sky: deep royal twilight blue -> soft mauve -> luminous apricot-gold horizon
     vec3 zenith=vec3(.025,.085,.24);
     vec3 midSky=vec3(.18,.22,.42);
     vec3 horizon=vec3(.92,.38,.22);
     vec3 col=mix(horizon,midSky,smoothstep(0.,.20,y));
     col=mix(col,zenith,smoothstep(.14,.62,y));

     // Sunset azimuthal glow & soft Mie solar halo
     col+=vec3(.62,.24,.08)*pow(sDot,3.2)*(1.-.65*y);
     col+=vec3(1.35,.68,.28)*pow(sDot,20.)*.75;
     col+=vec3(3.2,2.1,1.15)*smoothstep(.9965,.9992,sDot);

     // Layered volumetric sunset clouds catching golden rim light
     if(d.y>.01){
      vec2 cuv=d.xz/(d.y+.16)*1.45+vec2(clock*.009,-clock*.004);
      float c1=fbm(cuv*1.12);
      float c2=fbm(cuv*2.35+vec2(c1*1.3,-c1*.8)+vec2(clock*.005,0.));
      float cloud=smoothstep(.45,.80,c1*.66+c2*.38);
      float fade=smoothstep(.01,.10,d.y)*smoothstep(.75,.20,d.y);
      cloud*=fade;
      float cSun=fbm(cuv*1.12+sun.xz*.14);
      float rim=clamp((c1-cSun)*2.5+.5,0.,1.);
      vec3 cloudDark=mix(vec3(.14,.16,.30),vec3(.42,.22,.28),pow(sDot,1.5));
      vec3 cloudLit=mix(vec3(.88,.48,.36),vec3(1.65,.88,.44),pow(sDot,2.4));
      vec3 cloudCol=mix(cloudDark,cloudLit,smoothstep(.15,.85,rim));
      col=mix(col,cloudCol,cloud*.86);
     }
     // Deep ocean fallback below horizon
     if(d.y<0.)col=mix(col,vec3(.012,.05,.12),smoothstep(0.,-.06,d.y));
     gl_FragColor=vec4(col,1.);
    }`
  })
 )
 sky.frustumCulled=false;sky.renderOrder=-100
 scene.add(sky)

 // =========================================================================
 // 2. DISTANT 3D ARCTIC MOUNTAINS, GLACIERS & COZY 3D LIGHTHOUSE
 // =========================================================================
 const envGroup=new T.Group()
 scene.add(envGroup)

 const bergMat=new T.ShaderMaterial({
  uniforms:U,
  vertexShader:`
   varying vec3 vN,vW;
   void main(){
    vec4 wp=modelMatrix*vec4(position,1.);
    vW=wp.xyz;
    vN=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*wp;
   }`,
  fragmentShader:`
   uniform vec3 sunDir;
   varying vec3 vN,vW;
   void main(){
    // Crisp faceted mountain ridges
    vec3 fN=normalize(cross(dFdx(vW),dFdy(vW)));
    vec3 n=normalize(mix(normalize(vN),fN,.55));
    vec3 sun=normalize(sunDir);
    float lit=smoothstep(-.22,.82,dot(n,sun));
    // Linear snow & alpine granite colors
    vec3 snowShadow=vec3(.07,.15,.30);
    vec3 snowLit=vec3(.98,.58,.42);
    vec3 rockShadow=vec3(.035,.07,.15);
    vec3 rockLit=vec3(.28,.19,.24);
    float snowMask=smoothstep(.26,.62,n.y+.12*sin(vW.x*.16+vW.z*.12));
    vec3 col=mix(mix(rockShadow,rockLit,lit),mix(snowShadow,snowLit,lit),snowMask);
    // Subtle icy turquoise base along sea edge
    col=mix(col,vec3(.05,.28,.38),smoothstep(2.2,-.5,vW.y)*.45);
    // Atmospheric horizon mist blending into sunset
    float dist=length(vW.xz);
    vec3 v=normalize(vW-cameraPosition);
    float sDot=max(0.,dot(v,sun));
    vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(sDot,2.2));
    float fog=1.-exp(-pow(max(0.,dist-24.)*.0145,1.4));
    col=mix(col,fogCol,clamp(fog,0.,.80));
    gl_FragColor=vec4(col,1.);
   }`
 })

 function addMountainRange(){
  // Sculpted continuous arctic fjord ridge belt & flat-topped tabular glacier walls (no isolated toy cones!)
  const g=new T.PlaneGeometry(210,38,140,22)
  g.rotateX(-Math.PI/2)
  const P=g.attributes.position
  for(let i=0;i<P.count;i++){
   let x=P.getX(i),z=P.getZ(i)
   // Bend gently into a majestic bay amphitheater around the back horizon
   const arcZ=-68+Math.pow(x*.013,2)*22+z
   const normZ=(z+19)/38 // 0 at back, 1 at front shoreline
   const profileEnv=Math.sin(Math.PI*Math.min(1,Math.max(0,normZ)))
   // Multi-octave alpine mountain ridgeline
   const r1=Math.abs(Math.sin(x*.048+.6))*11.5
   const r2=Math.abs(Math.cos(x*.11-1.2))*5.8
   const r3=Math.sin(x*.23+z*.18)*2.1+Math.cos(x*.41-z*.26)*1.05
   // Open a gorgeous sunlit fjord pass slightly left of center so sunset glow pours through!
   const pass=1-.52*Math.exp(-Math.pow((x+14)/18,2))
   const h=Math.max(-1.6,(r1+r2+r3)*profileEnv*pass-1.1)
   P.setXYZ(i,x,h,arcZ)
  }
  g.computeVertexNormals()
  const range=new T.Mesh(g,bergMat)
  range.position.y=WATER_Y
  envGroup.add(range)

  // Sculpted tabular glacial icebergs flanking the bay
  const bergs=[
   {x:-34,z:-44,rx:11.5,ry:3.8,rz:7.5,seed:2.1},
   {x:-18,z:-52,rx:9.2,ry:2.6,rz:6.2,seed:4.7},
   {x:28,z:-48,rx:12.5,ry:4.2,rz:8.0,seed:7.9}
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

 // 3D Polar Lighthouse & snowy cabin framed cleanly on the right-back fjord headland (below HUD buttons!)
 function addLighthouse(){
  const skerry=new T.Group()
  skerry.position.set(14.5,WATER_Y,-34.5)
  skerry.scale.setScalar(.74)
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
     col=mix(col,fogCol,clamp(1.-exp(-pow(max(0.,dist-24.)*.0145,1.4)),0.,.75));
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
 // 3. HERO ICEBERG FLOE (True 3D Volume: Plush Snow Cap + Faceted Ice Cliff + Submerged Iceberg!)
 // =========================================================================
 const floeRig=new T.Group()
 scene.add(floeRig)
 const floeScale=new T.Group()
 floeRig.add(floeScale)

 function buildHeroIceberg(){
  const segs=88
  const rings=[
   // [radiusScale, y, snowMask, cliffMask]
   [0.000,  0.008, 1.0, 0.0],
   [0.340,  0.006, 1.0, 0.0],
   [0.680,  0.003, 1.0, 0.0],
   [0.880,  0.000, 1.0, 0.0],
   [0.955, -0.022, 1.0, 0.0],
   [1.005, -0.105, 0.96, 0.12], // Thick plush snow cornice
   [1.015, -0.205, 0.55, 0.65], // Snow overhang meeting glacial ice
   [0.985, -0.325, 0.05, 1.00], // Crisp sculpted above-water ice cliff
   [0.955, -0.445, 0.00, 1.00], // Wave-cut notch right at waterline (WATER_Y = -0.46)
   [1.055, -0.640, 0.00, 0.85], // Wide submerged glacial shelf jutting out underwater!
   [1.165, -0.960, 0.00, 0.60], // Broad glowing turquoise underwater apron clearly seen through sea!
   [1.135, -1.380, 0.00, 0.45],
   [0.990, -1.920, 0.00, 0.30], // Deep tapered submerged iceberg mass
   [0.740, -2.500, 0.00, 0.20],
   [0.380, -3.020, 0.00, 0.10],
   [0.000, -3.280, 0.00, 0.00]
  ]
  const pts=[],uvs=[],meta=[],idx=[]
  const rn=rings.length
  for(let i=0;i<=segs;i++){
   const a=Math.PI*2*i/segs
   const baseR=floeRadius(a)
   const facet1=Math.sin(a*10.0+.5)*.038+Math.cos(a*17.0-1.2)*.022
   const facet2=Math.sin(a*6.0+2.1)*.082+Math.cos(a*11.0+.4)*.046
   const c=Math.cos(a),s=Math.sin(a)
   for(let j=0;j<rn;j++){
    const [rs,ry,sm,cm]=rings[j]
    let rad=baseR*rs
    let y=ry
    if(j>=6&&j<=8){
     rad+=facet1*baseR
     y+=Math.sin(a*12+j*1.7)*.026
    }else if(j>=9&&j<=14){
     rad+=facet2*baseR*(1-Math.abs(j-10.5)*.14)
     y+=Math.cos(a*7-j*1.3)*.075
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
    uniform float clock,sw,waterY;
    uniform vec3 spot,tail,sunDir;
    uniform vec4 foot;uniform vec2 pressure,scale;uniform vec3 pads[2];
    varying vec3 vLocal,vW,vN;varying vec2 vUv,vMeta;

    float hash(vec2 p){return fract(sin(dot(p,vec2(41.27,289.61)))*978.823);}
    float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    float caustics(vec2 p,float t){
     vec2 p1=p*1.65+vec2(t*.26,-t*.20);
     vec2 p2=p*2.25+vec2(-t*.21,t*.28);
     float w1=abs(sin(p1.x+sin(p1.y*1.4+t*.6))+.6*cos(p1.y-sin(p1.x*1.2-t*.5)));
     float w2=abs(cos(p2.x-sin(p2.y*1.3-t*.55))+.6*sin(p2.y+cos(p2.x*1.5+t*.45)));
     return pow(1.-clamp(min(w1,w2)*.55,0.,1.),3.4);
    }

    void main(){
     vec3 smoothN=normalize(vN);
     // Blend crisp faceted glacial normals on the cliff & submerged iceberg walls so it reads as solid carved ice, not rubber!
     vec3 flatN=normalize(cross(dFdx(vW),dFdy(vW)));
     float cliffFactor=smoothstep(.15,.85,vMeta.y);
     vec3 n=normalize(mix(smoothN,flatN,cliffFactor*.58));

     vec3 v=normalize(cameraPosition-vW);
     vec3 sun=normalize(sunDir);
     vec3 key=normalize(vec3(-.66,.74,.48));
     vec2 P=vLocal.xz;
     float ndl=dot(n,sun);
     float ndKey=dot(n,key);

     // --- A. TOP SNOW CAP (Calibrated LINEAR plush sunlit snow + crisp golden sumo ring) ---
     float grain=noise(P*4.2)*.038+noise(P*1.35)*.068+noise(28.*P)*.024;
     float snowLit=smoothstep(-.30,.95,ndKey);
     vec3 snowCool=vec3(.20,.38,.58);
     vec3 snowWarm=vec3(.68,.63,.62);
     vec3 snowCol=mix(snowCool,snowWarm,snowLit)+grain-.048;
     // Subtle golden sunset glaze across snow top
     float warmBias=clamp(.48-.12*P.x-.08*P.y,0.,1.);
     snowCol+=vec3(.14,.055,.018)*warmBias*smoothstep(-.2,.85,ndl);

     // Sumo Dohyo ring: clearly readable carved snow ring & warm golden straw accents
     float rad=length(P);
     float theta=atan(P.y,P.x);
     float wear=.72+.24*noise(P*32.);
     float innerGroove=1.-smoothstep(.024,.062,abs(rad-3.16));
     float outerStraw=(1.-smoothstep(.040,.068,abs(rad-3.34)))*smoothstep(-.72,-.26,sin(theta*54.));
     snowCol*=1.-.16*smoothstep(.015,.048,rad-3.11)*(1.-smoothstep(.048,.085,rad-3.11));
     snowCol=mix(snowCol,vec3(.96,.74,.42),wear*(innerGroove*.86+outerStraw*.74));

     // Crisp sparkling ice crystals catching sunset light
     vec2 spGrid=floor(P*34.);
     float spRnd=hash(spGrid);
     float sparkle=smoothstep(.945,1.,spRnd)*pow(max(0.,sin(clock*2.6+spRnd*95.+v.x*8.)),10.);
     snowCol+=vec3(1.65,1.25,.88)*sparkle*.95;

     // --- B. ABOVE-WATER SCULPTED GLACIAL ICE CLIFF ---
     float iceVeins=noise(vec2(theta*15.,vLocal.y*11.))*.18+noise(P*5.5)*.10;
     float cliffLit=smoothstep(-.35,.9,ndl);
     vec3 iceDeep=vec3(.028,.24,.44);
     vec3 iceMid=vec3(.14,.56,.74);
     vec3 iceRim=vec3(.95,.68,.52);
     vec3 cliffCol=mix(iceDeep,iceMid,clamp(.28+.58*cliffLit+iceVeins,0.,1.));
     // Subsurface turquoise glow along sharp ice corners
     float sss=pow(clamp(dot(-v,sun)*.5+.5,0.,1.),3.)*.34+pow(1.-max(0.,dot(n,v)),2.2)*.24;
     cliffCol+=vec3(.04,.38,.48)*sss;
     cliffCol=mix(cliffCol,iceRim,smoothstep(.52,.98,ndl)*.35);
     // Glossy wet specular band near waterline
     float wetBand=smoothstep(.24,.0,abs(vW.y-waterY));
     vec3 rVec=reflect(-v,n);
     cliffCol+=vec3(1.35,.82,.48)*pow(max(0.,dot(rVec,sun)),34.)*(.25+.75*wetBand);

     float snowBlend=smoothstep(.24,.82,vMeta.x+(grain-.055)*1.8);
     vec3 base=mix(cliffCol,snowCol,snowBlend);

     // --- C. HERO SEAL CONTACT SHADOWS ON SNOW TOP ---
     if(vLocal.y>-.18){
      vec2 floeXZ=P*scale;
      vec2 d=floeXZ-spot.xz;
      float h=spot.y;
      vec2 F=(d-foot.xy)/max(foot.zw,vec2(.05));
      float rho=pressure.x;
      float ellipse=max(0.,(dot(F,F)-2.*F.x*F.y*rho)/max(.1,1.-rho*rho));
      float density=exp(-ellipse*.96);
      // Cast shadow aligned with left-back sun -> falls forward-right!
      vec2 castOff=vec2(.62,.48)*(1.+h*.48);
      float castDist=length((d-castOff)*vec2(.80,1.));
      float broad=.42*exp(-pow(castDist/(sw*1.12+.22*h),2.3))/(1.+h*.55);
      float occlusion=.28*exp(-dot(d,d)*.95/(sw*sw)-h*2.5);
      float contact=(.72+pressure.y*.40)*density*exp(-h*10.5);
      for(int j=0;j<2;j++){
       vec2 diff=floeXZ-pads[j].xz;
       contact+=.36*exp(-11.*dot(diff,diff)-4.8*max(0.,pads[j].y));
      }
      // Rich polar twilight-blue shadow on sunlit snow
      base=mix(base,vec3(.07,.16,.34),min(.86,broad+occlusion+contact)*snowBlend);
      float core=(1.-smoothstep(.46,1.02,ellipse))*exp(-13.*h);
      base=mix(base,vec3(.04,.09,.22),.62*core*snowBlend);
      vec2 st=floeXZ-tail.xz;
      base=mix(base,vec3(.09,.19,.38),.34*exp(-4.0*dot(st,st)-4.*max(0.,tail.y-.14))*snowBlend);
     }

     // --- D. TRUE SUBMERGED ICEBERG HULL (Beer-Lambert depth absorption + dancing caustics!) ---
     float subDepth=waterY-vW.y;
     if(subDepth>-.04){
      float subMask=smoothstep(-.04,.07,subDepth);
      float dClamped=max(0.,subDepth);
      // Luminous glacial emerald-turquoise just below the surface -> deep arctic sapphire below!
      vec3 absorption=exp(-vec3(1.45,.42,.26)*dClamped*1.18);
      vec3 brightSubIce=vec3(.12,.86,.88)*(.68+.42*smoothstep(-.4,.85,ndl));
      vec3 deepSea=vec3(.006,.042,.11);
      vec3 subCol=mix(deepSea,brightSubIce,absorption);
      float cWeb=caustics(vW.xz*.92+vW.y*.38,clock)*exp(-dClamped*.72)*smoothstep(-.2,.75,n.y+.38);
      subCol+=vec3(.32,.98,.94)*cWeb*.78;
      subCol+=vec3(.06,.52,.62)*pow(1.-max(0.,dot(n,v)),2.2)*exp(-dClamped*.75)*.28;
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

 // Sculpted snow chunks & crystalline ice pebbles along the snow cornice
 const pebbleMat=new T.ShaderMaterial({
  uniforms:U,
  vertexShader:`varying vec3 vN,vW;void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`uniform vec3 sunDir;varying vec3 vN,vW;void main(){vec3 n=normalize(vN);float l=smoothstep(-.3,.9,dot(n,normalize(sunDir)));vec3 col=mix(vec3(.14,.36,.56),vec3(.88,.76,.68),clamp(n.y*.55+l*.55,0.,1.));gl_FragColor=vec4(col,1.);}`
 })
 for(let j=0;j<13;j++){
  const a=j*2.39996+.2
  const r=floeRadius(a)-.24+rnd()*.08
  for(let i=0;i<3;i++){
   const stone=new T.Mesh(new T.IcosahedronGeometry(.075+rnd()*.075,1),pebbleMat)
   stone.position.set(Math.cos(a+.065*i)*r,-.015,Math.sin(a+.065*i)*r)
   stone.scale.set(.92,.44+rnd()*.48,.92).multiplyScalar(1-i*.26)
   stone.rotation.set(rnd(),rnd()*3,rnd())
   stone.renderOrder=2
   floeScale.add(stone)
  }
 }

 // =========================================================================
 // 4. MIDGROUND DRIFTING SATELLITE ICE FLOES (Natural low-profile floes with underwater shelves)
 // =========================================================================
 const satellites=[]
 const satConfigs=[
  {x:-9.2,z:-6.5,r:1.55,h:.22,d:1.15,ph:.4},
  {x:9.8,z:-7.8,r:1.85,h:.26,d:1.30,ph:1.7},
  {x:-14.2,z:-15.5,r:2.35,h:.36,d:1.55,ph:2.9},
  {x:13.8,z:-17.2,r:2.10,h:.32,d:1.40,ph:4.1},
  {x:-6.4,z:-18.8,r:1.65,h:.24,d:1.15,ph:5.3},
  {x:5.8,z:-22.5,r:2.55,h:.44,d:1.75,ph:.9},
  {x:-15.8,z:-2.4,r:1.25,h:.18,d:.95,ph:2.2},
  {x:15.4,z:-1.6,r:1.18,h:.17,d:.90,ph:3.6}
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
    col=mix(col,fogCol,clamp(1.-exp(-pow(max(0.,dist-20.)*.015,1.4)),0.,.75));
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
 // 5. FULL 3D INTERACTIVE OCEAN SURFACE (Correct +Y Winding! Gerstner + 24 Ripples + Organic Foam)
 // =========================================================================
 function buildOcean(){
  const radial=96,angular=140
  const pos=[],idx=[]
  for(let j=0;j<=radial;j++){
   const t=j/radial
   const r=1.4+10.5*t+140.0*Math.pow(t,3.4)
   for(let i=0;i<=angular;i++){
    const a=Math.PI*2*i/angular
    pos.push(Math.cos(a)*r,WATER_Y,Math.sin(a)*r)
   }
  }
  const stride=angular+1
  for(let j=0;j<radial;j++){
   for(let i=0;i<angular;i++){
    const p=j*stride+i
    // Counter-clockwise when viewed from +Y above so front-face points UP into the sky!
    idx.push(p,p+1,p+stride,p+1,p+stride+1,p+stride)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx)

  const mat=new T.ShaderMaterial({
   transparent:true,
   depthWrite:false,
   side:T.DoubleSide,
   uniforms:U,
   vertexShader:`
    uniform float clock;
    uniform vec4 ripples[${MAX_RIPPLES}];
    varying vec3 vW;
    varying float vRippleCrest;
    void main(){
     vec3 p=position;
     float dist=length(p.xz);
     float atten=smoothstep(145.,18.,dist);
     float w=0.;
     w+=.052*sin(p.x*.52+p.z*.38-clock*1.45);
     w+=.036*sin(p.x*-.44+p.z*.74-clock*1.85);
     w+=.020*sin(p.x*1.12-p.z*.92+clock*2.25);
     w*=atten;

     float rSum=0.;
     float crest=0.;
     for(int i=0;i<${MAX_RIPPLES};i++){
      vec4 rp=ripples[i];
      float age=clock-rp.z;
      if(age>0.&&age<5.2&&rp.w>.001){
       float d=length(p.xz-rp.xy);
       float front=age*3.15;
       float diff=d-front;
       float env=exp(-diff*diff*.72)*exp(-age*.82)/(1.+d*.17);
       float wave=sin(diff*5.2-age*2.2)*env*rp.w;
       rSum+=wave*.17;
       crest+=max(0.,wave)*rp.w;
      }
     }
     p.y+=w+rSum;
     vW=p;
     vRippleCrest=crest;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    uniform float clock,floeHeave;
    uniform vec3 sunDir;
    uniform vec2 scale,floeTilt;
    uniform vec4 ripples[${MAX_RIPPLES}];
    varying vec3 vW;
    varying float vRippleCrest;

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
     return 3.84+.11*sin(a*3.+.4)+.085*sin(a*5.-1.1)+.055*cos(a*8.+.7)+.03*sin(a*13.);
    }

    float waterH(vec2 xz){
     float h=0.;
     h+=.052*sin(xz.x*.52+xz.y*.38-clock*1.45);
     h+=.036*sin(xz.x*-.44+xz.y*.74-clock*1.85);
     h+=.020*sin(xz.x*1.12-xz.y*.92+clock*2.25);
     h+=.018*fbm(xz*.95+vec2(clock*.28,-clock*.19));
     h+=.010*fbm(xz*2.4+vec2(-clock*.36,clock*.24));
     for(int i=0;i<${MAX_RIPPLES};i++){
      vec4 rp=ripples[i];
      float age=clock-rp.z;
      if(age>0.&&age<5.2&&rp.w>.001){
       float d=length(xz-rp.xy);
       float diff=d-age*3.15;
       float env=exp(-diff*diff*.72)*exp(-age*.82)/(1.+d*.17);
       h+=sin(diff*5.2-age*2.2)*env*rp.w*.20;
      }
     }
     return h;
    }

    void main(){
     vec2 xz=vW.xz;
     float dist=length(xz);

     vec2 floeP=xz/max(scale,vec2(.2));
     float ang=atan(floeP.y,floeP.x);
     float rEdge=heroR(ang);
     float edgeDist=length(floeP)-rEdge;
     // Discard water inside solid above-water ice core
     if(edgeDist<-.06)discard;

     float eps=.052+dist*.0015;
     float h0=waterH(xz);
     float hx=waterH(xz+vec2(eps,0.));
     float hz=waterH(xz+vec2(0.,eps));
     vec3 n=normalize(vec3(h0-hx,eps*.92,h0-hz));

     vec3 v=normalize(cameraPosition-vW);
     vec3 sun=normalize(sunDir);
     float ndv=max(0.,dot(n,v));
     float fresnel=.035+.965*pow(1.-ndv,4.2);

     // Reflected sunset sky & twilight clouds in linear HDR
     vec3 reflDir=reflect(-v,n);
     float ry=clamp(reflDir.y,0.,1.);
     float rSun=max(0.,dot(reflDir,sun));
     vec3 skyRefl=mix(vec3(.82,.38,.24),vec3(.08,.18,.38),smoothstep(0.,.38,ry));
     skyRefl+=vec3(.95,.46,.18)*pow(rSun,5.)*(1.-.45*ry);

     // Deep arctic sea refraction: crystalline emerald-teal over the submerged shelf -> rich midnight ocean offshore!
     float shelfNear=exp(-max(0.,edgeDist)*.75);
     vec3 shallowCol=vec3(.025,.24,.32);
     vec3 deepCol=vec3(.006,.042,.115);
     vec3 bodyCol=mix(deepCol,shallowCol,shelfNear*.72);

     vec3 col=mix(bodyCol,skyRefl,clamp(fresnel*1.08,0.,.88));

     // Crisp shimmering HDR golden sunset glitter path across wave crests & interactive ripples!
     vec3 hVec=normalize(sun+v);
     float ndh=max(0.,dot(n,hVec));
     float sunSpec=pow(ndh,180.)*3.4+pow(ndh,32.)*.52;
     col+=vec3(1.65,.88,.42)*sunSpec;

     // Organic shoreline wave wash & frothy foam modulated by buoyant floe dip + live ripple crests!
     float localDip=clamp(-floeHeave*3.0+(floeTilt.x*floeP.y-floeTilt.y*floeP.x)*2.0,-.35,1.25);
     float foamNoise=fbm(xz*2.1+vec2(clock*.32,-clock*.22));
     float foamMicro=fbm(xz*5.6-vec2(clock*.45,clock*.38));
     float wavePulse=.09*sin(ang*4.-clock*2.4)+.06*cos(ang*7.+clock*1.9);
     float foamReach=.36+.24*max(0.,localDip)+wavePulse;
     float shoreMask=1.-smoothstep(-.02,foamReach,edgeDist);
     float organicFoam=smoothstep(.34,.72,shoreMask*1.28+foamNoise*.62+foamMicro*.28-.42)*smoothstep(.68,-.04,edgeDist);

     // Visible frothy highlights riding along active interactive ring ripples!
     float rippleFoam=smoothstep(.10,.45,vRippleCrest+foamMicro*.16-.06)*smoothstep(14.,1.,edgeDist);
     float totalFoam=clamp(organicFoam*.86+rippleFoam*.72,0.,1.);
     vec3 foamCol=mix(vec3(.45,.66,.78),vec3(1.05,.76,.62),smoothstep(.1,.8,pow(max(0.,dot(v,sun)),1.4)+.28));
     col=mix(col,foamCol,totalFoam*.84);

     // Smooth horizon mist seamlessly fusing ocean into sunset sky
     float sDot=max(0.,dot(normalize(vW-cameraPosition),sun));
     vec3 fogCol=mix(vec3(.28,.26,.40),vec3(.88,.44,.28),pow(sDot,2.1));
     float fog=1.-exp(-pow(max(0.,dist-22.)*.0145,1.45));
     col=mix(col,fogCol,clamp(fog,0.,.96));

     // Crystal-clear water window directly over the submerged iceberg apron (edgeDist < 1.35)
     // so the huge underwater turquoise ice hull shines unmistakably through the animated sea!
     float shelfClear=smoothstep(1.45,.04,edgeDist);
     float alpha=mix(.95,mix(.28,.72,clamp(fresnel*1.32,0.,1.)),shelfClear);
     alpha=max(alpha,totalFoam*.92);
     alpha=mix(alpha,1.,clamp(fog,0.,1.));

     gl_FragColor=vec4(col,alpha);
    }`
  })

  const ocean=new T.Mesh(geo,mat)
  ocean.renderOrder=5
  scene.add(ocean)
  return ocean
 }
 buildOcean()

 // =========================================================================
 // 6. ATMOSPHERIC 3D DRIFTING SNOWFLAKES
 // =========================================================================
 const snowCount=360
 const snowGeo=new T.BufferGeometry()
 const snowPos=new Float32Array(snowCount*3),snowPhase=new Float32Array(snowCount)
 for(let i=0;i<snowCount;i++){
  snowPos[i*3]=(rnd()-.5)*28
  snowPos[i*3+1]=rnd()*11
  snowPos[i*3+2]=(rnd()-.5)*24-4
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
    p.y=mod(p.y-clock*(.38+.18*sin(aPhase)),11.)-.4;
    p.x+=sin(clock*.65+aPhase)*.65;
    p.z+=cos(clock*.52+aPhase*1.3)*.45;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(36./max(2.,-mv.z),1.4,3.8);
    vA=smoothstep(-.4,.8,p.y)*smoothstep(10.6,8.8,p.y);
   }`,
  fragmentShader:`
   varying float vA;
   void main(){
    float d=length(gl_PointCoord-.5);
    float m=1.-smoothstep(.15,.5,d);
    gl_FragColor=vec4(1.05,.90,.82,m*vA*.52);
   }`
 }))
 snowPoints.renderOrder=12
 scene.add(snowPoints)

 function emitRipple(wx,wz,strength=1){
  ripples[rippleHead].set(wx,wz,U.clock.value,Math.min(1.75,strength))
  rippleHead=(rippleHead+1)%MAX_RIPPLES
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
   for(const off of [-.42,0,.42]){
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
 U.pulseShore=pulseShore
 U.floeRadius=floeRadius
 U.updateEnvironment=updateEnvironment
 return U
}
