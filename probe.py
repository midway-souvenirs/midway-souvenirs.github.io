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
top=call(A+'/publicMatches')[0]['match_id'];print('left',left)
M=[]
for back,n in((600000,6),(3000000,6),(12000000,4)):
    a=top-back;r=sql(f"select match_id,duration,start_time from public_matches where match_id between {a} and {a+3000} and game_mode=19 and duration>1800 limit 60")
    print(back,len(r));M+=[(back,x['match_id']) for x in r[::max(1,len(r)//n)][:n]]
for b,m in M:
    j=call(f'{A}/request/{m}',True,10);print(int(time.time()-t0),'request',b,m,str(j)[:200],'left',left)
got={}
for wait in(20,60,120,240,300):
    time.sleep(wait)
    for b,m in M:
        if m in got:continue
        j=call(f'{A}/matches/{m}') or {}
        if j.get('replay_url'):got[m]=j;print(int(time.time()-t0),'READY',b,m,j.get('version'),j['replay_url'])
print('ready',len(got),'of',len(M),'left',left)
for m,j in list(got.items())[:1]:
    s=json.dumps(j);print('relics',collections.Counter(re.findall(r'\w*(?:relic|souvenir|dark_carnival)\w*',s)).most_common(40))
    print({k:str(v)[:500] for k,v in j['players'][0].items()})
for m,j in list(got.items())[:6]:
    t=time.time();u=j['replay_url']
    print(u,subprocess.run(f"curl -sI '{u}' | head -12; curl -s -r 0-15 '{u}' | xxd | head -1",shell=True,capture_output=True,text=True).stdout)
    r=subprocess.run(f"curl -s '{u}' | tee >(wc -c >/tmp/n) | (if [[ $(curl -s -r 0-2 '{u}') == BZh ]]; then bzcat; else zstdcat; fi) 2>/dev/null | java -cp 'target/start-souvenirs.jar:target/dependency/*' souvenirs.StartSouvenirs; sleep 1; cat /tmp/n",shell=True,executable='/bin/bash',capture_output=True,text=True)
    print(m,'%.0fs'%(time.time()-t),r.stdout,r.stderr[-900:])
    print([p.get('hero_id') for p in j['players']],j['duration'],j['radiant_win'])
