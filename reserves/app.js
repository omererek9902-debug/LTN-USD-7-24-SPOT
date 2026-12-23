'use strict';

// All reserve numbers are derived from the existing LTN/USD basket.
const WORKER = 'https://crimson-lab-24.omererek9902.workers.dev';
const MULTIPLIER = 250_000_000_000;
const START = Date.parse('2024-12-31T23:00:00Z'); // 1 January 2025, midnight in Zurich
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const RANGES = { '1w':7*DAY, '1m':30*DAY, '3m':90*DAY, '1y':365*DAY, hist:Infinity };
const RANGE_LABELS = { '1w':'1 week', '1m':'30 days', '3m':'90 days', '1y':'1 year', hist:'Since 1 Jan 2025' };
const FORMAT_PRICE = new Intl.NumberFormat('en-US', {minimumFractionDigits:4, maximumFractionDigits:6});
const FORMAT_EXACT = new Intl.NumberFormat('en-US', {maximumFractionDigits:0});
const DATE_TIME = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich', day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
const CLOCK = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const DAY_DATE = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich',day:'2-digit',month:'short'});
const MONTH_DATE = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich',month:'short',year:'2-digit'});
const $ = id => document.getElementById(id);
let baseHistory = [], workerHistory = new Map(), lastQuote = null, chart = null, selectedRange = '1w';
const dirtyHours = new Set();
let lastArchiveComplete = false, inFlight = null;

function compactMoney(number, digits = 2) {
  if (!Number.isFinite(number)) return '—';
  if (Math.abs(number) >= 1e12) return `$${(number / 1e12).toFixed(digits)}T`;
  if (Math.abs(number) >= 1e9) return `$${(number / 1e9).toFixed(digits)}B`;
  if (Math.abs(number) >= 1e6) return `$${(number / 1e6).toFixed(digits)}M`;
  return `$${FORMAT_EXACT.format(number)}`;
}
function heroMoney(number) {
  if (!Number.isFinite(number) || number <= 0) return {number:'—', unit:''};
  if (number >= 1e12) return {number:(number / 1e12).toFixed(2), unit:'T'};
  if (number >= 1e9) return {number:(number / 1e9).toFixed(2), unit:'B'};
  return {number:FORMAT_EXACT.format(number),unit:''};
}
function quoteGroups(q) {
  const p = q?.usedPrices, fx = q?.fx?.usdchf;
  if (!p || !Number.isFinite(fx) || fx <= 0 || !['BTC','XAU','NVDA','LUNR','ASML','OERL'].every(k => Number.isFinite(p[k]) && p[k] > 0)) return null;
  const groups = [
    {name:'LYNSAQ Basket', detail:'GRLA, LMX, SVSN, LPLA, ARCPET, ETKCAL, TUSS, KNI, PSFK', value:p.BTC * 0.0000175, color:'#ffaf3b'},
    {name:'ST CMDTY Contracts', detail:'GOLD, SILVER, OIL, NGAS, PLD', value:p.XAU * 0.00006809, color:'#e4c77b'},
    {name:'US-Basket', detail:'AAPL, GOOGL, MSFT, NVDA, AMZN, BRK.B, WMY, LLY, JPM, XOM, RHM', value:p.NVDA * 0.006 + p.LUNR * 0.026, color:'#6da9ff'},
    {name:'EUR-Basket', detail:'ASML, SAP, SIE.DE, TTE, AIR.PA, NVO, TTE.DE', value:p.ASML * 0.0003, color:'#9e87ed'},
    {name:'CHF-Basklet', detail:'ROG, NOVN, NESN, ABBN, CB, UBSG, CFR, GLEN', value:p.OERL * 0.06 / fx, color:'#70cbb7'}
  ];
  const total = groups.reduce((sum,g) => sum+g.value,0);
  if (!Number.isFinite(q.nav) || q.nav <= 0 || !Number.isFinite(total) || Math.abs(total-q.nav) > 0.000002) return null;
  return {groups,total};
}
function setConnection(text, fresh) {
  $('connectionText').textContent = text;
  $('connection').classList.toggle('fresh', Boolean(fresh));
}
function renderQuote(q, groupsData) {
  const reserves = q.nav * MULTIPLIER, hero = heroMoney(reserves);
  $('reservesBig').textContent = hero.number; $('reservesUnit').textContent = hero.unit;
  $('reservesExact').textContent = `$${FORMAT_EXACT.format(reserves)} USD`;
  $('ltnPrice').textContent = `$${FORMAT_PRICE.format(q.nav)}`;
  $('priceAsOf').textContent = `Updated ${DATE_TIME.format(q.asOf)}`;
  $('basketAsOf').textContent = `AS OF ${DATE_TIME.format(q.asOf).toUpperCase()}`;
  const list = $('basketList'); list.replaceChildren();
  let start = 0; const stops=[];
  for (const group of groupsData.groups) {
    const weight = group.value / groupsData.total;
    const allocation = reserves * weight;
    const row = document.createElement('div'); row.className='basket-row';
    const ident = document.createElement('div'); ident.className='basket-identity';
    const dot = document.createElement('span'); dot.className='basket-dot'; dot.style.backgroundColor=group.color;
    const names = document.createElement('div');
    const name = document.createElement('div'); name.className='basket-name'; name.textContent=group.name;
    const sub = document.createElement('div'); sub.className='basket-sub'; sub.textContent=group.detail;
    names.append(name,sub); ident.append(dot,names);
    const weightContainer = document.createElement('div');
    const weightText = document.createElement('div'); weightText.className='basket-weight'; weightText.textContent=`${(weight*100).toFixed(2)}%`;
    const track=document.createElement('div'); track.className='basket-track';
    const fill=document.createElement('div'); fill.className='basket-fill'; fill.style.width=`${(weight*100).toFixed(4)}%`; fill.style.backgroundColor=group.color;
    track.append(fill);weightContainer.append(weightText,track);
    const value=document.createElement('div'); value.className='basket-value'; value.textContent=compactMoney(allocation);
    row.append(ident,weightContainer,value);list.append(row);
    const end = start + weight*100; stops.push(`${group.color} ${start.toFixed(4)}% ${end.toFixed(4)}%`); start=end;
  }
  $('donut').style.background=`conic-gradient(${stops.join(',')})`;
  setConnection('UPDATED HOURLY', true);
  renderChart();
}
function isPoint(t,v) { return Number.isFinite(t) && t >= START && Number.isFinite(v) && v > 0 && t <= Date.now()+60_000; }
function addWorkerPoints(points, markDirty = true) {
  for (const point of points) {
    const t=Number(point?.t), v=Number(point?.v);
    if (!isPoint(t,v)) continue;
    const hour=Math.floor(t/HOUR), old=workerHistory.get(hour);
    if (!old || t>old.t) { workerHistory.set(hour,{hour,t,v,source:2}); if (markDirty) dirtyHours.add(hour); }
  }
}
function timeline() {
  let firstWorker = Infinity; for (const point of workerHistory.values()) firstWorker = Math.min(firstWorker, point.t);
  const map=new Map();
  for(const p of baseHistory) {
    if (p.source === 1 && p.t>=firstWorker) continue;
    const hour=Math.floor(p.t/HOUR), old=map.get(hour);
    if (!old || p.source>old.source || (p.source===old.source && p.t>old.t)) map.set(hour,p);
  }
  for(const [hour,p] of workerHistory) {
    const old=map.get(hour); if(!old || p.source>old.source || (p.source===old.source && p.t>old.t)) map.set(hour,p);
  }
  if (lastQuote && isPoint(lastQuote.asOf,lastQuote.nav)) {
    const hour=Math.floor(lastQuote.asOf/HOUR), old=map.get(hour);
    if (!old || lastQuote.asOf>old.t) map.set(hour,{t:lastQuote.asOf,v:lastQuote.nav,source:3});
  }
  return Array.from(map.values()).sort((a,b)=>a.t-b.t);
}
function displayedSamples(points, maxPoints = 1800) {
  if (points.length < 2) return points.map(p=>({x:p.t,y:p.v*MULTIPLIER}));
  const segments=[];let segment=[];
  for (const p of points) {
    if (segment.length && p.t-segment[segment.length-1].t>2.1*HOUR) { segments.push(segment);segment=[]; }
    segment.push(p);
  }
  if(segment.length)segments.push(segment);
  const block=Math.max(1,Math.ceil(points.length / (maxPoints/2)));
  const out=[];
  for (const group of segments) {
    if(out.length) out.push({x:group[0].t-1,y:null});
    for(let i=0;i<group.length;i+=block){
      const slice=group.slice(i,i+block);let lo=slice[0],hi=slice[0];
      for(const p of slice){if(p.v<lo.v)lo=p;if(p.v>hi.v)hi=p;}
      const retained=[slice[0],lo,hi,slice[slice.length-1]].sort((a,b)=>a.t-b.t);
      for(const p of retained) if(!out.length||out[out.length-1].x!==p.t)out.push({x:p.t,y:p.v*MULTIPLIER});
    }
  }
  return out;
}
function formatTick(timestamp) {
  return selectedRange==='1w'||selectedRange==='1m'?DAY_DATE.format(timestamp):MONTH_DATE.format(timestamp);
}
function renderChart() {
  const all=timeline(), end=Date.now(), range=RANGES[selectedRange];
  const begin=Number.isFinite(range)?Math.max(START,end-range):START;
  const visible=all.filter(p=>p.t>=begin&&p.t<=end+60_000);
  const overlay=$('chartLoading');
  if (!visible.length) { overlay.hidden=false;overlay.textContent='No reserve history available for this period.'; return; }
  if (!window.Chart) {overlay.hidden=false;overlay.textContent='Chart is temporarily unavailable.';return;}
  overlay.hidden=true;
  const first=visible[0], last=visible[visible.length-1];
  const pct=(last.v/first.v-1)*100, change=$('periodChange');
  change.textContent=`${pct>=0?'+':''}${pct.toFixed(2)}%`;change.className=pct>=0?'up':'down';
  $('periodChangeLabel').textContent=RANGE_LABELS[selectedRange];
  $('windowLabel').textContent=`${DATE_TIME.format(first.t)} — ${DATE_TIME.format(last.t)}  ZURICH`;
  let low=Infinity, high=-Infinity; for (const point of visible) { const value=point.v*MULTIPLIER; low=Math.min(low,value); high=Math.max(high,value); }
  const pad=Math.max((high-low)*.14,low*.0015,100_000_000);
  const data=displayedSamples(visible), canvas=$('reservesChart');
  if(!chart){
    const ctx=canvas.getContext('2d');const gradient=ctx.createLinearGradient(0,0,0,340);
    gradient.addColorStop(0,'rgba(255,170,50,0.22)');gradient.addColorStop(1,'rgba(255,170,50,0)');
    chart=new Chart(ctx,{type:'line',data:{datasets:[{label:'R.T. Reserves',data,borderColor:'#ffad37',backgroundColor:gradient,fill:true,borderWidth:2,pointRadius:0,pointHoverRadius:4,pointHoverBackgroundColor:'#ffb74d',tension:0,spanGaps:false}]},options:{responsive:true,maintainAspectRatio:false,animation:false,parsing:false,normalized:true,interaction:{mode:'nearest',axis:'x',intersect:false},plugins:{legend:{display:false},tooltip:{displayColors:false,backgroundColor:'#20252c',borderColor:'#454c57',borderWidth:1,padding:11,titleColor:'#aeb8c4',bodyColor:'#fff',callbacks:{title:items=>items.length?`${DATE_TIME.format(items[0].parsed.x)} ZURICH`:'',label:item=>`Reserves ${compactMoney(item.parsed.y)}`}}},scales:{x:{type:'linear',min:begin,max:end,grid:{color:'rgba(255,255,255,.035)',drawTicks:false},ticks:{maxTicksLimit:6,maxRotation:0,autoSkip:true,color:'#89939e',font:{family:'-apple-system, BlinkMacSystemFont, sans-serif',size:11},padding:12,callback:value=>formatTick(Number(value))}},y:{position:'right',min:low-pad,max:high+pad,grid:{color:'rgba(255,255,255,.055)',drawTicks:false},ticks:{maxTicksLimit:5,color:'#9ba5af',font:{family:'-apple-system, BlinkMacSystemFont, sans-serif',size:11},padding:8,callback(value){return compactMoney(Number(value),this.max-this.min<2e9?2:1)}}}}}});
  } else {
    chart.data.datasets[0].data=data;chart.options.scales.x.min=begin;chart.options.scales.x.max=end;chart.options.scales.y.min=low-pad;chart.options.scales.y.max=high+pad;chart.update('none');
  }
  const cutoff=Date.now()-range;
  $('historyStatus').textContent = (Number.isFinite(range)&&first.t>cutoff+2*HOUR) ? 'PARTIAL PERIOD' : (lastArchiveComplete?'HOURLY VIEW':'LOADING HISTORY');
}
async function fetchJSON(url, timeout=15000) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeout);
  try{const res=await fetch(url,{signal:controller.signal,cache:'no-store'});if(!res.ok)throw new Error(`HTTP ${res.status}`);return await res.json();}
  finally{clearTimeout(timer);}
}
async function refreshQuote() {
  try {
    const q=await fetchJSON(`${WORKER}/quote`,20000), groups=quoteGroups(q), now=Date.now();
    if(!groups || !Number.isFinite(q.asOf) || q.asOf>now+60000 || now-q.asOf>90000)throw new Error('Quote unavailable');
    lastQuote=q; renderQuote(q,groups);
  } catch (_) {
    setConnection(lastQuote?'LAST UPDATE':'UNAVAILABLE',false);
    if(lastQuote) $('priceAsOf').textContent=`Last update ${DATE_TIME.format(lastQuote.asOf)}`;
  }
}
const DB_NAME='rt_reserves_hourly_v1';let dbPromise;
function openCache(){
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('points',{keyPath:'hour'});
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Cache blocked'));
  });return dbPromise;
}
async function readCache(){
  try{const db=await openCache();return await new Promise((resolve,reject)=>{const req=db.transaction('points','readonly').objectStore('points').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}catch(_){return[];}
}
async function writeCache(){
  try{const db=await openCache();const pending=[...dirtyHours];if(!pending.length)return true;await new Promise((resolve,reject)=>{const tx=db.transaction('points','readwrite'),store=tx.objectStore('points');for(const hour of pending)store.put(workerHistory.get(hour));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});for(const hour of pending)dirtyHours.delete(hour);return true;}catch(_){return false;}
}
async function syncRecent(){
  const now=Date.now(),vals=Array.from(workerHistory.values());
  const latest=vals.reduce((a,p)=>Math.max(a,p.t),0), since=Math.max(now-7*DAY,latest?latest-2*HOUR:now-7*DAY);
  const points=await fetchJSON(`${WORKER}/recent?since=${Math.floor(since)}`);
  if(!Array.isArray(points))throw new Error('Recent history unavailable');
  addWorkerPoints(points);renderChart();
}
async function syncArchive(){
  let cursor=null,pages=0;const seen=new Set();
  do{
    const page=await fetchJSON(`${WORKER}/archive${cursor?`?cursor=${encodeURIComponent(cursor)}`:''}`);
    if(!Array.isArray(page?.points)||!Array.isArray(page?.legacy))throw new Error('History unavailable');
    addWorkerPoints([...page.legacy,...page.points]);cursor=page.cursor||null;
    if(cursor&&seen.has(cursor))throw new Error('History pagination repeated');
    if(cursor)seen.add(cursor);
    pages++;
    if(pages%8===0) {renderChart();await new Promise(resolve=>setTimeout(resolve,0));}
  }while(cursor&&pages<10000);
  if(cursor)throw new Error('History incomplete');
  lastArchiveComplete=true;renderChart();
}
async function syncHistory(forceFull=false){
  if(inFlight)return inFlight;
  inFlight=(async()=>{
    try{await syncRecent();}catch(_){/* Full archive can still be available. */}
    const cached=Array.from(workerHistory.values()), last=cached.reduce((a,p)=>Math.max(a,p.t),0);
    let lastFull=0;try{lastFull=Number(localStorage.getItem('rt_reserves_last_full_v1'))||0;}catch(_){}
    if(forceFull||!cached.length||!last||Date.now()-last>7*DAY||!lastFull||Date.now()-lastFull>DAY){
      try{await syncArchive();if(await writeCache()){try{localStorage.setItem('rt_reserves_last_full_v1',String(Date.now()));}catch(_){}}}
      catch(_){lastArchiveComplete=false;renderChart();$('historyStatus').textContent='RECENT HISTORY';}
    }else{lastArchiveComplete=true;await writeCache();renderChart();}
  })().finally(()=>{inFlight=null});return inFlight;
}
function chooseRange(key){
  if(!(key in RANGES))return;selectedRange=key;
  document.querySelectorAll('.range').forEach(btn=>{const active=btn.dataset.range===key;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));});renderChart();
}
async function init(){
  document.querySelectorAll('.range').forEach(btn=>btn.addEventListener('click',()=>chooseRange(btn.dataset.range)));
  const clock=()=>{$('clock').textContent=CLOCK.format(Date.now())};clock();setInterval(clock,1000);
  const price=refreshQuote();
  try{
    const base=await fetchJSON('./history.json');
    if(!Array.isArray(base?.points))throw new Error('Invalid historical data');
    baseHistory=base.points.filter(p=>Array.isArray(p)&&isPoint(Number(p[0]),Number(p[1]))).map(p=>({t:Number(p[0]),v:Number(p[1]),source:Number(p[2])}));
  }catch(_){$('historyStatus').textContent='HISTORY UNAVAILABLE';}
  addWorkerPoints(await readCache(),false);renderChart();
  await Promise.allSettled([price,syncHistory()]);
  setInterval(()=>{refreshQuote();syncHistory();},HOUR);
}
init();
