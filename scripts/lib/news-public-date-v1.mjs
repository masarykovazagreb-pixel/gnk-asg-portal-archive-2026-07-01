// Feed timestamps are supplied by sources, never manufactured by the portal.
export function publicTimestamp(value, cutoff = Date.now()) {
  if (typeof value !== 'string' || !value.trim() || !Number.isFinite(cutoff)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) && time <= cutoff ? new Date(time).toISOString() : null;
}
export function hasPublicTimestamp(item, cutoff = Date.now()) {
  if (!item || typeof item !== 'object') return false;
  const supplied = [item.publishedAt, item.published_at].filter(value => value != null && value !== '');
  if (!supplied.length) return false;
  const normalized = supplied.map(value => publicTimestamp(value, cutoff));
  return normalized.every(Boolean) && normalized.every(value => value === normalized[0]);
}
