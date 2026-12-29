'use strict';

// All reserve numbers are derived from the existing LTN/USD basket.
const WORKER = 'https://crimson-lab-24.omererek9902.workers.dev';
// Historical factors are estimated between dated anchors; the current factor
// Current factor calibrated against an observed LTN/USD quote; subsequent
// reserve values continue to move with the actual LTN/USD quote.
const CURRENT_FACTOR_START = Date.parse('2026-12-15T00:00:00+01:00');
const CURRENT_FACTOR = 952.5e9 / 2.904556;
const FACTOR_ANCHORS = [
  ['2025-01-01T00:00:00+01:00', 200e9],
  ['2025-06-01T00:00:00+02:00', 215e9],
  ['2025-08-01T00:00:00+02:00', 230e9],
  ['2025-10-01T00:00:00+02:00', 245e9],
  ['2025-12-16T00:00:00+01:00', 280e9],
  ['2026-02-15T00:00:00+01:00', 300e9],
  ['2026-03-03T00:00:00+01:00', 850e9 / 2.411],
  ['2026-03-15T00:00:00+01:00', 355e9],
  ['2026-04-01T00:00:00+02:00', 340e9],
  ['2026-05-01T00:00:00+02:00', 340e9],
  ['2026-05-17T00:00:00+02:00', 340e9],
  ['2026-06-01T00:00:00+02:00', 340e9],
  ['2026-06-15T22:00:00+02:00', 950e9 / 2.8406],
  ['2026-07-01T00:00:00+02:00', 340e9],
  ['2026-08-01T00:00:00+02:00', 340e9],
  ['2026-08-15T00:00:00+02:00', 930e9 / 2.7018],
  ['2026-08-24T00:00:00+02:00', 910e9 / 2.6525],
  ['2026-08-31T00:00:00+02:00', 935e9 / 2.6274],
  ['2026-09-05T00:00:00+02:00', 964e9 / 2.6419],
  ['2026-09-12T00:00:00+02:00', 950e9 / 2.5833],
  ['2026-09-19T00:00:00+02:00', 1045e9 / 2.564],
  ['2026-09-25T00:00:00+02:00', 1128e9 / 2.5716],
  ['2026-09-30T00:00:00+02:00', 1190e9 / 2.5875],
  ['2026-10-01T00:00:00+02:00', 1202e9 / 2.5814],
  ['2026-10-05T00:00:00+02:00', 1178e9 / 2.5501],
  ['2026-10-07T00:00:00+02:00', 1208e9 / 2.5288],
  ['2026-10-09T00:00:00+02:00', 1185e9 / 2.48],
  ['2026-10-11T00:00:00+02:00', 1208e9 / 2.474],
  ['2026-10-13T00:00:00+02:00', 1189e9 / 2.4609],
  ['2026-10-15T00:00:00+02:00', 1210e9 / 2.4538],
  ['2026-10-17T00:00:00+02:00', 1195e9 / 2.4643],
  ['2026-10-20T09:00:00+02:00', 1270e9 / 2.4612],
  ['2026-10-22T00:00:00+02:00', 1230e9 / 2.4682],
  ['2026-10-26T00:00:00+01:00', 1245e9 / 2.4895],
  ['2026-10-30T00:00:00+01:00', 1190e9 / 2.501],
  ['2026-11-02T00:00:00+01:00', 1150e9 / 2.5136],
  ['2026-11-05T00:00:00+01:00', 1180e9 / 2.5075],
  ['2026-11-09T00:00:00+01:00', 1110e9 / 2.5357],
  ['2026-11-12T00:00:00+01:00', 1150e9 / 2.538],
  ['2026-11-16T00:00:00+01:00', 1060e9 / 2.5761],
  ['2026-11-18T00:00:00+01:00', 1110e9 / 2.5816],
  ['2026-11-21T00:00:00+01:00', 1020e9 / 2.5981],
  ['2026-11-23T00:00:00+01:00', 1060e9 / 2.6043],
  ['2026-11-26T00:00:00+01:00', 980e9 / 2.5884],
  ['2026-11-28T00:00:00+01:00', 900e9 / 2.6118],
  ['2026-11-30T03:00:00+01:00', 850.9e9 / 2.6221],
  ['2026-12-01T00:00:00+01:00', 863e9 / 2.6402],
  ['2026-12-04T00:00:00+01:00', 862e9 / 2.6284],
  ['2026-12-06T00:00:00+01:00', 858e9 / 2.5826],
  ['2026-12-09T00:00:00+01:00', 860e9 / 2.5652],
  ['2026-12-12T00:00:00+01:00', 870e9 / 2.6072],
  ['2026-12-15T00:00:00+01:00', CURRENT_FACTOR]
].map(([date,value])=>({t:Date.parse(date),value}));
const START = Date.parse('2024-12-31T23:00:00Z'); // 1 January 2025, midnight in Zurich
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const RANGES = { '1w':7*DAY, '1m':30*DAY, '3m':90*DAY, '1y':365*DAY, hist:Infinity };
const RANGE_LABELS = { '1w':'1 week', '1m':'30 days', '3m':'90 days', '1y':'1 year', hist:'Since 1 Jan 2025' };
// The reference image identifies months, not exact announcement dates.
// Dates below use the first day of each month in Europe/Zurich.
const POLICY_RATES = [
  ['2024-11-01T00:00:00+01:00', 7.5],
  ['2025-02-01T00:00:00+01:00', 5.25],
  ['2025-03-01T00:00:00+01:00', 6],
  ['2025-08-01T00:00:00+02:00', 5],
  ['2025-09-01T00:00:00+02:00', 4.25],
  ['2026-03-01T00:00:00+01:00', 7],
  ['2026-06-01T00:00:00+02:00', 5],
  ['2026-11-01T00:00:00+01:00', 6],
  ['2026-12-01T00:00:00+01:00', 7.5]
].map(([date,rate])=>({t:Date.parse(date),rate}));
const FORMAT_PRICE = new Intl.NumberFormat('en-US', {minimumFractionDigits:4, maximumFractionDigits:6});
const FORMAT_EXACT = new Intl.NumberFormat('en-US', {maximumFractionDigits:0});
const DATE_TIME = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich', day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
const CLOCK = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const DAY_DATE = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich',day:'2-digit',month:'short'});
const MONTH_DATE = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Zurich',month:'short',year:'2-digit'});
const $ = id => document.getElementById(id);
let baseHistory = [], workerHistory = new Map(), lastQuote = null, chart = null, selectedRange = '1w', tooltipPoints=[];
const comparisons = {price:false,rate:false};
let scenarioEnabled=false, scenarioPoints=[];
const dirtyHours = new Set();
let lastArchiveComplete = false, inFlight = null;

function multiplierAt(timestamp) {
  if(timestamp>=CURRENT_FACTOR_START) return CURRENT_FACTOR;
  for(let i=1;i<FACTOR_ANCHORS.length;i++){
    const a=FACTOR_ANCHORS[i-1],b=FACTOR_ANCHORS[i];
    if(timestamp<b.t){
      const x=Math.max(0,(timestamp-a.t)/(b.t-a.t));
      // Blend a smooth curve with a steady slope to avoid a sudden mid-period surge.
      const ease=.75*x+.25*x*x*(3-2*x);
      return a.value+(b.value-a.value)*ease;
    }
  }
  return FACTOR_ANCHORS[FACTOR_ANCHORS.length-1].value;
}
function reserveValue(point) { return point.v * multiplierAt(point.t); }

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
  const updated = q?.basket?.version === 'ltn-basket-v3';
  const keys = ['BTC','NVDA','LUNR','ASML','OERL'];
  const u = updated ? Object.fromEntries(q.basket.items.map(i => [i.symbol,i.units]))
                    : {BTC:0.0000175,XAU:0.00006809,NVDA:0.006,LUNR:0.026,ASML:0.0003,OERL:0.06};
  if (updated && (q.basket.items.length !== keys.length || !keys.every(k => Number.isFinite(u[k]) && u[k] > 0))) return null;
  if (!p || !Number.isFinite(fx) || fx <= 0 || !(updated ? keys : [...keys,'XAU']).every(k => Number.isFinite(p[k]) && p[k] > 0)) return null;
  const groups = [
    {name:'LYNSAQ Basket', detail:'GRLA, LMX, SVSN, LPLA, ARCPET, ETKCAL, TUSS, KNI, PSFK', value:p.BTC * u.BTC, color:'#ffaf3b'},
    {name:'ST CMDTY Contracts', detail:'GOLD, SILVER, OIL, NGAS, PLD', value:updated ? 0 : p.XAU * u.XAU, color:'#e4c77b'},
    {name:'US-Basket', detail:'AAPL, GOOGL, MSFT, NVDA, AMZN, BRK.B, WMY, LLY, JPM, XOM, RHM', value:p.NVDA * u.NVDA + p.LUNR * u.LUNR, color:'#6da9ff'},
    {name:'EUR-Basket', detail:'ASML, SAP, SIE.DE, TTE, AIR.PA, NVO, TTE.DE', value:p.ASML * u.ASML, color:'#9e87ed'},
    {name:'CHF-Basklet', detail:'ROG, NOVN, NESN, ABBN, CB, UBSG, CFR, GLEN', value:p.OERL * u.OERL / fx, color:'#70cbb7'}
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
  const reserves = reserveValue({t:q.asOf,v:q.nav}), hero = heroMoney(reserves);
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
function sampleSeries(points, valueOf, maxPoints = 1800) {
  if (points.length < 2) return points.map(p=>({x:p.t,y:valueOf(p)}));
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
      for(let j=0;j<slice.length;j++){
        const p=slice[j];
        if(valueOf(p)<valueOf(lo))lo=p;
        if(valueOf(p)>valueOf(hi))hi=p;
      }
      const retained=[slice[0],lo,hi,slice[slice.length-1]].sort((a,b)=>a.t-b.t);
      for(const p of retained) if(!out.length||out[out.length-1].x!==p.t)out.push({x:p.t,y:valueOf(p)});
    }
  }
  return out;
}
function displayedSamples(points, maxPoints = 1800) { return sampleSeries(points,reserveValue,maxPoints); }
function policyRateAt(timestamp) {
  let rate=null;
  for(const item of POLICY_RATES){if(item.t>timestamp)break;rate=item.rate;}
  return rate;
}
function policyRateSeries(begin,end) {
  const initial=policyRateAt(begin), points=[];
  if(initial!==null)points.push({x:begin,y:initial});
  for(const item of POLICY_RATES) if(item.t>begin&&item.t<=end)points.push({x:item.t,y:item.rate});
  const last=policyRateAt(end);
  if(last!==null&&(!points.length||points[points.length-1].x!==end))points.push({x:end,y:last});
  return points;
}
function zurichMidnight(dateText) {
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if(!match)return NaN;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const noon=Date.UTC(year,month-1,day,12), test=new Date(noon);
  if(test.getUTCFullYear()!==year||test.getUTCMonth()!==month-1||test.getUTCDate()!==day)return NaN;
  const zone=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Zurich',timeZoneName:'shortOffset'}).formatToParts(noon).find(p=>p.type==='timeZoneName')?.value;
  const offset=/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(zone||'');
  if(!offset)return NaN;
  const minutes=(Number(offset[2])*60+Number(offset[3]||0))*(offset[1]==='+'?1:-1);
  return Date.UTC(year,month-1,day)-minutes*60_000;
}
function addSixMonths(timestamp) {
  const d=new Date(timestamp),m=d.getUTCMonth()+6,y=d.getUTCFullYear()+Math.floor(m/12),month=m%12;
  const day=Math.min(d.getUTCDate(),new Date(Date.UTC(y,month+1,0)).getUTCDate());
  return Date.UTC(y,month,day,d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds(),d.getUTCMilliseconds());
}
function buildScenario(q,now,settings) {
  if(!q||!Number.isFinite(q.nav)||q.nav<=0||!Number.isFinite(q.asOf)||q.asOf>now+60_000)return {error:'A current LTN/USD quote is required for the scenario.'};
  const end=addSixMonths(now),event=zurichMidnight(settings.date),sale=settings.saleB*1e9;
  if(!Number.isFinite(event)||event<=now||event>=end)return {error:'Choose a future intervention date within the next six months.'};
  if(!Number.isFinite(sale)||sale<0)return {error:'Enter a valid non-negative reserve sale.'};
  if(!Number.isFinite(settings.dayPct)||!Number.isFinite(settings.endPct)||settings.dayPct<=-100||settings.endPct<=-100)return {error:'Enter valid price assumptions above −100%.'};
  const initial=reserveValue({t:q.asOf,v:q.nav});
  if(sale>initial)return {error:`The assumed sale exceeds available reserves (${compactMoney(initial)}).`};
  const remaining=initial-sale, dayRatio=1+settings.dayPct/100, endRatio=1+settings.endPct/100, rate=policyRateAt(now);
  const points=[{t:now,reserve:initial,price:q.nav,rate},{t:event-1,reserve:initial,price:q.nav,rate},
    {t:event,reserve:remaining,price:q.nav,rate:0},{t:event+1,reserve:remaining*dayRatio,price:q.nav*dayRatio,rate:0}];
  for(let time=event+DAY;time<end;time+=DAY){
    const x=(time-event)/(end-event), ratio=dayRatio+(endRatio-dayRatio)*x;
    points.push({t:time,reserve:remaining*ratio,price:q.nav*ratio,rate:0});
  }
  points.push({t:end,reserve:remaining*endRatio,price:q.nav*endRatio,rate:0});
  return {points,initial,remaining,end,event,quoteAsOf:q.asOf};
}
function scenarioSettings() {
  const number=id=>{const value=$(id).value.trim();return value===''?NaN:Number(value);};
  return {date:$('scenarioDate').value,saleB:number('scenarioSale'),dayPct:number('scenarioDay'),endPct:number('scenarioEnd')};
}
function nearestObservation(points, timestamp) {
  let lo=0,hi=points.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].t<timestamp)lo=mid+1;else hi=mid;}
  const candidates=[points[lo-1],points[lo]].filter(Boolean);
  if(!candidates.length)return null;
  const nearest=candidates.reduce((a,b)=>Math.abs(a.t-timestamp)<=Math.abs(b.t-timestamp)?a:b);
  return Math.abs(nearest.t-timestamp)<=1.1*HOUR?nearest:null;
}
function nearestScenario(timestamp) {
  if(!scenarioEnabled||!scenarioPoints.length||timestamp<scenarioPoints[0].t)return null;
  let lo=0,hi=scenarioPoints.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(scenarioPoints[mid].t<timestamp)lo=mid+1;else hi=mid;}
  const candidates=[scenarioPoints[lo-1],scenarioPoints[lo]].filter(Boolean);
  return candidates.reduce((a,b)=>Math.abs(a.t-timestamp)<=Math.abs(b.t-timestamp)?a:b);
}
function tooltipLines(timestamp) {
  const projected=nearestScenario(timestamp);
  if(projected){
    const lines=[`Scenario reserves ${compactMoney(projected.reserve)}`];
    if(comparisons.price)lines.push(`Scenario LTN/USD $${FORMAT_PRICE.format(projected.price)}`);
    if(comparisons.rate&&projected.rate!==null)lines.push(`Scenario policy rate ${projected.rate.toFixed(2)}%`);
    return lines;
  }
  const point=nearestObservation(tooltipPoints,timestamp),lines=[];
  if(point){lines.push(`Reserves ${compactMoney(reserveValue(point))}`);if(comparisons.price)lines.push(`LTN/USD $${FORMAT_PRICE.format(point.v)}`);}
  const rate=policyRateAt(point?point.t:timestamp);
  if(comparisons.rate&&rate!==null)lines.push(`Policy rate ${rate.toFixed(2)}%`);
  return lines;
}
function tooltipTitle(timestamp) {
  const projected=nearestScenario(timestamp);
  if(projected)return `SCENARIO · ${DATE_TIME.format(projected.t)} ZURICH`;
  const point=nearestObservation(tooltipPoints,timestamp);
  return `${DATE_TIME.format(point?point.t:timestamp)} ZURICH`;
}
function formatTick(timestamp) {
  return !scenarioEnabled&&(selectedRange==='1w'||selectedRange==='1m')?DAY_DATE.format(timestamp):MONTH_DATE.format(timestamp);
}
function renderChart() {
  const all=timeline(), end=Date.now(), range=RANGES[selectedRange];
  const begin=Number.isFinite(range)?Math.max(START,end-range):START;
  const visible=all.filter(p=>p.t>=begin&&p.t<=end+60_000);
  tooltipPoints=visible;
  const projection=scenarioEnabled?buildScenario(lastQuote,end,scenarioSettings()):null;
  scenarioPoints=projection&&!projection.error?projection.points:[];
  const chartEnd=scenarioPoints.length?projection.end:end;
  if(scenarioEnabled){
    $('scenarioStatus').textContent=projection.error||`Quote as of ${DATE_TIME.format(projection.quoteAsOf)} Zurich · after sale ${compactMoney(projection.remaining)} · at 6M ${compactMoney(scenarioPoints[scenarioPoints.length-1].reserve)} · LTN/USD $${FORMAT_PRICE.format(scenarioPoints[scenarioPoints.length-1].price)}`;
  }
  const overlay=$('chartLoading');
  if (!visible.length) { overlay.hidden=false;overlay.textContent='No reserve history available for this period.'; return; }
  if (!window.Chart) {overlay.hidden=false;overlay.textContent='Chart is temporarily unavailable.';return;}
  overlay.hidden=true;
  const first=visible[0], last=visible[visible.length-1];
  const pct=(reserveValue(last)/reserveValue(first)-1)*100, change=$('periodChange');
  change.textContent=`${pct>=0?'+':''}${pct.toFixed(2)}%`;change.className=pct>=0?'up':'down';
  $('periodChangeLabel').textContent=RANGE_LABELS[selectedRange];
  $('windowLabel').textContent=scenarioPoints.length?`HISTORY ${DATE_TIME.format(first.t)} — ${DATE_TIME.format(last.t)} · SCENARIO TO ${DATE_TIME.format(chartEnd)} ZURICH`:`${DATE_TIME.format(first.t)} — ${DATE_TIME.format(last.t)}  ZURICH`;
  let low=Infinity, high=-Infinity; for (const point of visible) { const value=reserveValue(point); low=Math.min(low,value); high=Math.max(high,value); }
  for(const point of scenarioPoints){low=Math.min(low,point.reserve);high=Math.max(high,point.reserve);}
  const pad=Math.max((high-low)*.14,low*.0015,100_000_000);
  const data=displayedSamples(visible), priceData=sampleSeries(visible,p=>p.v), rateData=policyRateSeries(begin,end), canvas=$('reservesChart');
  const forecastReserves=scenarioPoints.map(p=>({x:p.t,y:p.reserve})),forecastPrice=scenarioPoints.map(p=>({x:p.t,y:p.price})),forecastRate=scenarioPoints.map(p=>({x:p.t,y:p.rate}));
  if(!chart){
    const ctx=canvas.getContext('2d');const gradient=ctx.createLinearGradient(0,0,0,340);
    gradient.addColorStop(0,'rgba(255,170,50,0.22)');gradient.addColorStop(1,'rgba(255,170,50,0)');
    chart=new Chart(ctx,{type:'line',data:{datasets:[
      {label:'Reserves',data,yAxisID:'y',borderColor:'#ffad37',backgroundColor:gradient,fill:true,borderWidth:2,pointRadius:0,pointHoverRadius:4,pointHoverBackgroundColor:'#ffb74d',tension:0,spanGaps:false},
      {label:'LTN/USD',data:priceData,yAxisID:'yPrice',borderColor:'#45cbe7',fill:false,borderWidth:2,pointRadius:0,pointHoverRadius:4,tension:0,spanGaps:false,hidden:!comparisons.price},
      {label:'Policy rate',data:rateData,yAxisID:'yRate',borderColor:'#e9d47b',fill:false,borderWidth:1.8,pointRadius:0,pointHoverRadius:4,stepped:'before',spanGaps:false,hidden:!comparisons.rate},
      {label:'Scenario reserves',data:forecastReserves,yAxisID:'y',borderColor:'#ffad37',borderDash:[6,5],fill:false,borderWidth:2,pointRadius:0,pointHoverRadius:4,spanGaps:false,hidden:!scenarioPoints.length},
      {label:'Scenario LTN/USD',data:forecastPrice,yAxisID:'yPrice',borderColor:'#45cbe7',borderDash:[6,5],fill:false,borderWidth:2,pointRadius:0,pointHoverRadius:4,spanGaps:false,hidden:!scenarioPoints.length||!comparisons.price},
      {label:'Scenario policy rate',data:forecastRate,yAxisID:'yRate',borderColor:'#e9d47b',borderDash:[6,5],fill:false,borderWidth:1.8,pointRadius:0,pointHoverRadius:4,stepped:'before',spanGaps:false,hidden:!scenarioPoints.length||!comparisons.rate}
    ]},options:{responsive:true,maintainAspectRatio:false,animation:false,parsing:false,normalized:false,interaction:{mode:'nearest',axis:'x',intersect:false},plugins:{legend:{display:false},tooltip:{displayColors:false,backgroundColor:'#20252c',borderColor:'#454c57',borderWidth:1,padding:11,titleColor:'#aeb8c4',bodyColor:'#fff',callbacks:{title:items=>items.length?tooltipTitle(items[0].parsed.x):'',label:()=>'',afterBody:items=>items.length?tooltipLines(items[0].parsed.x):[]}}},scales:{x:{type:'linear',min:begin,max:chartEnd,grid:{color:'rgba(255,255,255,.035)',drawTicks:false},ticks:{maxTicksLimit:6,maxRotation:0,autoSkip:true,color:'#89939e',font:{family:'-apple-system, BlinkMacSystemFont, sans-serif',size:11},padding:12,callback:value=>formatTick(Number(value))}},y:{position:'right',min:Math.max(0,low-pad),max:high+pad,grid:{color:'rgba(255,255,255,.055)',drawTicks:false},ticks:{maxTicksLimit:5,color:'#e6ad59',font:{family:'-apple-system, BlinkMacSystemFont, sans-serif',size:10},padding:6,callback(value){return compactMoney(Number(value),this.max-this.min<2e9?2:1)}}},yPrice:{position:'left',display:comparisons.price,grace:'8%',grid:{drawOnChartArea:false,drawTicks:false},ticks:{maxTicksLimit:4,color:'#45cbe7',font:{family:'-apple-system, BlinkMacSystemFont, sans-serif',size:10},padding:5,callback:value=>`$${Number(value).toFixed(2)}`}},yRate:{position:'left',display:comparisons.rate,suggestedMin:0,suggestedMax:8,grid:{drawOnChartArea:false,drawTicks:false},ticks:{maxTicksLimit:4,color:'#e9d47b',font:{family:'-apple-system, BlinkMacSystemFont, sans-serif',size:10},padding:5,callback:value=>`${Number(value)}%`}}}}});
  } else {
    chart.data.datasets[0].data=data;chart.data.datasets[1].data=priceData;chart.data.datasets[2].data=rateData;
    chart.data.datasets[1].hidden=!comparisons.price;chart.data.datasets[2].hidden=!comparisons.rate;
    chart.data.datasets[3].data=forecastReserves;chart.data.datasets[4].data=forecastPrice;chart.data.datasets[5].data=forecastRate;
    chart.data.datasets[3].hidden=!scenarioPoints.length;chart.data.datasets[4].hidden=!scenarioPoints.length||!comparisons.price;chart.data.datasets[5].hidden=!scenarioPoints.length||!comparisons.rate;
    chart.options.scales.yPrice.display=comparisons.price;chart.options.scales.yRate.display=comparisons.rate;
    chart.options.scales.x.min=begin;chart.options.scales.x.max=chartEnd;chart.options.scales.y.min=Math.max(0,low-pad);chart.options.scales.y.max=high+pad;chart.update('none');
  }
  const cutoff=Date.now()-range;
  $('historyStatus').textContent = scenarioPoints.length?'SCENARIO · 6M':(Number.isFinite(range)&&first.t>cutoff+2*HOUR) ? 'PARTIAL PERIOD' : (lastArchiveComplete?'HOURLY VIEW':'LOADING HISTORY');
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
  document.querySelectorAll('.compare-toggle').forEach(btn=>btn.addEventListener('click',()=>{
    const key=btn.dataset.compare;if(!(key in comparisons))return;
    comparisons[key]=!comparisons[key];btn.setAttribute('aria-pressed',String(comparisons[key]));renderChart();
  }));
  $('scenarioToggle').addEventListener('click',()=>{
    scenarioEnabled=!scenarioEnabled;$('scenarioToggle').setAttribute('aria-pressed',String(scenarioEnabled));$('scenarioPanel').hidden=!scenarioEnabled;
    if(scenarioEnabled){
      for(const key of ['price','rate']){comparisons[key]=true;document.querySelector(`[data-compare="${key}"]`).setAttribute('aria-pressed','true');}
      if(selectedRange==='1w'||selectedRange==='1m'){chooseRange('3m');return;}
    }
    renderChart();
  });
  for(const id of ['scenarioDate','scenarioSale','scenarioDay','scenarioEnd'])$(id).addEventListener('input',()=>{if(scenarioEnabled)renderChart();});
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
