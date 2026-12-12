import * as T from 'three'
import {V} from './seal.mjs'
import {rnd} from './plush'
export function world(scene){
 const U={map:{value:new T.TextureLoader().load('BAY_SRC')},clock:{value:0},ratio:{value:1},scale:{value:new T.Vector2()},tail:{value:V()},spot:{value:V()},sw:{value:1},foot:{value:new T.Vector4()},pressure:{value:new T.Vector2()},pads:{value:[V(),V()]}}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,depthWrite:false,depthTest:false,
 vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.999,1.);}',
 fragmentShader:`
 uniform sampler2D map;uniform float ratio,clock;varying vec2 u;
 void main(){
  float t=clock*.57;
  vec2 uv=u;
  // Keep the village on the skyline. Only water receives ripples.
  float h=.61-u.y;
  float a=smoothstep(0.,.096,h);
  float x=(u.x-.5)*min(1.,.36+ratio*.493)+.5;
  float wave=sin(x*35.+u.y*43.-t*1.4)+.52*sin(u.y*97.+x*52.+t*2.2)+.26*sin(65.*x-u.y*134.+t);
  uv=vec2(x+.0011*a*sin(87.*u.y+t),u.y+wave*.0019*a);
  vec3 c=texture2D(map,uv).rgb;
  float fog=smoothstep(.3,1.,u.y);
  c=mix(c,vec3(.39,.524,.72),.09*fog);
  c*=1.-.13*pow(length((u-.5)*1.43),2.);
  c+=.044*vec3(1.,.74,.4)*a*smoothstep(1.15,1.72,wave);
  vec2 grid=vec2(19.,30.);
  vec2 id=floor(u*grid);
  float rnd=fract(sin(dot(id,vec2(6.54,25.8)))*889.17);
  vec2 d=(fract(u*grid)-.18-.63*vec2(rnd,fract(rnd*63.)))/grid*vec2(ratio,1.);
  float star=.00000091/(.00000155+abs(d.x*d.y)+.038*dot(d,d));
  c+=vec3(1.,.835,.58)*star*smoothstep(.74,1.,rnd)*smoothstep(.95,1.,sin(t*3.+rnd*91.))*a;
  gl_FragColor=vec4(c,1.);
 }`}))
 sky.frustumCulled=false;sky.renderOrder=-999;scene.add(sky)
 const rink=new T.Group();scene.add(rink)
 const G=new T.BufferGeometry(),pts=[],uv=[],idx=[]
 const count=44
 for(let i=0;i<count;i++){
   const a=Math.PI*2*i/count,r=3.80+.079*Math.sin(a*4)+.062*Math.sin(a*7)+rnd()*.079
   for(let [radius,y] of [[0,.0],[r-.09,.0],[r,-.076],[r+.03,-.19],[r-.016,-.285],[r-.11,-.361]]){
    pts.push(Math.cos(a)*radius,y,Math.sin(a)*radius)
    uv.push(radius/r,i)
   }
   for(let j=0;j<5;j++){let p=i*6+j,k=((i+1)%count)*6+j;idx.push(p,k+1,p+1,p,k,k+1)}
 }
 G.setAttribute('position',new T.Float32BufferAttribute(pts,3));G.setAttribute('uv',new T.Float32BufferAttribute(uv,2));G.setIndex(idx)
 let top=new T.ShaderMaterial({side:T.DoubleSide,uniforms:U,vertexShader:`
 varying vec3 p;varying vec2 u;
 void main(){u=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`
 varying vec3 p;varying vec2 u;
 uniform vec4 foot;uniform vec2 pressure;uniform vec3 pads[2];uniform float clock,sw;uniform vec3 spot,tail;uniform vec2 scale;
 float rand(vec2 p){return fract(sin(dot(p,vec2(41.27,289.61)))*978.823);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
 }
 void main(){
   vec2 d=p.xz*scale-spot.xz;float h=spot.y;
   vec2 P=p.xz;
   float grain=noise(P*5.)*.056+noise(P*1.44)*.124+noise(42.*P)*.042;
   float edge=smoothstep(.80,.996,u.x+.31*(grain-.09));
   float warm=clamp(.42-.134*p.x-.055*p.z,0.,1.);
   vec3 base=mix(vec3(.479,.72,.84),vec3(.795,.849,.877),warm)+grain-.088;
   base=mix(base,vec3(.919,.932,.97)+grain-.118,edge);
   base+=vec3(.092,.032,.0)*warm*warm;
   base+=vec3(.042,.021,.009)*noise(vec2(P.x*1.1,P.y*11.));
   // Two slightly weathered lines in the ice and little marks like straw bales.
   float rad=length(P);
   float theta=atan(P.y,P.x);
   float wear=.67+.27*noise(P*44.);
   float ring=1.-smoothstep(.026,.042,abs(rad-3.19));
   float belt=(1.-smoothstep(.042,.06,abs(rad-3.33)))*smoothstep(-.78,-.35,sin(theta*60.));
   base=mix(base,vec3(.994,.973,.909),wear*(ring*.93+.79*belt));
   float fine=smoothstep(.75,.96,noise(vec2(P.x*13.+P.y*11.,P.y*.64)));
   base+=.055*fine;
   if(p.y<-.001){
    vec3 rim=mix(vec3(.822,.943,1.),vec3(1.,.902,.809),warm);
    float veins=noise(P*vec2(12.,20.))*.09+.042*sin(22.*floor(u.y))+.023*sin(7.*u.y);
    base=mix(rim,vec3(.225,.717,.871),smoothstep(.043,.19,-p.y+veins*.47));
    base=mix(base,vec3(.035,.334,.603),smoothstep(.14,.359,-p.y));
    base+=veins*.84;
   }
   vec2 F=(d-foot.xy)/foot.zw;
   float rho=pressure.x;
   float ellipse=max(0.,(dot(F,F)-2.*F.x*F.y*rho)/(1.-rho*rho));
   float density=exp(-ellipse*.97);
   float castDist=length((d-vec2(.54,.13)*(1.+h*.42))*vec2(.79,1.));
   float broad=.308*exp(-pow(castDist/(sw*1.12+.19*h),2.46))/(1.+h*.63);
   float occlusion=.211*exp(-dot(d,d)*.98/(sw*sw)-h*2.7);
   float contact=(.63+pressure.y*.36)*density*exp(-h*11.);
   for(int j=0;j<2;j++){
     vec2 diff=p.xz*scale-pads[j].xz;
     contact+=.34*exp(-12.*dot(diff,diff)-5.*max(.0,pads[j].y));
   }
   base=mix(base,vec3(.14,.241,.395),min(.87,broad+occlusion+contact));
   float core=(1.-smoothstep(.48,1.04,ellipse))*exp(-14.*h);
   base=mix(base,vec3(.085,.14,.23),.57*core);
   vec2 st=p.xz*scale-tail.xz;
   base=mix(base,vec3(.205,.335,.52),.29*exp(-4.4*dot(st,st)-4.*max(0.,tail.y-.17)));
   vec2 refl=d+normalize(cameraPosition.xz-spot.xz)*1.42;
   base=mix(base,vec3(1.,.974,.93),.165*exp(-dot(refl,refl)*1.17-h*3.));
   base+=vec3(.065,.036,.01)*smoothstep(.09,.6,noise(p.xz*vec2(3.,22.)))*edge;
   gl_FragColor=vec4(base,1.);
 }`})
 rink.add(new T.Mesh(G,top))
 const dust=new T.BufferGeometry(),dp=[]
 for(let i=0;i<660;i++){
  let a=rnd()*Math.PI*2,r=1.48+rnd()*2.125
  dp.push(Math.cos(a)*r,.008,Math.sin(a)*r)
 }
 dust.setAttribute('position',new T.Float32BufferAttribute(dp,3))
 rink.add(new T.Points(dust,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`uniform float clock;varying float f;void main(){
  vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
  f=pow(.5+.5*sin(clock*1.9+position.x*37.+position.z*51.),8.);
  gl_PointSize=1.5+3.*f;}`,
 fragmentShader:`varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,(.25+.67*f)*(1.-smoothstep(.2,.49,d)));}`})))
 // small swept clusters of snow pebbles around the floe
 for(let j=0;j<11;j++){
  let a=j*2.399;let r=3.56+rnd()*.11
  for(let i=0;i<3;i++){
    const stone=new T.Mesh(new T.IcosahedronGeometry(.07+rnd()*.07,1))
    stone.material=new T.ShaderMaterial({vertexShader:'varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 n;void main(){gl_FragColor=vec4(mix(vec3(.47,.79,.94),vec3(1.),clamp(n.y-.24*n.x+.14,0.,1.)),1.);}'})
    stone.position.set(Math.cos(a+.058*i)*r,-.018,Math.sin(a+.058*i)*r);stone.scale.set(.87,.42+rnd()*.55,.87).multiplyScalar(1-i*.28);rink.add(stone)
  }
 }
 const shade=new T.Mesh(new T.PlaneGeometry(10.35,11.1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:U,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform float clock;void main(){
   float r=length((v-.5)*vec2(2.69,2.86));
   float w=sin(atan(v.y-.5,v.x-.5)*33.+clock)*.006;
   float line=(1.-smoothstep(0.,.016,abs(r-1.04+w)))*(.23+.17*sin(v.x*50.+clock));
   gl_FragColor=vec4(mix(vec3(.01,.095,.22),vec3(.76,1.,1.),line*2.5),line+.56*(1.-smoothstep(.85,1.22,r)));
  }`
 }))
 shade.rotation.x=-Math.PI/2;shade.position.y=-.37;rink.add(shade)
 U.floe=rink
 return U
}
