import assert from 'node:assert/strict';
import fs from 'node:fs';
const portal = new URL('../apps/portal/', import.meta.url);
const read = p => fs.readFileSync(new URL(p, portal), 'utf8');
const canonical = read('favicon.svg');
assert.match(canonical, /fill="#b4162e".*stroke="#d4af37"/);
const artwork = [...canonical.matchAll(/<circle\b[^>]*\/>|<text\b[^>]*>ASG<\/text>/g)].map(m=>m[0]);
assert.equal(artwork.length, 3);
for (const size of [192, 512]) {
  const icon = read(`assets/app-icon-${size}.svg`);
  assert.match(icon, new RegExp(`width="${size}" height="${size}"`));
  assert.match(icon, /<rect width="128" height="128" fill="#b4162e"\/>/);
  assert.match(icon, /translate\(12\.8 12\.8\) scale\(\.8\)/);
  assert.ok(artwork.every(node => icon.includes(node)));
  assert.ok(icon.includes('stroke="#f0c94c"'));
  assert.ok(icon.includes('>ASG</text>'));
  assert.doesNotMatch(icon, /#07162d|#06111c|#02070d/);
}
const app = JSON.parse(read('manifest.webmanifest'));
const alias = JSON.parse(read('site.webmanifest'));
const radio = JSON.parse(read('aktual-media-radio.webmanifest'));
assert.deepEqual(app, alias);
assert.equal(app.id, '/');
assert.equal(radio.id, '/radio/player/');
for (const m of [app, alias, radio]) {
  assert.deepEqual(m.icons.map(i => [i.src.replace(/^\//, ''), i.sizes, i.purpose]), [
    ['assets/app-icon-192.svg', '192x192', 'any maskable'],
    ['assets/app-icon-512.svg', '512x512', 'any maskable'],
  ]);
}
console.log('Official red-and-gold ASG artwork, maskable sizes and all three manifests verified.');
const touch = fs.readFileSync(new URL('apple-touch-icon.png', portal));
assert.equal(touch.subarray(1,4).toString('ascii'), 'PNG');
assert.equal(touch.readUInt32BE(16), 180);
assert.equal(touch.readUInt32BE(20), 180);
