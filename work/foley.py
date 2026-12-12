"""Original miniature Foley library. All sources synthesized here, 32 kHz mono."""
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io.wavfile import write
from pathlib import Path
import base64,json
S=32000
rng=np.random.default_rng(14)
pi=np.pi
def sec(d):return np.arange(round(S*d))/S
def band(y,lo,hi):return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=S,output='sos'),y)
def peak(y): return y/(.00001+np.max(abs(y)))
def noise(d,lo,hi):
 return peak(band(rng.normal(size=len(sec(d))),lo,hi))
def curve(t,values):return np.interp(t,np.linspace(0,t[-1],len(values)),values)
def osc(f):return np.sin(2*pi/S*np.cumsum(f))
def env(t,a,r):return (1-np.exp(-t/a))*np.exp(-t/r)
def mix(*items):
 y=np.zeros(max(round(S*s)+len(sig) for s,sig in items))
 for s,sig in items:
  i=round(S*s);y[i:i+len(sig)]+=sig
 return y
def grain(d,lo,hi,a,fall):return noise(d,lo,hi)*env(sec(d),a,fall)
def thud(f,r=.055,drop=2.4):
 t=sec(r*6);return (osc(f*(1+drop*np.exp(-t/.014)))+.15*osc(f*1.68*(1+1.2*np.exp(-t/.009))))*env(t,.002,r)
def powder(d,count,f):
 y=np.zeros(len(sec(d)))
 for i in range(count):
  a=rng.random()**1.5;b=int(.76*len(y)*a)
  k=grain(d*.22,f*rng.uniform(.3,.8),f*rng.uniform(1.25,2.3),.0009,rng.uniform(.003,.016))
  y[b:b+len(k)]+=k*(1-a)
 return peak(y)
def clap(i):
 r=[1,1.14,.92][i]
 taps=[(0,.77*grain(.15,590,4080,.00052,.011)),(.004,.75*grain(.11,820,2300,.0006,.016)),(.011,.5*grain(.14,2100,6900,.0005,.013)),(.017,.35*grain(.13,560,2600,.0005,.016))]
 return mix(*taps,(.001,.55*grain(.19,240*r,405*r,.001,.03)),(.006,.15*thud(395*r,.015,.52)),(.012,.11*powder(.105,12,3300)))
def pat(i):
 f=[158,184,135][i]
 return mix((0,.61*thud(f,.051,1.53)),(.004,.28*grain(.18,182,562,.001,.036)),(.001,.47*grain(.14,920,3100,.0006,.014)),(.007,.31*grain(.095,1900,6800,.001,.008)),(.016,.14*thud(f*1.74,.032,.48)),(.047,.12*thud(f*.82,.029,.41)))
def soft(i):
 return mix((0,.83*thud(90+17*i,.057)),(.009,.26*thud(141+i*13,.043)),(0,.80*grain(.37,120,1000,.001,.051)),(.016,.51*powder(.295,90,2590)),(.007,.42*grain(.26,1450,6400,.002,.041)),(.098,.11*thud(137,.038)))
def pop(i):
 t=sec(.14);f=[305,386,503][i]
 return mix((0,osc(f*(.68+1.22*(1-np.exp(-t/.024))))*env(t,.001,.026)),(.003,.27*grain(.13,630,2020,.0007,.012)),(.022,.16*thud(285,.028,.84)))
def woosh(d):
 t=sec(d)
 return (noise(d,240,1110)+noise(d,1050,4420)*curve(t,[.04,.4,.8,.2,.03])+.43*noise(d,90,230))*np.sin(pi*(t/d)**.82)**2.4
def scratch(d,i):
 t=sec(d);k=1-.18*i
 return (noise(d,240*k,780*k)*.53+powder(d,87,2240*k)*.54+.32*noise(d,1180*k,4380*k))*np.sin(pi*t/d)**1.35*(1+.23*np.sin(t*87))
def voice(d,contours,mood=0):
 # breath, imperfect glottal cycles, lip and nasal formants
 t=sec(d);u=t/d
 f=curve(t,contours)*(1+.029*np.sin(t*2*pi*16)*np.sin(pi*u)+.009*noise(d,20,135))
 phase=np.cumsum(f)*2*pi/S
 y=np.zeros_like(t)
 formants=[[(720,260,1.2),(1460,370,.8),(2790,520,.36)],[(610,190,1),(1090,280,.72),(2040,410,.24)],[(945,345,1.2),(1910,340,.46),(3160,560,.3)]][mood]
 for h in range(1,13):
  a=.69/h**1.55+sum(v*np.exp(-.5*((f*h-center)/w)**2) for center,w,v in formants)/h**1.44
  y+=a*np.sin(h*phase+.26*h)
 y=peak(y)
 # Mix a breathy, gently detuned upper register underneath the main contour.
 shimmer=np.sin(phase*1.98+.7*np.sin(2*pi*7*t))
 y=.77*y+.14*shimmer+.08*noise(d,425,2100)
 amp=np.sin(pi*u)**.86*(.87+.075*np.sin(2*pi*t*21)+noise(d,18,85)*.19)
 y=(y+.25*noise(d,690,3960)+.23*noise(d,270,1370))*amp
 return mix((0,y),(0,.16*grain(d,630,2700,.009,.052)),(d*.66,.24*grain(.167,610,3400,.016,.04)))
def chime(f):
 t=sec(.58)
 return sum(a*osc(f*k*(1+.005*np.exp(-t/.019)))*env(t,.0027,l) for a,k,l in [(1,1,.12),(.38,2.013,.078),(.27,3.99,.055),(.05,5.31,.03)])+.14*grain(.58,1900,4100,.001,.009)
fx={}
for i in range(3):
 for name,fn in [('pat',pat),('clap',clap),('land',soft),('pop',pop)]:fx[name+str(i)]=fn(i)
fx.update({
 'hm':voice(.183,[298,343,398,464,437,343,316],1),
 'oh':voice(.238,[315,419,516,493,434,358,306],0),
 'ah':voice(.273,[417,486,626,679,654,645,569,520],2),
 'coo':mix((0,voice(.16,[333,405,440,401,387],1)),(.165,.62*voice(.182,[396,361,308,283,276],1))),
 'pip':voice(.106,[424,581,622,517,433],0),
 'rub':scratch(.273,1),'slide':scratch(.34,0),'swoop':woosh(.3),'zip':woosh(.181),
 'sniff':noise(.33,660,3820)*np.sin(np.linspace(0,pi,len(sec(.33))))**2,
 'snow':powder(.282,106,2420),'bell':chime(880),
 'tuck':mix((0,scratch(.295,2)),(.02,.35*thud(149,.069,.46))),
 'puff':mix((0,woosh(.187)),(.04,.41*pop(0)),(.021,.48*powder(.264,62,1890))),
})
# Early reflections of the ice and a short, soft outdoor tail.
ir=noise(.173,235,4800)*env(sec(.173),.007,.036)
ir=ir/np.linalg.norm(ir)*.091;ir[0]=1
ir[int(.024*S)]+=.077
ir[int(.047*S)]+=.053
pack={}
for name,y in fx.items():
 y=fftconvolve(peak(y),ir)
 y=np.tanh(y*1.16)
 y[:16]*=np.linspace(0,1,16); y[-300:]*=np.linspace(1,0,300)
 # 8-bit mu-law, decoded once in browser.
 q=np.round(np.sign(y)*np.log1p(255*abs(y))/np.log(256)*127).astype(np.int8)
 pack[name]=base64.b64encode(q.tobytes()).decode()
 fx[name]=y
Path('sounds.json').write_text(json.dumps(pack))
demo=mix(*[(t,fx[k]*v) for t,k,v in [(0,'pat0',.52),(.29,'pat1',.6),(.58,'pat2',.55),(.87,'pat1',.52),(.99,'hm',.29),(1.7,'clap0',.48),(1.98,'clap1',.55),(2.26,'clap2',.55),(2.42,'pip',.21),(2.56,'clap1',.48),(3.08,'swoop',.3),(3.16,'ah',.29),(3.66,'land0',.59),(3.72,'snow',.2),(4.5,'pop1',.51),(4.63,'oh',.33),(5.18,'coo',.26)]])
write('demo.wav',S,(demo*32767).astype(np.int16))
print(len(fx),'sounds',len(json.dumps(pack)), 'demo peak',np.max(abs(demo)))
