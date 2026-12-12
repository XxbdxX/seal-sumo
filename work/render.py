import numpy as np, json, mitsuba as mi,sys
mi.set_variant('scalar_rgb')
T=mi.ScalarTransform4f
np.random.seed(221)
d={'type':'scene','integrator':{'type':'path','max_depth':4,'hide_emitters':True},
'camera':{'type':'perspective','to_world':T.look_at(origin=[-2.4,2.8,7.05],target=[0,1.05,0],up=[0,1,0]),'fov':32,'film':{'type':'hdrfilm','width':int(sys.argv[1]),'height':int(sys.argv[2]),'rfilter':{'type':'gaussian'}}},
'ambient':{'type':'constant','radiance':{'type':'rgb','value':[1.42,1.47,1.72]}},
'floor':{'type':'rectangle','to_world':T.rotate([1,0,0],-90)@T.scale(200),'bsdf':{'type':'roughplastic','alpha':.19,'diffuse_reflectance':{'type':'rgb','value':[.28,.535,.66]}}}}
for j,(p,lum,size) in enumerate([([3,6,4],[5.3,4.55,3.98],3.25),([-4,4,-3],[3,3.5,4],2.8),([2,5,-4],[7,4,2],2.7)]):
 d['light'+str(j)]={'type':'rectangle','to_world':T.look_at(origin=p,target=[0,1,0],up=[0,1,0])@T.scale(size),'emitter':{'type':'area','radiance':{'type':'rgb','value':lum}}}
def norm(v):return v/np.maximum(1e-10,np.linalg.norm(v,axis=1,keepdims=True))
def mesh(k,v,f,n,c,mat='diffuse'):
 props=mi.Properties()
 bs={'type':mat}
 bs['reflectance' if mat=='diffuse' else 'diffuse_reflectance']={'type':'mesh_attribute','name':'vertex_color'}
 if mat=='plastic':bs['diffuse_reflectance']={'type':'rgb','value':c[0].tolist()}
 props['bsdf']=mi.load_dict(bs)
 m=mi.Mesh(k,len(v),len(f),props,has_vertex_normals=True)
 q=mi.traverse(m);q['vertex_positions']=np.ravel(v);q['faces']=np.ravel(f);q['vertex_normals']=np.ravel(n);q.update()
 m.add_attribute('vertex_color',3,np.ravel(c))
 d[k]=m
for o in json.load(open('model.json')):
 k=o['k'];v=np.array(o['v']).reshape(-1,3);f=np.array(o['f']).reshape(-1,3)
 a,b,c=v[f].transpose(1,0,2);fn=np.cross(b-a,c-a);ar=np.linalg.norm(fn,axis=1)
 n=np.zeros_like(v)
 for i in range(3):np.add.at(n,f[:,i],fn)
 n=norm(n)
 color=np.tile(np.array({'glass':[.007,.004,.009],'shine':[1.,1.,1.],'nose':[.012,.004,.005],'whisk':[.06,.033,.02],'lip':[.04,.01,.011],'cream':[.92,.75,.59]}.get(k,[.87,.776,.68])),(len(v),1))
 if k=='coat':
  x,y,z=v.T;color*=1-np.exp(-(((abs(x)-.64)/.22)**2+((y-1.164)/.12)**2+((z-.93)/.4)**2))[:,None]*[0,.54,.49]
 if k in ('coat','fin','cream'):
  L={'coat':.033,'cream':.014,'fin':.024}[k]
  count=int(ar.sum()*3800);idx=np.random.choice(len(f),count,p=ar/ar.sum())
  u=np.random.random((count,1));w=np.random.random((count,1));u,w=np.where(u+w>1,1-u,u),np.where(u+w>1,1-w,w)
  g=f[idx]
  def interp(V):return V[g[:,0]]*(1-u-w)+V[g[:,1]]*u+V[g[:,2]]*w
  root=interp(v);N=norm(interp(n));col=interp(color)
  r=norm(np.cross(N,np.random.randn(count,3)))*.0027
  tip=root+(N*.84+np.random.randn(count,3)*.17+[0,-.63,-.17])*L*np.random.uniform(.38,1.2,(count,1))
  mesh('hair'+o['name'],np.vstack((root+r,root-r,tip)),np.arange(count*3).reshape(3,count).T,np.tile(N,(3,1)),np.tile(col,(3,1)))
 mesh(o['name'],v,f,n,color,'plastic' if k in ('glass','nose') else 'diffuse')
scene=mi.load_dict(d)
im=mi.render(scene,spp=int(sys.argv[3]))
mi.util.write_bitmap('studio.png',im*.66)
