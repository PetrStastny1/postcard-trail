import json,sys,os,urllib.request as u
UA={'User-Agent':'asset-fetch/1.0'}
def get(url): return u.urlopen(u.Request(url,headers=UA),timeout=60).read()
def save(url,p):
    if os.path.exists(p) and os.path.getsize(p)>0: return
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(get(url))
kind,res=sys.argv[1],sys.argv[2]
for n in sys.argv[3:]:
    try:
        f=json.loads(get('https://api.polyhaven.com/files/'+n)); b='assets/'+n+'/'
        if kind=='model':
            g=f['gltf'][res]['gltf']; save(g['url'],b+os.path.basename(g['url']))
            for k,v in g['include'].items():
                q=os.path.normpath(b+k); assert q.startswith('assets/'+n); save(v['url'],q)
        elif kind=='tex':
            for m in ('Diffuse','nor_gl','Rough','AO','Displacement'):
                if m in f: save(f[m][res]['jpg']['url'],b+m+'.jpg')
        elif kind=='hdri': save(f['hdri'][res]['hdr']['url'],b+n+'.hdr')
        print('ok',n)
    except Exception as e: print('ERR',n,repr(e)[:150])
