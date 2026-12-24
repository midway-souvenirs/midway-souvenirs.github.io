import json,urllib.request,urllib.parse,time,collections,re,subprocess
A='https://api.opendota.com/api';left=None;t0=time.time()
def call(u,post=False,cost=1):
    global left
    q=urllib.request.Request(u,method='POST' if post else 'GET',headers={'User-Agent':'midway-souvenirs'})
    try:r=urllib.request.urlopen(q,timeout=90);b=r.read();h=r.headers;c=r.status
    except urllib.error.HTTPError as e:b=e.read();h=e.headers;c=e.code
    except Exception as e:print('ERR',e);time.sleep(5);return None
    left=h.get('X-Rate-Limit-Remaining-Day');time.sleep(1.1*cost)
    if c!=200:print(c,u[:90],b[:160])
    try:return json.loads(b)
    except Exception:return None
sql=lambda q:(call(A+'/explorer?sql='+urllib.parse.quote(q),cost=10) or {}).get('rows') or []
top=call(A+'/publicMatches')[0]['match_id'];print('top',top,'left',left)
got={};found=[];seen=0
# where do parsed event runs sit? sample pages at several ages, then check their mode
for back in (100000,700000,1500000,3000000,6000000,10000000,15000000):
    ids=[];cur=top-back
    for _ in range(5):
        p=call(f'{A}/parsedMatches?less_than_match_id={cur}') or []
        if not p:break
        ids+=[x['match_id'] for x in p];cur=ids[-1]
    if not ids:print(back,'none');continue
    r=sql(f"select match_id,game_mode,duration from public_matches where match_id in ({','.join(map(str,ids))})")
    c=collections.Counter(x['game_mode'] for x in r);ev=[x['match_id'] for x in r if x['game_mode']==19]
    print(back,'ids',len(ids),'span',ids[0]-ids[-1],'known',len(r),dict(c),'left',left);found+=ev[:3]
print('event runs',found)
for m in found[:8]:
    j=call(f'{A}/matches/{m}') or {};print(m,j.get('version'),j.get('replay_url'),j.get('duration'),bool(j.get('od_data')),str(j.get('od_data'))[:200])
    if j.get('replay_url'):got[m]=j
print('ready',len(got),'of',len(found),'left',left)
for m,j in list(got.items())[:1]:
    s=json.dumps(j);print('relics',collections.Counter(re.findall(r'\w*(?:relic|souvenir|dark_carnival)\w*',s)).most_common(40))
    print({k:str(v)[:500] for k,v in j['players'][0].items()})
for m,j in list(got.items())[:6]:
    t=time.time();u=j['replay_url']
    print(u,subprocess.run(f"curl -sI '{u}' | head -12; curl -s -r 0-15 '{u}' | xxd | head -1",shell=True,capture_output=True,text=True).stdout)
    r=subprocess.run(f"curl -s '{u}' | tee >(wc -c >/tmp/n) | (if [[ $(curl -s -r 0-2 '{u}') == BZh ]]; then bzcat; else zstdcat; fi) 2>/dev/null | java -cp 'target/start-souvenirs.jar:target/dependency/*' souvenirs.StartSouvenirs; sleep 1; cat /tmp/n",shell=True,executable='/bin/bash',capture_output=True,text=True)
    print(m,'%.0fs'%(time.time()-t),r.stdout,r.stderr[-900:])
    print([p.get('hero_id') for p in j['players']],j['duration'],j['radiant_win'])
