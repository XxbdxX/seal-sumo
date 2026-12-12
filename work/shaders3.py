from pathlib import Path
p=Path('plush.js')
s=Path('sumo-v2/plush.js').read_text()
s=s.replace('const cache={}', '''// Every feature, including the fur and muzzle, uses the same world-space deformation.
export const floorShape={
 centre:{value:V()},strain:{value:new T.Vector4()},drift:{value:new T.Vector2()},
 touch:{value:new T.Vector2()}
}
const cache={}''').replace('uniforms:{finMid','uniforms:{...floorShape,finMid')
s=s.replace('uniform vec4 dent;', '''uniform vec3 centre;uniform vec2 drift,touch;uniform vec4 strain;
   uniform vec4 dent;''')
s=s.replace('varying vec3 pObj,N,V;varying float fiber;', 'varying vec3 pObj,N,V;varying float fiber;varying float height;')
s=s.replace('V=vec3(.0,.358,.934);','''// Soft ground constraint in world space. Volume displaced at contact
    // escapes sideways and fades before reaching the face.
    float clear=strain.x, squeeze=strain.y;
    vec2 offset=wpos.xz-centre.xz;
    float h=wpos.y-clear;
    float zone=h-.28;
    float swell=exp(-5.6*zone*zone);
    float weight=smoothstep(.04,1.62,h);
    float bulge=strain.w*swell;
    vec2 dir=offset-touch;
    vec2 lateral=dir*bulge;
    vec2 inertial=drift*(weight*1.31-.13);
    wpos.xz=centre.xz+offset*strain.z+lateral+inertial;
    // Smooth maximum to avoid a sharp crease where the belly touches the ice.
    float b=.097+.32*squeeze;
    float H=h*(1.-.53*squeeze);
    float k=clamp(.5+.5*H/b,0.,1.);
    wpos.y=clear+.002+mix(H,0.,1.-k)+b*k*(1.-k);
    // Inverse transpose of the local strain, approximating the shear near the floor.
    vec2 tangent=-11.2*zone*lateral+drift*(4.97*weight*(1.-weight));
    N.xz/=strain.z+bulge;
    N.y=(N.y-dot(tangent,N.xz))/max(.12,k*(1.-.53*squeeze));
    N=normalize(N);
    height=wpos.y;
    V=vec3(.0,.358,.934);''')
s=s.replace('col-=vec3(.205,.165,.126)*(1.-smoothstep(.0,.36,q.y));','')
s=s.replace('float yarn=', '''col-=vec3(.212,.184,.14)*(1.-smoothstep(.006,.324,height));
     float yarn=''')
p.write_text(s)
p=Path('ice.js')
s=Path('sumo-v2/ice.js').read_text().replace('sw:{value:1}', 'sw:{value:1},foot:{value:new T.Vector4()},pressure:{value:new T.Vector2()},pads:{value:[V(),V()]}').replace('uniform float clock,sw;', 'uniform vec4 foot;uniform vec2 pressure;uniform vec3 pads[2];uniform float clock,sw;')
a=s.index('   float sd=');b=s.index('   vec2 st=',a)
s=s[:a]+'''   vec2 F=(d-foot.xy)/foot.zw;
   float rho=pressure.x;
   float ellipse=max(0.,(dot(F,F)-2.*F.x*F.y*rho)/(1.-rho*rho));
   float density=exp(-ellipse*.74);
   float castDist=length((d-vec2(.54,.13)*(1.+h*.42))*vec2(.79,1.));
   float broad=.308*exp(-pow(castDist/(sw*1.12+.19*h),2.46))/(1.+h*.63);
   float occlusion=.26*exp(-dot(d,d)*.82/(sw*sw)-h*2.);
   float contact=(.48+pressure.y*.32)*density*exp(-h*9.);
   for(int j=0;j<2;j++){
     vec2 diff=p.xz*scale-pads[j].xz;
     contact+=.34*exp(-12.*dot(diff,diff)-5.*max(.0,pads[j].y));
   }
   base=mix(base,vec3(.13,.206,.352),min(.89,broad+occlusion+contact));
''' +s[b:]
p.write_text(s)
