from pathlib import Path
p=Path('locomotion.mjs');s=Path('locomotion-B.mjs').read_text()
s=s.replace('this.extent=new Vector3();','').replace('this.twist=this.pending','this.pending').replace('this.bank=0;','').replace('phase:0','').replace('this.lastImpact=9;', 'this.lastImpact=9;this.lastHit=0;')
s=s.replace('this.lastImpact=0;hit=clamp(-this.v/6.35);this.landing=hit','this.lastImpact=0;hit=clamp(-this.v/6.35);this.landing=this.lastHit=hit')
s=s.replace('const damp=r?16.8:11.18','''// Energy loss on the way back out is smaller on the first rebound.
   // A small jump can settle on the ice, a hard landing may leave it again.
   const returning=this.lastImpact<.31&&this.v>surfaceV
   const damp=r?16.8:returning?11.5-8.5*this.lastHit:11.18''')
s=s.replace('if(!this.inFlight){\n    const hi','if(!this.inFlight&&(r||this.lastImpact>.62)){\n    const hi')
s=s.replace('this.lastImpact+=dt','this.lastImpact+=dt')
s=s.replace('this.angle=theta','this.angle=theta')
s=s.replace('this.load=wind*.204','this.load=wind*.204')
s=s.replace('const stretch=hop*(.125+.052*clamp(abs(this.v)/5))','const stretch=hop*(.101+.101*clamp(abs(this.v)/4.9))')
s=s.replace('const width=1.031*powBound(.858/height,.394)','const width=1.027*powBound(.858/height,.379)')
s=s.replace('const height=.858+sway+stretch-thump-.47*this.drip+.031*bob', 'const height=.858+sway+stretch-thump-.59*this.drip+.031*bob')
s=s.replace('let pitch=-.146-.055*hop+.038*bob-.071*this.landing','let pitch=-.146-hop*(.038+.030*this.v)+.038*bob-.071*this.landing')
s=s.replace('this.squeeze=clamp((this.press-.028)*.79+max(0,this.drip)*.21,0,.285)','this.squeeze=clamp((this.press-.028)*.81+max(0,this.drip)*.33,0,.285)')
s=s.replace('this.lagX=this.lagZ=this.lx=this.lz=0','this.lagX=this.lagZ=this.lx=this.lz=0;this.lastImpact=9')
p.write_text(s)
p=Path('game.js');s=Path('game-B.js').read_text()
s=s.replace('let reach=(hop+.49*speed*(.5+.5*sin(step*s)))*(1-gather)','''const sail=clamp(.8+body.v*.06,.5,1.05)
   let reach=(hop*sail+.44*speed*(.5+.5*sin(step*s))*(1-hop))*(1-gather)
   const flapLag=hop*(.134*sin(time*14.1+s*.38)+.087*clamp(body.v/3))''')
s=s.replace('let endY=.398+.63*arc','let endY=.398+.68*arc+flapLag-.41*drip')
s=s.replace('let endZ=1.065-arc*.205','let endZ=1.065-arc*.234+.46*drip')
s=s.replace('M[\'tail\'+s].scale.z=1-.395*gather',"""const flick=clamp(-cos(angle))*gather
   M['tail'+s].scale.z=1-.37*gather+.188*flick
   M['tail'+s].rotation.y=-s*(.41+.37*flick)""")
s=s.replace('.98*gather+.18*drip','.61*gather-.51*flick+.29*drip')
s=s.replace('  const pos','  const pos')
s=s.replace('.44*press+.17*drip','.362*press+.154*drip')
s=s.replace('body.busy?.91*clamp((body.trick.t-.072)*10)*clamp((1.014-body.trick.t)*17)','body.busy?.94*clamp((body.trick.t-.068)*17)*clamp((1.027-body.trick.t)*24)')
s=s.replace('eye.scale.y=(1-.938*sleepy)*(1+.123*(1-gather))','eye.scale.y=(1-.913*sleepy)*(1+.123*(1-gather))')
s=s.replace('child.visible=sleepy<.38','child.visible=sleepy<.62')
s=s.replace(' const ev=body.stepPose',' const wasGap=body.gap\n const ev=body.stepPose')
s=s.replace(' if(ev.hit){',''' if(wasGap>0&&body.gap===0&&!ev.hit&&body.lastImpact<.52&&body.v<-.5){
   sfx.settle();dust(3,.35)
 }
 if(ev.hit){''')
s=s.replace('const {cx,cz,width,depth}=body','const {cx,cz,width,depth}=body')
s=s.replace('sp.position.set(x+cx+1.08*width*c,.021,z+cz+1.08*depth*s)','sp.position.set(x+cx+1.03*width*c,.021,z+cz+1.03*depth*s)')
s=s.replace('size:.078+.125*Math.random()*strength','size:.066+.101*Math.random()*strength')
p.write_text(s)
p=Path('audio.js');s=p.read_text().replace(' dash(){',' settle(){play(\'pat2\',.104,.79);play(\'snow\',.047,1.23)},\n dash(){');p.write_text(s)
p=Path('ice.js');s=Path('ice-B.js').read_text().replace('float density=exp(-ellipse*.74);','float density=exp(-ellipse*.97);').replace('float occlusion=.26*exp(-dot(d,d)*.82/(sw*sw)-h*2.);','float occlusion=.211*exp(-dot(d,d)*.98/(sw*sw)-h*2.7);').replace('float contact=(.48+pressure.y*.32)*density*exp(-h*9.);','float contact=(.63+pressure.y*.36)*density*exp(-h*11.);')
s=s.replace('base=mix(base,vec3(.13,.206,.352),min(.89,broad+occlusion+contact));','''base=mix(base,vec3(.14,.241,.395),min(.87,broad+occlusion+contact));
   float core=(1.-smoothstep(.48,1.04,ellipse))*exp(-14.*h);
   base=mix(base,vec3(.085,.14,.23),.57*core);''')
p.write_text(s)
