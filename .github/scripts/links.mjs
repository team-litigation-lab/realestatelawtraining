// 🕷 Link crawler: every outside address in the course (index.html, js/, data/, content/) is opened, and an address that
// is gone fails: 404 or 410, or a site that no longer exists. A site that turns automated visitors away (401, 403, 429,
// 999; California's leginfo does) or doesn't answer in time is listed as "check by hand", not a failure: a person's
// browser opens it. Prefixes the pages complete at run time (a Drive or Canva address ending in /d/ or /design/) are skipped.
// Usage: node .github/scripts/links.mjs   (run from the repository root; needs the internet)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const files = ['index.html', ...walk('js'), ...walk('data'), ...walk('content')].filter((f) => /\.(html|js|json)$/.test(f));
const found = new Map();
for (const f of files) for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/https?:\/\/[^\s"'`<>)\\]+/g)) {
  const u = m[0].replace(/[.,;:]+$/, '');
  if (/\$\{|…/.test(u) || /\/(d|design|file\/d|folders)\/?$/.test(u) || /^https?:\/\/(fonts\.(googleapis|gstatic)\.com|www\.w3\.org)/.test(u) || /localhost|example\.(com|org)/.test(u)) continue;
  if (!found.has(u)) found.set(u, f);
}
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 (LSH course link check)';
async function probe(u) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(u, { redirect: 'follow', headers: { 'User-Agent': UA, Accept: 'text/html,*/*' }, signal: AbortSignal.timeout(25000) });
      r.body && r.body.cancel().catch(() => {});
      return { status: r.status };
    } catch (e) {
      const code = (e.cause && e.cause.code) || e.name;
      if (attempt === 1 || code === 'ENOTFOUND') return { error: code };
    }
  }
}
const urls = [...found.keys()], out = { ok: [], hand: [], gone: [] };
for (let i = 0; i < urls.length; i += 8) {
  await Promise.all(urls.slice(i, i + 8).map(async (u) => {
    const r = await probe(u), where = found.get(u);
    if (r.status && r.status < 400) out.ok.push(u);
    else if (r.status === 404 || r.status === 410 || r.error === 'ENOTFOUND') out.gone.push(`${u} → ${r.status || 'no such site'}  (${where})`);
    else out.hand.push(`${u} → ${r.status || r.error}  (${where})`);
  }));
}
console.log(`Link crawl: ${urls.length} outside addresses; ${out.ok.length} open, ${out.hand.length} to check by hand, ${out.gone.length} gone.`);
for (const x of out.gone.sort()) console.log('✗ ' + x);
for (const x of out.hand.sort()) console.log('· ' + x);
if (out.gone.length) { console.log('FAIL: some outside links are gone.'); process.exit(1); }
console.log('OK: no outside link is gone.');
