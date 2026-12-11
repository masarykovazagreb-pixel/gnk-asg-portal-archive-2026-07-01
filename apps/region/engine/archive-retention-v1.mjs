import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isWithdrawnItem } from './withdrawals.mjs';

export const safeArchiveSlug = slug => typeof slug === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(slug);
export function assertArchiveItem(item) {
  if (!item || !safeArchiveSlug(item.slug) || typeof item.title !== 'string' || !item.title.trim() ||
      typeof item.date !== 'string' || !Number.isFinite(Date.parse(item.date)) ||
      typeof item.url !== 'string') throw Error('Invalid archive record; refusing a destructive rebuild');
  let url;
  try { url = new URL(item.url); } catch { throw Error('Invalid archive source URL'); }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw Error('Unsafe archive source URL');
}
export function readArchiveData(file, channel) {
  if (!existsSync(file)) return {version:1,channel,updatedAt:'',items:[]};
  const data = JSON.parse(readFileSync(file,'utf8'));
  if (!data || data.channel !== channel || !Array.isArray(data.items)) throw Error('Invalid channel archive: '+channel);
  return data;
}
// Existing slugs and publication dates are immutable; ingestion limits control
// fetching and visible feed size, never the number of already published URLs.
export function mergeArchiveItems(existing, added) {
  if (!Array.isArray(existing)||!Array.isArray(added)) throw Error('Invalid archive input');
  const records = new Map();
  for (const item of existing) {
    if (isWithdrawnItem(item)) continue;
    assertArchiveItem(item);
    if (records.has(item.slug)) throw Error('Duplicate existing archive slug; review before rebuilding');
    records.set(item.slug,item);
  }
  for (const item of added) {
    if (isWithdrawnItem(item)) continue;
    assertArchiveItem(item);
    if (!records.has(item.slug)) records.set(item.slug,item);
  }
  return [...records.values()].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
// No archive rebuild may erase an existing HTML URL by accident. Explicit
// privacy withdrawals remain permitted by the existing fingerprint registry.
export function assertPreservesPublishedPages(channelDir, items) {
  const valid = new Set(items.map(item=>item.slug));
  const articles = join(channelDir,'clanak');
  if (!existsSync(articles)) return;
  const missing = [];
  for (const entry of readdirSync(articles,{withFileTypes:true})) {
    if (!entry.isDirectory() || !existsSync(join(articles,entry.name,'index.html'))) continue;
    if (!valid.has(entry.name) && !isWithdrawnItem({slug:entry.name})) missing.push(entry.name);
  }
  if (missing.length) throw Error('Archive retention gate: refusing to remove '+missing.length+' existing article URLs; recover records before rebuilding');
}
