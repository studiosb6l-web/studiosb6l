"""Isolated browser check; no network data, production cookies, or accounts."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import mimetypes
import os
from pathlib import Path
import re
import struct
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
import wave
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
CLIENT=ROOT/'cloudflare/studio-media/client'
SOM=ROOT/'cloudflare/stems/client'
route='/estudio/raio-x/'
calls=[]
accepted=set()
class Server(BaseHTTPRequestHandler):
    def log_message(self,*_args): pass
    def send(self, data, mime, status=200):
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'")
        self.end_headers(); self.wfile.write(data)
    def allowance(self):
        cookies=self.headers.get('Cookie','')
        if 'expired=1' in cookies:
            self.send(b'{"ok":false}','application/json',401);return
        op=self.headers.get('X-Studio-Operation')
        action=self.command
        if op:
            assert self.headers.get('X-Studio-Format')=='mp3'
            if action=='POST': accepted.add(op)
            else: assert op in accepted
        calls.append((action,op))
        self.send(json.dumps(dict(ok=True,unlimited=False,remaining=max(0,1-len(accepted)),mp3Only=True,chargeOnAnalysis=True)).encode(),'application/json')
    def do_GET(self):
        path=self.path.split('?')[0]
        if path==route+'acesso': return self.allowance()
        if not path.startswith(route): self.send_error(404);return
        slug=path[len(route):] or 'raiox.html'
        if not re.fullmatch(r'[a-z0-9._-]+',slug):self.send_error(404);return
        p=CLIENT/slug
        if not p.is_file():p=SOM/slug
        if not p.is_file():self.send_error(404);return
        self.send(p.read_bytes(), 'text/javascript' if p.suffix in ('.mjs','.js') else mimetypes.guess_type(p.name)[0])
    def do_POST(self):
        if self.path!=route+'acesso' or not self.headers.get('X-Studio-Operation'):
            self.send_error(404);return
        self.allowance()

def boot(ctx, base, owner=False):
    if owner:ctx.add_cookies([dict(name='owner',value='1',url=base)])
    p=ctx.new_page()
    errors=[]
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.goto(base+route)
    expect(p.locator('#rx-choose')).to_be_enabled()
    return p,errors

def upload(page,path,timeout=20000):
    page.locator('#rx-file').set_input_files(str(path))
    expect(page.locator('#rx-status')).to_contain_text('11 gráficos',timeout=timeout)

def output(page, selector, name):
    with page.expect_download(timeout=18000) as downloaded:
        page.locator(selector).click()
    artifact=downloaded.value
    assert re.fullmatch(name+r'\.(?:mp4|webm)',artifact.suggested_filename), artifact.suggested_filename
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-show_packets','-of','json',str(artifact.path())]))
    assert {s['codec_type'] for s in info['streams']}=={'audio','video'},info
    end=max(float(x.get('pts_time','0'))+float(x.get('duration_time','0')) for x in info['packets'])
    assert 1.65<end<2.6,end

def test(browser, base, work):
    input_short=work/'fixture.wav'
    with wave.open(str(input_short),'wb') as out:
        out.setparams((2,2,48000,0,'NONE','not compressed'))
        for i in range(96000):
            env=0.15 if i//5400 % 3==0 else .7
            out.writeframesraw(struct.pack('<hh',int(12000*env*math.sin(2*math.pi*220*i/48000)),int(11000*env*math.sin(2*math.pi*220*i/48000))))
    mp3=work/'fixture.mp3'
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(input_short),'-c:a','libmp3lame','-b:a','192k',str(mp3)],check=True)
    mobile=dict(viewport=dict(width=393,height=852),is_mobile=True,has_touch=True,accept_downloads=True)
    with browser.new_context(**mobile) as ctx:
        page,errors=boot(ctx,base)
        expect(page.locator('#rx-quota')).to_contain_text('1 de 10 análises MP3')
        expect(page.locator('#rx-file')).to_have_attribute('accept','.mp3,audio/mpeg')
        page.locator('#rx-file').set_input_files(str(input_short))
        expect(page.locator('#rx-status')).to_contain_text('apenas ficheiros MP3 válidos')
        assert not accepted
        upload(page,mp3)
        expect(page.locator('#rx-quota')).to_contain_text('0 de 10 análises MP3')
        expect(page.locator('#rx-file')).to_be_disabled()
        expect(page.locator('#rx-export')).to_be_enabled()
        assert len(accepted)==1
        output(page,'#rx-export','STUDIOSB6L-Raio-X')
        output(page,'#rx-export','STUDIOSB6L-Raio-X')
        assert len([r for r in calls if r[0]=='POST'])==1, calls
        assert len([r for r in calls if r[0]=='GET' and r[1] in accepted])>=3,calls
        ctx.add_cookies([dict(name='expired',value='1',url=base)])
        page.locator('#rx-export').click()
        expect(page.locator('#rx-download-ready')).to_be_hidden()
        assert not errors,errors

server=ThreadingHTTPServer(('127.0.0.1',0),Server)
Thread(target=server.serve_forever,daemon=True).start()
try:
    with TemporaryDirectory() as work, sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
        test(browser,'http://127.0.0.1:'+str(server.server_port),Path(work))
        browser.close()
    print('PASS: MP3-only input; last credit consumed on analysis; two playable exports, no further credit; expired access hides download.')
finally:
    server.shutdown()
