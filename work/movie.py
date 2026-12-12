from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
import subprocess,json,base64,wave,math,array,time
core=Path('game.js').read_text().split('let then=')[0].replace("from './audio'","from './soundtrack'")
sound=Path('audio.js').read_text()
a=sound.index("function play(")
b=sound.index("function voice",a)
sound=sound[:a]+"""export const scores=[]
export function advanceClock(t){ctx={currentTime:t}}
function play(k,gain,rate=1,delay=0){ scores.push([ctx.currentTime+delay,k,gain,rate,sfx.pan]); }
"""+sound[b:]
sound=sound.replace("unlock:ready,","unlock:()=>{},")
Path('soundtrack.js').write_text(sound)
core+="""
import {scores,advanceClock} from './soundtrack'
async function capture(){
 aspect=16/9;radiusX=2.87;radiusZ=1.91
 U.floe.scale.x=1.145;U.floe.scale.z=.837;U.scale.value.set(1.145,.837);U.ratio.value=aspect
 gl.setPixelRatio(1);gl.setSize(1280,720,false)
 const focus=V(0,.28,0);cam.position.copy(focus).add(V(0,7.16,18.68));cam.lookAt(focus)
 cam.left=-5.56;cam.right=5.56;cam.top=3.13;cam.bottom=-3.13;cam.updateProjectionMatrix()
 document.body.innerHTML='<p style="text-align:center">Rendering Seal Sumo</p>'
 const times=[ [13,'roll'],[68,'roll'],[126,'right'],[140,'stop'],[147,'pat'],[189,'jump'],[224,'release'] ]
 for(let i=0;i<273;i++){
   advanceClock(i/30)
   for(const [f,command] of times)if(i===f){
    if(command==='release')release()
    else if(command==='right')keys.add('KeyD')
    else if(command==='stop')keys.clear()
    else action(command)
   }
   for(let j=0;j<4;j++){advanceClock(i/30+j/120);tick(1/120)}
   draw(1/30)
   const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.955))
   const response=await fetch('./frame/'+i,{method:'POST',body:jpg})
   if(!response.ok)throw Error(response.status)
   if(i%20===0)document.querySelector('p').textContent='Frame '+i+' / 273'
 }
 await fetch('./soundtrack',{method:'POST',body:JSON.stringify(scores)})
 document.querySelector('p').textContent='Done'
}
const id=setInterval(()=>{if(U.map.value.image){clearInterval(id);capture()}},50)
"""
Path('movie.js').write_text(core)
exec(Path('build.py').read_text().replace("'game.js'","'movie.js'").replace("Path('index.html')","Path('review/movie.html')").split("Path('../outputs/")[0])
bank=json.loads(Path('sounds.json').read_text())
frames=Path('frames');frames.mkdir(exist_ok=True)
ff=next(Path('vtools/imageio_ffmpeg/binaries').glob('ffmpeg-macos*'))
def mix(track):
 audio=[[0.,0.] for _ in range(32000*10)]
 for t,k,gain,rate,pan in track:
  raw=array.array('b',base64.b64decode(bank[k]))
  sig=[math.copysign((256**abs(x/127)-1)/255,x) for x in raw]
  l=gain*math.sqrt(1-pan);r=gain*math.sqrt(1+pan)
  for j in range(int((len(raw)-1)/rate)):
   p=int(j*rate);f=j*rate-p;sample=sig[p]*(1-f)+sig[p+1]*f
   out=audio[int(t*32000)+j];out[0]+=l*sample;out[1]+=r*sample
 with wave.open('mix.wav','wb') as w:
  w.setparams((2,2,32000,0,'NONE',''))
  w.writeframes(array.array('h',(round(32760*math.tanh(v*1.55)) for a in audio for v in a)).tobytes())
class Server(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def reply(self,b=b'',typ='text/plain'):
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def do_GET(self):
  if self.path=='/movie.html':return self.reply(Path('review/movie.html').read_bytes(),'text/html;charset=UTF-8')
  self.reply()
 def do_POST(self):
  size=int(self.headers.get('Content-Length','0'))
  if self.headers.get('Origin')!='http://127.0.0.1:8053' or size>2000000:return self.send_error(403)
  data=self.rfile.read(size)
  if self.path.startswith('/frame/') and self.path[7:].isdigit() and data[:2]==b'\xff\xd8':
   i=int(self.path[7:]);(frames/f'{i:03}.jpg').write_bytes(data)
  elif self.path=='/soundtrack':
   Path('movieaudio.json').write_bytes(data);self.server.done=True
  else:return self.send_error(400)
  self.reply()
server=HTTPServer(('127.0.0.1',8053),Server);server.done=False
while not server.done:server.handle_request()
server.server_close()
print('Encoding')
mix(json.loads(Path('movieaudio.json').read_text()))
subprocess.run([str(ff),'-hide_banner','-loglevel','error','-y','-framerate','30','-i','frames/%03d.jpg','-i','mix.wav','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart','-c:a','aac','-b:a','160k','-shortest','../outputs/Seal Sumo - Roll.mp4'],check=True)
