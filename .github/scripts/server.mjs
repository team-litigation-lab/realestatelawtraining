// Local stand-in for Cloudflare: serves the site through worker.js with an
// in-memory KV store, so the smoke test runs without an account.
// Usage: node .github/scripts/server.mjs [port]   (run from the repository root)
// MASTER_ADMIN_PASSWORD and PORTAL_SSO_SECRET are passed through from the shell when set (secure mode, single sign-on).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const worker = (await import(pathToFileURL(path.join(ROOT, 'worker.js')).href)).default;
const store = new Map();
const KV = {
    get: async (k) => (store.has(k) ? store.get(k) : null),
    put: async (k, v) => { store.set(k, String(v)); },
    delete: async (k) => { store.delete(k); },
    list: async ({ prefix = '' } = {}) => ({ keys: [...store.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true })
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.pdf': 'application/pdf', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
// What Cloudflare does before worker.js runs (wrangler.json "assets"), so a check sees what the live site serves: a file
// .assetsignore names (gitignore syntax) is never uploaded, so it is served to nobody; a GET that run_worker_first doesn't
// name is answered from the static files when one is there, and reaches worker.js only when none is.
const globRe = (g, star) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, star).replace(/\?/g, '[^/]').replace(/\u0000/g, '.*') + '$');
const IGNORE = (fs.existsSync(path.join(ROOT, '.assetsignore')) ? fs.readFileSync(path.join(ROOT, '.assetsignore'), 'utf8') : '').split(/\r?\n/)
    .map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('!'))
    .map((l) => { const p = l.replace(/^\/|\/$/g, ''); return { dirOnly: l.endsWith('/'), slash: p.includes('/'), re: globRe(p, '[^/]*') }; });
function assetIgnored(rel) {
    const parts = rel.split('/').filter(Boolean);
    for (let i = 1; i <= parts.length; i++) for (const g of IGNORE) {
        if (g.dirOnly && i === parts.length) continue;
        if (g.slash ? g.re.test(parts.slice(0, i).join('/')) : g.re.test(parts[i - 1])) return true;
    }
    return false;
}
const WORKER_FIRST = (() => {
    let r = []; try { r = JSON.parse(fs.readFileSync(path.join(ROOT, 'wrangler.json'), 'utf8')).assets.run_worker_first; } catch (e) {}
    if (r === true) return () => true;
    const list = Array.isArray(r) ? r : [], yes = list.filter((x) => !x.startsWith('!')).map((x) => globRe(x, '.*')), no = list.filter((x) => x.startsWith('!')).map((x) => globRe(x.slice(1), '.*'));
    return (p) => yes.some((re) => re.test(p)) && !no.some((re) => re.test(p));
})();
const ASSETS = {
    fetch: async (req) => {
        let p = decodeURIComponent(new URL(req.url).pathname);
        if (p.endsWith('/')) p += 'index.html';
        const f = path.join(ROOT, p);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory() || assetIgnored(path.relative(ROOT, f).split(path.sep).join('/'))) return new Response('Not found', { status: 404 });
        return new Response(fs.readFileSync(f), { headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    }
};
// Cloudflare answers a GET for a file by a roundabout address (a letter, digit or "/" written %XX, or "//") with a 307 to the
// plain address before it looks at run_worker_first (seen with wrangler dev), so /%68andouts/x.pdf can't step round worker.js.
const plainPath = (p) => p.replace(/%[0-9a-fA-F]{2}/g, (m) => { const c = String.fromCharCode(parseInt(m.slice(1), 16)); return /[A-Za-z0-9\-._~\/]/.test(c) ? c : m; }).replace(/\/{2,}/g, '/');
const env = { LSH_KV: KV, ASSETS, SESSION_SECRET: 'ci-only-secret' };
for (const k of ['MASTER_ADMIN_PASSWORD', 'PORTAL_SSO_SECRET']) if (process.env[k]) env[k] = process.env[k];
http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
    try {
        if (['GET', 'HEAD'].includes(req.method)) {
            const u = new URL(r.url), plain = plainPath(u.pathname);
            if (plain !== u.pathname && (await ASSETS.fetch(new Request(new URL(plain, u)))).status !== 404) { res.writeHead(307, { Location: plain + u.search }); res.end(); return; }
        }
        if (['GET', 'HEAD'].includes(req.method) && !WORKER_FIRST(decodeURIComponent(new URL(r.url).pathname))) {
            const a = await ASSETS.fetch(r);
            if (a.status !== 404) { res.writeHead(a.status, Object.fromEntries(a.headers)); res.end(req.method === 'HEAD' ? undefined : Buffer.from(await a.arrayBuffer())); return; }
        }
        const out = await worker.fetch(r, env, { waitUntil() {} });
        res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(Buffer.from(await out.arrayBuffer()));
    } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); }
}).listen(PORT, () => console.log(`listening on ${PORT}`));
