import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,PI}=Math

// Small, locally batched dioramas. Each island floats independently of its cheering audience.
export function festival(scene,water){
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,vertexColors:true,
  vertexShader:`varying vec3 c,N;
  void main(){c=color;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 c,N;
  void main(){
    vec3 n=normalize(N);
    float l=dot(n,normalize(vec3(-.5,.8,.45)));
    vec3 light=mix(vec3(.24,.39,.70),vec3(.95,.80,.71),smoothstep(-.38,.92,l));
    float rim=pow(1.-max(0.,abs(n.z)),2.);
    gl_FragColor=vec4(c*light+vec3(.13,.24,.32)*rim*.42+vec3(1.,.48,.14)*pow(max(0.,dot(n,normalize(vec3(-.58,.76,-.25)))),9.)*.55,1.);
  }`
 })
 const navy=0x172949,white=0xf0fbff,coral=0xff493a,gold=0xffac26,cyan=0x17c0ef
 const palette=[coral,gold,cyan,white],lantern=new T.Color(3.6,1.6,.32)
 let batch=[]
 function part(geo,col,x,y,z,sx=1,sy=1,sz=1,rz=0,ry=0,rx=0){
  const g=geo.index?geo.toNonIndexed():geo.clone()
  g.scale(sx,sy,sz).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z)
  const tint=new T.Color(col),a=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<a.length;i+=3)tint.toArray(a,i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  g.deleteAttribute('uv')
  batch.push(g)
 }
 function bake(parent){
  const mesh=new T.Mesh(mergeGeometries(batch),material)
  batch=[];parent.add(mesh);return mesh
 }
 const ball=new T.SphereGeometry(1,18,12),peg=new T.CylinderGeometry(1,1,1,12)
 const oval=(...a)=>part(ball,...a)
 const chunk=new T.DodecahedronGeometry(1,0)
 const diamond=new T.CylinderGeometry(.065,.8,1,6)
 const islands=[],fans=[]
 function penguin(parent,x,y,z,s,scarf,angle,ph,hat){
  for(const k of [-1,1])oval(gold,k*.132,.05,.14,.138,.063,.195,0,-k*.2)
  oval(navy,0,.4,0,.357,.432,.298)
  oval(white,0,.395,.088,.297,.357,.249)
  oval(navy,0,.796,0,.394,.364,.344)
  for(const k of [-1,1]){
   oval(white,k*.118,.777,.176,.203,.237,.172,k*.18)
   oval(0x091328,k*.146,.829,.34,.043,.059,.033)
   oval(white,k*.146-.008,.85,.371,.013,.016,.012)
   oval(0xff8474,k*.216,.756,.314,.052,.028,.019)
   oval(navy,k*.377,.44,0,.107,.263,.13,k*(.75+.26*k))
  }
  oval(gold,0,.758,.37,.095,.052,.084)
  oval(scarf,0,.564,0,.382,.098,.335)
  oval(scarf,.17,.414,.292,.066,.18,.045,.38)
  if(hat){
   oval(scarf,0,1.065,0,.323,.254,.301)
   oval(white,0,1.044,0,.358,.083,.331)
   oval(white,.026,1.33,0,.103,.103,.103)
  }
  const fan=bake(parent)
  fan.position.set(x,y,z);fan.rotation.y=angle;fan.scale.setScalar(s)
  fans.push({fan,ph,y})
 }
 function fir(x,y,z,s){
  oval(0x70acc8,x,y,z,.54*s,.023,.41*s)
  part(peg,0x69424b,x,y+s*.235,z,.1*s,.47*s,.1*s)
  for(let i=0;i<3;i++){
   const r=s*(.62-.12*i),h=s*(.62-.055*i)
   part(diamond,0x147086,x,y+s*(.53+i*.325),z,r,h,r,0,i)
   part(diamond,white,x,y+s*(.644+i*.325),z,r*.99,h*.96,r*.99,0,i)
  }
 }
 function pole(x,z,h){
  part(peg,0x8d4930,x,h/2,z,.057,h,.057)
  for(const t of [.28,.86])part(peg,gold,x,h*t,z,.075,.085,.075)
  oval(lantern,x,h,z,.114,.124,.114)
 }
 function garland(x1,z1,x2,z2,h,n,drop){
  const pos=t=>new T.Vector3(x1+(x2-x1)*t,h-drop*4*t*(1-t),z1+(z2-z1)*t)
  const curve=new T.CatmullRomCurve3(Array.from({length:17},(_,i)=>pos(i/16)))
  part(new T.TubeGeometry(curve,n*4,.019,5,false),navy,0,0,0)
  for(let i=0;i<n;i++){
   const a=pos((i+.13)/n),b=pos((i+.87)/n),c=pos((i+.42)/n)
   c.y-=.37;c.z+=.11
   const g=new T.BufferGeometry().setFromPoints([a,c,b]);g.computeVertexNormals()
   part(g,palette[i%4],0,0,0)
   const p=pos(i/n)
   oval(lantern,p.x,p.y,p.z,.051,.051,.051)
  }
 }
 function shelf(x,z,r,d,ph,kind){
  const group=new T.Group()
  group.position.set(x,water,z);scene.add(group);islands.push({group,ph})
  const top=.27
  for(const [t,b,h,y,col] of [[.85,.68,.64,-.31,0x258cc1],[.95,.85,.24,.034,0x5ccde4],[.88,.957,.119,.20,0xd9f3ff]]){
   const g=new T.CylinderGeometry(t,b,h,24,1),p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getX(i),p.getZ(i))
    const f=1+.068*sin(a*4+ph)+.052*cos(a*7+ph)
    p.setXYZ(i,p.getX(i)*f,p.getY(i),p.getZ(i)*f)
   }
   g.computeVertexNormals();part(g,col,0,y,0,r,1,d)
  }
  for(let i=0;i<10;i++){
   const t=i*2.4+ph,sz=.075+.065*cos(i*1.25)
   oval(white,r*.78*cos(t),top,d*.76*sin(t),sz*1.4,sz*.65,sz)
  }
  const side=x>0?1:-1
  if(kind==='stand'){
   fir(side*1.36,top,-.18,1.32);fir(side*.78,top,-.62,.86)
   for(const k of [-1,1])pole(k*1.86,-.48,2.32)
   garland(-1.86,-.48,1.86,-.48,2.31,8,.35)
   for(const k of [-1,0,1])oval(0x83b0c9,k*.77-.29*side,top,.19,.384,.026,.256)
   bake(group)
   for(const k of [-1,0,1])penguin(group,k*.77-.29*side,top,.21+.17*cos(k*2),k===0?1.05:.846,palette[(k+(side>0?1:2))],-side*.68-k*.11,ph+k*2,k===0)
  }else if(kind==='crystals'){
   for(let j=0;j<5;j++){
    const a=ph+2*j
    part(chunk,j%2?0x65c9ff:0x95e5ff,.44*cos(a),top+.21,.27*sin(a),.237,.38+.24*sin(j*3.65),.228,-.48*cos(a),0,.22*sin(a))
   }
   bake(group)
  }else{
   oval(0x83b0c9,0,top,.01,.38,.018,.26)
   bake(group);penguin(group,0,top,0,.92,x>0?coral:cyan,-side*1.55,ph,true)
  }
 }
 shelf(-7.65,-4.55,2.54,1.46,1,'stand')
 shelf(7.72,-4.92,2.54,1.52,2.8,'stand')
 shelf(-7.82,2.22,1.15,.81,4.5,'fan')
 shelf(7.66,2.64,1.19,.85,3.5,'fan')
 shelf(-4.52,-9.25,1.47,1.01,3,'crystals')
 shelf(4.2,-9.7,1.66,.91,2,'crystals')
 for(const sign of [-1,1]){
  for(let j=0;j<25;j++){
   const a=j*2.4+sign,x=sign*(6.38+1.68*(1+sin(a))+.14*(j%3)),z=-10+j*.635
   if(Math.abs(z+4.7)<1.43||Math.abs(z-2.5)<.88)continue
   const s=.19+.128*cos(j*5.1)
   part(chunk,0xaee7fb,x,water+.011,z,1.45*s,s*.512,s,.15,a)
  }
  for(let j=0;j<7;j++){
   const s=.26+.148*cos(j*2.5)
   part(chunk,0x96d8f8,sign*(1.36+.56*j),water,-7.9-.76*sin(j*2.3+sign),s*1.64,s*.41,s,0,j*.92)
  }
 }
 bake(scene)
 return (t,cheer)=>{
  for(const {group,ph} of islands){
   group.position.y=water+.049*sin(t*1.33+ph)
   group.rotation.z=.019*cos(t*.96+ph)
   group.rotation.x=.028*sin(t*.77+ph)
  }
  for(const {fan,ph,y} of fans){
   fan.rotation.z=.102*sin(2.45*t+ph)+cheer*.16*sin(t*13+ph)
   fan.position.y=y+Math.max(0,sin(t*8+ph))*(cheer*.28+.105*Math.pow(Math.max(0,sin(t*.95+ph)),8))
  }
 }
}
