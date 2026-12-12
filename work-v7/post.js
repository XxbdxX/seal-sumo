import * as T from 'three'

// Lightweight, zero-dependency WebGL2 HDR + 4x MSAA + Dual-Kawase Bloom + ACES Filmic post-processing pipeline
export function createPost(renderer){
 const quadGeo=new T.PlaneGeometry(2,2)
 const fsCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const fsScene=new T.Scene()
 const quad=new T.Mesh(quadGeo,null)
 quad.frustumCulled=false
 fsScene.add(quad)

 const vtx='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'

 const prefilterMat=new T.ShaderMaterial({
  uniforms:{tSrc:{value:null},uTexel:{value:new T.Vector2()},uThreshold:{value:.96},uKnee:{value:.52}},
  vertexShader:vtx,
  fragmentShader:`
   uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uThreshold,uKnee;
   varying vec2 vUv;
   vec3 softPrefilter(vec3 c){
    // Clamp fireflies to avoid distracting white blobs
    c=min(c,vec3(4.5));
    float br=max(c.r,max(c.g,c.b));
    float rq=clamp(br-uThreshold+uKnee,0.,2.*uKnee);
    rq=rq*rq/(4.*uKnee+.0001);
    float w=max(rq,br-uThreshold)/max(br,.0001);
    return c*max(0.,w);
   }
   void main(){
    vec2 d=uTexel;
    vec3 c=texture2D(tSrc,vUv).rgb*.25
          +texture2D(tSrc,vUv+vec2(d.x,d.y)).rgb*.1875
          +texture2D(tSrc,vUv+vec2(-d.x,d.y)).rgb*.1875
          +texture2D(tSrc,vUv+vec2(d.x,-d.y)).rgb*.1875
          +texture2D(tSrc,vUv+vec2(-d.x,-d.y)).rgb*.1875;
    gl_FragColor=vec4(softPrefilter(c),1.);
   }`
 })

 const downMat=new T.ShaderMaterial({
  uniforms:{tSrc:{value:null},uTexel:{value:new T.Vector2()}},
  vertexShader:vtx,
  fragmentShader:`
   uniform sampler2D tSrc;uniform vec2 uTexel;varying vec2 vUv;
   void main(){
    vec2 d=uTexel;
    vec3 s=texture2D(tSrc,vUv).rgb*4.;
    s+=texture2D(tSrc,vUv-d).rgb;
    s+=texture2D(tSrc,vUv+d).rgb;
    s+=texture2D(tSrc,vUv+vec2(d.x,-d.y)).rgb;
    s+=texture2D(tSrc,vUv+vec2(-d.x,d.y)).rgb;
    gl_FragColor=vec4(s*.125,1.);
   }`
 })

 const upMat=new T.ShaderMaterial({
  uniforms:{tSrc:{value:null},tBase:{value:null},uTexel:{value:new T.Vector2()},uBlend:{value:.68}},
  vertexShader:vtx,
  fragmentShader:`
   uniform sampler2D tSrc,tBase;uniform vec2 uTexel;uniform float uBlend;varying vec2 vUv;
   void main(){
    vec2 d=uTexel;
    vec3 s=texture2D(tSrc,vUv+vec2(-d.x*2.,0.)).rgb;
    s+=texture2D(tSrc,vUv+vec2(-d.x,d.y)).rgb*2.;
    s+=texture2D(tSrc,vUv+vec2(0.,d.y*2.)).rgb;
    s+=texture2D(tSrc,vUv+vec2(d.x,d.y)).rgb*2.;
    s+=texture2D(tSrc,vUv+vec2(d.x*2.,0.)).rgb;
    s+=texture2D(tSrc,vUv+vec2(d.x,-d.y)).rgb*2.;
    s+=texture2D(tSrc,vUv+vec2(0.,-d.y*2.)).rgb;
    s+=texture2D(tSrc,vUv+vec2(-d.x,-d.y)).rgb*2.;
    vec3 base=texture2D(tBase,vUv).rgb;
    gl_FragColor=vec4(base+s*(uBlend/12.),1.);
   }`
 })

 const finalMat=new T.ShaderMaterial({
  uniforms:{tScene:{value:null},tBloom:{value:null},uBloomStrength:{value:.22},uExposure:{value:.96}},
  vertexShader:vtx,
  fragmentShader:`
   uniform sampler2D tScene,tBloom;uniform float uBloomStrength,uExposure;varying vec2 vUv;
   // Narkowicz ACES Filmic approximation
   vec3 aces(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
   }
   void main(){
    vec3 col=texture2D(tScene,vUv).rgb;
    vec3 bloom=texture2D(tBloom,vUv).rgb;
    col+=bloom*uBloomStrength;
    col*=uExposure;
    // Gentle cinema color grading: warm golden highlights & clean polar-blue shadows
    col=aces(col);
    col=pow(col,vec3(.985,.995,1.005));
    // Subtle dreamy vignette
    vec2 q=vUv-.5;
    float vig=1.-dot(q,q)*.34;
    col*=clamp(vig,.78,1.);
    // Linear -> sRGB with gentle micro-dither to prevent sky gradient banding
    col=pow(max(col,vec3(0.)),vec3(1./2.2));
    float dither=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
    gl_FragColor=vec4(col+dither,1.);
   }`
 })

 const rtOpts={
  type:T.HalfFloatType,
  format:T.RGBAFormat,
  minFilter:T.LinearFilter,
  magFilter:T.LinearFilter,
  depthBuffer:false,
  stencilBuffer:false
 }

 let sceneRT=null
 const mips=[]
 const upTargets=[]
 const LEVELS=4

 function resize(w,h){
  const pw=Math.max(2,Math.floor(w)),ph=Math.max(2,Math.floor(h))
  if(sceneRT)sceneRT.dispose()
  for(const rt of mips)rt.dispose()
  for(const rt of upTargets)rt.dispose()
  mips.length=0;upTargets.length=0

  // WebGL2 hardware 4x MSAA HDR main render target
  sceneRT=new T.WebGLRenderTarget(pw,ph,{
   type:T.HalfFloatType,
   format:T.RGBAFormat,
   minFilter:T.LinearFilter,
   magFilter:T.LinearFilter,
   depthBuffer:true,
   stencilBuffer:false,
   samples:4
  })

  let mw=Math.max(2,pw>>1),mh=Math.max(2,ph>>1)
  for(let i=0;i<LEVELS;i++){
   mips.push(new T.WebGLRenderTarget(mw,mh,rtOpts))
   upTargets.push(new T.WebGLRenderTarget(mw,mh,rtOpts))
   mw=Math.max(2,mw>>1);mh=Math.max(2,mh>>1)
  }
 }

 function render(scene,camera){
  if(!sceneRT)return
  // 1. Render 3D scene into 4x MSAA HDR target
  renderer.setRenderTarget(sceneRT)
  renderer.clear()
  renderer.render(scene,camera)

  // 2. Prefilter bright HDR highlights into mip 0
  quad.material=prefilterMat
  prefilterMat.uniforms.tSrc.value=sceneRT.texture
  prefilterMat.uniforms.uTexel.value.set(1/sceneRT.width,1/sceneRT.height)
  renderer.setRenderTarget(mips[0])
  renderer.render(fsScene,fsCam)

  // 3. Downsample pyramid
  quad.material=downMat
  for(let i=1;i<LEVELS;i++){
   downMat.uniforms.tSrc.value=mips[i-1].texture
   downMat.uniforms.uTexel.value.set(1/mips[i-1].width,1/mips[i-1].height)
   renderer.setRenderTarget(mips[i])
   renderer.render(fsScene,fsCam)
  }

  // 4. Upsample & accumulate Kawase bloom
  quad.material=upMat
  let src=mips[LEVELS-1]
  for(let i=LEVELS-2;i>=0;i--){
   upMat.uniforms.tSrc.value=src.texture
   upMat.uniforms.tBase.value=mips[i].texture
   upMat.uniforms.uTexel.value.set(.5/src.width,.5/src.height)
   renderer.setRenderTarget(upTargets[i])
   renderer.render(fsScene,fsCam)
   src=upTargets[i]
  }

  // 5. Final ACES Filmic composite to screen
  quad.material=finalMat
  finalMat.uniforms.tScene.value=sceneRT.texture
  finalMat.uniforms.tBloom.value=src.texture
  renderer.setRenderTarget(null)
  renderer.render(fsScene,fsCam)
 }

 return {resize,render}
}
