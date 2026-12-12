import * as T from 'three'
export const V=(...a)=>new T.Vector3(...a)
const {sin,cos,PI,sqrt,pow,abs,exp,max,min}=Math

export function shape(transform,n=40,h=28){
 const g=new T.SphereGeometry(1,n,h),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  let v=V().fromBufferAttribute(p,i)
  let w=transform(v.x,v.y,v.z)
  p.setXYZ(i,...w)
 }
 g.computeVertexNormals()
 for(let j=0;j<=h;j++){
  const a=j*(n+1),b=a+n,N=g.attributes.normal
  let m=V().fromBufferAttribute(N,a).add(V().fromBufferAttribute(N,b)).normalize()
  N.setXYZ(a,...m);N.setXYZ(b,...m)
 }
 return g
}

export function profile(u,x,z){
 const base=1.20*u+.91, y=base+.305*min(u,0)**2
 let f=1-.175*u+.048*exp(-((u+.22)**2)/.065)+.028*exp(-((u-.28)**2)/.055)*max(0,z)
 const cheekPuff=.048*exp(-((u-.14)**2)/.065)*max(0,z)*pow(abs(x),1.4)
 let X=(1.355*x*f*(1+.13*u*u))+Math.sign(x)*cheekPuff
 const rump=max(0,-z)*exp(-((u+.44)**2)/.11)
 let Z=z*(1.115-.21*min(z,0))*f+.095*u-.215*max(0,-z)**3-.125*rump
 Z+=.058*exp(-((u-.22)**2)/.085)*max(z,0)**3
 return [X,y,Z<0?Z*.845:Z]
}

export function makeModel(material,fluff){
 let seal=new T.Group(),bits={seal},head=seal
 function add(name,geo,kind,x=0,y=0,z=0,parent=head){
  let obj=new T.Mesh(geo,material(kind))
  obj.name=name;obj.position.set(x,y,z);parent.add(obj);bits[name]=obj;obj.userData.kind=kind
  return obj
 }
 function oval(name,k,x,y,z,w,h,d,parent){
  return add(name,shape((a,b,c)=>[a*w,b*h,c*d]),k,x,y,z,parent)
 }
 function tube(id,pts,r,k,parent=head){
  let g=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),24,r,7,false)
  return add(id,g,k,0,0,0,parent)
 }

 // Main body: dense silky fur coat
 const belly=add('body',shape((x,y,z)=>profile(y,x,z),120,86),'coat')
 fluff(belly,215000,.052)

 // Rear tail root group: sits cleanly at the outer rear contour of the teardrop rump
 // so the heart-shaped paired hind-flipper fan & tiny nub tail read unmistakably from rear & side!
 const tailRoot=new T.Group()
 tailRoot.name='tailRoot'
 tailRoot.position.set(0,.30,-1.05)
 head.add(tailRoot)
 bits.tailRoot=tailRoot

 // Tiny authentic rounded conical seal tail nestled neatly on top between the hind flippers
 const tailNub=add('tailNub',shape((a,b,c)=>{
  const t=clamp01((1-c)*.5)
  const rad=1-.55*t
  return [a*.15*rad,b*.125*rad+.075*t,c*.24-.14]
 },24,18),'fin',0,.175,-.06,tailRoot)
 tailNub.rotation.x=.30
 fluff(tailNub,2600,.020)

 for(let s of [-1,1]){
  // Plump mochi whisker pads
  let pad=oval('pad'+s,'cream',.104*s,1.198,1.124,.156,.122,.106)
  pad.rotation.z=.14*s
  fluff(pad,2400,.013)

  // Large sparkling glassy eyes with movable gaze glint group
  let eye=oval('eye'+s,'glass',s*.438,1.385,.976,.134,.136,.092)
  eye.rotation.y=s*.35;eye.rotation.x=-.31

  let gaze=new T.Group()
  gaze.name='gaze'+s
  eye.add(gaze)
  bits['gaze'+s]=gaze
  oval('glint'+s,'shine',-.039,.047,.086,.035,.034,.012,gaze)
  oval('little'+s,'shine',.046,-.029,.084,.014,.014,.007,gaze)
  oval('rimGlint'+s,'shine',-.012,-.056,.078,.024,.009,.005,gaze)

  // Cute curved smile & happy eyelids
  tube('smile'+s,[[0,1.142,1.202],[s*.048,1.106,1.182],[s*.108,1.087,1.170],[s*.152,1.109,1.162]],.0085,'lip')
  const lid=tube('lid'+s,[[.318*s,1.366,1.036],[.386*s,1.415,1.018],[.462*s,1.425,.985],[.544*s,1.370,.964]],.018,'glass')
  lid.visible=false

  // Delicate curved whiskers
  for(let j=0;j<3;j++){
   tube('whisker'+s+j,[
    [.192*s,1.184-j*.034,1.166],
    [.372*s,1.198-j*.058,1.188],
    [.560*s,1.185-j*.088,1.180],
    [(.768-.042*j)*s,1.144-j*.114,1.132]
   ],.0038-j*.0005,'whisk')
  }

  // Plump marshmallow fore-flippers
  const fin=add('fin'+s,shape((a,b,c)=>{
   let u=(1-b)/2
   let taper=1-.10*b+.08*sin(PI*u)
   return [.205*a*taper,-.82*u+.007*sin(9*a)*u**5,.168*c+.112*sin(PI*u)]
  },52,38),'flipper',s*.814,.965,.732)
  fin.rotation.order='YXZ'
  poseFin(fin,s,1.016,.37,1.043)
  fluff(fin,11800,.038)

  // Paired plush hind-flipper fan: clearly protrudes past the chubby rump into a soft heart/W seal tail!
  const tail=add('tail'+s,shape((a,b,c)=>{
   const u=(1-c)*.5
   const fanWidth=.185+.175*sin(PI*pow(u,.72))
   const outerCurve=s*(.085*u+.105*u*u)
   const thick=.145*(1-.36*u)+.034*sin(PI*u)
   const lift=.22*pow(u,1.45)+.05*sin(PI*u)
   const scallop=.028*pow(u,3)*cos(a*PI*2.0)
   const lx=a*fanWidth+outerCurve
   const ly=b*thick+lift
   const lz=-u*.82+scallop
   return [lx,ly,lz]
  },36,26),'fin',s*.085,-.01,-.02,tailRoot)
  tail.rotation.y=-s*.14
  tail.rotation.x=.14
  tail.rotation.z=s*.06
  fluff(tail,5600,.022)
 }

 add('nose',shape((a,b,c)=>[a*.079*(1+.46*b),b*.058,c*.049]),'nose',0,1.298,1.204)
 oval('mouth','mouth',0,1.084,1.198,.066,.080,.030)
 oval('tongue','tongue',0,1.046,1.221,.045,.030,.011)
 bits.mouth.visible=bits.tongue.visible=false
 return bits
}

function clamp01(v){return v<0?0:v>1?1:v}

const up=V(),across=V(),out=V(),axes=new T.Matrix4()
export function poseFin(fin,s,x,y,z){
 up.set(fin.position.x-x*s,fin.position.y-y,fin.position.z-z)
 fin.scale.y=up.length()/.82
 up.normalize()
 out.set(s*.52,0,.87)
 across.crossVectors(up,out).normalize()
 out.crossVectors(across,up).normalize()
 fin.quaternion.setFromRotationMatrix(axes.makeBasis(across,up,out))
}
