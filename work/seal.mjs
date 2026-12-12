import * as T from 'three';
export const V=(...a)=>new T.Vector3(...a)
const {sin,cos,PI,sqrt,pow,abs,exp}=Math
export function shape(transform,n=40,h=28){
 const g=new T.SphereGeometry(1,n,h),p=g.attributes.position
 for(let i=0;i<p.count;i++){
   let v=V().fromBufferAttribute(p,i)
   let w=transform(v.x,v.y,v.z)
   p.setXYZ(i,...w)
 }
 g.computeVertexNormals()
 // remove seam from the normal field
 for(let j=0;j<=h;j++){
   const a=j*(n+1),b=a+n,N=g.attributes.normal
   let m=V().fromBufferAttribute(N,a).add(V().fromBufferAttribute(N,b)).normalize()
   N.setXYZ(a,...m);N.setXYZ(b,...m)
 }
 return g
}
export function profile(u,x,z){
 const base=1.22*u+.92, y=base+.295*Math.min(u,0)**2
 let f=1-.19*u+.035*exp(-((u+.15)**2)/.052)
 let X=1.347*x*f*(1+.135*u*u)
 let Z=z*(1.125-.25*Math.min(z,0))*f+.105*u-.265*Math.max(0,-z)**3+.05*exp(-((u-.24)**2)/.085)*Math.max(z,0)**3
 return [X,y,Z<0?Z*.808:Z]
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
 function tube(id,pts,r,k){
  let g=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),22,r,6,false)
  return add(id,g,k)
 }
 const belly=add('body',shape((x,y,z)=>profile(y,x,z),120,86),'coat')
 fluff(belly,225000,.048)
 for(let s of [-1,1]){
   let pad=oval('pad'+s,'cream',.106*s,1.237,1.096,.153,.123,.108)
   pad.rotation.z=.15*s;fluff(pad,2300,.013)
   let eye=oval('eye'+s,'glass',s*.45,1.421,.952,.121,.122,.087)
   eye.rotation.y=s*.38;eye.rotation.x=-.35
   oval('glint'+s,'shine',-.033,.042,.081,.029,.028,.011,eye)
   oval('little'+s,'shine',.044,-.025,.080,.010,.010,.006,eye)
   tube('smile'+s,[[0,1.179,1.179],[s*.048,1.143,1.158],[s*.109,1.122,1.147],[s*.154,1.144,1.14]],.008,'lip')
   const lid=tube('lid'+s,[[.335*s,1.401,1.012],[.399*s,1.443,.996],[.47*s,1.452,.966],[.551*s,1.402,.947]],.016,'glass')
   lid.visible=false
   for(let j=0;j<3;j++){
     tube('whisker'+s+j,[[.197*s,1.222-j*.035,1.142],[.377*s,1.237-j*.061,1.165],[.569*s,1.225-j*.092,1.16],[(.788-.045*j)*s,1.185-j*.121,1.112]],.004-j*.00055,'whisk')
   }
   const fin=add('fin'+s,shape((a,b,c)=>{
     let u=(1-b)/2
     return [.192*a*(1-.085*b),-.82*u+.008*sin(9*a)*u**5,.161*c+.108*sin(PI*u)]
   },52,38),'flipper',s*.814,.99,.724)
   fin.rotation.order='YXZ'
   poseFin(fin,s,1.016,.37,1.043)
   fluff(fin,12300,.036)
   const tail=add('tail'+s,shape((a,b,c)=>[a*.219*(1-.1*c),b*.129+.158*Math.max(0,-c)**2,c*.453-.314]),'fin',s*.211,.365,-.944)
   tail.rotation.y=-s*.41;fluff(tail,4500,.022)
 }
 add('nose',shape((a,b,c)=>[a*.078*(1+.44*b),b*.061,c*.048]),'nose',0,1.335,1.18)
 oval('mouth','mouth',0,1.118,1.177,.068,.084,.030)
 oval('tongue','tongue',0,1.078,1.201,.046,.031,.011)
 bits.mouth.visible=bits.tongue.visible=false
 return bits
}

// Fixed shoulder inside the torso. Rotate and lengthen the entire paddle about its root.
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
