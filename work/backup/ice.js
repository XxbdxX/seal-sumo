import * as T from 'three'
import {V} from './seal.mjs'
import {rnd} from './plush'
export function world(scene){
 const U={map:{value:new T.TextureLoader().load('BAY_SRC')},clock:{value:0},ratio:{value:1},angle:{value:0},pitch:{value:0},spot:{value:V()},sw:{value:1}}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,depthWrite:false,depthTest:false,
 vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.999,1.);}',
 fragmentShader:`
 uniform sampler2D map;uniform float ratio,angle,pitch,clock;varying vec2 u;
 void main(){
  float h=(u.y-.68)+(pitch-.192)*1.37;
  float t=clock*.56;
  float x=(u.x-.5)*min(.99,.46*ratio+.16)+.5-sin(angle)*.055;
  float wave=sin(36.*x+21.*h+t)+sin(h*83.-t*2.+x*19.)+sin(99.*x+h*7.-t);
  float a=smoothstep(0.,.12,-h);
  float b=.245+h*1.21;
  if(h<0.)b=.245+.25*(exp(4.4*h)-1.);
  b+=wave*.00094*a;
  vec3 c=texture2D(map,vec2(x+.0007*a*sin(80.*h+t),max(.001,b))).rgb;
  c=mix(c,vec3(.025,.558,.78)+.026*wave,smoothstep(.2,.81,-h));
  c+=.15*smoothstep(2.44,3.,wave)*a;
  vec2 grid=vec2(19.,30.);
  vec2 id=floor(u*grid);
  float rnd=fract(sin(dot(id,vec2(6.54,25.8)))*889.17);
  vec2 d=(fract(u*grid)-.18-.63*vec2(rnd,fract(rnd*63.)))/grid*vec2(ratio,1.);
  float star=.00000091/(.00000155+abs(d.x*d.y)+.038*dot(d,d));
  c+=vec3(1.,1.,.85)*star*smoothstep(.74,1.,rnd)*smoothstep(.95,1.,sin(t*3.+rnd*91.))*a;
  gl_FragColor=vec4(c,1.);
 }`}))
 sky.frustumCulled=false;sky.renderOrder=-999;scene.add(sky)
 const G=new T.BufferGeometry(),pts=[],uv=[],idx=[]
 const count=44
 for(let i=0;i<count;i++){
   const a=Math.PI*2*i/count,r=3.82+.18*Math.sin(a*4)+.13*Math.sin(a*7)+rnd()*.106
   for(let [radius,y] of [[0,.0],[r-.09,.0],[r,-.076],[r+.03,-.29],[r-.016,-.41],[r-.16,-.53]]){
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
 uniform float clock,sw;uniform vec3 spot;
 float rand(vec2 p){return fract(sin(dot(p,vec2(41.27,289.61)))*978.823);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
 }
 void main(){
   vec2 d=p.xz-spot.xz;float h=spot.y;
   float grain=noise(p.xz*5.)*.06+noise(p.xz*1.4)*.10+noise(p.xz*38.)*.022;
   float edge=smoothstep(.76,1.,u.x+.34*(grain-.09));
   vec3 base=mix(vec3(.61,.853,.958),vec3(.798,.94,1.),.56-p.x*.11)+grain-.066;
   base+=vec3(.07,.028,.0)*exp(-.8*length(p.xz+vec2(2.,.75)));
   base+=vec3(.1,.049,.018)*edge;
   base+=.17*smoothstep(.954,.98,u.x);
   base+=.1*smoothstep(.938,.97,noise(23.*p.xz));
   if(p.y<-.001){
    base=mix(vec3(.94,.996,1.),vec3(.33,.84,.997),smoothstep(.02,.15,-p.y));
    base=mix(base,vec3(.029,.55,.84),smoothstep(.105,.51,-p.y));
    base+=.088*noise(p.xz*vec2(10.,20.))+.045*sin(22.*floor(u.y))+.023*sin(7.*u.y);
   }
   float sd=length(d)/sw;
   float castDist=length((d-vec2(.52,-.1))*vec2(.77,1.));
   float shade=.28*exp(-pow(castDist/(1.13+.1*h),3.))+.51*(1.-smoothstep(.84,1.34,sd))*exp(-4.*h)+.20*exp(-sd*sd*.82);
   base=mix(base,vec3(.095,.31,.526),shade/(1.+h*.66));
   base-=vec3(.15,.127,.092)*(1.-smoothstep(.8,1.08,sd))*exp(-6.*h);
   vec2 refl=d+normalize(cameraPosition.xz-spot.xz)*1.42;
   base=mix(base,vec3(1.,.974,.93),.25*exp(-dot(refl,refl)*1.17-h*3.));
   base+=vec3(.065,.036,.01)*smoothstep(.09,.6,noise(p.xz*vec2(3.,22.)))*edge;
   gl_FragColor=vec4(base,1.);
 }`})
 scene.add(new T.Mesh(G,top))
 const dust=new T.BufferGeometry(),dp=[]
 for(let i=0;i<660;i++){
  let a=rnd()*Math.PI*2,r=1.48+rnd()*2.125
  dp.push(Math.cos(a)*r,.008,Math.sin(a)*r)
 }
 dust.setAttribute('position',new T.Float32BufferAttribute(dp,3))
 scene.add(new T.Points(dust,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`uniform float clock;varying float f;void main(){
  vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
  f=pow(.5+.5*sin(clock*1.9+position.x*37.+position.z*51.),8.);
  gl_PointSize=(1.5+5.*f)*5./-v.z;}`,
 fragmentShader:`varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,(.25+.67*f)*(1.-smoothstep(.2,.49,d)));}`})))
 // small swept clusters of snow pebbles around the floe
 for(let j=0;j<11;j++){
  let a=j*2.399;let r=3.29+rnd()*.25
  for(let i=0;i<3;i++){
    const stone=new T.Mesh(new T.IcosahedronGeometry(.07+rnd()*.07,1))
    stone.material=new T.ShaderMaterial({vertexShader:'varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 n;void main(){gl_FragColor=vec4(mix(vec3(.47,.79,.94),vec3(1.),clamp(n.y-.24*n.x+.14,0.,1.)),1.);}'})
    stone.position.set(Math.cos(a+.058*i)*r,-.018,Math.sin(a+.058*i)*r);stone.scale.set(.87,.42+rnd()*.55,.87).multiplyScalar(1-i*.28);scene.add(stone)
  }
 }
 return U
}
