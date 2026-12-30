// 🔒 The presenter's speaker notes are for the trainer only, and (where the course has canva/) the redesigned Canva source
// pages open only with the import key, against .github/scripts/server.mjs started with MASTER_ADMIN_PASSWORD=ci-admin,
// PORTAL_SSO_SECRET=ci-portal and CANVA_IMPORT_KEY=ci-canva (server.mjs does what Cloudflare does first: it serves nothing
// .assetsignore names, and a GET that wrangler.json's run_worker_first doesn't name is answered from the static files):
//   • signed out, with a made-up token, or as a trainee from the Portal: no decks/<deck>/notes.json, no decks/deck-notes.mjs,
//     and /api/deck-notes refuses (401 / 403); js/cs-decks.js as served (and window.CS_DECKS in a trainee's page) holds
//     none of the notes: every note in decks/*/notes.json is looked for;
//   • a trainee who opens 🖥 Presenter view on a deck sees the slide and no notes;
//   • a trainer (the admin password) gets a deck's notes from /api/deck-notes and reads the slide's own note in Presenter view;
//   • canva/ (if there is one): 404 with no key, a wrong key or a trainee's token; the page with ?k=<CANVA_IMPORT_KEY> or an
//     admin's token; the images its pages load by address (decks/canva/brand, decks/canva/img) are still served;
//   • no page errors.
// Usage: node .github/scripts/notes-lock.cjs http://localhost:8787/
const { chromium } = require('playwright');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.argv[2] || 'http://localhost:8787/';
const ROOT = process.cwd();
const CANVA_KEY = process.env.CANVA_IMPORT_KEY || 'ci-canva';
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ticket = (t) => { const p = b64u(JSON.stringify(t)); return `${p}.${b64u(crypto.createHmac('sha256', 'portal-sso:ci-portal').update(p).digest())}`; };
const NO_FILE = [401, 403, 404];

// every deck's speaker notes, as written in the repo
const DECKS = fs.readdirSync(path.join(ROOT, 'decks'), { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(ROOT, 'decks', e.name, 'notes.json'))).map((e) => e.name).sort();
const NOTES = Object.fromEntries(DECKS.map((d) => [d, JSON.parse(fs.readFileSync(path.join(ROOT, 'decks', d, 'notes.json'), 'utf8'))]));
// what a trainee is shown by design: the deck's Slide text (text.json) and everything js/cs-decks.js holds for the deck, the
// key takeaway under each slide included (its "key", the note's first sentence) and a corrected slide's ✎ Updated note. A
// note is looked for by its first 60 characters that aren't also shown (a note that opens with its key takeaway would
// otherwise match it); a note that is all shown text is skipped
const flat = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : []);
const PUBLIC = (() => { const w = {}; require('node:vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'cs-decks.js'), 'utf8'), { window: w }); return w.CS_DECKS || {}; })();
// (only the fields a slide shows: were the notes put back in js/cs-decks.js they would not count as shown, and are caught)
const SHOWN = (sl) => flat([sl.title, sl.section, sl.text, sl.from, sl.key, sl.update]);
const VISIBLE = Object.fromEntries(DECKS.map((d) => { const f = path.join(ROOT, 'decks', d, 'text.json'); return [d, (fs.existsSync(f) ? flat(JSON.parse(fs.readFileSync(f, 'utf8'))) : []).concat(((PUBLIC[d] || {}).slides || []).flatMap(SHOWN)).join('\n')]; }));
const probe = (d, n) => { const t = String(n).trim(); if (t.length < 30) return null; for (let i = 0; i + 30 <= t.length; i += 10) { const s = t.slice(i, i + 60); if (!VISIBLE[d].includes(s)) return s; } return null; };
const PROBES = Object.fromEntries(DECKS.map((d) => [d, NOTES[d].map((n) => { const s = probe(d, n); return s ? [s, JSON.stringify(s).slice(1, -1)] : []; })]));
// a note is "in" a text when its probe is, as written or JSON-escaped
const leaked = (text) => { const out = []; for (const d of DECKS) PROBES[d].forEach((ps, i) => { if (ps.some((p) => text.includes(p))) out.push(`${d} #${i + 1}`); }); return out; };

(async () => {
  const fail = [];
  if (!DECKS.length) { console.error('❌ notes-lock: no decks/<deck>/notes.json to check'); process.exit(1); }
  // most notes are more than their key takeaway: if hardly any has a probe left, the check would be testing nothing
  { const all = DECKS.flatMap((d) => NOTES[d].filter((n) => String(n).trim().length >= 30)), probed = DECKS.flatMap((d) => PROBES[d].filter((p) => p.length));
    if (probed.length < all.length / 2) fail.push(`only ${probed.length} of ${all.length} speaker notes have text that isn't also shown to trainees`); }
  for (const [d, dk] of Object.entries(PUBLIC)) for (const sl of dk.slides || []) if ('notes' in sl || 'note' in sl) { fail.push(`js/cs-decks.js: ${d} slide ${sl.n} carries its speaker notes`); break; }
  const get = async (rel, headers) => { const r = await fetch(new URL(rel, BASE), { headers, redirect: 'manual' }); const body = await r.text(); return { s: r.status, t: r.headers.get('content-type') || '', body }; };
  const fake = { Authorization: 'Bearer a.admin.9999999999999.made-up' };

  // ---- signed out / a made-up token
  for (const d of DECKS) {
    for (const h of [undefined, fake]) {
      const f = await get(`decks/${d}/notes.json`, h);
      if (!NO_FILE.includes(f.s) || leaked(f.body).length) fail.push(`${h ? 'a made-up token' : 'signed out'}: /decks/${d}/notes.json answered ${f.s}`);
      const a = await get(`api/deck-notes?deck=${encodeURIComponent(d)}`, h);
      if (![401, 403].includes(a.s) || leaked(a.body).length) fail.push(`${h ? 'a made-up token' : 'signed out'}: /api/deck-notes?deck=${d} answered ${a.s}`);
    }
  }
  const mjs = await get('decks/deck-notes.mjs');
  if (!NO_FILE.includes(mjs.s)) fail.push(`signed out: /decks/deck-notes.mjs answered ${mjs.s}`);
  const pub = await get('js/cs-decks.js');
  if (pub.s !== 200) fail.push(`/js/cs-decks.js answered ${pub.s}`);
  const inPub = leaked(pub.body);
  if (inPub.length) fail.push(`js/cs-decks.js (every trainee downloads it) holds ${inPub.length} speaker note(s): ${inPub.slice(0, 5).join(', ')}…`);
  if (/"notes"\s*:/.test(pub.body)) fail.push('js/cs-decks.js still has a "notes" field on its slides');

  // ---- canva/ (the redesigned decks with their speaker notes, for Canva's Import design from URL)
  const hasCanva = fs.existsSync(path.join(ROOT, 'canva'));
  let canvaPage = '';
  if (hasCanva) {
    canvaPage = fs.readdirSync(path.join(ROOT, 'canva')).filter((f) => /\.html$/.test(f)).sort()[0];
    const rel = `canva/${canvaPage}`;
    for (const [what, q, h] of [['no key', '', undefined], ['a wrong key', '?k=wrong-key', undefined], ['an empty key', '?k=', undefined], ['a made-up admin token', '', fake]]) {
      const r = await get(rel + q, h);
      if (r.s !== 404) fail.push(`/${rel} with ${what} answered ${r.s} (should be 404)`);
    }
    const ok = await get(`${rel}?k=${encodeURIComponent(CANVA_KEY)}`);
    if (ok.s !== 200 || !/html/i.test(ok.t) || !/<html|<!doctype/i.test(ok.body)) fail.push(`/${rel} with the right key answered ${ok.s} ${ok.t}`);
    // the images the pages load by their absolute address while Canva imports them
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const dir of ['brand', 'img']) {
      const m = new RegExp(`https?://[^"'\\s)]+(/decks/canva/${dir}/[^"'\\s)]+)`).exec(html) || new RegExp(`"(/decks/canva/${dir}/[^"]+)"`).exec(html);
      if (!m) continue;
      const r = await fetch(new URL(m[1].replace(/^\//, ''), BASE)); await r.arrayBuffer();
      if (r.status !== 200) fail.push(`${m[1]} (loaded by the canva pages during import) answered ${r.status}`);
    }
  }

  // ---- the browser: a trainee, then a trainer
  const browser = await chromium.launch();
  const errors = [];
  const context = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.route(/canva\.com|drive\.google\.com|fonts\.(googleapis|gstatic)\.com|pages\.dev/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '' }));
    return ctx;
  };
  // Opens the first lesson deck step in the player (as the Dashboard does) and 🖥 Presenter view; returns the window and the slide's image.
  const presenter = async (p) => {
    const img = await p.evaluate(() => {
      for (let n = 0; n <= 20; n++) {
        const d = dayByNum(n); if (!d) continue;
        const steps = stepsOf(d), i = steps.findIndex((s) => s.type === 'module' && s.module.kind === 'slides' && deckOf(s.module));
        if (i < 0) continue;
        state.dayNum = n; state.step = i; goto('player');
        const m = steps[i].module; return deckOf(m).slides[slideAt(m)].img;
      }
      return '';
    });
    if (!img) return {};
    await p.waitForSelector('.pb-pres');
    const [pv] = await Promise.all([p.context().waitForEvent('page'), p.click('.pb-pres')]);
    pv.on('pageerror', (e) => errors.push('presenter: ' + e.message));
    await pv.waitForSelector('#pv-side .notes');
    return { pv, img };
  };
  const noteOf = (img) => { const m = /^\/decks\/([a-z0-9-]+)\/(\d+)\.webp$/.exec(img || ''); return m && NOTES[m[1]] ? NOTES[m[1]][+m[2] - 1] : ''; };

  // A trainee from the Portal.
  const tctx = await context();
  const t = await tctx.newPage();
  t.on('pageerror', (e) => errors.push(e.message));
  await t.goto(BASE + '?ticket=' + encodeURIComponent(ticket({ first: 'Grace', last: 'Hopper', b: 'B200926', exp: Date.now() + 5 * 60 * 1000 })));
  await t.waitForSelector('.day-card');
  const tv = await t.evaluate(async ({ decks, canva }) => {
    const h = { Authorization: 'Bearer ' + state.authToken }, out = { api: [], file: [], canva: 0 };
    for (const d of decks) {
      const a = await fetch('/api/deck-notes?deck=' + encodeURIComponent(d), { headers: h }); out.api.push([d, a.status, await a.text()]);
      const f = await fetch(`/decks/${d}/notes.json`, { headers: h }); out.file.push([d, f.status, await f.text()]);
    }
    if (canva) out.canva = (await fetch('/canva/' + canva, { headers: h })).status;
    out.decks = JSON.stringify(window.CS_DECKS || {});
    out.isAdmin = !!state.isAdmin;
    return out;
  }, { decks: DECKS, canva: canvaPage });
  if (tv.isAdmin) fail.push('the Portal trainee was signed in as a trainer');
  for (const [d, s, body] of tv.api) if (s !== 403 || leaked(body).length) fail.push(`a trainee's token got /api/deck-notes?deck=${d}: ${s}`);
  for (const [d, s, body] of tv.file) if (!NO_FILE.includes(s) || leaked(body).length) fail.push(`a trainee's token got /decks/${d}/notes.json: ${s}`);
  const inPage = leaked(tv.decks);
  if (inPage.length) fail.push(`window.CS_DECKS in a trainee's page holds ${inPage.length} speaker note(s)`);
  if (hasCanva && tv.canva !== 404) fail.push(`a trainee's token got /canva/${canvaPage}: ${tv.canva}`);
  {
    const { pv, img } = await presenter(t);
    if (!pv) fail.push('no lesson deck step to open Presenter view on');
    else {
      await pv.waitForTimeout(800);
      const side = await pv.textContent('#pv-side');
      if (leaked(side).length) fail.push(`a trainee's Presenter view shows the speaker's notes (${img})`);
      if (!/trainer only/i.test(side)) fail.push(`a trainee's Presenter view doesn't say the notes are the trainer's: "${side.slice(0, 160)}"`);
      if (await pv.locator('.slide img').count() !== 1) fail.push('a trainee\'s Presenter view lost the slide');
    }
  }
  await tctx.close();

  // A trainer (the admin password).
  const actx = await context();
  const a = await actx.newPage();
  a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(BASE);
  await a.waitForSelector('#gate-apass');
  await a.fill('#gate-apass', 'ci-admin');
  await a.click('#gate-box .go');
  await a.waitForSelector('.day-card');
  const av = await a.evaluate(async ({ deck, canva }) => {
    const h = { Authorization: 'Bearer ' + state.adminToken };
    const r = await fetch('/api/deck-notes?deck=' + encodeURIComponent(deck), { headers: h });
    const out = { s: r.status, j: r.ok ? await r.json() : null, canva: 0 };
    if (canva) out.canva = (await fetch('/canva/' + canva, { headers: h })).status;
    return out;
  }, { deck: DECKS[0], canva: canvaPage });
  if (av.s !== 200 || !av.j || JSON.stringify(av.j.notes) !== JSON.stringify(NOTES[DECKS[0]])) fail.push(`a trainer's token didn't get ${DECKS[0]}'s notes from /api/deck-notes: ${av.s}`);
  if (hasCanva && av.canva !== 200) fail.push(`an admin's token didn't get /canva/${canvaPage}: ${av.canva}`);
  {
    const { pv, img } = await presenter(a);
    const want = noteOf(img);
    if (!pv) fail.push('no lesson deck step to open Presenter view on (trainer)');
    else if (!want) fail.push(`no note in the repo for the trainer's slide ${img}`);
    else {
      const got = await pv.waitForFunction((w) => (document.querySelector('#pv-side .notes') || {}).textContent.includes(w), want.trim().slice(0, 60), { timeout: 15000 }).then(() => true, () => false);
      if (!got) fail.push(`a trainer's Presenter view doesn't show the slide's speaker notes (${img}): "${(await pv.textContent('#pv-side')).slice(0, 160)}"`);
    }
  }
  await actx.close();
  await browser.close();

  if (errors.length) fail.push('page errors: ' + errors.join(' | '));
  if (fail.length) { console.error('❌ notes-lock:\n  ' + fail.join('\n  ')); process.exit(1); }
  console.log(`✅ notes-lock: the speaker notes of ${DECKS.length} deck(s) (${DECKS.join(', ')}) reach no one signed out and no trainee (not in js/cs-decks.js, notes.json or /api/deck-notes; not in a trainee's Presenter view); a trainer reads them in Presenter view${hasCanva ? `; canva/ answers 404 without the import key and serves /canva/${canvaPage} with it or to an admin` : ''}`);
})().catch((e) => { console.error('❌', e.stack || e.message); process.exit(1); });
