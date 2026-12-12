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
 const base=1.22*u+.92, y=.5*(base+sqrt(base*base+.007))-.007
 let f=1-.19*u+.035*exp(-((u+.15)**2)/.052)
 let X=1.347*x*f*(1+.135*u*u)
 let Z=z*(1.125-.25*Math.min(z,0))*f+.105*u-.265*Math.max(0,-z)**3+.05*exp(-((u-.24)**2)/.085)*Math.max(z,0)**3
 return [X,y,Z]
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
 fluff(belly,178000,.04)
 for(let s of [-1,1]){
   let pad=oval('pad'+s,'cream',.106*s,1.237,1.096,.153,.123,.108)
   pad.rotation.z=.15*s;fluff(pad,2300,.013)
   let eye=oval('eye'+s,'glass',s*.45,1.421,.952,.121,.122,.087)
   eye.rotation.y=s*.38;eye.rotation.x=-.35
   oval('glint'+s,'shine',-.033,.042,.081,.029,.028,.011,eye)
   oval('little'+s,'shine',.044,-.025,.080,.010,.010,.006,eye)
   tube('smile'+s,[[0,1.212,1.166],[s*.075,1.134,1.139],[s*.14,1.141,1.135],[s*.198,1.15,1.115]],.006,'lip')
   for(let j=0;j<3;j++){
     tube('whisker'+s+j,[[.197*s,1.222-j*.035,1.142],[.377*s,1.237-j*.061,1.165],[.569*s,1.225-j*.092,1.16],[(.788-.045*j)*s,1.185-j*.121,1.112]],.004-j*.00055,'whisk')
   }
   const fin=add('fin'+s,shape((a,b,c)=>{
     let u=(1-b)/2
     return [.187*a*(1-.22*b),-.69*u+.013*sin(9*a)*u**5,.117*c+.075*sin(PI*u)]
   },48,34),'fin',s*.976,.937,.739)
   fin.rotation.order='YXZ'
   fin.rotation.set(-.47,.66*s,.28*s,'YXZ')
   fluff(fin,6900,.026)
   const tail=add('tail'+s,shape((a,b,c)=>[a*.198*(1-.18*c),b*.101+.21*Math.max(0,-c)**2,c*.456-.35]),'fin',s*.268,.118,-1.27)
   tail.rotation.y=-s*.41;fluff(tail,4500,.022)
 }
 add('nose',shape((a,b,c)=>[a*.078*(1+.44*b),b*.061,c*.048]),'nose',0,1.335,1.18)
 oval('mouth','mouth',0,1.118,1.177,.068,.084,.030)
 oval('tongue','tongue',0,1.078,1.201,.046,.031,.011)
 bits.mouth.visible=bits.tongue.visible=false
 return bits
}
