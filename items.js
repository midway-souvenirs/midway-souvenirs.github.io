{
// The Items tab: a hero picker that works like the one in Dota 2, and item results for the chosen hero.
// The numbers and their meaning are in items-data.js.
const $=i=>document.getElementById(i), KEY='midway-souvenir-tracker-items';
const {items:IT,heroes:HD,sheet:[COLS,ROWS]}=ITEM_DATA;
// In portrait sheet order: [data key, name, nicknames players type]
const HEROES=[['arc_warden','Arc Warden','aw zet'],['axe','Axe','mogul khan'],['bex','Bex & Bogg','bb bex and bogg'],['crystal_maiden','Crystal Maiden','cm rylai'],['dark_seer','Dark Seer','ds ishkafel'],['dawnbreaker','Dawnbreaker','db dawn valora'],['dazzle','Dazzle','daz'],['gyrocopter','Gyrocopter','gyro aurel'],['hoodwink','Hoodwink','hw squirrel'],['invoker','Invoker','voker kael carl'],['keeper_of_the_light','Keeper of the Light','kotl ezalor'],['kez','Kez','bird'],['kunkka','Kunkka','coco admiral'],['largo','Largo','frog'],['legion_commander','Legion Commander','lc tresdin'],['lina','Lina','slayer'],['marci','Marci',''],['mars','Mars',''],['mirana','Mirana','potm'],['muerta','Muerta',''],['oracle','Oracle','ora nerif'],['shredder','Timbersaw','timber shredder rizzrak'],['snapfire','Snapfire','snap beatrix'],['sniper','Sniper','kardel'],['spirit_breaker','Spirit Breaker','sb bara barathrum'],['techies','Techies','tech miner'],['troll_warlord','Troll Warlord','troll tw jahrakal'],['ursa','Ursa','bear'],['venomancer','Venomancer','veno'],['void_spirit','Void Spirit','vs inai'],['windrunner','Windranger','wr wind lyralei windrunner']];
const ATTRS=[['STRENGTH','Strength'],['AGILITY','Agility'],['INTELLECT','Intelligence'],['ALL','Universal']];
const SORTS={e:['Best for the gold',r=>r[3]],w:['Win rate',r=>r[2]],n:['Most bought',r=>r[1]],p:['Cheapest',r=>-IT[r[0]][1]]};
const st={hero:'',sort:'e',tab:'s'};
try{const s=JSON.parse(localStorage.getItem(KEY))||{};if(HD[s.hero])st.hero=s.hero;if(SORTS[s.sort])st.sort=s.sort}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({hero:st.hero,sort:st.sort}))}catch{}};
const esc=s=>s.replace(/&/g,'&amp;'), slug=n=>n.toLowerCase().replace(/[^a-z]+/g,'-');
const nameOf=k=>HEROES.find(h=>h[0]===k)[1];
const face=k=>`<span class="face" style="--x:${k%8/7*100}%;--y:${(k/8|0)/3*100}%"></span>`;
const pic=i=>`<span class="it" style="--x:${i%COLS/(COLS-1)*100}%;--y:${(i/COLS|0)/(ROWS-1)*100}%"></span>`;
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
  if(move)$('ires').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
function draw(){
  for(const b of $('pick').querySelectorAll('button'))b.setAttribute('aria-pressed',HEROES[b.dataset.k][0]===st.hero);
  $('ires').hidden=!st.hero;if(!st.hero)return;
  const h=HD[st.hero],by=k=>[...h.i].sort((a,b)=>SORTS[k][1](b)-SORTS[k][1](a)||b[1]-a[1]);
  $('ihn').textContent=nameOf(st.hero);
  $('iwhy').textContent=`Won ${h.b}% of ${h.n.toLocaleString('en-US')} runs that lasted 30 minutes or more. The numbers below come from the items held at the end of those runs.`;
  const card=(t,sub,L,v,luck)=>`<article class="card"><header><h3>${t}</h3><small>${sub}</small></header>${L.map(r=>`<div class="tk">${pic(r[0])}<span>${esc(IT[r[0]][0])}<small>${gold(IT[r[0]][1])} gold${luck&&!r[4]?', could be luck':''}</small></span><b${luck&&!r[4]?' class="eq"':''}>${v(r)}</b></div>`).join('')||'<p class="none">No item stands out from chance for this hero.</p>'}</article>`;
  $('itop').innerHTML=card('Best for the gold','Beats runs that spent about the same',by('e').filter(r=>r[3]>0).sort((a,b)=>b[4]-a[4]).slice(0,4),r=>pts(r[3]),true)
    +card('Highest win rate','Of runs that ended with the item',by('w').slice(0,4),r=>r[2].toFixed(1)+'%')
    +card('Most bought','Share of runs that ended with it',by('n').slice(0,4),r=>Math.round(r[1]/h.n*100)+'%');
  for(const b of $('isort').children)b.setAttribute('aria-pressed',b.dataset.s===st.sort);
  $('irows').innerHTML=by(st.sort).map(([i,n,w,e,c])=>{const into=IT[i][3].filter(j=>h.i.some(r=>r[0]===j)||h.few.includes(j)).map(j=>IT[j][0]);
    return`<tr><th scope="row"><div class="nm">${pic(i)}<span>${esc(IT[i][0])}${IT[i][2]?' <em>Antique</em>':''}<small class="m">${gold(IT[i][1])} gold, in ${share(n/h.n)} of runs</small>${into.length?`<small>Builds into ${esc(into.slice(0,2).join(' or '))}</small>`:''}</span></div></th>
    <td>${w.toFixed(1)}%</td><td class="${c?e>0?'up':'dn':'eq'}">${pts(e)}<small>${c?e>0?'Better':'Worse':'Could be luck'}</small></td><td class="d">${share(n/h.n)}</td><td class="d">${gold(IT[i][1])}</td></tr>`}).join('');
  $('ifew').hidden=!h.few.length;$('ifew').innerHTML=`<b>Too few runs to rate:</b> ${h.few.map(i=>esc(IT[i][0])).join(', ')}. The shop can offer these to ${esc(nameOf(st.hero))}, but fewer than 60 of these runs ended with each one.`;
}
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
$('isort').onclick=e=>{const b=e.target.closest('button');if(b){st.sort=b.dataset.s;save();draw()}};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b&&b.dataset.t!==st.tab){tab(b.dataset.t,true);scrollTo(0,0)}};
$('hq').oninput=search;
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
addEventListener('popstate',route);addEventListener('hashchange',route);
route();
}
