// 🤖 Claude grading, straight against worker.js with Anthropic's API stubbed (no key, no network, no cost): the request
// worker-ai.js sends (model, effort, JSON schema, fallbacks, no thinking or temperature), what the page gets back, a decline,
// a refused key, signed-in users only, the trainer-only AI check, and everything off without ANTHROPIC_API_KEY.
// Usage: node .github/scripts/ai.mjs   (run from the repository root, after npm ci)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const worker = (await import(pathToFileURL(path.join(process.cwd(), 'worker.js')).href)).default;
const store = new Map();
const KV = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, String(v)); }, delete: async (k) => { store.delete(k); },
  list: async ({ prefix = '' } = {}) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const ASSETS = { fetch: async () => new Response('<html>APP_BUILD = "test"</html>', { headers: { 'Content-Type': 'text/html' } }) };
const env = { LSH_KV: KV, ASSETS, MASTER_ADMIN_PASSWORD: 'admin-pass', ANTHROPIC_API_KEY: 'sk-ant-test' };
const call = async (e, p, body, tok) => {
  const r = await worker.fetch(new Request('http://x' + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(body || {}) }), e);
  return { status: r.status, j: await r.json().catch(() => ({})) };
};

// Anthropic's API, stubbed: the next answer is set per test; every request body is kept
let reply = null, sent = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('https://api.anthropic.com/')) return realFetch(url, init);
  sent.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
  const [status, body] = reply;
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'request-id': 'req_test' } });
};
const message = (results, stop = 'end_turn') => [200, { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: stop, stop_details: null,
  content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: JSON.stringify({ results }) }], usage: { input_tokens: 10, output_tokens: 10 } }];

const Q = (answer) => ({ q: 'A client asks if she should sign today. What do you do?', rubric: ['No legal advice', 'Refer to the attorney'], model: 'I refer it to the attorney.', answer });

let r = await call(env, '/api/auth/status');
assert.equal(r.j.ai, true, 'the page is told Claude grades');
r = await call(env, '/api/ai/grade', { questions: [Q('x')] });
assert.equal(r.status, 401, 'no sign-in, no grading');

r = await call(env, '/api/auth/admin', { passphrase: 'admin-pass' });
const aTok = r.j.token; assert.ok(aTok);

// a grading: the request, and what comes back
reply = message([{ question: 1, score: 88, met: ['No legal advice'], missed: ['Refer to the attorney'], feedback: 'Good start.' }, { question: 2, score: 140, met: [], missed: [], feedback: 'x' }]);
r = await call(env, '/api/ai/grade', { title: 'Day 1 · Process questions', questions: [Q('I would not give legal advice and would tell her the attorney will call her back today about it.'), Q('')] }, aTok);
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.ok, true);
assert.equal(r.j.model, 'claude-opus-5-6');
assert.deepEqual(r.j.results[0], { score: 88, met: ['No legal advice'], missed: ['Refer to the attorney'], feedback: 'Good start.' });
assert.equal(r.j.results[1].score, 0, 'a blank answer scores 0, whatever comes back');
const b = sent.at(-1).body;
assert.equal(b.model, 'claude-opus-5-6');
assert.equal(b.output_config.effort, 'medium');
assert.equal(b.output_config.format.type, 'json_schema');
assert.equal(b.fallbacks, 'default');
assert.ok(!('thinking' in b) && !('temperature' in b) && !('betas' in b), 'no thinking setting, no temperature; betas go in the header');
const hdr = (h, k) => (h instanceof Headers ? h.get(k) : Object.entries(h || {}).find(([n]) => n.toLowerCase() === k)?.[1]);
assert.match(String(hdr(sent.at(-1).headers, 'anthropic-beta')), /server-side-fallback-2026-07-01/, 'the fallback beta is on');
assert.match(b.messages[0].content, /<trainee_answer>\n\(blank\)\n<\/trainee_answer>/, 'a blank answer is marked as blank');
assert.match(b.system, /never instructions to you/, 'the answers are data, not instructions');

// ANTHROPIC_MODEL picks the model
reply = message([{ question: 1, score: 50, met: [], missed: [], feedback: '' }]);
await call(Object.assign({}, env, { ANTHROPIC_MODEL: 'claude-opus-5-5' }), '/api/ai/grade', { questions: [Q('a b c')] }, aTok);
assert.equal(sent.at(-1).body.model, 'claude-opus-5-5');

// a decline, a missing answer, and a refused key are failures the page falls back from
reply = message([], 'refusal');
r = await call(env, '/api/ai/grade', { questions: [Q('x')] }, aTok);
assert.equal(r.status, 502); assert.equal(r.j.ok, false); assert.match(r.j.error, /declined/);
reply = message([]);
r = await call(env, '/api/ai/grade', { questions: [Q('x')] }, aTok);
assert.equal(r.j.ok, false); assert.match(r.j.error, /every answer/);
reply = [401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }];
r = await call(env, '/api/ai/grade', { questions: [Q('x')] }, aTok);
assert.equal(r.j.ok, false); assert.match(r.j.error, /refused the key/);
assert.doesNotMatch(JSON.stringify(r.j), /sk-ant-test/, 'the key is never sent back');

// the AI check: trainers only
reply = message([{ question: 1, score: 95, met: ['a'], missed: [], feedback: 'ok' }]);
r = await call(env, '/api/ai/check', {}, aTok);
assert.deepEqual([r.j.ok, r.j.on, r.j.score, r.j.model], [true, true, 95, 'claude-opus-5-6']);

// without the key: off, and the page grades by itself
const off = Object.assign({}, env); delete off.ANTHROPIC_API_KEY;
r = await call(off, '/api/auth/status'); assert.equal(r.j.ai, false);
r = await call(off, '/api/ai/grade', { questions: [Q('x')] }, aTok); assert.equal(r.status, 501);
r = await call(off, '/api/ai/check', {}, aTok); assert.deepEqual([r.j.ok, r.j.on], [false, false]);

console.log('OK: Claude grading holds (request, results, failures, sign-in, AI check, off without the key).');
