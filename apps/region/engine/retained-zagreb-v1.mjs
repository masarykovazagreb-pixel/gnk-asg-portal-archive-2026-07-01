import { isWithdrawnItem } from './withdrawals.mjs';

/**
 * Explicit reviewed regional archive. It cannot replace an active URL, revive a
 * withdrawn item, insert a different edition, or become the rolling RSS feed.
 * The retained source fingerprint is immutable and is independent of build time.
 */
export function retainedZagrebItems(channel, recent, source) {
  if (channel.id !== 'zagreb' || !source) return [];
  if (source.schema !== 'GNK_REGION_RETAINED_V1' || source.channel !== 'zagreb'
      || source.sourceCommit !== '840061c8' || !Array.isArray(source.items)
      || source.items.length > 206) throw Error('Unapproved Zagreb archive source');
  const current=new Set(recent.map(i=>i.slug));
  const sources=new Set(channel.sources.map(s=>s.id));
  const archived=new Set(), output=[];
  for(const item of source.items){
    if (!item || !/^zagreb-2026-(?:10-31|11-0[1-4])-[a-z0-9][a-z0-9-]*$/.test(item.slug)
        || typeof item.title!=='string' || !item.title.trim() || !sources.has(item.source)
        || typeof item.date!=='string' || !Number.isFinite(Date.parse(item.date))
        || typeof item.url!=='string' || !/^https?:\/\//i.test(item.url)) throw Error('Invalid original archive row');
    if(archived.has(item.slug)) throw Error('Duplicate archive slug');
    archived.add(item.slug);
    if(current.has(item.slug) || isWithdrawnItem(item)) continue;
    // Do not republish a third-party photo until its rights and availability are reviewed.
    output.push({...item,image:'',imageAlt:''});
  }
  return output;
}
