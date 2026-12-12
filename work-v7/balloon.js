import * as T from 'three'
import {V} from './seal.mjs'

const {sin,cos,PI,min,max,exp}=Math
// Rounded foil envelope. A family of shrinking heart contours meets at the
// front and back, with a small raised weld around the equator.
function envelope(){
 const points=[],indices=[],sides=104,rings=48
 for(let j=0;j<=rings;j++){
  const v=(j/rings-.5)*PI, radius=cos(v)
  for(let i=0;i<sides;i++){
   const u=i/sides*2*PI
   const r=radius*(1+.014*exp(-v*v*310))
   const blend=radius**3*.96
   const x=blend*sin(u)**3+(1-blend)*sin(u)*.87
   const y=(13*cos(u)-5*cos(2*u)-2*cos(3*u)-cos(4*u)+2.5)/16
   points.push(x*r,(y*blend+(1-blend)*cos(u)*.72)*r+.09*(1-r),sin(v)*(.47+.08*x*x*radius))
   const a=j*sides+i,b=j*sides+(i+1)%sides
   if(j<rings)indices.push(a,a+sides,b,b,a+sides,b+sides)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

export function heartBalloon(scene){
 const root=new T.Group()
 const foil=new T.ShaderMaterial({
  side:T.FrontSide,transparent:true,depthWrite:true,
  uniforms:{opacity:{value:1}},
  vertexShader:`varying vec3 n,p;void main(){
   p=position;n=normalize(normalMatrix*normal);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec3 n,p;uniform float opacity;
  void main(){
   vec3 N=normalize(n);if(N.z<0.)N=-N;
   vec3 L=normalize(vec3(-.46,.73,.66));
   float diffuse=smoothstep(-.6,.93,dot(N,L));
   vec3 c=mix(vec3(.43,.004,.052),vec3(1.75,.056,.18),diffuse);
   float rim=pow(1.-abs(N.z),2.);
   c+=vec3(1.62,.34,.38)*rim;
   c+=vec3(.48,.015,.06)*smoothstep(.02,.87,p.y);
   c+=vec3(1.,.75,.64)*pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),35.)*.66;
   vec2 q=(p.xy-vec2(-.59,.53));
   q=mat2(.8,-.6,.6,.8)*q;
   c+=vec3(2.8,2.35,2.25)*(1.-smoothstep(.72,1.,length(q*vec2(5.8,12.))));
   c+=vec3(2.6,2.4,2.1)*(1.-smoothstep(.038,.061,length(p.xy-vec2(-.78,.32))));
   c+=vec3(1.05,.34,.44)*pow(max(0.,dot(N,normalize(vec3(.84,-.44,.22)))),12.);
   gl_FragColor=vec4(c,opacity);
  }`
 })
 const heart=new T.Mesh(envelope(),foil)
 heart.renderOrder=17
 root.add(heart)
 const pink=new T.MeshBasicMaterial({color:0xff3566,transparent:true,depthWrite:false})
 const gold=new T.MeshBasicMaterial({color:new T.Color(2.2,1,.21),transparent:true,depthWrite:false})
 const knot=new T.Mesh(new T.ConeGeometry(.098,.148,10),pink)
 knot.position.y=-.966
 const clasp=new T.Mesh(new T.TorusGeometry(.057,.022,8,16),gold)
 clasp.position.y=-.928;clasp.rotation.x=1.28
 root.add(knot,clasp)
 const ribbonGeo=new T.PlaneGeometry(.026,1.1,1,30)
 const ribbon=new T.Mesh(ribbonGeo,gold)
 ribbon.frustumCulled=false;gold.side=T.DoubleSide
 ribbon.renderOrder=16;root.add(ribbon)
 root.visible=false;scene.add(root)
 const anchor=V()
 let age=0
 return {
  get active(){return root.visible},
  release(origin){
   anchor.copy(origin)
   age=0;root.visible=true
  },
  clear(){root.visible=false},
  update(dt,camera){
   if(!root.visible)return
   age+=dt
   if(age>=3.68){root.visible=false;return}
   const a=age,pop=1-exp(-7*a)*cos(11*a),fade=min(1,(3.68-a)/.70)
   root.position.copy(anchor)
   root.position.y+=1.56*(1-exp(-2.5*a))+.71*a+.206*a*a
   root.position.x+=.30*sin(2.7*a)+.17*a
   root.position.z-=.19*a
   root.quaternion.copy(camera.quaternion)
   root.rotateZ(.105*sin(3*a+.2))
   root.rotateY(.19*sin(2.45*a))
   const s=max(.001,pop*(1.02-.074*a))
   root.scale.set(s*(1+.1*exp(-2*a)*sin(a*16)),s, s)
   const P=ribbonGeo.attributes.position
   for(let i=0;i<P.count;i++){
    const u=Math.floor(i/2)/30
    const sway=.114*sin(8*u-4*a)*u+.037*sin(16*u+3*a)*u
    P.setXYZ(i,sway+(i%2-.5)*.029,-.98-u*.93,.027*sin(u*8+a*4))
   }
   P.needsUpdate=true
   foil.uniforms.opacity.value=pink.opacity=gold.opacity=fade
  }
 }
}
