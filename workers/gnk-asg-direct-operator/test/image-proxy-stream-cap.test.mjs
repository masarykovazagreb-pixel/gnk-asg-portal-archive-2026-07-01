/**
 * POSREDNIK SLIKA — ograničenje veličine u letu.
 *
 * Posrednik je provjeravao samo `Content-Length` koji pošalje izdavač. Host
 * koji laže (ili ne pošalje zaglavlje) mogao je poslati neograničeno tijelo,
 * a posrednik bi ga proslijedio i time platio izlazni promet. Sada se tijelo
 * broji u letu i prekida iznad 8 MiB.
 *
 * Test ne koristi mrežu: `fetch` se zamjenjuje lažnim odgovorom.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { handleImageProxy, IMAGE_PROXY_PATH } from '../src/image-proxy-v1.js';

const MAX_BYTES = 8 * 1024 * 1024;
const MIB = 1024 * 1024;
const ALLOWED = 'https://media.jutarnji.hr/slika.jpg';

const request = (target, method = 'GET') =>
  new Request(`https://gnk-asg.hr${IMAGE_PROXY_PATH}?u=${encodeURIComponent(target)}`, { method });

async function withFetch(impl, run) {
  const real = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    return await run();
  } finally {
    globalThis.fetch = real;
  }
}

test('tijelo bez content-lengtha iznad 8 MiB prekida se u letu', async () => {
  const chunk = new Uint8Array(MIB);
  let chunks = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (chunks >= 12) { controller.close(); return; }
      chunks += 1;
      controller.enqueue(chunk);
    },
  });
  const upstream = new Response(body, { status: 200, headers: { 'content-type': 'image/jpeg' } });

  const response = await withFetch(async () => upstream, () => handleImageProxy(request(ALLOWED), {}, {}));
  assert.equal(response.status, 200, 'odgovor je već započeo kad se veličina sazna');

  let received = 0;
  await assert.rejects(async () => {
    for await (const part of response.body) received += part.byteLength;
  }, /image_too_large/, 'tok se mora prekinuti s greškom');
  assert.ok(received <= MAX_BYTES + chunk.byteLength, `primljeno ${received} bajtova — iznad granice + jedan komad`);
  assert.ok(received > MAX_BYTES - 2 * chunk.byteLength, `primljeno samo ${received} bajtova — granica se ne provodi`);
});

test('mala slika prolazi cijela', async () => {
  const bytes = new Uint8Array([1, 2, 3, 4, 5]);
  const upstream = new Response(bytes, { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(bytes.byteLength) } });
  const response = await withFetch(async () => upstream, () => handleImageProxy(request(ALLOWED), {}, {}));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});

test('deklarirana veličina iznad granice i dalje daje 413 prije tijela', async () => {
  const upstream = new Response(new Uint8Array(16), { status: 200, headers: { 'content-type': 'image/jpeg', 'content-length': String(MAX_BYTES + 1) } });
  const response = await withFetch(async () => upstream, () => handleImageProxy(request(ALLOWED), {}, {}));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error, 'too_large');
});

test('sadržaj koji nije slika i SVG se odbijaju', async () => {
  for (const [type, status] of [['text/html', 415], ['image/svg+xml', 415]]) {
    const upstream = new Response(new Uint8Array(8), { status: 200, headers: { 'content-type': type } });
    const response = await withFetch(async () => upstream, () => handleImageProxy(request(ALLOWED), {}, {}));
    assert.equal(response.status, status, type);
  }
});

test('host izvan popisa se ne dohvaća', async () => {
  let called = false;
  const response = await withFetch(async () => { called = true; return new Response('x'); }, () =>
    handleImageProxy(request('https://example.com/slika.jpg'), {}, {}));
  assert.equal(response.status, 403);
  assert.equal(called, false, 'nedopušten host ne smije doći do mreže');
});
