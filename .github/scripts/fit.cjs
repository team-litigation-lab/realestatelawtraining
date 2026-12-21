// Every step fits on one screen and fills it, as in the CM course (the stage takes the window's width and height): at 1366×768, 1920×1080 and 1280×720, each day's Objectives page
// ends with its Start bar inside the window, and every step of the day (the Training Agenda, each module, Day complete)
// ends with its Previous / Next bar inside the window. The deck and video frames are stubbed.
// The 🛠 Practice Lab page and each day's tool fit too: no page scroll, and no window's text overflows.
// Usage: node .github/scripts/fit.cjs http://localhost:8787/   (server.mjs with PORTAL_SSO_SECRET=ci-portal)
const { chromium } = require('playwright');
const crypto = require('node:crypto');

const BASE = process.argv[2] || 'http://localhost:8787/';
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ticket = (t) => { const p = b64u(JSON.stringify(t)); return `${p}.${b64u(crypto.createHmac('sha256', 'portal-sso:ci-portal').update(p).digest())}`; };
const bottom = (p, sel) => p.evaluate((s) => document.querySelector(s).getBoundingClientRect().bottom, sel);

(async () => {
  const browser = await chromium.launch();
  const fail = [];
  for (const vp of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
    const p = await browser.newPage({ viewport: vp });
    await p.route(/canva\.com|drive\.google\.com|fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'stub' }));
    await p.goto(BASE + '?ticket=' + encodeURIComponent(ticket({ first: 'Fit', last: 'Check' + vp.width, b: 'B100926', exp: Date.now() + 300000 })));
    await p.waitForSelector('.day-card');
    // 🏛 the dashboard on one screen: no page scroll, and every card of the 4 × 2 grid shows all of itself
    { const [v, cut] = await p.evaluate(() => [document.documentElement.scrollHeight - innerHeight, [...document.querySelectorAll('.acad-card')].filter((c) => c.scrollHeight > c.clientHeight + 2 || [...c.querySelectorAll('.module-start-btn,.atlas-open')].some((b) => b.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom + 1)).length]);
      if (v > 1) fail.push(`${vp.width}×${vp.height} Dashboard: the page scrolls ${v}px`);
      if (cut) fail.push(`${vp.width}×${vp.height} Dashboard: ${cut} card(s) cut off`); }
    for (const n of await p.$$eval('.day-card', (els) => els.map((e) => e.id.replace('day-', '')))) {
      await p.click(`#day-${n} .module-start-btn`);
      await p.waitForSelector('.obj-list');
      if ((await bottom(p, '.stage-bar')) > vp.height) fail.push(`${vp.width}×${vp.height} Day ${n} Objectives: the Start bar is below the window`);
      await p.click('.stage-bar .btn-primary');
      await p.waitForSelector('.stage');
      const total = Number((await p.textContent('.step-count')).match(/of (\d+)/)[1]);
      for (let i = 1; i <= total; i++) {
        if ((await bottom(p, '.player-bar')) > vp.height) fail.push(`${vp.width}×${vp.height} Day ${n} step ${i}: the Previous / Next bar is below the window`);
        const fillW = await p.evaluate(() => document.querySelector('.stage').getBoundingClientRect().width / window.innerWidth);
        const gap = vp.height - (await bottom(p, '.player-bar'));
        if (fillW < 0.7) fail.push(`${vp.width}×${vp.height} Day ${n} step ${i}: the stage is only ${Math.round(fillW * 100)}% of the window's width`);
        if (gap > 70) fail.push(`${vp.width}×${vp.height} Day ${n} step ${i}: ${Math.round(gap)}px left empty under the player (it should fill the window)`);
        if (i < total) await p.click('.next-btn');
      }
      await p.click('.nav button:has-text("Dashboard")');
      await p.waitForSelector('.day-card');
    }
    // 🛠 the Practice Lab page and every day's tool: one screen, the page never scrolls, and every window's text fits
    // (each activity's assignment, emails, documents, its first task, and that task's review once submitted)
    const noScroll = (what) => p.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth,
      [...document.querySelectorAll('.rl-fit,.cp-fit,.kt-page,.kt-rules,.lsc-mine > .lsc-card')].filter((e) => e.scrollHeight > e.clientHeight + 2).length]).then(([v, h, f]) => {
      const t = `${vp.width}×${vp.height} ${what}`;
      if (v > 1) fail.push(`${t}: the page scrolls ${v}px`);
      if (h > 1) fail.push(`${t}: the page scrolls sideways`);
      if (f) fail.push(`${t}: ${f} window(s) overflow`);
    });
    // 🧰 every tool, and 📁 every dossier tab: one screen
    for (const id of ['file', 'recorder', 'assessor', 'tax', 'code', 'esign', 'firpta']) {
      await p.evaluate((t) => { RETools.open(t); if (t === 'recorder' || t === 'assessor' || t === 'tax') RETools.search('4410-022-015'); if (t === 'recorder') RETools.doc('4410-022-015', 0); }, id);
      await p.waitForSelector('.kt-wrap'); await noScroll(`tool ${id}`);
    }
    await p.evaluate(() => goto('scorecard')); await p.waitForSelector('.lsc-mine'); await p.waitForTimeout(600); await noScroll('My Scorecard');
    await p.evaluate(() => goto('profile')); await p.waitForSelector('.cp-wrap');
    for (let d = 0; d < 5; d++) { await p.click(`.cp-files button >> nth=${d}`); for (let t = 0; t < 12; t++) { await p.click(`.cp-tabs button >> nth=${t}`); await noScroll(`Case Profile day ${d + 1} tab ${t + 1}`); } }
    await p.click('.nav > button:has-text("Practice")'); await p.waitForSelector('.px-tab');
    for (let t = 0; t < await p.locator('.px-tab').count(); t++) { await p.locator('.px-tab').nth(t).click(); await noScroll(`Practice page, day tab ${t + 1}`); }
    for (const n of await p.$$eval('.px-tab', (els) => els.map((e) => e.id.replace('lab-', '')))) {
      await p.evaluate((d) => RELab.open(Number(d), 0), n); await p.waitForSelector('.rl-tool');
      for (let act = 0; act < 5; act++) {
        await p.click(`.rl-pill >> nth=${act}`);
        for (let tab = 0; tab < await p.locator('.rl-tab').count(); tab++) { await p.locator('.rl-tab').nth(tab).click(); await noScroll(`Day ${n} lab activity ${act + 1} tab ${tab + 1}`); }
        if (await p.locator('.rl-opt').count()) await p.locator('.rl-opt').first().click();
        await p.click('.rl-actions button:has-text("Submit")'); await p.waitForSelector('.rl-fb');
        await noScroll(`Day ${n} lab activity ${act + 1} reviewed task`);
      }
    }
    await p.close();
  }
  await browser.close();
  if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
  console.log('OK: every step fits on one screen.');
})().catch((e) => { console.error(e); process.exit(1); });
