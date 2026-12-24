{
// The Items tab: a hero picker that works like the one in Dota 2, results for the chosen hero, every
// antique, and the recipe of whatever was clicked. items-data.js and stats.js explain their numbers.
const $=i=>document.getElementById(i), KEY='midway-souvenir-tracker-items';
const {items:IT,heroes:HD,souvenirs:SV,sheet:[COLS,ROWS]}=ITEM_DATA, HS=ITEM_STATS.heroes;
// In portrait sheet order: [data key, name, nicknames players type]
const HEROES=[['arc_warden','Arc Warden','aw zet'],['axe','Axe','mogul khan'],['bex','Bex & Bogg','bb bex and bogg'],['crystal_maiden','Crystal Maiden','cm rylai'],['dark_seer','Dark Seer','ds ishkafel'],['dawnbreaker','Dawnbreaker','db dawn valora'],['dazzle','Dazzle','daz'],['gyrocopter','Gyrocopter','gyro aurel'],['hoodwink','Hoodwink','hw squirrel'],['invoker','Invoker','voker kael carl'],['keeper_of_the_light','Keeper of the Light','kotl ezalor'],['kez','Kez','bird'],['kunkka','Kunkka','coco admiral'],['largo','Largo','frog'],['legion_commander','Legion Commander','lc tresdin'],['lina','Lina','slayer'],['marci','Marci',''],['mars','Mars',''],['mirana','Mirana','potm'],['muerta','Muerta',''],['oracle','Oracle','ora nerif'],['shredder','Timbersaw','timber shredder rizzrak'],['snapfire','Snapfire','snap beatrix'],['sniper','Sniper','kardel'],['spirit_breaker','Spirit Breaker','sb bara barathrum'],['techies','Techies','tech miner'],['troll_warlord','Troll Warlord','troll tw jahrakal'],['ursa','Ursa','bear'],['venomancer','Venomancer','veno'],['void_spirit','Void Spirit','vs inai'],['windrunner','Windranger','wr wind lyralei windrunner']];
const ATTRS=[['STRENGTH','Strength'],['AGILITY','Agility'],['INTELLECT','Intelligence'],['ALL','Universal']];
const SORTS={e:['Best for the gold',r=>r[3]],w:['Win rate',r=>r[2]],n:['Most bought',r=>r[1]],p:['Cheapest',r=>-IT[r[0]].c]};
const NAMES=Object.keys(IT).sort((a,b)=>IT[a].n.localeCompare(IT[b].n));
// Sorts that only have a column header. flip reverses the table after a second click on the same header.
const COLUMNS={...SORTS,a:['Name',r=>-NAMES.indexOf(r[0])]};
const st={hero:'',sort:'e',flip:false,list:'i',ssort:'e',sflip:false,tab:'s',item:'',trail:[]};
try{const s=JSON.parse(localStorage.getItem(KEY))||{};if(HD[s.hero])st.hero=s.hero;if(COLUMNS[s.sort]){st.sort=s.sort;st.flip=!!s.flip}if(s.list==='s')st.list='s'}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({hero:st.hero,sort:st.sort,flip:st.flip,list:st.list}))}catch{}};
const esc=s=>s.replace(/&/g,'&amp;'), slug=n=>n.toLowerCase().replace(/[^a-z]+/g,'-');
const nameOf=k=>HEROES.find(h=>h[0]===k)[1];
const face=k=>`<span class="face" style="--x:${k%8/7*100}%;--y:${(k/8|0)/3*100}%"></span>`;
const pic=i=>{const s=IT[i].s;return`<span class="it" style="--x:${s%COLS/(COLS-1)*100}%;--y:${(s/COLS|0)/(ROWS-1)*100}%"></span>`};
const nm=i=>esc(IT[i].n);
const pts=e=>(e>0?'+':e<0?'\u2212':'')+Math.abs(e).toFixed(1);
const gold=n=>n.toLocaleString('en-US');

// How well a hero fits what was typed. 0 means no match. Case, spaces and punctuation don't matter.
const flat=s=>s.toLowerCase().replace(/[^a-z]/g,'');
function fit([,name,nick],q,parts){
  const w=name.toLowerCase().split(/[^a-z]+/).filter(Boolean),n=nick.split(' ').filter(Boolean);
  if(n.includes(q)||w.map(x=>x[0]).join('')===q)return 5;
  if(flat(name).startsWith(q))return 4;
  if(w.some((x,i)=>w.slice(i).join('').startsWith(q)))return 3;
  if(parts.length>1&&parts.every((p,i)=>w[i]?.startsWith(p)))return 3;
  if(n.some(x=>x.startsWith(q)))return 2;
  return q.length>1&&flat(name).includes(q)?1:0;
}
function search(){
  const v=$('hq').value,q=flat(v),parts=v.toLowerCase().split(/[^a-z]+/).filter(Boolean);let best=null;
  for(const b of $('pick').querySelectorAll('button')){
    const s=q?fit(HEROES[b.dataset.k],q,parts):0;b.classList.toggle('dim',!!q&&!s);b.classList.remove('hit');
    if(s&&(!best||s>best.s))best={b,s};
  }
  best?.b.classList.add('hit');
  $('hs').textContent=!q?'':best?`Enter picks ${HEROES[best.b.dataset.k][1]}`:'No hero matches';
  return best;
}
function choose(k,move){
  st.hero=k;$('hq').value='';search();save();draw();
  history.replaceState(null,'','#items/'+slug(nameOf(k)));
  if(move)$('ihero').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
const date=(d,y)=>new Date(d+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',...(y?{year:'numeric'}:{}),timeZone:'UTC'});
const when=()=>{const{from,to}=ITEM_STATS;return from===to?'on '+date(to,1):`from ${date(from)} to ${date(to,1)}`};
function draw(){
  for(const b of $('pick').querySelectorAll('button'))b.setAttribute('aria-pressed',HEROES[b.dataset.k][0]===st.hero);
  $('ihero').hidden=$('imid').hidden=!st.hero;
  antiques();if(!st.hero)return;
  const h=HS[st.hero],pool=HD[st.hero],by=(k,flip)=>[...h.i].sort((a,b)=>(COLUMNS[k][1](b)-COLUMNS[k][1](a))*(flip?-1:1)||b[1]-a[1]);
  $('ihn').textContent=nameOf(st.hero);
  $('iwhy').textContent=`Won ${h.b}% of ${gold(h.n)} runs that lasted 30 minutes or more. Item numbers come from what the hero held at the end of those runs. Click any item for its recipe.`;
  const [six,spare]=ITEM_BUILDS.heroes[st.hero]||[[],[]],E=Object.fromEntries(h.i.map(r=>[r[0],r[3]]));
  $('isix').hidden=!six.length;
  $('isix').innerHTML=`<h3>Best six-item build</h3><p>Finished items that did best for the gold and that players really held together, with their points above runs of similar spending. ${gold(six.reduce((t,i)=>t+IT[i].c,0))} gold in total.</p><div class="six">${six.map(i=>`<button data-item="${i}">${pic(i)}<span>${nm(i)}<small>${gold(IT[i].c)} gold</small></span>${i in E?`<b>${pts(E[i])}</b>`:''}</button>`).join('')}</div>${spare.length?`<div class="spare"><span>If the shop doesn't offer one:</span>${spare.map(i=>`<button data-item="${i}">${pic(i)}<span>${nm(i)}</span></button>`).join('')}</div>`:''}`;
  const card=(t,sub,rows)=>`<article class="card"><header><h3>${t}</h3><small>${sub}</small></header>${rows||'<p class="none">Nothing to show for this hero yet.</p>'}</article>`;
  const list=(L,v,luck)=>L.map(r=>`<button class="tk" data-item="${r[0]}">${pic(r[0])}<span>${nm(r[0])}<small>${gold(IT[r[0]].c)} gold${luck&&!r[4]?', could be luck':''}</small></span><b${luck&&!r[4]?' class="eq"':''}>${v(r)}</b></button>`).join('');
  // The souvenir card uses the runs of 30 minutes or more. A few heroes only have the other source.
  const sv=SV[st.hero],known=[...winRates().values()].filter(r=>r.e>0).sort((a,b)=>b.e-a.e),long=known.filter(r=>r.long).length>=3,top=long?known.filter(r=>r.long):known;
  $('itop').innerHTML=card('Best souvenirs to start with',long?'Win rate of runs that started with it':'Win rate of runs of any length that started with it',top.slice(0,4).map(({i,n,w,e,c})=>`<button class="tk" data-sv="${i}"><span class="ic" style="--s:44px;--x:${i%12/11*100}%;--y:${(i/12|0)/15*100}%"></span><span>${SOUVENIR_NAMES[i]}<small>${gold(n)} runs${c&&e>0?'':', could be luck'}</small></span><b${c&&e>0?'':' class="eq"'}>${w.toFixed(1)}%</b></button>`).join('')+`<p class="base">Click one to see what it does. This hero's average in that data is ${long?sv.b??SOUVENIR_STATS.heroes[st.hero].b:sv.xb}%.</p><button class="all" data-list="s">See every souvenir</button>`)
    +card('Best items for the gold','Points above runs that spent about the same',list(by('e').filter(r=>r[3]>0).sort((a,b)=>b[4]-a[4]).slice(0,4),r=>pts(r[3]),true))
    +card('Highest win rate items','Win rate of runs that ended with it',list(by('w').slice(0,4),r=>r[2].toFixed(1)+'%'))
    +card('Most bought items','Share of runs that ended with it',list(by('n').slice(0,4),r=>Math.round(r[1]/h.n*100)+'%'));
  souvenirs();
  for(const b of $('isort').children)b.setAttribute('aria-pressed',b.dataset.s===st.sort&&!st.flip);
  // Names go up from A, the numbers go down from the best.
  for(const b of $('itab').tHead.querySelectorAll('button'))b.dataset.s===st.sort?b.parentNode.setAttribute('aria-sort',(st.sort==='a')!==st.flip?'ascending':'descending'):b.parentNode.removeAttribute('aria-sort');
  const can=new Set([...pool.p,...pool.q,...h.i.map(r=>r[0])]);
  $('irows').innerHTML=by(st.sort,st.flip).map(([i,n,w,e,c])=>{const into=(IT[i].u||[]).filter(j=>can.has(j));
    return`<tr class="${i===st.item?'on':''}"><th scope="row"><button class="nm" data-item="${i}">${pic(i)}<span>${nm(i)}${IT[i].a?' <em>Antique</em>':''}<small>${gold(IT[i].c)} gold<span class="m">, in ${share(n/h.n)} of runs</span></small>${into.length?`<small>Builds into ${into.slice(0,2).map(nm).join(' or ')}</small>`:''}</span></button></th>
    <td>${w.toFixed(1)}%</td><td class="${c?e>0?'up':'dn':'eq'}">${pts(e)}<small>${c?e>0?'Better':'Worse':'Could be luck'}</small></td><td class="d">${share(n/h.n)}</td></tr>`}).join('');
  const rated=new Set(h.i.map(r=>r[0])),few=[...pool.p,...pool.q].filter(i=>!rated.has(i));
  $('ifew').hidden=!few.length;$('ifew').innerHTML=`<b>Too few runs to rate:</b> ${few.map(nm).join(', ')}. The shop can offer these to ${esc(nameOf(st.hero))}, but fewer than 60 of these runs ended with each one.`;
}

// Every souvenir the hero can be offered. Those without a win rate always come last.
const SCOLS={a:r=>-ORDER.indexOf(r.i),w:r=>r.w,e:r=>r.e,n:r=>r.n}, ORDER=SOUVENIR_NAMES.map((_,i)=>i).sort((a,b)=>SOUVENIR_NAMES[a].localeCompare(SOUVENIR_NAMES[b]));
// Win rates come from three places: replays read every day (SOUVENIR_STATS), and two published lists. The one with
// the most runs is used for each souvenir, so the daily numbers take over as they grow.
function winRates(){
  const sv=SV[st.hero],found=new Map();
  for(const [L,long] of [[SOUVENIR_STATS.heroes[st.hero]?.i||[],true],[sv.i,true],[sv.x,false]])
    for(const [i,n,w,e,c] of L)if(!(found.get(i)?.n>=n)&&!(found.has(i)&&!long&&found.get(i).long&&found.get(i).n>=100))found.set(i,{i,n,w,e,c,long});
  return found;
}
function souvenirs(){
  for(const b of $('ilist').children)b.setAttribute('aria-pressed',b.dataset.list===st.list);
  $('ilisti').hidden=$('isort').hidden=st.list!=='i';$('ilists').hidden=st.list!=='s';
  const sv=SV[st.hero],[own,...shared]=SOUVENIR_POOLS[nameOf(st.hero)],found=winRates();
  const rows=[...own,...shared.flat()].map(i=>found.get(i)||{i}),f=SCOLS[st.ssort],name=SCOLS.a;
  rows.sort((a,b)=>(b.n>0)-(a.n>0)||(a.n?(f(b)-f(a))*(st.sflip?-1:1):0)||name(b)-name(a));
  for(const b of $('stab').tHead.querySelectorAll('button'))b.dataset.s===st.ssort?b.parentNode.setAttribute('aria-sort',(st.ssort==='a')!==st.sflip?'ascending':'descending'):b.parentNode.removeAttribute('aria-sort');
  $('srows').innerHTML=rows.map(({i,n,w,e,c,long})=>`<tr${n?'':' class="nodata"'}><th scope="row"><button class="nm" data-sv="${i}"><span class="ic" style="--s:44px;--x:${i%12/11*100}%;--y:${(i/12|0)/15*100}%"></span><span>${SOUVENIR_NAMES[i]}<small>${own.includes(i)?`Only for ${esc(nameOf(st.hero))}`:'Shared'}${n?`<span class="m">, ${gold(n)} runs</span>`:''}</small></span></button></th>${n
    ?`<td>${long?w.toFixed(1):w}%<small>${long?'30+ min runs':'All runs'}</small></td><td class="${c?e>0?'up':'dn':'eq'}">${pts(e)}<small>${c?e>0?'Better':'Worse':'Could be luck'}</small></td><td class="d">${gold(n)}</td>`
    :'<td colspan="3">No win rate yet</td>'}</tr>`).join('');
  const short=[...found.values()].some(r=>!r.long);
  $('snote').textContent=`${found.size} of the ${rows.length} souvenirs ${nameOf(st.hero)} can be offered have a win rate.${short?` "All runs" counts early losses too, so those win rates are lower: this hero's average is ${sv.xb}% there${sv.b?` and ${sv.b}% in runs of 30 minutes or more`:''}.`:''} Compare souvenirs by the points above that average. New runs are read from replays every day, and a souvenir switches to that count once it has more runs than the published one.`;
}

// Every antique. With a hero chosen, the ones the shop can offer that hero come first.
const ANT=Object.keys(IT).filter(i=>IT[i].a), OFFERED=new Set(Object.values(HD).flatMap(h=>h.q));
// Every part an item is built from, at any depth.
const partsOf=(i,out=new Set())=>{for(const [L] of IT[i].r||[])for(const p of L)if(!out.has(p)){out.add(p);partsOf(p,out)}return out};
const MADE=Object.fromEntries(ANT.map(i=>[i,[...partsOf(i)]]));
function antiques(){
  const typed=$('aq').value,q=flat(typed),words=typed.toLowerCase().split(/[^a-z]+/).filter(Boolean),score=i=>fit([,IT[i].n.replace(/'/g,''),''],q,words);
  const mine=st.hero?new Set(HD[st.hero].q):null,win=st.hero?Object.fromEntries(HS[st.hero].i.map(r=>[r[0],r[2]])):{};
  const sec=(t,L)=>L.length?`<h3>${t}</h3>${L.map(i=>`<button data-item="${i}" aria-pressed="${i===st.item}">${pic(i)}<span>${nm(i)}<small>${gold(IT[i].c)} gold${win[i]?`, ${Math.round(win[i])}% win`:''}</small></span></button>`).join('')}`:'';
  const main=ANT.filter(i=>OFFERED.has(i)),parts=ANT.filter(i=>!OFFERED.has(i));
  if(q){
    const hits=ANT.map(i=>[i,score(i)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
    // Part names count too, so typing a part shows every antique that needs it.
    const using=new Map();
    if(q.length>2)for(const i of ANT)if(!hits.includes(i))for(const p of MADE[i])if(score(p)>1)using.set(p,[...using.get(p)||[],i]);
    $('alist').innerHTML=sec('Found',hits)+[...using].map(([p,L])=>sec('Made with '+nm(p),L)).join('')||'<p class="no">No antique or part matches that.</p>';
    return;
  }
  $('alist').innerHTML=(mine?sec('For '+esc(nameOf(st.hero)),main.filter(i=>mine.has(i)))+sec('For other heroes',main.filter(i=>!mine.has(i))):sec('Finished antiques',main))+sec('Antique parts',parts);
}

// The recipe, down to the basic parts. On a narrow screen it opens over the page instead of beside it.
const wide=matchMedia('(min-width:1200px)');
function tree(i,seen){
  const [first,...rest]=IT[i].r||[];if(!first||seen.includes(i))return'';
  const other=[...new Set(rest.flatMap(r=>r[0]))].filter(p=>!first[0].includes(p));
  return`<ul>${first[0].map(p=>`<li><button data-item="${p}">${pic(p)}<span>${nm(p)}<small>${gold(IT[p].c)} gold</small></span></button>${tree(p,[...seen,i])}</li>`).join('')}${first[1]?`<li class="sc"><span>Recipe<small>${gold(first[1])} gold</small></span></li>`:''}${other.length?`<li class="sc"><small>Can also use ${other.map(nm).join(' or ')}</small></li>`:''}</ul>`;
}
function recipe(){
  const i=st.item,x=IT[i];
  if(!i){$('rec').innerHTML='<h2>Recipe</h2><p>Click an item or an antique to see how to build it.</p>';return}
  const who=x.a?HEROES.filter(h=>HD[h[0]].q.includes(i)).map(h=>esc(h[1])):[];
  const html=`${st.trail.length?`<button class="bk" data-back>Back to ${nm(st.trail.at(-1))}</button>`:''}<div class="rh">${pic(i)}<div><h2>${nm(i)}</h2><p>${gold(x.c)} gold${x.a?' <em>Antique</em>':''}</p></div></div>
    ${x.t?`<p class="stat">${x.t.map(esc).join('<br>')}</p>`:''}<h3>${x.r?'Build it from':'Basic item'}</h3>${x.r?tree(i,[]):'<p>Bought whole, with no recipe.</p>'}
    ${x.u?`<h3>Used in</h3><div class="us">${x.u.map(j=>`<button data-item="${j}">${pic(j)}<span>${nm(j)}</span></button>`).join('')}</div>`:''}
    ${who.length?`<h3>Heroes offered it</h3><p>${who.length===31?'All 31 heroes':who.join(', ')}</p>`:''}`;
  $('rec').innerHTML=html;$('rbody').innerHTML=html;
}
function show(i,back){
  if(!back&&st.item&&(st.fromRecipe))st.trail.push(st.item);else if(!back)st.trail=[];
  st.item=i;recipe();
  for(const b of $('alist').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.item===i);
  for(const r of $('irows').children)r.classList.toggle('on',r.querySelector('button').dataset.item===i);
  if(wide.matches)$('rec').scrollTop=0;else{if(!$('rdlg').open)$('rdlg').showModal();$('rdlg').scrollTop=0}
}
$('tab-i').addEventListener('click',e=>{
  if(e.target===$('rdlg')||e.target.closest('[data-close]')){$('rdlg').close();return}
  if(e.target.closest('[data-back]')){show(st.trail.pop(),true);return}
  const b=e.target.closest('[data-item]');if(!b||b.dataset.item===st.item&&(wide.matches||$('rdlg').open))return;
  st.fromRecipe=!!e.target.closest('#rec,#rdlg');show(b.dataset.item);
});
wide.addEventListener('change',()=>$('rdlg').open&&$('rdlg').close());
const share=x=>x<.01?'under 1%':Math.round(x*100)+'%';

function tab(t,push){
  st.tab=t;for(const b of $('tabs').children)b.dataset.t===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
  $('tab-s').hidden=t!=='s';$('tab-i').hidden=t!=='i';
  if(push)history.pushState(null,'',t==='i'?'#items'+(st.hero?'/'+slug(nameOf(st.hero)):''):location.pathname+location.search);
}
function route(){
  const m=/^#items(?:\/([a-z-]+))?$/.exec(location.hash);
  if(m?.[1]){const h=HEROES.find(h=>slug(h[1])===m[1]);if(h)st.hero=h[0]}
  tab(m?'i':'s');draw();
}

$('pick').innerHTML=ATTRS.map(([a,t])=>`<div role="group" aria-label="${t}"><h3 class="${a.toLowerCase()}">${t}</h3><div>${HEROES.map((h,k)=>HD[h[0]].a===a?`<button data-k="${k}" title="${esc(h[1])}">${face(k)}<span>${esc(h[1])}</span></button>`:'').join('')}</div></div>`).join('');
$('isort').innerHTML=Object.entries(SORTS).map(([k,[t]])=>`<button data-s="${k}">${t}</button>`).join('');
$('pick').onclick=e=>{const b=e.target.closest('button');if(b)choose(HEROES[b.dataset.k][0],true)};
$('isort').onclick=e=>{const b=e.target.closest('button');if(b){st.sort=b.dataset.s;st.flip=false;save();draw()}};
$('stab').tHead.onclick=e=>{const b=e.target.closest('button');if(b){st.sflip=b.dataset.s===st.ssort&&!st.sflip;st.ssort=b.dataset.s;souvenirs()}};
$('ihero').addEventListener('click',e=>{if(e.target.closest('[data-list]')){st.list='s';save();souvenirs();$('imid').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}});
$('ilist').onclick=e=>{const b=e.target.closest('button');if(b){st.list=b.dataset.list;save();souvenirs()}};
$('itab').tHead.onclick=e=>{const b=e.target.closest('button');if(b){st.flip=b.dataset.s===st.sort&&!st.flip;st.sort=b.dataset.s;save();draw()}};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b&&b.dataset.t!==st.tab){tab(b.dataset.t,true);scrollTo(0,0)}};
// The souvenir window lists heroes. From this tab, choosing one shows that hero's items.
globalThis.showItemsFor=n=>choose(HEROES.find(h=>h[1]===n)[0],true);
$('hq').oninput=search;
$('aq').oninput=()=>{antiques();if(wide.matches)$('ant').scrollTop=0};
$('aq').onkeydown=e=>{
  if(e.key==='Enter'){const b=$('aq').value&&$('alist').querySelector('button');if(b){e.preventDefault();b.click()}}
  else if(e.key==='Escape'){$('aq').value='';antiques()}
};
$('ichg').onclick=()=>{$('hq').focus({preventScroll:true});$('tab-i').scrollIntoView({block:'start'})};
$('hq').onkeydown=e=>{
  if(e.key==='Enter'){const b=search();if(b){e.preventDefault();$('hq').blur();choose(HEROES[b.b.dataset.k][0],true)}}
  else if(e.key==='Escape'){$('hq').value='';search();$('hq').blur()}
};
// Like the hero pick screen: start typing anywhere on this tab and it goes to the search box.
addEventListener('keydown',e=>{
  if(st.tab!=='i'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||!/^[a-z]$/i.test(e.key)||document.querySelector('dialog[open]')||e.target.closest?.('input,select,textarea'))return;
  $('hq').value='';$('hq').focus();
});
$('sreplays').textContent=gold(SOUVENIR_STATS.runs);
$('idate').textContent=`Item numbers count ${gold(ITEM_STATS.runs)} public runs of 30 minutes or more, played ${when()}.`;
const CK=ITEM_BUILDS.check;$('icheck').textContent=CK.n>=500&&CK.e>CK.c?`Tested on runs that weren't used to choose the build, heroes who ended with three or more of their six won ${CK.e} points more often than runs with similar spending. For each hero's six most common finished items, that figure is ${CK.c}.`:'';
recipe();
addEventListener('popstate',route);addEventListener('hashchange',route);
route();
}
