import json,urllib.request,urllib.parse,time,collections
A='https://api.opendota.com/api'
def get(u,h={}):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'midway-souvenirs',**h}),timeout=90);b=r.read();H=dict(r.headers)
    except urllib.error.HTTPError as e:b=e.read();H=dict(e.headers);print('HTTP',e.code,u[:120],b[:300])
    print('  limits',{k:v for k,v in H.items() if 'rate' in k.lower()});time.sleep(1.2);return b
def js(u):
    try:return json.loads(get(u))
    except Exception as e:print('bad',e);return None
def sql(q):
    j=js(A+'/explorer?sql='+urllib.parse.quote(q));print('SQL',q[:160],'->',(j or {}).get('err'),str((j or {}).get('rows'))[:900]);return (j or {}).get('rows') or []
pm=js(A+'/parsedMatches') or [];print('parsedMatches',len(pm),pm[:3])
pub=js(A+'/publicMatches') or [];print('pub',str(pub[:1])[:500]);top=pub[0]['match_id'] if pub else 0
sql("select table_name from information_schema.tables where table_schema='public'")
sql(f"select count(*) n, count(p.match_id) parsed from public_matches m left join parsed_matches p using(match_id) where m.match_id between {top-3000000} and {top-2900000} and game_mode=19")
sql(f"select game_mode, count(*) n from public_matches where match_id between {top-3000000} and {top-2950000} group by 1 order by 2 desc limit 6")
rows=sql(f"select m.match_id, m.duration, m.radiant_win from public_matches m join parsed_matches p using(match_id) where m.match_id between {top-6000000} and {top-1000000} and game_mode=19 and duration>1800 limit 10")
ids=[r['match_id'] for r in rows]
m19=[]
if ids:m19=ids
else:
    for x in pm[:12]:
        j=js(f"{A}/matches/{x['match_id']}") or {};print(x['match_id'],j.get('game_mode'),j.get('duration'))
        if j.get('game_mode')==19:m19.append(x['match_id'])
print('m19',m19)
for i in m19[:2]:
    j=js(f'{A}/matches/{i}') or {};print({k:(v if not isinstance(v,(list,dict)) else type(v).__name__+str(len(v))) for k,v in j.items()})
    s=json.dumps(j);import re
    print('relic strings',collections.Counter(re.findall(r'[\w]*(?:relic|souvenir|dark_carnival)[\w]*',s)).most_common(60))
    if j.get('players'):print('player',str(j['players'][0])[:6000])
if m19:
    r=js(A+'/replays?'+'&'.join(f'match_id={i}' for i in m19));print('replays',r)
# salts for runs nobody has parsed
un=sql(f"select m.match_id from public_matches m left join parsed_matches p using(match_id) where m.match_id between {top-3000000} and {top-2900000} and game_mode=19 and p.match_id is null limit 20")
if un:
    r=js(A+'/replays?'+'&'.join(f"match_id={x['match_id']}" for x in un));print('unparsed replays',len(r or []),str(r)[:800])
u=None
for x in (js(A+'/replays?'+'&'.join(f'match_id={i}' for i in m19)) or []) if m19 else []:
    u=f"http://replay{x['cluster']}.valve.net/570/{x['match_id']}_{x['replay_salt']}.dem.bz2"
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'Range':'bytes=0-3000000'}),timeout=60);b=r.read();print('REPLAY',r.status,dict(r.headers),len(b),b[:16])
    except Exception as e:print('replay fail',u,e)
