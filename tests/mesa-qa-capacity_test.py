import os, io, json, tempfile, time, threading, unittest, wave, http.client
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import importlib.util
from pathlib import Path
source=Path(__file__).resolve().parents[1] / 'cloudflare/stems/qa-capacity-master-engine.py'
spec=importlib.util.spec_from_file_location('mesa_capacity_engine',source)
engine=importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)
def wav(seconds,rate,channels,bits):
    frames=int(seconds*rate)
    f=(b'\x11\x23' if bits==16 else b'\x11\x12\x23')*channels
    q=io.BytesIO()
    with wave.open(q,'wb') as w:
        w.setparams((channels,bits//8,rate,0,'NONE','')); w.writeframes(f*frames)
    return q.getvalue()

class Capacity(unittest.TestCase):
 def test_capacity(self):
  with tempfile.TemporaryDirectory() as d:
   k='processor-testing-'+'z'*32; c='control-testing-'+'y'*32
   with engine.Pilot(0,k,d,daily_cap=6,control_key=c) as target:
    t=threading.Thread(target=target.serve_forever); t.start()
    base='http://127.0.0.1:'+str(target.server_port)
    h={'X-B6L-Trial-Key':k,'X-B6L-Account':'qa1','X-B6L-Trial-Operation':'op1','Content-Type':'audio/wav'}
    def send(path, data=None, headers=h):
     try:
      with urlopen(Request(base+path,data=data,headers=headers),timeout=15) as result:
       return result.status,result.read()
     except HTTPError as e: return e.code,e.read()
    process='/v1/trial/process'
    try:
     full=wav(300,48000,1,24)
     near=wav(260.4164167,48000,2,16)
     over_size=wav(261,48000,2,16)
     over_time=wav(301,16000,1,16)
     self.assertEqual(len(near),49_999_996)
     self.assertEqual(send(process,wav(1,16000,1,16))[0],503)
     self.assertEqual(send('/internal/trial/resume',b'',h)[0],404)
     self.assertEqual(send('/internal/trial/resume',b'',{'X-B6L-Trial-Control':c})[0],204)
     results=[]
     for fixture in (full,near):
      start=time.monotonic(); s,r=send(process,fixture); self.assertEqual(s,200)
      receipt=json.loads(r); results.append(round(time.monotonic()-start,3)); self.assertEqual(receipt['input_bytes'],len(fixture))
     conn=http.client.HTTPConnection("127.0.0.1",target.server_port,timeout=5)
     try:
      conn.putrequest("POST",process)
      for hn,hv in {**h,"Content-Length":str(len(over_size))}.items(): conn.putheader(hn,hv)
      conn.endheaders()
      self.assertEqual(conn.getresponse().status,413)
     finally: conn.close()
     self.assertEqual(send(process,over_time)[0],400)
     preview='/v1/trial/preview/'+receipt['preview_handle']
     body=send(preview); self.assertEqual(body[0],200); self.assertEqual(send(preview),body); self.assertEqual(send(preview,headers={**h,'X-B6L-Account':'qa2'})[0],404)
     # Hold an in-flight job at the decoder; subsequent attempts fail instead of starting another.
     real_inspect=engine.inspect_wav
     entered=threading.Event(); release=threading.Event()
     def hold(data):
      entered.set(); release.wait(5); return real_inspect(data)
     engine.inspect_wav=hold; small=wav(1,16000,1,16)
     with ThreadPoolExecutor(4) as pool:
      pending=pool.submit(send,process,small); self.assertTrue(entered.wait(4))
      self.assertEqual(list(pool.map(lambda _:send(process,small)[0],range(3))),[429]*3)
      self.assertEqual(send('/internal/trial/pause',b'',{'X-B6L-Trial-Control':c})[0],204)
      release.set(); self.assertEqual(pending.result()[0],200)
     engine.inspect_wav=real_inspect
     self.assertEqual(send(process,small)[0],503)
     self.assertEqual(send(preview),body)
     self.assertEqual(send('/internal/trial/resume',b'',{'X-B6L-Trial-Control':c})[0],204)
     self.assertEqual(send(process,small)[0],200)
     self.assertEqual(send(process,small)[0],429)
     files=list(target.store.glob('*.wav'))
     self.assertEqual(len(files),4)
     old=time.time()-engine.TTL_SECONDS-10
     for p in files: os.utime(p,(old,old))
     # Force one isolated sweep and confirm physical deletion + HTTP refusal.
     target.clean()
     self.assertEqual(list(target.store.glob('*.wav')),[])
     self.assertEqual(send(preview)[0],404)
     self.assertEqual(send('/api/billing/stripe/checkout',b'')[0],404)
     print(f'300 s and 49,999,996 B WAV passed ({results}s); three competing uploads 429; suspension 503; deletion 404; quota 429.')
    finally:
     target.shutdown(); t.join()
if __name__=='__main__': unittest.main()
