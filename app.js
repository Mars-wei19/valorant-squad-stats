'use strict';
const el = id => document.getElementById(id);
const set = (id, html) => { el(id).innerHTML = html; };
const esc = value => String(value ?? '—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const list = (items, fn) => items.map(fn).join('');
const labels = {
  rating:'评分', matches:'场次', winRate:'胜率', kd:'K/D', kda:'KDA', acs:'ACS', adr:'ADR',
  headRate:'头率', fkDiff:'首杀差', kast:'KAST', kills:'击杀', deaths:'死亡', assists:'助攻',
  fk:'首杀', fd:'首死', fkWinRate:'首杀胜率', tradeKills:'补枪', tradedDeaths:'获补枪',
  plants:'下包', defuses:'拆包', objectives:'下包 + 拆包', clutchAttempts:'残局机会', clutchWins:'残局获胜', clutchRate:'残局胜率', clutchScore:'残局表现分', clutchLossKills:'败局残局击杀', multi:'多杀',
  tripleKillCount:'三杀', quadraKillCount:'四杀', pentaKillCount:'五杀', sixKillCount:'六杀',
  rounds:'回合', wins:'胜场', losses:'败场', damage:'伤害', hits:'命中', head:'头部', body:'身体', leg:'腿部',
  bodyRate:'身体占比', legRate:'腿部占比', fkWins:'首杀获胜', kastRounds:'KAST 回合', statsScore:'总分'
};
const fmt = (key,v) => v == null ? '—' : (key==='fkDiff' && v>0 ? '+' : '') + esc(v) +
  (key.endsWith('Rate') || key==='kast' ? '%' : '');
const result = m => `<b class="${m.won?'good':'bad'}">${m.won?'胜':'负'}　${esc(m.score)}</b>`;
const recent = rows => [...rows].sort((a,b)=>b.time.localeCompare(a.time));
const tag = text => `<span class="badge">${esc(text)}</span>`;

function countUp() {
  if (!globalThis.requestAnimationFrame || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const counters = [...document.querySelectorAll('#kpi-grid strong')].map(node=>{
    const end=node.textContent;
    const decimals=end.match(/\.(\d+)/)?.[1].length || 0;
    node.style.minWidth=node.getBoundingClientRect().width+'px';
    return {node,end,decimals,value:parseFloat(end)};
  }).filter(c=>Number.isFinite(c.value));
  const start=performance.now();
  function tick(now) {
    const t=Math.min(1,Math.max(0,(now-start)/320));
    for(const {node,end,decimals,value} of counters) {
      node.textContent=t===1?end:(value*(1-(1-t)**3)).toFixed(decimals)+(end.endsWith('%')?'%':'');
      if(t===1) node.style.minWidth='';
    }
    if(t<1) requestAnimationFrame(tick);
  }
  tick(start);
}

function stagger(panel) {
  panel.querySelectorAll('.hud-card').forEach((card,i)=>card.style.setProperty('--delay',i*30+'ms'));
}

function hero(s,h,definitions) {
  el('hero-period').textContent = s.start+' — '+s.end;
  set('hero-badges',tag(s.wins+' 胜')+tag(s.losses+' 负'));
  const kpis = [
    ['总场次',s.matches,'场'],['总胜率',fmt('winRate',s.winRate),''],
    ['总回合',s.rounds,'回合'],['进攻胜率',fmt('winRate',s.attackWinRate),''],
    ['防守胜率',fmt('winRate',s.defenseWinRate),''],['已归档人数',s.playerCount,'人']
  ];
  set('kpi-grid',list(kpis,([title,value,unit])=>`<div><small>${title}</small><strong>${value}</strong> ${unit}</div>`));
  countUp();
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
function options(id,first,values,extra='') {
  set(id,'<option value="">'+first+'</option>'+extra+list([...new Set(values)].sort().reverse(),v=>`<option>${esc(v)}</option>`));
}
function rangeOptions(id,months,week=false) {
  options(id,'全部',months,(week?'<option value="7">近7天</option>':'')+'<option value="30">近30天</option>');
}
function inRange(date,range) {
  if (!range) return true;
  if (range.includes('-')) return date?.startsWith(range);
  const now=new Date();
  const age=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.parse(date);
  return age>=0 && age<Number(range)*86400000;
}
function aggregate(rows) {
  const sum=k=>rows.some(r=>r[k]==null)?null:rows.reduce((n,r)=>n+r[k],0);
  const ratio=(a,b,scale=1)=>a==null||!b?null:Number((scale*a/b).toFixed(2));
  const p={matches:rows.length,wins:rows.filter(r=>r.won).length};
  for(const k of 'kills deaths assists damage head body leg fk plants defuses clutchAttempts clutchWins clutchPoints clutchLossKills rounds tripleKillCount quadraKillCount pentaKillCount sixKillCount fd fkWins tradeKills tradedDeaths kastRounds statsScore hits multi objectives'.split(' ')) p[k]=sum(k);
  for(const k of ['head','body','leg']) p[k+'Rate']=ratio(p[k],p.hits,100);
  return Object.assign(p,{
    clutchScore:ratio(p.clutchPoints,p.clutchAttempts),clutchRate:ratio(p.clutchWins,p.clutchAttempts,100),losses:p.matches-p.wins,winRate:ratio(p.wins,p.matches,100),
    kd:ratio(p.kills,p.deaths),kda:ratio(p.kills+p.assists,p.deaths),
    acs:ratio(p.statsScore,p.rounds),adr:ratio(p.damage,p.rounds),
    rating:ratio(sum('performanceScore'),p.matches),kast:ratio(p.kastRounds,p.rounds,100),
    fkDiff:p.fd==null?null:p.fk-p.fd,fkWinRate:ratio(p.fkWins,p.fk,100)
  });
}
function overview(all,open) {
  rangeOptions('overview-range',all.flatMap(p=>p.history.map(m=>m.sessionDate.slice(0,7))),true);
  let players=all;
  el('overview-range').onchange=()=>{
    const range=el('overview-range').value;
    players=range?all.flatMap(p=>{
      const rows=p.history.filter(m=>inRange(m.sessionDate,range));
      return rows.length?[{name:p.name,...aggregate(rows)}]:[];
    }):all;
    draw();
  };
  let key='rating', dir=-1;
  const keys=Object.keys(labels);
  function draw() {
    const arrow=dir===1?'↑':'↓';
    set('overview-sort-status',(players.length?'':'暂无对局 · ')+labels[key]+' '+arrow+' '+(dir===1?'升序':'降序'));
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
    if(tr) open(all.findIndex(p=>p.name===players[tr.dataset.index].name));
  };
  draw();
}

function radar(p,players) {
  const axes=[['火力',['adr','acs']],['枪法',['headRate']],['突破',['fk']],['协同',['tradeKills','kast']],['战术',['plants','defuses']],['残局',['clutchScore']]];
  const point=(i,r)=>[160+Math.sin(i*Math.PI*2/axes.length)*r,145-Math.cos(i*Math.PI*2/axes.length)*r].join(',');
  const ring=r=>axes.map((_,i)=>point(i,r)).join(' ');
  const values=axes.map(([,keys],i)=>{
    if(keys[0]==="clutchScore")return point(i,1.02*(p.clutchScore||0));
    const sum=keys.reduce((s,k)=>s+(p[k]||0)/(Math.max(...players.map(row=>row[k]||0))||1),0);
    return point(i,102*sum/keys.length);
  });
  return `<svg viewBox="0 0 320 298" role="img" aria-label="队内相对能力雷达图">
    ${list([1,2,3,4,5],n=>`<polygon points="${ring(n*20.4)}"/>`)}
    ${list(axes,([name],i)=>`<polyline points="160,145 ${point(i,102)}"/><text transform="translate(${point(i,133)})" dy="5">${name}</text>`)}
    <g class="radar-data"><polygon class="shape" points="${values.join(' ')}"/>
    ${list(values,v=>`<circle transform="translate(${v})" r="3"/>`)}</g></svg>
    ${list(axes,([name,keys])=>`<div class="axis"><b>${name}</b><span>${keys.map(k=>labels[k]+' '+fmt(k,p[k])).join(' · ')}</span></div>`)}
    <section class="clutch-detail">
      <h4>残局专项分析</h4>
      <div class="clutch-grid">${list([['每次平均击杀',p.clutchAvgKills],['单次最高击杀',p.clutchMaxKills],['多杀次数',p.clutchMulti],['极限惜败次数',p.clutchCloseLoss]],([label,v])=>`<div>${label}<b>${v??'—'}</b></div>`)}</div>
      <div class="table-scroll"><table aria-label="按初始敌人数统计残局">
        <thead><tr>${list(['残局','次数','获胜','胜率','败局击杀','均分'],x=>`<th>${x}</th>`)}</tr></thead>
        <tbody>${p.clutchSplit.attempts.map((n,i)=>`<tr><th scope="row">1v${i+1}</th><td>${n}</td><td>${p.clutchSplit.wins[i]}</td><td>${n?(100*p.clutchSplit.wins[i]/n).toFixed(1)+'%':'—'}</td><td>${p.clutchSplit.lossKills[i]}</td><td>${n?(p.clutchSplit.points[i]/n).toFixed(1):'—'}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">合计</th><td>${p.clutchAttempts}</td><td>${p.clutchWins}</td><td>${fmt('clutchRate',p.clutchRate)}</td><td>${p.clutchLossKills}</td><td>${p.clutchScore??'—'}</td></tr></tfoot>
      </table></div>
      <p>只统计独自作战后的击杀。单次击杀至少 2 人算多杀，从 1v多打到双方各剩 1 人后落败算极限惜败。</p>
      <p>胜局得 100 分。败局按初始敌人数计分，1v1 和 1v2 每杀 20 分，1v3、1v4、1v5 分别为 22、24、26 分，最高 90 分。</p>
      <small>击杀记录无法完整还原经济、站位、技能、剩余时间和保枪决策。表现分仅供队内参考，不推断保枪或扣分。</small>
    </section>
    <details class="radar-guide"><summary>如何读图 · 能力指标说明</summary>
      <p>前五项按队内最高值折算，同一维度等权平均。残局取每次表现分的平均值，外圈为 100 分，无样本时在圆心占位。</p>
      <dl>
        <dt>火力</dt><dd>回合均伤（ADR）和每回合战斗得分（ACS）各占一半，反映持续输出能力。</dd>
        <dt>枪法</dt><dd>头率等于头部命中数除以头、身、腿的总命中数。它衡量命中部位，不计空枪。</dd>
        <dt>突破</dt><dd>拿到每回合第一个击杀的总次数，反映创造人数优势的贡献。首死不扣分。</dd>
        <dt>协同</dt><dd>补枪次数和近似 KAST 各占一半。队友阵亡后同回合 5 秒内击杀该名敌人算补枪。近似 KAST 统计有击杀、存活或阵亡后被队友补枪的回合占比，不含助攻。</dd>
        <dt>战术</dt><dd>下包和拆包次数各占一半，反映承担目标任务的频率。</dd>
        <dt>残局</dt><dd>按击杀顺序估算。己方只剩一人且仍有对手时，每队每回合只记一次，按当时敌人数归类。赢下回合即算成功，含爆炸或拆包取胜。重复阵亡、阵亡后击杀等存疑回合不计。</dd>
      </dl>
      <small>累计次数受出场数影响，比较时请参考场次和分工。</small>
    </details>`;
}
const stats=['rating','kills','deaths','assists','kd','kda','acs','adr','headRate','fk','fd','fkDiff','kast','tradeKills','tradedDeaths','plants','defuses','clutchWins','clutchAttempts','clutchRate','clutchScore','clutchLossKills','multi','damage','rounds'];
function analysisCard(a) {
  const sample=a.isFallback?'基础数据 · 待首次锐评':
    `基于 ${a.matchesSample} 场全量战绩 · 更新于 ${esc(a.updatedAt)}`;
  return `<section class="hud-card analysis">
    <header class="card-head"><h3>个人数据分析与阶段锐评</h3><small>${sample}</small></header>
    ${a.needsRefresh?`<span class="badge gold">待刷新 · 新增 ${a.newMatchesSinceReview} 场 · 建议更新锐评</span>`:''}
    <h4>${esc(a.archetype)}</h4>
    <div class="traits">${list(a.tags,tag)}</div>
    <p>${esc(a.analysis)}</p>
    ${a.isFallback?'':`<div class="comparison">
      <div><b class="good">核心优势</b>${bullets(a.strengths)}</div>
      <div><b class="bad">明显短板</b>${bullets(a.weaknesses)}</div>
    </div>
    <blockquote><small>阶段锐评</small>${esc(a.roast)}</blockquote>`}
    <footer><b>下阶段建议</b> ${esc(a.focus)}</footer>
  </section>`;
}

function profile(players,index) {
  const p=players[index], hits=['head','body','leg'];
  set('player-pills',list(players,(x,i)=>`<button role="tab" aria-selected="${i===index}" data-player="${i}">${esc(x.name)}</button>`));
  set('player-profile-container',`<div class="identity"><h2>${esc(p.name)}</h2>关联账号 ${list(p.accounts,tag)}</div>
    <div class="profile-grid">
    <section class="hud-card"><h3>能力画像</h3>${radar(p,players)}</section>
    <div class="side">
      ${analysisCard(p.profileAnalysis)}
      <section class="hud-card"><h3>常用特工池</h3><div class="agents">${list(p.agents,a=>`<div><b>${esc(a.agent)}</b>　${a.matches} 场 · ${fmt('winRate',a.winRate)}<small>ACS ${fmt('acs',a.acs)}　K/D ${fmt('kd',a.kd)}</small></div>`)}</div></section>
      <section class="hud-card"><h3>地图维度战绩</h3>
        <div class="agents">${list(p.maps,m=>`<div><b>${esc(m.map)}</b>　${fmt('winRate',m.winRate)}
          <small>${m.wins} 胜 ${m.losses} 负 · K/D ${fmt('kd',m.kd)}</small></div>`)}</div>
        <details class="map-details"><summary>地图完整数据</summary>${table(['地图'],['matches','wins','losses','winRate',...stats],p.maps,m=>`<td>${esc(m.map)}</td>`)}</details>
      </section>
      <section class="hud-card"><h3>命中分布 · ${p.hits}</h3><div class="bar">${list(hits,k=>`<span style="width:${p[k+'Rate']||0}%"></span>`)}</div>
      <div class="legend">${list(hits,k=>`<span>${labels[k]} ${p[k]} · ${fmt(k+'Rate',p[k+'Rate'])}</span>`)}</div></section>
    </div></div>
    <section class="hud-card"><h3>逐场历史 · ${p.matches} 场</h3>${table(['时间','地图','比分','特工','账号'],stats,recent(p.history),m=>`<td>${esc(m.time)}</td><td>${esc(m.map)}</td><td>${result(m)}</td><td>${esc(m.agent)}</td><td>${esc(m.account)}</td>`)}</section>`);
}

function feed(m,i) {
  const r=m.rounds[i];
  const tone=name=>m.scoreboard.some(p=>p.account===name && p.isAlly)?'good':'bad';
  const events=[...r.events].sort((a,b)=>a.seconds-b.seconds);
  return `<h3>R${r.roundNum+1} · ${r.isAttack?'进攻':'防守'} · ${r.isRoundWon?'胜':'负'} · ${esc(r.roundResult)}</h3>
    ${r.clutchExcluded?`<small>残局未计入 · ${esc(r.clutchExcluded)}</small>`:list(r.clutches,e=>`<div>残局 · ${esc(m.scoreboard[e.slot].person||m.scoreboard[e.slot].account)} · 1v${e.enemies} · ${e.kills} 杀 · ${e.won?'胜':'负'} · ${e.points} 分${e.closeLoss?' · 极限惜败':''}</div>`)}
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
  options('match-month','全部月份',rows.map(m=>m.sessionDate.slice(0,7)));
  options('match-map','全部地图',rows.map(m=>m.map));
  let days;
  function draw() {
    const month=el('match-month').value, map=el('match-map').value;
    days=new Map();
    let count=0;
    rows.forEach((m,i)=>{
      if((month&&month!==m.sessionDate.slice(0,7))||(map&&map!==m.map)) return;
      if(!days.has(m.sessionDate)) days.set(m.sessionDate,[]);
      days.get(m.sessionDate).push(i);
      count++;
    });
    set('matches-meta',count+' 场对局');
    box.innerHTML=list([...days],([date,ids],i)=>`<details class="day" data-day="${date}" ${i?'':'open'}>
      <summary>${date} · ${ids.length} 场</summary><div>${i?'':cards(ids)}</div></details>`)||'暂无对局';
  }
  const cards=ids=>list(ids,i=>matchCard(rows[i],i));
  function populate(day) {
    if(day.open&&!day.lastElementChild.innerHTML) day.lastElementChild.innerHTML=cards(days.get(day.dataset.day));
  }
  box.addEventListener('toggle',e=>{
    if(e.target.dataset.day && box.contains(e.target)) populate(e.target);
  },true);
  el('match-month').onchange=el('match-map').onchange=draw;
  for(const id of ['expand-days','latest-day']) el(id).onclick=()=>{
    box.querySelectorAll('.day').forEach((day,i)=>{
      day.open=id==='expand-days'||!i;
      populate(day);
    });
  };
  draw();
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
function reviewTable(t) {
  if(!t?.rows?.length) return '';
  return `<div class="review-table">${t.title?`<h3>${esc(t.title)}</h3>`:''}${para(t.intro)}<div class="table-scroll"><table>
    <thead><tr>${list(t.headers,h=>`<th>${esc(h)}</th>`)}</tr></thead>
    <tbody>${list(t.rows,row=>`<tr>${list(row,v=>`<td>${esc(v)}</td>`)}</tr>`)}</tbody></table></div>
    ${t.footnote?`<small>${esc(t.footnote)}</small>`:''}</div>`;
}
const para=s=>s?list(s.split(/\r?\n/),line=>/^\s*>/.test(line)
  ?`<blockquote class="review-quote">${esc(line.replace(/^\s*>\s*/,''))}</blockquote>`
  :line?`<p>${esc(line)}</p>`:''):'';
const bullets=items=>items?.length?`<ul>${list(items,s=>`<li>${esc(s)}</li>`)}</ul>`:'';
function board(b) {
  const win=b.type==='win'||!b.order.length;
  const rounds=b.keyRounds||[];
  return `<article class="blame${win?' win':''}">
    <small>${esc(b.scope)}${win?' · 胜场复盘':''}</small><h3>${esc(b.map)}　${esc(b.scoreline)}</h3>
    <strong class="${win?'good':'bad'}">${esc(b.issue)}</strong>
    ${list(b.tables||[],reviewTable)}${bullets(b.bullets)}${list(b.paragraphs||[],para)}
    ${rounds.length?'<h4>关键回合</h4>':''}
    ${b.roundHeaders?reviewTable({headers:b.roundHeaders,rows:rounds.map(x=>[`第${x.round}回合`,x.detail])}):
      list(rounds,x=>`<p><strong class="bad">第${esc(x.round)}回合</strong>：${esc(x.detail)}</p>`)}
    ${win?'':`<h4>责任排序</h4><div class="chain">${list(b.order,(name,i)=>`${i?' › ':''}<span>${esc(name)}</span>`)}</div>
    ${list(b.reasons||[],x=>`<p><b>${esc(x.tag||x.rank+'.')}${x.tag?'：':' '}${esc(x.player)}${x.tag?'':'：'}</b><br>${esc(x.detail)}</p>`)}`}
    ${para(b.closing)}${b.footnote?`<small>${esc(b.footnote)}</small>`:''}</article>`;
}
function playerCard(p) {
  return `<article class="critique">
    <div class="card-head"><h3>${esc(p.badge||'')} #${esc(p.rank)}　${esc(p.player)}</h3>
      <strong>综合评价：${p.score==null?"—":Number(p.score).toFixed(1)}/${esc(p.maxScore)}</strong></div>
    <b>${esc(p.archetype)}</b>
    ${p.score!=null?`<progress aria-label="锐评评分" value="${Number(p.score)}" max="${Number(p.maxScore)}"></progress>`:''}
    ${para(p.summary)}${bullets(p.bullets)}
    ${reviewTable(p.subTable)}${list(p.paragraphs||[],para)}
    ${p.roast?`<blockquote>锐评：${esc(p.roast)}</blockquote>`:''}
    ${p.advice?'<b>改进建议</b>'+para(p.advice):''}</article>`;
}
function issue(r) {
  if(!r) return '暂无符合条件的复盘';
  if(r.html&&!r.playerReviews?.length&&!r.blameBoards?.length&&!r.insights) return r.html;
  const x=r.insights||{};
  return `<small>${esc(r.date)}　${r.record?`战绩：${esc(r.record.label)}`:''}</small><h1>${esc(r.title)}</h1>
    ${para(r.headline)}${reviewTable(r.ranking)}
    ${list((x.tables||[]).filter(t=>t.placement==='overview'),reviewTable)}
    ${r.playerReviews?.length?'<h2>逐人锐评</h2>'+list(r.playerReviews,playerCard):''}
    ${r.blameBoards?.length?'<h2>分场复盘与背锅排序</h2>'+list(r.blameBoards,board):''}
    ${r.insights?'<h2>核心发现</h2>':''}
    ${list((x.tables||[]).filter(t=>t.placement!=='overview'),reviewTable)}
    ${x.heading?`<h3>${esc(x.heading)}</h3>`:''}${para(x.summary)}
    ${list(x.paragraphs||[],para)}
    ${x.lineupAdvice?'<h3>下次五排分工建议</h3>'+reviewTable(x.lineupAdvice):''}
    ${para(x.closing)}${r.footnote?`<footer>${esc(r.footnote)}</footer>`:''}
    ${r.originalMarkdown?`<details class="source"><summary>查看完整 Markdown 原文</summary><pre>${esc(r.originalMarkdown)}</pre></details>`:''}`;
}
// Match build_site_data.py aliases only for statistics and lookup.
const canonical=name=>({'手一直抖':'队友不给我反馈手一直抖','囍帖街主理人':'光芒似火','你自己':'MARS'})[name]||name;
function leaderboard(rows) {
  const people=new Map();
  function person(raw) {
    const player=canonical(raw);
    if(!people.has(player)) people.set(player,{player,topBlameCount:0,top3BlameCount:0,blameAppearances:0,total:0,count:0});
    return people.get(player);
  }
  for(const r of rows) {
    for(const b of r.blameBoards||[]) b.order.forEach((name,i)=>{
      const p=person(name);
      p.topBlameCount+=i===0;
      p.top3BlameCount+=i<3;
      p.blameAppearances++;
    });
    for(const c of r.playerReviews||[]) {
      const p=person(c.player);
      if(c.score==null) continue;
      if(!p.count) Object.assign(p,{latestScore:c.score,latestArchetype:c.archetype});
      p.total+=c.score;
      p.avgScore=Number((p.total/++p.count).toFixed(2));
    }
  }
  return [...people.values()].sort((a,b)=>b.topBlameCount-a.topBlameCount||b.top3BlameCount-a.top3BlameCount||(a.player<b.player?-1:1));
}
function reviews(entries,stats) {
  const rows=[...entries].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const range=el('blame-range'), sort=el('review-sort'), search=el('review-player');
  rangeOptions('blame-range',Object.keys(stats.byMonth||{}));
  function totals() {
    const period=range.value;
    const people=period==='30'?leaderboard(rows.filter(r=>inRange(r.date,period))):
      period?stats.byMonth[period].blameLeaderboard:stats.blameLeaderboard||leaderboard(rows);
    set('blame-stats',reviewTable({
      headers:['玩家','头号背锅 · 第一责任次数','进前三锅次数','上榜场次','平均锐评 /10','最新称号','最新得分'],
      rows:people.map(p=>[p.player,p.topBlameCount,p.top3BlameCount,p.blameAppearances,p.avgScore,p.latestArchetype,p.latestScore])
    })||'暂无记录');
  }
  range.onchange=totals;
  totals();
  const nav=el('review-selector');
  function render() {
    const query=canonical(search.value.trim()).toLowerCase();
    const groups=new Map();
    for(const [i,r] of rows.entries()) {
      const names=[...(r.playerReviews||[]).map(p=>p.player),...(r.blameBoards||[]).flatMap(b=>b.order),
        ...(r.ranking?.rows||[]).map(row=>row[r.ranking.headers.indexOf('玩家')>=0?r.ranking.headers.indexOf('玩家'):0])];
      if(query&&!names.some(n=>[n,canonical(n)].some(v=>String(v).toLowerCase().includes(query)))&&!r.html?.toLowerCase().includes(query)) continue;
      const month=r.month||'其他';
      if(!groups.has(month)) groups.set(month,[]);
      groups.get(month).push(i);
    }
    const metric=r=>sort.value==='rate'?(r.record?.wins||0)/(r.matchesCount||1):sort.value==='count'?r.matchesCount||0:0;
    let active;
    nav.innerHTML=list([...groups],([month,ids],n)=>{
      ids.sort((a,b)=>metric(rows[b])-metric(rows[a])||a-b);
      active??=ids[0];
      return `<details ${n?'':'open'}><summary>${esc(month)} (${ids.length}期)</summary>${list(ids,i=>{
        const r=rows[i], mvp=r.playerReviews?.find(p=>p.rank===1);
        const first=[...new Set((r.blameBoards||[]).flatMap(b=>b.order.slice(0,1)))];
        return `<button aria-pressed="${i===active}" data-review="${i}">${esc(r.date||r.title)}
          ${r.record?tag(`${r.record.wins}胜${r.record.losses}负`):''}
          ${first.length?`<span>头号背锅 · ${first.map(esc).join(' / ')}</span>`:''}
          ${mvp?`<span>MVP · ${esc(mvp.player)}</span>`:''}</button>`;
      })}</details>`;
    });
    set('review-content',issue(rows[active]));
  }
  nav.onclick=e=>{
    const b=e.target.closest('[data-review]');
    if(!b) return;
    nav.querySelectorAll('[data-review]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    set('review-content',issue(rows[b.dataset.review]));
    if(globalThis.innerWidth<=850) el('review-content').scrollIntoView();
  };
  sort.onchange=search.oninput=render;
  render();
}
const tabs=[...document.querySelectorAll('.nav-tab')];
let initialView=tabs.find(tab=>tab.dataset.view===location.hash.slice(1))?.dataset.view || 'overview';
tabs.forEach(tab=>tab.onclick=()=>{initialView=tab.dataset.view;});
function init(data) {
  function show(view) {
    tabs.forEach(tab=>{
      const name=tab.dataset.view, active=name===view;
      tab.setAttribute('aria-selected',String(active));
      tab.classList.toggle('is-active',active);
      const panel=el('view-'+name);
      if(active) stagger(panel);
      panel.hidden=!active;
      panel.classList.toggle('is-active',active);
    });
  }
  tabs.forEach(tab=>tab.onclick=()=>show(tab.dataset.view));
  hero(data.summary,data.highlights,data.meta.definitions);
  const choose=i=>{
    profile(data.players,i);
    stagger(el('player-profile-container'));
  };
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
  reviews(data.reviews,data.reviewStats||{});
  el('loading-state').hidden=true;
  show(initialView);
}
fetch('./data.json',{cache:'no-cache'}).then(response=>{
  if(!response.ok) throw Error(response.status);
  return response.json();
}).then(init).catch(error=>{
  console.error(error);
  el('loading-state').textContent='读取战绩档案失败，请通过本地 HTTP 服务访问并检查 ./data.json。';
});
