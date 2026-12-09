"""Generate private static tool assets from pinned, already-downloaded upstream files.
Never includes audio, authorization secrets or user data. Never calls a platform API.
Usage: python prepare-browser-assets.py directory-with-sources destination-client-assets
"""
from hashlib import sha256
from pathlib import Path
import json
import sys
import tarfile

PINNED = {
    'htdemucs-6s.onnx': '7ce55792e2231c93fbf92de95f5fd5b3a5e6c89f7db690dfd693e8f1dce56869',
    'onnxruntime-web.tgz': '0b8707d7efab9a2bea63564d66cad79e897cfd0bd627e5ae000488ffc1c45c7d',
}
def verify(path,key):
    with path.open('rb') as f:
        h=sha256()
        while data:=f.read(1048576):
            h.update(data)
    if h.hexdigest()!=PINNED[key]:
        raise ValueError(f'Unexpected SHA-256 for {key}')

def main():
    source,out=map(Path,sys.argv[1:])
    for name in PINNED:
        verify(source/name,name)
    model=source/'htdemucs-6s.onnx'
    meta=dict(format=1,size=model.stat().st_size,order='drums bass other vocals guitar piano'.split(),parts=[])
    out.mkdir(parents=True,exist_ok=True)
    with model.open('rb') as f:
        for i in range(7):
            data=f.read(20*1024*1024)
            if not data:
                raise ValueError('Missing model part')
            name=f'htdemucs-6s.onnx.part{i}'
            (out/name).write_bytes(data)
            meta['parts'].append(dict(name=name,size=len(data),sha256=sha256(data).hexdigest()))
        if f.read(1):
            raise ValueError('Extra model bytes')
    with tarfile.open(source/'onnxruntime-web.tgz','r:gz') as f:
        for name in ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']:
            member=f.getmember('package/dist/'+name)
            if not member.isfile() or not 1<=member.size<=25*1024*1024:
                raise ValueError(f'Invalid ORT asset: {name}')
            (out/name).write_bytes(f.extractfile(member).read())
    (out/'local-model.json').write_text(json.dumps(meta,indent=2)+'\n')

if __name__=='__main__':
    main()
