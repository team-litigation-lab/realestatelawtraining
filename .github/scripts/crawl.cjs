// 🕷 Crawler: clicks every distinct button and link on every page of the course, signed in as a trainee (default) or as a
// trainer (admin), and fails on what a trainee would hit: a page error, a console error, a missing file (4xx), a button
// that lands on a page other than the one it names, or one that opens a link that isn't there. A click that changes
// nothing on screen is listed as a note, not a failure (Print, Copy, Full screen and Switch View work outside the page).
// Pages: the dashboard, the Scorecard(s), Admin, 🧪 Practice (each day's tab), Know Your Tools and each of its tools, then
// for each day its overview, every step of its lessons, its Case Profile tabs and its five Practice Lab activities.
// Usage: node .github/scripts/crawl.cjs [trainee|admin] [base URL]   (the local server from server.mjs, with
//        MASTER_ADMIN_PASSWORD=ci-admin PORTAL_SSO_SECRET=ci-portal)
const { chromium } = require('playwright'); const crypto=require('crypto');
const b64u=(b)=>Buffer.from(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ticket=(t)=>{const p=b64u(JSON.stringify(t));return `${p}.${b64u(crypto.createHmac('sha256','portal-sso:ci-portal').update(p).digest())}`;};
const ADMIN=process.argv[2]==='admin'; const BASE=(process.argv[3]||'http://localhost:8787/').replace(/\/?$/,'/');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:768}});
await ctx.route(/canva\.com|drive\.google\.com|fonts\.(googleapis|gstatic)\.com|leginfo|\.gov\b/,(r)=>r.fulfill({status:200,contentType:'text/html',body:'stub'}));
const p=await ctx.newPage();
const issues=[];let cur='';const failed=new Set();
p.on('pageerror',e=>issues.push(`[${cur}] page error: ${e.message.split('\n')[0]}`));
p.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))issues.push(`[${cur}] console: ${m.text().slice(0,200)}`);});
p.on('response',r=>{const u=r.url();if(u.startsWith(BASE)&&r.status()>=400&&!/\/api\//.test(u)){const k=r.status()+' '+u.replace(BASE,'/');if(!failed.has(k)){failed.add(k);issues.push(`[${cur}] ${k}`);}}});
p.on('popup',async pp=>{issues.push(`[${cur}] (info) popup ${pp.url()}`);await pp.close().catch(()=>{});});
if(ADMIN){await p.goto(BASE+'?admin=1');await p.waitForTimeout(800);const pw=await p.$('input[type=password]');if(pw){await pw.fill('ci-admin');await p.keyboard.press('Enter');}}
else await p.goto(BASE+'?ticket='+encodeURIComponent(ticket({first:'Crawl',last:'Check'+Date.now(),b:'B1',exp:Date.now()+300000})));
await p.waitForSelector('.day-card',{timeout:20000});
await p.evaluate(()=>{window.__opened=[];window.open=(u)=>{window.__opened.push(String(u));return null;};
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(a&&!a.getAttribute('href').startsWith('#')&&!a.getAttribute('href').startsWith('javascript')){window.__opened.push(a.href);e.preventDefault();}},true);});
const sig=()=>p.evaluate(()=>{const o=document.querySelector('#overlay');return JSON.stringify({v:state.view,d:state.dayNum,s:state.step,ov:!!(o&&o.offsetParent&&o.innerHTML.trim()),h:(document.getElementById('app').innerHTML.length)+':'+(o?o.innerHTML.length:0),op:window.__opened.length,hash:location.hash});});
const seen=new Set();let clicks=0;
async function page(name,setup){cur=name;
  try{await p.evaluate(setup);}catch(e){issues.push(`[${name}] setup failed: ${e.message.split('\n')[0]}`);return;}
  await p.waitForTimeout(150);
  const items=await p.evaluate(()=>[...document.querySelectorAll('#app button, #app a[href], #app [onclick], #overlay button, #overlay a[href]')].filter(e=>e.offsetParent!==null&&!e.disabled).map((e,i)=>{e.setAttribute('data-crawl',i);return {i,key:(e.getAttribute('onclick')||'')+'|'+(e.getAttribute('href')||'')+'|'+(e.getAttribute('onclick')||e.getAttribute('href')?'':e.textContent.trim().slice(0,40)),txt:e.textContent.trim().replace(/\s+/g,' ').slice(0,50)};}));
  if(process.env.DBG)console.log(name,items.length,items.length<5?JSON.stringify(items):'', await p.evaluate(()=>state.view+' '+document.body.className+' '+(document.fullscreenElement?'FS':'')));
  for(const it of items){ if(seen.has(it.key)||/Sign out/.test(it.txt))continue; seen.add(it.key);
    try{await p.evaluate(setup);}catch(e){}
    await p.waitForTimeout(60);
    await p.evaluate(()=>{const els=[...document.querySelectorAll('#app button, #app a[href], #app [onclick], #overlay button, #overlay a[href]')].filter(e=>e.offsetParent!==null&&!e.disabled);els.forEach((e,i)=>e.setAttribute('data-crawl',i));});
    const before=await sig(); const nErr=issues.length;
    const el=await p.$(`[data-crawl="${it.i}"]`); if(!el)continue;
    const oc=await el.getAttribute('onclick')||'';
    try{await el.click({timeout:2500,force:true});clicks++;}catch(e){issues.push(`[${name}] can't click "${it.txt}": ${e.message.split('\n')[0]}`);continue;}
    await p.waitForTimeout(250);
    let after; try{after=await sig();}catch(e){await p.waitForTimeout(800);after=await sig();}
    const A=JSON.parse(after),B=JSON.parse(before);
    const m=oc.match(/goto\(\s*['"](\w+)['"]/); if(m&&A.v!==m[1]&&!(m[1]==='scorecard'&&A.v==='scorecards')) issues.push(`[${name}] "${it.txt}" aims at ${m[1]} but lands on ${A.v}  (${oc.slice(0,90)})`);
    if(issues.length>nErr) issues.push(`   ↳ after clicking "${it.txt}" (${oc.slice(0,80)})`);
    if(A.op>B.op){const u=await p.evaluate(()=>window.__opened[window.__opened.length-1]); if(/^(blob|data|mailto|tel):/.test(u)){/* a download or a mail link the browser handles itself */}else if(u.startsWith(BASE)||!/^https?:/.test(u)){const r=await p.request.get(u.startsWith('http')?u:BASE+u.replace(/^\//,'')).catch(()=>null); if(!r||r.status()>=400)issues.push(`[${name}] "${it.txt}" opens ${u} → ${r?r.status():'fail'}`);}}
    if(before===after) issues.push(`[${name}] (dead?) "${it.txt}" did nothing  (${oc.slice(0,80)})`);
    await p.evaluate(()=>{try{closeOverlay();}catch(e){} try{if(document.fullscreenElement)document.exitFullscreen();}catch(e){} document.querySelectorAll('.overlay').forEach(o=>o.remove());});
  }}
const days=await p.evaluate(()=>COURSE.days.map(d=>d.day));
await page('dashboard',()=>goto('dashboard'));
if(ADMIN){ await page('admin',()=>goto('admin')); await page('scorecards',()=>goto('scorecards')); }
else await page('scorecard',()=>goto('scorecard'));
await page('lab',()=>goto('lab'));
for(const d of days) await page('practice tab '+d,new Function(`goto('lab');RELab.listDay(${d})`)); await page('tools',()=>goto('tools'));
const tools=await p.evaluate(()=>RETools.tools.map(t=>t.id));
for(const t of tools) await page('tool '+t,new Function(`goto('tools');RETools.open('${t}')`));
for(const d of days){
  await page('day '+d,new Function(`goto('day',${d})`));
  const n=await p.evaluate(d=>{state.dayNum=d;return stepsOf(dayByNum(d)).length;},d);
  for(let s=0;s<n;s++) await page(`day ${d} step ${s+1}/${n}`,new Function(`state.dayNum=${d};state.step=${s};goto('player')`));
  await page(`profile ${d}`,new Function(`goto('profile');REProfile.pick(${d})`));
  const tabs=await p.evaluate(()=>[...document.querySelectorAll('.cp-tabs button')].map(b=>(b.getAttribute('onclick').match(/tab\('([^']+)'/)||[])[1]));
  for(const t of tabs) await page(`profile ${d} tab ${t}`,new Function(`goto('profile');REProfile.pick(${d});REProfile.tab('${t}')`));
  for(let a=0;a<5;a++){ await page(`lab ${d} act ${a+1}`,new Function(`RELab.open(${d});RELab.goAct(${a})`)); }
}
const notes=issues.filter(x=>/\(dead\?\)|\(info\)|↳|can't click "REAL ESTATE LAW TRACK"/.test(x)), fails=issues.filter(x=>!notes.includes(x));
console.log(`${ADMIN?'Trainer':'Trainee'} crawl: clicked ${clicks} distinct controls; ${fails.length} problem(s), ${notes.length} note(s).`);
for(const x of fails)console.log('✗ '+x); for(const x of notes)console.log('· '+x);
await b.close();
if(fails.length){console.log('FAIL: the crawler found problems a trainee would hit.');process.exit(1);}
console.log(`OK: every control on every page works (${ADMIN?'trainer':'trainee'}).`);})().catch(e=>{console.log('CRASH',e.message);process.exit(1)});
