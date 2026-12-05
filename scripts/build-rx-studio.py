#!/usr/bin/env python3
"""Offline encoder. Usage: python scripts/build-rx-studio.py SOURCE.wav OUTPUT.json
Requires FFmpeg/ffprobe and NumPy. Publishes only 5 Hz derived measurements."""
import argparse, base64, json, math, re, subprocess
from pathlib import Path
import numpy as np

def ff(*args):
    return subprocess.check_output(['ffmpeg','-nostdin','-v','error',*args])

def read_metadata(f, filters):
    raw=ff('-i',f,'-af',filters+',ametadata=mode=print:file=-','-f','null','-').decode()
    return [dict(re.findall(r'^([^=\n]+)=([^\n]+)$',p,re.M)) for p in raw.split('frame:')[1:]]

def pack_peak(level):
    value = max(0, min(65535, round((level + 60) * 100))) if math.isfinite(level) else 0
    return value.to_bytes(2, 'little')

def encode(f):
    m=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0','-show_entries','stream=sample_rate,channels','-of','json',f]))['streams'][0]
    sr=int(m['sample_rate'])
    if m['channels']!=2 or sr not in (44100,48000,88200,96000,176400,192000):
        raise ValueError('Expected stereo studio audio at 44.1/48 kHz or a multiple')
    pcm=np.frombuffer(ff('-i',f,'-map','0:a:0','-f','f32le','-acodec','pcm_f32le','-'),dtype='<f4').reshape(-1,2)
    if not (3*sr <= len(pcm) <= 3600*sr) or not np.isfinite(pcm).all():
        raise ValueError('Invalid audio duration or samples')
    n=sr//5
    count=math.ceil(len(pcm)/n)
    peak=read_metadata(f,f'aformat=sample_fmts=dbl,aresample={sr*4}:filter_size=64:osf=dblp:tsf=dblp,asetnsamples=n={n*4}:p=0,astats=metadata=1:reset=1:measure_perchannel=Peak_level:measure_overall=none')
    loud=read_metadata(f,'ebur128=metadata=1')
    if len(peak)!=count or not (2*count-2<=len(loud)<=2*count):
        raise ValueError('Unexpected FFmpeg measurement framing')
    packed=bytearray()
    for i in range(count):
        window=pcm[i*n:(i+1)*n]
        l,r=window.T
        L,R,C=(float(np.mean(z,dtype=np.float64)) for z in (l*l,r*r,l*r))
        P=max(0,(L+R+2*C)/4)
        S=max(0,(L+R-2*C)/4)
        energy=P+S
        byte=lambda z: max(0,min(254,round(z)))
        valid_lufs=i>=14 and 2*i+1<len(loud)
        value=float(loud[2*i+1]['lavfi.r128.S']) if valid_lufs else -121
        ms=(L-R)/4
        rho=C/math.sqrt(L*R) if L>1e-14 and R>1e-14 else None
        for channel in (1, 2):
            packed.extend(pack_peak(float(peak[i][f'lavfi.astats.{channel}.Peak_level'])))
        packed.extend([
            byte((value+60)*4) if value>-120 else 255,
            byte(254*math.sqrt(S/energy)) if energy>1e-14 else 0,
            byte(254*math.sqrt(P/energy)) if energy>1e-14 else 0,
            byte(127*(1+ms/math.sqrt(P*S))) if min(P,S)>1e-14 else 127,
            byte(127*(1+rho)) if rho is not None else 255,
        ])
    return {'version':2,'fps':5,'duration':round(len(pcm)/sr,6),'frames':base64.b64encode(packed).decode()}

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source')
    ap.add_argument('output',type=Path)
    opt=ap.parse_args()
    opt.output.parent.mkdir(parents=True,exist_ok=True)
    opt.output.write_text(json.dumps(encode(opt.source),separators=(',',':'))+'\n')
