import json,urllib.request,urllib.parse,time,collections
A='https://api.opendota.com/api'
def get(u,h={}):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'midway-souvenirs',**h}),timeout=90);b=r.read();H=dict(r.headers)
    except urllib.error.HTTPError as e:b=e.read();H=dict(e.headers);print('HTTP',e.code,u[:120],b[:300])
    print('  limits',{k:v for k,v in H.items() if 'rate' in k.lower()});time.sleep(11 if 'explorer' in u else 1.2);return b
def js(u):
    try:return json.loads(get(u))
    except Exception as e:print('bad',e);return None
def sql(q):
    j=js(A+'/explorer?sql='+urllib.parse.quote(q));print('SQL',q[:160],'->',(j or {}).get('err'),str((j or {}).get('rows'))[:900]);return (j or {}).get('rows') or []

import re
def replays(ids):return js(A+'/replays?'+'&'.join(f'match_id={i}' for i in ids)) or []
top=(js(A+'/publicMatches') or [{}])[0].get('match_id',0)
got=[]
for back in (600000,3000000,8000000,16000000):
    a=top-back
    r=sql(f"select match_id,duration,start_time from public_matches where match_id between {a} and {a+3000} and game_mode=19 and duration>1800 limit 200")
    ids=[x['match_id'] for x in r]
    for n in (5,20,100):
        q=replays(ids[:n]);print('BACK',back,'asked',len(ids[:n]),'got',len(q),'with salt',sum(bool(x.get('replay_salt')) for x in q),str(q[:1]))
        got+=[x for x in q if x.get('replay_salt')]
# page back through parsed matches: how far do 100 reach, and are any ours
pm=js(A+'/parsedMatches') or []
for k in range(4):
    ids=[x['match_id'] for x in pm]
    if not ids:break
    r=sql(f"select game_mode,count(*) n from public_matches where match_id in ({','.join(map(str,ids))}) group by 1");print('page',k,ids[0]-ids[-1])
    pm=js(f"{A}/parsedMatches?less_than_match_id={ids[-1]-500000}") or []
seen=set()
for x in got:
    if x['match_id'] in seen or len(seen)>=3:continue
    seen.add(x['match_id'])
    j=js(f"{A}/matches/{x['match_id']}") or {};s=json.dumps(j)
    print('MATCH',x['match_id'],j.get('version'),j.get('duration'),j.get('replay_url'),sorted(j)[:80]);print('relics',collections.Counter(re.findall(r'\w*(?:relic|souvenir|dark_carnival)\w*',s)).most_common(40))
    if j.get('players'):print('PKEYS',{k:(str(v)[:150]) for k,v in j['players'][0].items()})
    u=f"http://replay{x['cluster']}.valve.net/570/{x['match_id']}_{x['replay_salt']}.dem.bz2"
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'Range':'bytes=0-3000000'}),timeout=60);b=r.read();print('REPLAY',r.status,dict(r.headers),len(b),b[:16])
    except Exception as e:print('replay fail',u,e)
# ask for one parse
if ids:
    r=sql(f"select match_id from public_matches where match_id between {top-600000} and {top-597000} and game_mode=19 and duration>1800 limit 3")
    for x in r[:2]:
        m=x['match_id']
        try:print('REQUEST',m,urllib.request.urlopen(urllib.request.Request(f'{A}/request/{m}',method='POST',headers={'User-Agent':'midway-souvenirs'}),timeout=60).read()[:300])
        except Exception as e:print('req fail',e, getattr(e,'read',lambda:b'')()[:200])
        time.sleep(11)
    time.sleep(150)
    for x in r[:2]:
        j=js(f"{A}/matches/{x['match_id']}") or {};s=json.dumps(j);print('AFTER',x['match_id'],j.get('version'),j.get('replay_url'),collections.Counter(re.findall(r'\w*(?:relic|souvenir|dark_carnival)\w*',s)).most_common(40))
        if j.get('version'):print({k:str(v)[:300] for k,v in j['players'][0].items()})
