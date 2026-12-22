"""Private localhost only; Chromium + FFmpeg, with the auth response mocked."""
import hashlib,json,os,subprocess,sys, tempfile, wave
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
import numpy as np
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1]).absolute();OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def guess_type(self,path):
  return 'text/javascript' if path.endswith('.mjs') else super().guess_type(path)
 h=None
http=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'cloudflare/stems/client')))
Thread(target=http.serve_forever,daemon=True).start()
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def control(path,seconds):
 f=48000;t=np.arange(f*3)/f;p=t%.6
 env=np.minimum(1,p/.042)*np.minimum(1,np.maximum(0,(.53-p)/.06))
 y=env*sum(.13*np.sin(2*np.pi*x*t) for x in (130.8128,164.8138,195.9977))
 # repeat a seamless 3s template; keep WAV stereo 24-bit / 48 kHz exact
 z=np.rint(y*8388607).astype(np.int32); b=np.empty((len(y),6),np.uint8)
 for c in (0,3):
  for i in range(3):b[:,c+i]=(z>>(8*i))&255
 with wave.open(str(path),'wb') as f1:
  f1.setparams((2,3,f,0,'NONE',''))
  for i in range(seconds//3):f1.writeframesraw(b.tobytes())
mode=sys.argv[2] if len(sys.argv)>2 else 'full';seconds=480 if mode=='long' else 15
if mode=='song':
 src=Path(sys.argv[3]).absolute()
 spec=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','json',src]))
 seconds=float(spec['format']['duration'])
else:
 src=OUT/f'original-{seconds}s.wav';control(src,seconds)
initial=sha(src)
cases=([('piano','wav')] if mode in ('long','song') else [(x,'wav') for x in ('piano','violin','strings','brass','synth','percussion')]+[('piano','mp3')]); errors=[];uploads=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 page=browser.new_page(viewport={'width':390,'height':844},accept_downloads=True)
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('request',lambda r: uploads.append(r.url) if r.method!='GET' else None)
 base=f'http://127.0.0.1:{http.server_port}'
 mock={'ok':True,'unlimited':True,'mode':'browser','accompaniment':False,'accompanimentOwner':False}
 page.route('**/api/stems/status',lambda r:r.fulfill(json=mock))
 page.goto(base+'/acompanhamento.html');expect(page.locator('#access')).to_contain_text('indisponível')
 expect(page.locator('#run')).to_be_disabled()
 mock.update(accompaniment=True,accompanimentOwner=mode!='full')
 page.goto(base+'/acompanhamento.html');expect(page.locator('#access')).to_contain_text('8 minutos' if mode in ('long','song') else '5 minutos')
 assert page.locator('#preset').input_value()=='off'
 page.locator('#input').set_input_files(src)
 page.locator('#title').fill('Controlo X534')
 page.locator('#isrc').fill('ZZTST2600001')
 page.locator('#baseNone').check()
 page.locator('#preset').select_option('balanced')
 page.locator('#instrument').select_option('piano')
 page.locator('#run').click()
 expect(page.locator('#status')).to_contain_text('Confirma')
 page.locator('#confirmed').check()
 for j,(inst,fmt) in enumerate(cases):
  test_isrc='ZZTST26'+str(j+1).zfill(5)
  page.locator('#isrc').fill(test_isrc)
  page.locator('#instrument').select_option(inst)
  page.locator('#format').select_option(fmt)
  page.locator('#run').click()
  try:expect(page.locator('#download')).to_be_visible(timeout=120_000)
  except Exception:print(page.locator('#status').inner_text(),errors,flush=True);raise
  expect(page.locator('#ab')).to_be_visible()
  page.locator('#listenOriginal').click();page.locator('#listenTreated').click();page.locator('#listenStop').click()
  with page.expect_download() as e:page.locator('#download').click()
  assert e.value.suggested_filename=='Controlo X534 - '+test_isrc+'.'+fmt
  target=OUT/(inst+'.'+fmt);e.value.save_as(target)
  ff=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,channels,sample_rate,bit_rate,bits_per_sample:format=duration:format_tags','-of','json',target]))
  s=ff['streams'][0]; tags=ff['format'].get('tags',{})
  assert s['channels']==2 and s['sample_rate']=='48000' and s['bit_rate']==('2304000' if fmt=='wav' else '320000'),ff
  assert abs(float(ff['format']['duration'])-seconds)<.07,ff
  assert 'BANDA 6 LATINOS' in tags.values() and 'STUDIOS B6L' in tags.values(),ff
  assert test_isrc.encode() in target.open('rb').read(2048)
  assert sha(target) in page.locator('#hash').inner_text()
  subprocess.run(['ffmpeg','-v','error','-i',target,'-f','null','-'],check=True)
  print(inst,fmt,seconds,'PASS',target.stat().st_size,page.locator('#status').inner_text(),flush=True)
 assert not uploads and not errors,(uploads,errors)
 browser.close()
http.shutdown()
assert initial==sha(src),'original changed'
print('Original intacto; sem uploads; um ficheiro por exportação.',flush=True)
