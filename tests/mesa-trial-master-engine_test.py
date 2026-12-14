import importlib.util
import io
import json
import math
from pathlib import Path
import struct
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import wave

file = Path(__file__).resolve().parents[1] / "cloudflare/stems/local-trial-master-engine.py"
spec = importlib.util.spec_from_file_location("trial_engine", file)
engine = importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)


class TrialMasterEngineTest(unittest.TestCase):
    def test_real_master_preview_replay_privacy_no_export(self):
        key = "test-fixture-not-a-production-key-123"
        with tempfile.TemporaryDirectory() as d, engine.Pilot(0, key, d) as service:
            worker = threading.Thread(target=service.serve_forever)
            worker.start()
            addr = "http://127.0.0.1:" + str(service.server_port)
            headers = {"X-B6L-Trial-Key":key, "X-B6L-Account":"new-account", "X-B6L-Trial-Operation":"fixture-op"}
            try:
                bio = io.BytesIO()
                with wave.open(bio, "wb") as w:
                    w.setparams((1,2,16000,0,"NONE","not compressed"))
                    data = [int(5000*math.sin(2*math.pi*220*i/16000)) for i in range(16000)]
                    w.writeframes(struct.pack("<16000h", *data))
                original = bio.getvalue()
                req = Request(addr+"/v1/trial/process",data=original,headers={**headers,"Content-Type":"audio/wav"})
                with urlopen(req, timeout=15) as result:
                    receipt = json.load(result)
                self.assertEqual(receipt["duration_seconds"],1.0)
                self.assertEqual(receipt["input_bytes"],len(original))
                self.assertEqual(receipt["preview_profile"],"pcm16-mono-16000")
                path = "/v1/trial/preview/" + receipt["preview_handle"]
                first = urlopen(Request(addr+path,headers=headers)).read()
                replay = urlopen(Request(addr+path,headers=headers)).read()
                self.assertEqual(first,replay)
                self.assertNotEqual(first,original)
                with wave.open(io.BytesIO(first),"rb") as w:
                    self.assertEqual((w.getnchannels(),w.getsampwidth(),w.getframerate(),w.getnframes()),(1,2,16000,16000))
                for u, h in [(path,{**headers,"X-B6L-Account":"other-account"}),(path,{}),
                             ("/v1/trial/export/"+receipt["preview_handle"],headers)]:
                    with self.assertRaises(HTTPError) as failed:
                        urlopen(Request(addr+u,headers=h))
                    self.assertEqual(failed.exception.code,404)
                with self.assertRaises(HTTPError) as failed:
                    urlopen(Request(addr+"/v1/trial/process",data=original[:-2],headers={**headers,"Content-Type":"audio/wav"}))
                self.assertEqual(failed.exception.code,400)
            finally:
                service.shutdown()
                worker.join()


if __name__ == "__main__":
    unittest.main()
