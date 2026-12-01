#!/usr/bin/env python3
"""Notify participating engines of changed, canonical public pages only."""
import json, os, re, urllib.request, urllib.error
from pathlib import Path, PurePosixPath
from html.parser import HTMLParser
from urllib.parse import quote
BASE='https://www.studiosb6l.com'
KEY='4c800f986c182484dc50b93b03344326b07de76a'
ROOT=Path(__file__).resolve().parents[1]
class Metadata(HTMLParser):
    def __init__(self): super().__init__(); self.robots=''; self.canonical=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta' and a.get('name','').lower() in ('robots','bingbot'): self.robots+=' '+a.get('content','').lower()
        if tag=='link' and a.get('rel','').lower()=='canonical': self.canonical=a.get('href')
def changed_urls(paths,root=ROOT):
    urls=[]
    for raw in paths:
        path=raw.strip().lstrip('/')
        parts=PurePosixPath(path).parts
        if not path or '\\' in path or '..' in parts or not path.endswith('.html') or path.startswith(('.github/','scripts/')): continue
        suffix='' if path=='index.html' else path[:-10] if path.endswith('/index.html') else path
        url=BASE+'/'+quote(suffix,safe='/')
        file=root/path
        if file.is_file():
            if file.stat().st_size>2*1024*1024: continue
            metadata=Metadata();metadata.feed(file.read_text(encoding='utf-8'))
            if 'noindex' in metadata.robots or 'none' in re.split(r'[,\s]+',metadata.robots) or metadata.canonical not in (None,url): continue
        if url not in urls: urls.append(url)
    return urls

def main():
    urls=changed_urls(os.environ.get('CHANGED_FILES','').splitlines())
    if not urls: print('No changed indexable canonical HTML pages to notify.');return
    if not (ROOT/(KEY+'.txt')).is_file(): raise SystemExit('IndexNow verification file missing')
    print('Notifying IndexNow of',len(urls),'changed canonical pages; acceptance is not proof of indexing')
    for i in range(0,len(urls),1000):
        batch=urls[i:i+1000]
        payload=json.dumps({'host':'www.studiosb6l.com','key':KEY,'keyLocation':BASE+'/'+KEY+'.txt','urlList':batch}).encode()
        req=urllib.request.Request('https://api.indexnow.org/indexnow',data=payload,headers={'Content-Type':'application/json; charset=utf-8','User-Agent':'STUDIOSB6L-IndexNow/1.1'},method='POST')
        try:
            with urllib.request.urlopen(req,timeout=30) as response:
                print('IndexNow response:',response.status,'URLs:',len(batch))
                if response.status not in (200,202): raise SystemExit(1)
        except urllib.error.HTTPError as exc:
            print('IndexNow HTTP error',exc.code);raise
if __name__=='__main__': main()
