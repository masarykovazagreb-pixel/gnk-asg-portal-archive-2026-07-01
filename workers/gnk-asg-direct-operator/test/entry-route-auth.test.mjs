/**
 * ULAZNA TOČKA — AUTENTIFIKACIJA RUTA (regresijski test)
 *
 * Zašto postoji: autentifikacija u ovom Workeru je denylist. Sloj
 * `index-unified-auth-v14.js` štiti popis prefiksa, a sve ostalo prepušta
 * baznom appu. Svaki novi sloj iznad njega koji posluži rutu prije
 * `app.fetch()` može nehotice otvoriti osjetljiv endpoint. To se dogodilo za
 * `/api/linkedin/*` i `/api/ga/*` (moduli bez vlastite provjere sesije), pa su
 * analitika i odobravanje LinkedIn objava bile javne.
 *
 * Test gađa stvarni ulaz iz `wrangler.toml` (`main`) i provjerava:
 *   1. bez operatorske sesije nijedna osjetljiva ruta ne vraća 2xx,
 *   2. OAuth callback ostaje javan (štiti ga `state` u KV-u),
 *   3. javne rute ostaju javne,
 *   4. s valjanim tokenom sve radi kao prije.
 *
 * Mreža se ne koristi: `env` je u potpunosti lažan, a `cloudflare:email` je
 * blokiran mockom (EmailMessage baca iznimku). Dodavanje nove osjetljive rute
 * u ovaj popis je obvezno — vidi `docs/workers/ROUTE-AUTH.md`.
 */
import assert from 'node:assert/strict';
import './cloudflare-email-node-mock.mjs';
const { default: entry } = await import('../src/index-digital-workforce-v1.js');

const ORIGIN = 'https://gnk-asg.hr';
const TOKEN = 'route-auth-test-token-not-a-secret';

function kv() {
  const store = new Map();
  return {
    get: async (key) => (store.has(key) ? store.get(key) : null),
    put: async (key, value) => { store.set(key, String(value)); },
    delete: async (key) => { store.delete(key); },
    list: async () => ({ keys: [] }),
  };
}
const d1 = {
  prepare() {
    const statement = {
      bind() { return statement; },
      first: async () => null,
      all: async () => ({ results: [] }),
      run: async () => ({ success: true, meta: {} }),
    };
    return statement;
  },
  batch: async () => [],
};
const assets = { fetch: async () => new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } }) };
const env = {
  OPERATOR_TOKEN: TOKEN,
  GNK_ASG_KV: kv(),
  GNK_ASG_CONFIG_KV: kv(),
  GNK_ASG_D1: d1,
  GNK_ASG_MEDIA_ASSETS: { get: async () => null, put: async () => {} },
  ASSETS: assets,
  EMAIL: { send: async () => { throw new Error('email transport forbidden in tests'); } },
};
const ctx = { waitUntil(promise) { return promise; } };

const request = (path, { method = 'GET', headers = {}, body } = {}) => {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  return new Request(ORIGIN + path, init);
};

/* 1. Osjetljive API rute — bez sesije moraju vratiti 401 i `unauthorized`. */
const PROTECTED_API = [
  // Moduli bez vlastite provjere sesije (popravljeno 2026-12-03).
  ['GET', '/api/linkedin/status'],
  ['GET', '/api/linkedin/drafts'],
  ['GET', '/api/linkedin/connect'],
  ['POST', '/api/linkedin/approve'],
  ['POST', '/api/linkedin/reject'],
  ['GET', '/api/ga/status'],
  ['GET', '/api/ga/daily-visits'],
  ['GET', '/api/ga/traffic-sources'],
  ['GET', '/api/ga/top-pages'],
  // Rute koje štiti denylist u index-unified-auth-v14.js.
  ['GET', '/api/operator-auth-check'],
  ['GET', '/api/operator-backend-status'],
  ['GET', '/api/operator-github-status'],
  ['GET', '/api/admin/editor-desk'],
  ['GET', '/api/admin/ahd'],
  ['GET', '/api/admin-asset-list'],
  ['GET', '/api/mail-center/inbox'],
  ['GET', '/api/mail-sync/messages'],
  ['GET', '/api/studio-message/inbox'],
  ['GET', '/api/news-admin'],
  ['GET', '/api/editorial-operations/status'],
  ['GET', '/api/media-command-center/status'],
  ['GET', '/api/campaign-mailer'],
  ['GET', '/api/enterprise-projects'],
  ['GET', '/api/news-market-intelligence'],
  ['GET', '/api/index-media-config'],
  ['GET', '/api/publish-queue'],
  ['POST', '/api/media-upload'],
];

for (const [method, path] of PROTECTED_API) {
  const response = await entry.fetch(request(path, { method, body: method === 'POST' ? { draftId: 'probe' } : undefined }), env, ctx);
  assert.equal(response.status, 401, `${method} ${path} must require operator authentication (got ${response.status})`);
  assert.match(response.headers.get('cache-control') || '', /no-store/i, `${path} must not be cached`);
  const payload = JSON.parse(await response.text());
  assert.ok(
    payload.error === 'unauthorized' || payload.authenticated === false,
    `${path} must answer with an unauthorized payload (got ${JSON.stringify(payload).slice(0, 120)})`,
  );
}

/* 2. Zaštićene admin stranice — login obrazac, status 401, bez podataka. */
for (const path of ['/admin-center/', '/operator-dashboard/', '/mail-studio/', '/worker-ops/']) {
  const response = await entry.fetch(request(path), env, ctx);
  assert.equal(response.status, 401, `${path} must require operator authentication`);
  const html = await response.text();
  assert.match(html, /name="token"/i, `${path} must render the login form`);
  assert.match(html, /noindex,nofollow/i, `${path} must stay out of the index`);
}

/* 2b. AHD ploča: ljuska nadzorne ploče ne smije biti javna. Bez sesije ide
   preusmjerenje na prijavu, a s valjanim tokenom se ploča i dalje otvara. */
{
  const anonymous = await entry.fetch(request('/admin-center/ahd'), env, ctx);
  assert.equal(anonymous.status, 302, '/admin-center/ahd must not serve the dashboard shell without a session');
  assert.match(anonymous.headers.get('location') || '', /^\/admin-login\/\?next=/);
  assert.equal(anonymous.headers.get('x-gnk-ahd'), null, 'the redirect must not carry the dashboard marker');

  const operator = await entry.fetch(request('/admin-center/ahd', { headers: { authorization: `Bearer ${TOKEN}` } }), env, ctx);
  assert.equal(operator.status, 200, '/admin-center/ahd must open for an authenticated operator');
  assert.match(operator.headers.get('x-gnk-ahd') || '', /^GNK_ASG_ADMIN_AHD_/);
}

/* 3. OAuth callback ostaje javan (cross-site redirect, SameSite=Strict kolačić
   se ne šalje); bez `code` mora vratiti 400, a ne 401. */
const callback = await entry.fetch(request('/api/linkedin/callback'), env, ctx);
assert.equal(callback.status, 400, 'LinkedIn OAuth callback must stay reachable without a session');
assert.match(await callback.text(), /Missing authorization code/i);

/* 4. Javne rute ostaju javne. */
for (const path of [
  '/api/public/digital-workforce/state',
  '/api/public/digital-workforce/projects',
  '/api/public/digital-workforce/workers?q=0001',
  '/api/public/editor-desk',
]) {
  const response = await entry.fetch(request(path), env, ctx);
  assert.equal(response.status, 200, `${path} must stay public`);
}
const health = await entry.fetch(request('/api/public/digital-workforce/health'), env, ctx);
assert.notEqual(health.status, 401, 'public health endpoint must not require authentication');
assert.match(health.headers.get('content-type') || '', /application\/json/i);

/* 5. S valjanim tokenom sve radi kao prije (popravak ne smije slomiti admina). */
const authHeaders = { authorization: `Bearer ${TOKEN}` };
const authCheck = await entry.fetch(request('/api/operator-auth-check', { headers: authHeaders }), env, ctx);
assert.equal(authCheck.status, 200);
assert.equal((await authCheck.json()).authenticated, true);

for (const path of ['/api/ga/status', '/api/linkedin/status', '/api/linkedin/drafts', '/api/admin/editor-desk', '/api/operator-backend-status']) {
  const response = await entry.fetch(request(path, { headers: authHeaders }), env, ctx);
  assert.equal(response.status, 200, `${path} must work for an authenticated operator (got ${response.status})`);
}

/* 6. Krivi token ne prolazi. */
for (const path of ['/api/ga/status', '/api/linkedin/status', '/api/linkedin/approve']) {
  const response = await entry.fetch(request(path, { method: path.endsWith('approve') ? 'POST' : 'GET', headers: { authorization: 'Bearer wrong-token' }, body: path.endsWith('approve') ? { draftId: 'probe' } : undefined }), env, ctx);
  assert.equal(response.status, 401, `${path} must reject an invalid token`);
}

/* 7. Sesija iz kolačića (onako kako radi stvarni admin UI) također prolazi. */
const login = await entry.fetch(request('/api/operator-session/login', { method: 'POST', body: { token: TOKEN } }), env, ctx);
assert.equal(login.status, 200);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
assert.match(cookie, /^gnk_asg_admin_session=/);
const cookieGa = await entry.fetch(request('/api/ga/status', { headers: { cookie } }), env, ctx);
assert.equal(cookieGa.status, 200, 'session cookie must unlock the GA endpoints');

/* 8. Putanje koje zovu same stranice (`/admin-login/`, AHD) — aliasi kanonskih
   ruta. Prije je `/api/operator-session-login` upadao u čuvara `/api/operator-`
   i uvijek vraćao 401, pa se kroz obrazac nije mogla otvoriti sesija. */
const pageLogin = await entry.fetch(request('/api/operator-session-login', { method: 'POST', body: { token: TOKEN } }), env, ctx);
assert.equal(pageLogin.status, 200, 'admin-login page endpoint must accept a valid token');
const pageCookie = (pageLogin.headers.get('set-cookie') || '').split(';')[0];
assert.match(pageCookie, /^gnk_asg_admin_session=/);
const pageCheck = await entry.fetch(request('/api/operator-auth-check', { headers: { cookie: pageCookie } }), env, ctx);
assert.equal(pageCheck.status, 200, 'the page session check must see the new session');
const pageWrong = await entry.fetch(request('/api/operator-session-login', { method: 'POST', body: { token: 'wrong-token' } }), env, ctx);
assert.equal(pageWrong.status, 401, 'the page endpoint must reject an invalid token');
assert.equal(pageWrong.headers.get('set-cookie'), null, 'a rejected login must not set a cookie');
const pageLogout = await entry.fetch(request('/api/operator-session-logout', { headers: { cookie: pageCookie } }), env, ctx);
assert.equal(pageLogout.status, 303, 'the page logout alias must redirect');
assert.match(pageLogout.headers.get('set-cookie') || '', /Max-Age=0/, 'the page logout alias must clear the cookie');

console.log('ENTRY_ROUTE_AUTH_OK: ' + PROTECTED_API.length + ' API ruta + 4 admin stranice zaštićeno, javne rute i OAuth callback netaknuti, aliasi prijave provjereni');
