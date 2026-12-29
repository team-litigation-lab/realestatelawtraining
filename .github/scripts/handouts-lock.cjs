// 📄 The handout PDFs (the full decks) and the course material no page loads are not served to anyone with the URL,
// against .github/scripts/server.mjs started with MASTER_ADMIN_PASSWORD=ci-admin and PORTAL_SSO_SECRET=ci-portal
// (server.mjs does what Cloudflare does first: it serves nothing .assetsignore names, and a GET that wrangler.json's
// run_worker_first doesn't name is answered from the static files without worker.js):
//   • signed out (or with a made-up token), every /handouts/*.pdf and a file in each folder of LOCKED_DIRS gets no file
//     (401, 403 or 404), nor does a handout asked for by an encoded or doubled address (/%68andouts/…, //handouts/…), with a
//     query or by HEAD;
//   • a trainee from the Portal opens a 📄 Handouts step and reads the handout in the viewer: fetched with their session's
//     token, shown from a blob: URL with the PDF toolbar hidden (#toolbar=0&navpanes=0); no ↗ / download / "Full deck"
//     link shows for them, and Ctrl-click opens it in the viewer too, not as a bare link in a tab;
//   • a trainer still gets the file (⬇ in the viewer).
// Usage: node .github/scripts/handouts-lock.cjs http://localhost:8787/
const { chromium } = require('playwright');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// course material kept out of the published site (.assetsignore) because no page loads it
const LOCKED_DIRS = [];

const BASE = process.argv[2] || 'http://localhost:8787/';
const ROOT = process.cwd();
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ticket = (t) => { const p = b64u(JSON.stringify(t)); return `${p}.${b64u(crypto.createHmac('sha256', 'portal-sso:ci-portal').update(p).digest())}`; };
const url = (rel) => new URL(rel.split('/').map(encodeURIComponent).join('/'), BASE).href;
// a file of the folder's own (one the site would publish: not a script or a Markdown note, which .assetsignore keeps out anyway)
const filesIn = (dir) => fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((e) => e.isDirectory() ? filesIn(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const firstFile = (dir) => { const all = filesIn(dir); return all.find((f) => !/\.(py|pyc|md|whl)$/i.test(f)) || all[0] || null; };
const NO_FILE = [401, 403, 404];

(async () => {
  const pdfs = fs.readdirSync(path.join(ROOT, 'handouts')).filter((f) => /\.pdf$/i.test(f)).sort();
  assert.ok(pdfs.length, 'handouts/ has PDFs to check');
  const fail = [];

  // ---- signed out: no file
  const probe = async (rel, headers) => { const r = await fetch(url(rel), { headers, redirect: 'manual' }); const t = r.headers.get('content-type') || ''; await r.arrayBuffer(); return [r.status, t]; };
  for (const f of pdfs) {
    const [s, t] = await probe('handouts/' + f);
    if (!NO_FILE.includes(s) || /pdf/i.test(t)) fail.push(`signed out, /handouts/${f} answered ${s} ${t}`);
    const [s2] = await probe('handouts/' + f, { Authorization: 'Bearer t.someone.9999999999999.made-up' });
    if (!NO_FILE.includes(s2)) fail.push(`a made-up token got /handouts/${f}: ${s2}`);
  }
  // the same file by a roundabout address, with a query, or by HEAD: still no file (Cloudflare redirects an encoded or doubled
  // address to the plain one, which worker.js gates)
  {
    const origin = new URL(BASE).origin, f0 = pdfs[0];
    for (const rel of [`/%68andouts/${f0}`, `/handouts%2F${f0}`, `/handouts%2f${f0}`, `//handouts/${f0}`, `/handouts//${f0}`, `/handouts/./${f0}`, `/handouts/${f0}?`, `/handouts/${f0}?download=1`]) {
      const r = await fetch(origin + rel); const t = r.headers.get('content-type') || ''; await r.arrayBuffer();
      if (!NO_FILE.includes(r.status) || /pdf/i.test(t)) fail.push(`signed out, ${rel} answered ${r.status} ${t}`);
    }
    const h = await fetch(url('handouts/' + f0), { method: 'HEAD' });
    if (!NO_FILE.includes(h.status)) fail.push(`signed out, HEAD /handouts/${f0} answered ${h.status}`);
  }
  for (const d of LOCKED_DIRS) {
    const f = firstFile(path.join(ROOT, d));
    if (!f) { fail.push(`${d}/ has no file to check`); continue; }
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    const [s] = await probe(rel);
    if (!NO_FILE.includes(s)) fail.push(`signed out, /${rel} answered ${s} (${d}/ is still published)`);
    const [s2] = await probe(d + '/');
    if (!NO_FILE.includes(s2)) fail.push(`signed out, /${d}/ answered ${s2}`);
  }

  // ---- the browser: a trainee, then a trainer
  const HANDOUT = '/handouts/' + pdfs.map((f) => [f, fs.statSync(path.join(ROOT, 'handouts', f)).size]).sort((a, b) => a[1] - b[1])[0][0];
  const browser = await chromium.launch();
  const errors = [];
  const context = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.route(/canva\.com|drive\.google\.com|fonts\.(googleapis|gstatic)\.com|pages\.dev/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '' }));
    return ctx;
  };
  // A 📄 Handouts step on Day 1 (the course's own "files" module, rendered by index.html moduleBody), opened as the player opens a step.
  const openHandouts = (p) => p.evaluate((link) => {
    const d = dayByNum(1);
    if (!d.modules.some((m) => m.id === 'qa-handouts')) {
      const m = { id: 'qa-handouts', kind: 'files', title: 'Handouts', note: 'Read the full deck.', items: [{ title: 'Day handout', link }] };
      d.modules.push(m); if (window.ALL_MODULES) window.ALL_MODULES.push(Object.assign({ day: d.day }, m));
    }
    state.dayNum = 1;
    state.step = stepsOf(d).findIndex((s) => s.module && s.module.id === 'qa-handouts');
    goto('player');
  }, HANDOUT);
  const viewer = (p) => p.evaluate(() => {
    const f = document.querySelector('#lecture-viewer-body iframe'), l = document.getElementById('lecture-viewer-open-link');
    return { src: f ? f.getAttribute('src') : '', text: document.getElementById('lecture-viewer-body').textContent.trim(),
      link: l && getComputedStyle(l).display !== 'none' ? { href: l.getAttribute('href'), download: l.getAttribute('download') } : null };
  });
  const fullDeckLinks = (p) => p.evaluate(() => [...document.querySelectorAll('a')].filter((a) => a.offsetParent !== null || a.getClientRects().length)
    .filter((a) => a.hasAttribute('download') || /full deck/i.test(a.textContent) || (/\/handouts\//.test(a.getAttribute('href') || '') && !a.classList.contains('viewer-link')))
    .map((a) => a.outerHTML.slice(0, 120)));

  // A trainee from the Portal.
  const tctx = await context();
  const p = await tctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  const handoutAnswers = [];
  p.on('response', (r) => { if (new URL(r.url()).pathname === HANDOUT) handoutAnswers.push(r.status()); });
  await p.goto(BASE + '?ticket=' + encodeURIComponent(ticket({ first: 'Grace', last: 'Hopper', b: 'B200926', exp: Date.now() + 5 * 60 * 1000 })));
  await p.waitForSelector('.day-card');
  // the page's own request with no token (a cookie would do it) is refused; with the session's token it is the PDF
  const [bare, withTok] = await p.evaluate(async (u) => {
    const a = await fetch(u); const b = await fetch(u, { headers: { Authorization: 'Bearer ' + state.authToken } });
    return [a.status, [b.status, b.headers.get('content-type') || '']];
  }, HANDOUT);
  if (!NO_FILE.includes(bare)) fail.push(`a trainee's page asking for ${HANDOUT} with no token got ${bare}`);
  if (withTok[0] !== 200 || !/pdf/i.test(withTok[1])) fail.push(`a trainee's token didn't get ${HANDOUT}: ${withTok.join(' ')}`);

  await openHandouts(p);
  await p.waitForSelector('.ho-card');
  await p.click('.ho-card');
  await p.waitForFunction(() => { const f = document.querySelector('#lecture-viewer-body iframe'); return f || /couldn't|Sign in|closed/.test(document.getElementById('lecture-viewer-body').textContent); }, null, { timeout: 30000 });
  let v = await viewer(p);
  if (!/^blob:/.test(v.src)) fail.push(`the trainee's handout isn't shown from a blob: URL (src "${v.src}"${v.text ? ', "' + v.text + '"' : ''})`);
  if (!/#toolbar=0&navpanes=0$/.test(v.src)) fail.push(`the trainee's handout shows the PDF toolbar (src "${v.src}")`);
  if (v.link) fail.push(`the trainee gets a link to the handout in the viewer: ${JSON.stringify(v.link)}`);
  if (!handoutAnswers.includes(200)) fail.push(`the viewer's request for ${HANDOUT} answered ${handoutAnswers.join(', ') || 'nothing'}`);
  const tl = await fullDeckLinks(p);
  if (tl.length) fail.push('a trainee sees a direct / download / "Full deck" link: ' + tl.join(' | '));
  // Ctrl-click: still the viewer, never a tab with the bare file
  await p.evaluate(() => window.lvClose && lvClose());
  const tabs = tctx.pages().length;
  await p.click('.ho-card', { modifiers: ['Control'] });
  await p.waitForFunction(() => !!document.querySelector('#lecture-viewer-body iframe'), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(300);
  if (tctx.pages().length !== tabs) fail.push('Ctrl-click on a handout opened it in a new tab');
  if (!/^blob:/.test((await viewer(p)).src)) fail.push('Ctrl-click on a handout didn\'t open it in the viewer');
  await p.evaluate(() => window.lvClose && lvClose());
  await tctx.close();

  // A trainer (the admin password): the handout opens and ⬇ saves it.
  const actx = await context();
  const a = await actx.newPage();
  a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(BASE);
  await a.waitForSelector('#gate-apass');
  await a.fill('#gate-apass', 'ci-admin');
  await a.click('#gate-box .go');
  await a.waitForSelector('.day-card');
  await openHandouts(a);
  await a.waitForSelector('.ho-card');
  await a.click('.ho-card');
  await a.waitForFunction(() => !!document.querySelector('#lecture-viewer-body iframe'), null, { timeout: 30000 }).catch(() => {});
  v = await viewer(a);
  if (!/^blob:/.test(v.src)) fail.push(`the trainer's handout doesn't open (src "${v.src}", "${v.text}")`);
  if (!v.link || !/^blob:/.test(v.link.href || '') || !v.link.download) fail.push(`the trainer has no ⬇ for the handout: ${JSON.stringify(v.link)}`);
  await actx.close();
  await browser.close();

  if (errors.length) fail.push('page errors: ' + errors.join(' | '));
  if (fail.length) { console.error('❌ handouts-lock:\n  ' + fail.join('\n  ')); process.exit(1); }
  console.log(`✅ handouts-lock: signed out, ${pdfs.length} handout PDF(s)${LOCKED_DIRS.length ? ' and ' + LOCKED_DIRS.map((d) => d + '/').join(', ') : ''} get no file; a trainee reads ${HANDOUT} in the Handouts step from a blob: URL with the toolbar hidden and no link to the file; a trainer can download it`);
})().catch((e) => { console.error('❌', e.stack || e.message); process.exit(1); });
