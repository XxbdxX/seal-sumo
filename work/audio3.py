from pathlib import Path
p=Path('audio.js')
s=Path('sumo-v2/audio.js').read_text()
s=s.replace("play('pat2',.081+.076*t,random(),.112)", "play('pat2',.048+.069*t,random(),.132)")
s=s.replace("roll(){play('rub',.24,.72);play('swoop',.161,.72,.22);play('rub',.185,.71,.535);voice('oh',.175,.89,.153)},", """roll(){play('tuck',.14,1.06);play('rub',.106,1.12)},
 tumble(phase){
  if(phase==='push'){play('swoop',.13,.91);play('slide',.18,.86)}
  if(phase==='shoulder'){play('pat1',.205,.78);play('snow',.11,1.15)}
  if(phase==='back'){play('land1',.18,1.16);voice('oh',.16,.97,.025)}
  if(phase==='side'){play('pat2',.158,1.04);play('rub',.126,.98)}
  if(phase==='belly'){this.land(.5);voice('hm',.086,.95,.14)}
 },""")
p.write_text(s)
