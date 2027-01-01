"""Generate the private Worker-only browser assets from fixed, hash-pinned sources."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.request import urlopen

tool=Path(__file__).resolve().parent
destination=tool.parent/'studio-media'/'client'/'__stems_package'
sources={
 'htdemucs-6s.onnx':('https://huggingface.co/StemSplitio/htdemucs-6s-onnx/resolve/49df9b6989cf2150840ea65b0bef77a2e471b678/htdemucs_6s_fp16weights.onnx',160*1024*1024),
 'onnxruntime-web.tgz':('https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.23.2.tgz',160*1024*1024),
}
with tempfile.TemporaryDirectory(prefix='.studio-assets-',dir=destination.parent.parent) as w:
    spool=Path(w)
    cache=os.environ.get('STEMS_BUILD_CACHE')
    for name,(url,limit) in sources.items():
        src=Path(cache)/name if cache else None
        if src:
            (spool/name).symlink_to(src.resolve())
        else:
            size=0
            with urlopen(url,timeout=50) as reader,(spool/name).open('wb') as out:
                while data:=reader.read(1024*1024):
                    size+=len(data)
                    if size>limit:raise RuntimeError('Browser component exceeds permitted size: '+name)
                    out.write(data)
    staged=spool/'staged'
    shutil.copytree(tool/'client',staged)
    subprocess.run([sys.executable,str(tool/'prepare-browser-assets.py'),str(spool),str(staged/'assets')],check=True)
    # Serve the same reviewed seal module in LABEL and the private Mesa package.
    shutil.copyfile(tool.parent/'studio-media'/'client'/'b6l-seal.mjs',staged/'b6l-seal.mjs')
    shutil.copyfile(tool.parent/'studio-media'/'client'/'b6l-seal-verify.mjs',staged/'b6l-seal-verify.mjs')
    # Copy to the Worker-only binding only after all size/hash checks have passed.
    if destination.exists():shutil.rmtree(destination)
    staged.rename(destination)
    print('Protected Stems browser components and notices verified.')
