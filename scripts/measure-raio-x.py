import argparse, base64, json, subprocess
from pathlib import Path

import numpy as np
parser = argparse.ArgumentParser(description="Build chart data from an authorized local stereo WAV or MP3 without publishing its audio.")
parser.add_argument("source",type=Path)
parser.add_argument("--sections",type=Path,required=True,help="JSON [[start_seconds, label], ...]")
parser.add_argument("--output",type=Path,required=True)
args = parser.parse_args()
meta=json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","a:0","-show_entries","stream=channels,codec_name:format=duration","-of","json",str(args.source)],text=True))
stream=meta["streams"][0]
if stream["channels"]!=2 or not (stream["codec_name"]=="mp3" or stream["codec_name"].startswith("pcm_")):
    parser.error("Use a stereo PCM WAV or stereo MP3. Do not invent stereo measurements for a mono source.")
duration=float(meta["format"]["duration"])
if not 1<=duration<=1200:
    parser.error("This local pilot accepts tracks from 1 second to 20 minutes.")
sections=json.loads(args.sections.read_text(encoding="utf-8"))
if not sections or sections[0][0]!=0 or any(not isinstance(t,(int,float)) or not isinstance(n,str) or not n.strip() or not 0<=t<duration for t,n in sections) or any(b[0]<=a[0] for a,b in zip(sections,sections[1:])):
    parser.error("Provide chronological nonempty sections, starting at zero.")
R=24000; FPS=5
a=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(args.source),'-ar',str(R),'-f','s16le','-']),dtype='<i2').reshape(-1,2).astype(np.float32)/32768
m=a.mean(axis=1); win=np.hanning(4096); f=np.fft.rfftfreq(4096,1/R)
edges=np.geomspace(80,10000,33)
masks=[np.flatnonzero((f>=x)&(f<y)) for x,y in zip(edges,edges[1:])]
fr=[];prev=None
def db(x):return np.clip(20*np.log10(np.maximum(x,1e-5)),-72,0)
for i in range(0,len(a),R//FPS):
 z=a[i:i+R//FPS]; b=np.pad(m[i:i+4096],(0,max(0,i+4096-len(m))))[:4096]
 p=2*np.abs(np.fft.rfft(b*win))/sum(win)
 bands=np.array([max(p[k]) for k in masks])
 spec=np.round(db(bands)).astype(int)
 levels=np.sqrt(np.mean(z*z,axis=0))
 balance=(levels[1]-levels[0])/max(sum(levels),1e-5)
 norm=np.log1p(500*bands)
 pulse=0 if prev is None else float(np.mean(np.maximum(norm-prev,0)))
 prev=norm
 fr.append([*np.round(db(levels),1),round(float(np.max(np.abs(z))),3),round(float(balance),3),round(pulse,4),*spec])
wave=[round(float(np.max(np.abs(c))),3) for c in np.array_split(m,560)]
packed=bytearray()
for row in fr:
    packed.extend([round((row[0]+72)*3),round((row[1]+72)*3),round(row[2]*255),round((row[3]+1)*127),min(255,round(row[4]*100)),*[v+72 for v in row[5:]]])
encode=lambda values:base64.b64encode(values).decode("ascii")
data={"fps":FPS,"duration":len(a)/R,"sections":sections,"frames":encode(packed),"wave":encode(bytes(round(x*255) for x in wave))}
args.output.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
