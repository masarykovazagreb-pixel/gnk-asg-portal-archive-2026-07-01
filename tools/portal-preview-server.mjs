#!/usr/bin/env node
/**
 * Lokalni pregled portala — poslužuje `apps/portal` onako kako ga vidi posjetitelj.
 *
 * Zašto: statički portal ima ~56 000 datoteka i nijedan `npm run dev`. Za
 * provjeru sloja (impressum, osvježavanje, JSON-LD, kanali) dovoljan je mali
 * poslužitelj bez ovisnosti. Ne zamjenjuje Cloudflare Worker: `/api/*` rute
 * ovdje ne postoje, a `apps/portal/_headers` se ne primjenjuje.
 *
 * Pokretanje:
 *   node tools/portal-preview-server.mjs [--port 4173] [--root apps/portal] [--host 0.0.0.0]
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const PORT = Number(arg('--port', process.env.PORT || 4173));
const HOST = arg('--host', '0.0.0.0');
const WEB_ROOT = resolve(ROOT, arg('--root', 'apps/portal'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
};

async function resolveFile(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  const safe = normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const base = join(WEB_ROOT, safe);
  /* Putanja ne smije izaći izvan korijena weba. */
  if (base !== WEB_ROOT && !base.startsWith(WEB_ROOT + sep)) return null;
  try {
    const info = await stat(base);
    if (info.isDirectory()) {
      const index = join(base, 'index.html');
      const indexInfo = await stat(index);
      return indexInfo.isFile() ? index : null;
    }
    return info.isFile() ? base : null;
  } catch {
    /* Čisti URL bez nastavka: /objave → /objave/index.html */
    if (!extname(base)) {
      try {
        const index = join(base, 'index.html');
        const info = await stat(index);
        return info.isFile() ? index : null;
      } catch { return null; }
    }
    return null;
  }
}

const server = createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD', ...SECURITY_HEADERS });
    res.end();
    return;
  }
  const file = await resolveFile(url.pathname);
  if (!file) {
    const notFound = join(WEB_ROOT, '404.html');
    let body = '404 — stranica ne postoji\n';
    try { body = await readFile(notFound); } catch { /* zadrži tekst */ }
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8', ...SECURITY_HEADERS });
    res.end(req.method === 'HEAD' ? undefined : body);
    console.log(`${req.method} ${url.pathname} → 404 (${Date.now() - started} ms)`);
    return;
  }
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const body = await readFile(file);
  res.writeHead(200, {
    'content-type': type,
    'content-length': body.length,
    'cache-control': 'no-cache',
    ...SECURITY_HEADERS,
  });
  res.end(req.method === 'HEAD' ? undefined : body);
  console.log(`${req.method} ${url.pathname} → 200 ${body.length} B (${Date.now() - started} ms)`);
});

server.listen(PORT, HOST, () => {
  console.log(`Pregled portala: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/  (korijen: ${WEB_ROOT})`);
});
