import { linkSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';

// Start with the three cities whose archive/sitemap ownership is verified.
// Other city editions keep their existing behavior until separately audited.
const RETAINED_CITY_ARCHIVES = new Set(['zagreb', 'beograd', 'budimpesta']);
export const keepsCityArchive = id => RETAINED_CITY_ARCHIVES.has(id);

function stat(path) {
  try { return lstatSync(path); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function regular(path) {
  const entry = stat(path);
  if (entry && !entry.isFile()) throw new Error('Unexpected non-file in city archive');
  return Boolean(entry);
}

export function cityArchiveSlug(value) {
  if (!/^[\p{L}\p{N}_-]+$/u.test(value)) throw new Error('Unexpected city archive path segment');
  return value;
}

// A second generator must not merge an older sitemap snapshot over another
// builder's additions. Keep the lock outside portal assets; a stale lock is
// an explicit operator issue, not permission to continue without a lock.
export function withCityArchiveLock(app, id, build) {
  const parent = join(app, '.archive-locks');
  mkdirSync(parent, { recursive: true });
  if (!stat(parent)?.isDirectory()) throw new Error('Invalid city archive lock directory');
  const lock = join(parent, cityArchiveSlug(id));
  mkdirSync(lock);
  try { return build(); }
  finally { rmdirSync(lock); }
}

// A withdrawn article may be older than the rolling source window. Inspect
// what's on disk; do not copy archives from Git history, or silently reuse a
// legacy entry whose privacy status cannot be established.
export function assertCityArchivePublishable(dir, isWithdrawn) {
  const tree = join(dir, 'clanak');
  const root = stat(dir);
  if (root && !root.isDirectory()) throw new Error('Unexpected city archive root');
  const entry = stat(tree);
  if (!entry) return;
  if (!entry.isDirectory()) throw new Error('Unexpected city article archive root');
  for (const article of readdirSync(tree, { withFileTypes: true })) {
    if (!article.isDirectory()) throw new Error('Unexpected city article archive entry');
    const slug = cityArchiveSlug(article.name);
    const file = join(tree, slug, 'index.html');
    if (!regular(file)) continue; // An empty directory is not a published item.
    if (isWithdrawn({ slug })) throw new Error('City archive requires separate privacy maintenance');
    const html = readFileSync(file, 'utf8');
    const chunks = html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
    const items = [];
    function collect(node) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(collect); return; }
      if (node['@graph']) collect(node['@graph']);
      if (typeof node.isBasedOn === 'string' && typeof node.name === 'string') items.push({ slug, url: node.isBasedOn, title: node.name });
    }
    for (const [, json] of chunks) collect(JSON.parse(json));
    if (!items.length) throw new Error('Cannot establish archival article privacy status');
    if (items.some(isWithdrawn)) throw new Error('City archive requires separate privacy maintenance');
  }
}

function atomic(path, content, appendOnly) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = join(dirname(path), '.archive-' + randomUUID());
  try {
    writeFileSync(temp, content, { flag: 'wx' });
    if (appendOnly) linkSync(temp, path);
    else renameSync(temp, path);
  } finally { if (stat(temp)) unlinkSync(temp); }
}

export function writeAbsentCityArtifact(path, render) {
  if (regular(path)) return false;
  atomic(path, render(), true);
  return true;
}

const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>';
const urlset = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
function records(xml) {
  if (!xml.startsWith(xmlHeader + '\n' + urlset + '\n') || !xml.endsWith('</urlset>\n'))
    throw new Error('Unexpected city sitemap format');
  const body = xml.slice((xmlHeader + '\n' + urlset + '\n').length, -'</urlset>\n'.length);
  const rows = new Map();
  for (const line of body.trim().split('\n')) {
    if (!line) continue;
    const match = /^<url><loc>(https:\/\/[^<>&]+)<\/loc>(?:<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>)?<changefreq>[a-z]+<\/changefreq><priority>[0-9.]+<\/priority><\/url>$/.exec(line);
    if (!match || rows.has(match[1])) throw new Error('Unrecognized or duplicate city sitemap entry');
    rows.set(match[1], line);
  }
  return rows;
}

function checkTarget(dir, base, location) {
  const parsed = new URL(location);
  const canonical = new URL(base);
  if (canonical.origin !== 'https://gnk-asg.hr' || parsed.origin !== canonical.origin ||
      !canonical.pathname.endsWith('/') || !parsed.pathname.startsWith(canonical.pathname) ||
      parsed.username || parsed.password || parsed.search || parsed.hash ||
      !parsed.pathname.endsWith('/')) throw new Error('Unexpected city sitemap destination');
  const route = decodeURIComponent(parsed.pathname.slice(canonical.pathname.length));
  const parts = route ? route.slice(0, -1).split('/').map(cityArchiveSlug) : [];
  let at = dir;
  for (const part of parts) {
    at = join(at, part);
    if (!stat(at)?.isDirectory()) throw new Error('Missing prior city sitemap target');
  }
  if (!regular(join(at, 'index.html'))) throw new Error('Missing prior city sitemap target');
}

export function readCitySitemap(dir, base) {
  const path = join(dir, 'sitemap.xml');
  if (!regular(path)) return new Map();
  const previous = records(readFileSync(path, 'utf8'));
  for (const location of previous.keys()) checkTarget(dir, base, location);
  return previous;
}

export function writeMergedCitySitemap(dir, base, previous, generated) {
  const merged = new Map(previous);
  for (const [location, line] of records(generated)) {
    checkTarget(dir, base, location);
    if (!merged.has(location)) merged.set(location, line);
  }
  atomic(join(dir, 'sitemap.xml'), [xmlHeader, urlset, ...merged.values(), '</urlset>', ''].join('\n'), false);
}
