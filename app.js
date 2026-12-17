'use strict';
const el = id => document.getElementById(id);
const set = (id, html) => { el(id).innerHTML = html; };
const esc = value => String(value ?? '—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const list = (items, fn) => items.map(fn).join('');
const labels = {
  rating:'评分', matches:'场次', winRate:'胜率', kd:'K/D', kda:'KDA', acs:'ACS', adr:'ADR',
  headRate:'头率', fkDiff:'首杀差', kast:'KAST', kills:'击杀', deaths:'死亡', assists:'助攻',
  fk:'首杀', fd:'首死', fkWinRate:'首杀胜率', tradeKills:'补枪', tradedDeaths:'获补枪',
  plants:'下包', defuses:'拆包', objectives:'下包 + 拆包', clutchCount:'残局', multi:'多杀',
  tripleKillCount:'三杀', quadraKillCount:'四杀', pentaKillCount:'五杀', sixKillCount:'六杀',
  rounds:'回合', wins:'胜场', losses:'败场', damage:'伤害', hits:'命中', head:'头部', body:'身体', leg:'腿部',
  bodyRate:'身体占比', legRate:'腿部占比', fkWins:'首杀获胜', kastRounds:'KAST 回合', statsScore:'总分'
};
const fmt = (key,v) => v == null ? '—' : (key==='fkDiff' && v>0 ? '+' : '') + esc(v) +
  (key.endsWith('Rate') || key==='kast' ? '%' : '');
const result = m => `<b class="${m.won?'good':'bad'}">${m.won?'胜':'负'}　${esc(m.score)}</b>`;
const recent = rows => [...rows].sort((a,b)=>b.time.localeCompare(a.time));
const tag = text => `<span class="badge">${esc(text)}</span>`;

function hero(s,h,definitions) {
  el('hero-period').textContent = s.start+' — '+s.end;
  set('hero-badges',tag(s.wins+' 胜')+tag(s.losses+' 负'));
  const kpis = [
    ['总场次',s.matches,'场'],['总胜率',fmt('winRate',s.winRate),''],
    ['总回合',s.rounds,'回合'],['进攻胜率',fmt('winRate',s.attackWinRate),''],
    ['防守胜率',fmt('winRate',s.defenseWinRate),''],['已归档人数',s.playerCount,'人']
  ];
  set('kpi-grid',list(kpis,([title,value,unit])=>`<div><small>${title}</small><strong>${value}</strong> ${unit}</div>`));
  el('highlights-threshold').textContent='统计门槛：至少 '+h[0].minMatches+' 场';
  set('highlights-grid',list(h,x=>`<div><small>${labels[x.metric]}</small><strong>${fmt(x.metric,x.value)}</strong><div>${x.winners.map(esc).join(' / ')}</div></div>`));
  el('footer-gen-time').textContent='生成时间 '+s.generatedAt;
  el('footer-pending-note').textContent='待归档账号 '+s.pendingAccounts.length;
  set('definitions-grid',list(Object.entries(definitions),([k,v])=>`<div><b>${esc(k)}</b>${esc(v)}</div>`));
}

function cells(row,keys) {
  return list(keys,k=>{
    const v=row[k];
    let tone='';
    if(k==='fkDiff' && v) tone=v>0?'good':'bad';
    if(k==='headRate' && v>=25) tone='good';
    if(k==='rating' && v>=300) tone='gold';
    return `<td class="${tone}">${fmt(k,v)}</td>`;
  });
}
function table(headers,keys,rows,prefix) {
  return `<div class="table-scroll"><table class="data-table"><thead><tr>${list(headers.concat(keys.map(k=>labels[k])),h=>`<th>${h}</th>`)}</tr></thead><tbody>${list(rows,r=>`<tr>${prefix(r)}${cells(r,keys)}</tr>`)}</tbody></table></div>`;
}
function overview(players,open) {
  let key='rating', dir=-1;
  const keys=Object.keys(labels);
  function draw() {
    const arrow=dir===1?'↑':'↓';
    set('overview-sort-status',labels[key]+' '+arrow+' '+(dir===1?'升序':'降序'));
    set('overview-thead-row','<th>操作者</th>'+list(keys,k=>
      `<th aria-sort="${k!==key?'none':dir===1?'ascending':'descending'}"><button data-key="${k}">${labels[k]} ${k===key?arrow:'↕'}</button></th>`));
    const order=players.map((_,i)=>i).sort((a,b)=>{
      const x=players[a][key], y=players[b][key];
      return x==null ? Number(y!=null) : y==null ? -1 : dir*(x-y);
    });
    set('overview-tbody',list(order,(i,n)=>`<tr data-index="${i}"><td><button><i>${String(n+1).padStart(2,'0')}</i>${esc(players[i].name)}</button></td>${cells(players[i],keys)}</tr>`));
  }
  el('overview-thead-row').onclick=e=>{
    const b=e.target.closest('[data-key]');
    if(!b) return;
    dir=key===b.dataset.key?-dir:-1;
    key=b.dataset.key;
    draw();
    el('overview-thead-row').querySelector('[aria-sort]:not([aria-sort="none"]) button').focus({preventScroll:true});
  };
  el('overview-tbody').onclick=e=>{
    const tr=e.target.closest('tr');
    if(tr) open(Number(tr.dataset.index));
  };
  draw();
}

function radar(p,players) {
  const axes=[['火力',['adr','acs']],['枪法',['headRate']],['突破',['fk']],['协同',['tradeKills','kast']],['战术',['plants','defuses','clutchCount']]];
  const point=(i,r)=>[160+Math.sin(i*Math.PI*2/5)*r,145-Math.cos(i*Math.PI*2/5)*r].join(',');
  const ring=r=>axes.map((_,i)=>point(i,r)).join(' ');
  const values=axes.map(([,keys],i)=>{
    const sum=keys.reduce((s,k)=>s+(p[k]||0)/(Math.max(...players.map(row=>row[k]||0))||1),0);
    return point(i,102*sum/keys.length);
  });
  return `<svg viewBox="0 0 320 282" role="img" aria-label="队内相对能力雷达图">
    ${list([1,2,3,4,5],n=>`<polygon points="${ring(n*20.4)}"/>`)}
    ${list(axes,([name],i)=>`<polyline points="160,145 ${point(i,102)}"/><text transform="translate(${point(i,133)})" dy="5">${name}</text>`)}
    <polygon class="shape" points="${values.join(' ')}"/>
    ${list(values,v=>`<circle transform="translate(${v})" r="3"/>`)}</svg>
    ${list(axes,([name,keys])=>`<div class="axis"><b>${name}</b><span>${keys.map(k=>labels[k]+' '+fmt(k,p[k])).join(' · ')}</span></div>`)}
    <small>各指标除以队内最高值，同维度取平均。</small>`;
}
const stats=['rating','kills','deaths','assists','kd','kda','acs','adr','headRate','fk','fd','fkDiff','kast','tradeKills','tradedDeaths','plants','defuses','clutchCount','multi','damage','rounds'];
function profile(players,index) {
  const p=players[index], hits=['head','body','leg'];
  set('player-pills',list(players,(x,i)=>`<button role="tab" aria-selected="${i===index}" data-player="${i}">${esc(x.name)}</button>`));
  set('player-profile-container',`<div class="identity"><h2>${esc(p.name)}</h2>关联账号 ${list(p.accounts,tag)}</div>
    <div class="profile-grid">
    <section class="hud-card"><h3>能力画像</h3>${radar(p,players)}</section>
    <div class="side">
      <section class="hud-card"><h3>命中分布 · ${p.hits}</h3><div class="bar">${list(hits,k=>`<span style="width:${p[k+'Rate']||0}%"></span>`)}</div>
      <div class="legend">${list(hits,k=>`<span>${labels[k]} ${p[k]} · ${fmt(k+'Rate',p[k+'Rate'])}</span>`)}</div></section>
      <section class="hud-card"><h3>常用特工池</h3><div class="agents">${list(p.agents,a=>`<div><b>${esc(a.agent)}</b>　${a.matches} 场 · ${fmt('winRate',a.winRate)}<small>ACS ${fmt('acs',a.acs)}　K/D ${fmt('kd',a.kd)}</small></div>`)}</div></section>
      <section class="hud-card"><h3>地图战绩</h3>${table(['地图'],['matches','wins','losses','winRate',...stats],p.maps,m=>`<td>${esc(m.map)}</td>`)}</section>
    </div></div>
    <section class="hud-card"><h3>逐场历史 · ${p.matches} 场</h3>${table(['时间','地图','比分','特工','账号'],stats,recent(p.history),m=>`<td>${esc(m.time)}</td><td>${esc(m.map)}</td><td>${result(m)}</td><td>${esc(m.agent)}</td><td>${esc(m.account)}</td>`)}</section>`);
}

function feed(m,i) {
  const r=m.rounds[i];
  const tone=name=>m.scoreboard.some(p=>p.account===name && p.isAlly)?'good':'bad';
  const events=[...r.events].sort((a,b)=>a.seconds-b.seconds);
  return `<h3>R${r.roundNum+1} · ${r.isAttack?'进攻':'防守'} · ${r.isRoundWon?'胜':'负'} · ${esc(r.roundResult)}</h3>
    <small>自对局开始计时（秒）</small>${list(events,e=>`<div class="event"><time>${e.seconds}s</time><span class="${tone(e.killer)}">${esc(e.killer)}</span> → <span class="${tone(e.victim)}">${esc(e.victim)}</span></div>`)||'本回合无击杀事件'}`;
}
function matchCard(m,n) {
  const teams=[true,false].map(ally=>{
    const rows=m.scoreboard.filter(p=>p.isAlly===ally).sort((a,b)=>b.rating-a.rating);
    return `<h3 class="${ally?'good':'bad'}">${ally?'我方':'敌方'}</h3>`+
      table(['账号','操作者','特工'],stats,rows,p=>`<td>${esc(p.account)}</td><td>${esc(p.person)}</td><td>${esc(p.agent)}</td>`);
  });
  const groups=[];
  m.rounds.forEach((r,i)=>{
    if(!i || r.isAttack!==m.rounds[i-1].isAttack) groups.push([]);
    groups[groups.length-1].push(i);
  });
  return `<details class="hud-card ${m.won?'win':'loss'}" data-match="${n}">
    <summary><strong>${esc(m.map)}</strong>${result(m)}<span>攻 ${m.attack.wins}:${m.attack.losses}　守 ${m.defense.wins}:${m.defense.losses}</span><time>${esc(m.time)}</time></summary>
    <h3>回合时间轴 · ${m.rounds.length} 回合</h3>
    <div class="rounds">${list(groups,g=>`<div><small>${m.rounds[g[0]].isAttack?'进攻':'防守'}</small>
      ${list(g,i=>`<button data-round="${i}" aria-pressed="${i===0}" class="${m.rounds[i].isRoundWon?'win':'loss'}">${m.rounds[i].roundNum+1}</button>`)}</div>`)}</div>
    <div class="feed">${feed(m,0)}</div>${teams.join('')}</details>`;
}
function matches(rows) {
  const box=el('matches-list');
  set('matches-meta',rows.length+' 场对局');
  box.innerHTML=list(rows,matchCard);
  function select(e) {
    const b=e.target.closest('[data-round]');
    if(!b || b.getAttribute('aria-pressed')==='true') return;
    const card=b.closest('details');
    card.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed','false');
    b.setAttribute('aria-pressed','true');
    card.querySelector('.feed').innerHTML=feed(rows[card.dataset.match],b.dataset.round);
  }
  box.onclick=box.onmouseover=box.onfocusin=select;
}
function reviews(rows,index) {
  set('review-selector',list(rows,(r,i)=>`<button aria-pressed="${i===index}" data-review="${i}">${esc(r.title)}</button>`));
  set('review-content',rows[index]?.html ?? '');
}
function init(data) {
  const tabs=[...document.querySelectorAll('.nav-tab')];
  function show(view) {
    tabs.forEach(tab=>{
      const name=tab.dataset.view, active=name===view;
      tab.setAttribute('aria-selected',String(active));
      tab.classList.toggle('is-active',active);
      const panel=el('view-'+name);
      panel.hidden=!active;
      panel.classList.toggle('is-active',active);
    });
  }
  tabs.forEach(tab=>tab.onclick=()=>show(tab.dataset.view));
  hero(data.summary,data.highlights,data.meta.definitions);
  const choose=i=>profile(data.players,i);
  overview(data.players,i=>{
    choose(i);
    show('player');
    el('main-content').scrollIntoView();
  });
  choose(0);
  el('player-pills').onclick=e=>{
    const b=e.target.closest('[data-player]');
    if(b) choose(Number(b.dataset.player));
  };
  matches(recent(data.matches));
  reviews(data.reviews,0);
  el('review-selector').onclick=e=>{
    const b=e.target.closest('[data-review]');
    if(b) reviews(data.reviews,Number(b.dataset.review));
  };
  el('loading-state').hidden=true;
  show('overview');
}
fetch('./data.json').then(response=>{
  if(!response.ok) throw Error(response.status);
  return response.json();
}).then(init).catch(error=>{
  console.error(error);
  el('loading-state').textContent='读取战绩档案失败，请通过本地 HTTP 服务访问并检查 ./data.json。';
});
