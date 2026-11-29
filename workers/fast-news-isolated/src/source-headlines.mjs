const DAY_MS = 24 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;
const CANONICAL_FEED = "https://gnk-asg.hr/data/news.json";

export function normalizeHeadlines(items, now = Date.now()) {
  if (!Array.isArray(items)) return [];

  const headlines = [];
  for (const item of items) {
    const title = typeof item?.title === "string" ? item.title.trim() : "";
    const source = item?.sourceTitle ?? item?.source;
    if (!title || title.length > 500 || typeof source !== "string" || !source.trim() || source.length > 160) continue;

    let url;
    try {
      url = new URL(item.link ?? item.url);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.username || url.password) continue;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.*|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    }

    const timestamp = Date.parse(item.publishedAt ?? item.published_at ?? item.date);
    if (!Number.isFinite(timestamp) || timestamp < now - 3 * DAY_MS || timestamp > now + CLOCK_SKEW_MS) continue;
    headlines.push({ title, source: source.trim(), url: url.href, date: new Date(timestamp).toISOString() });
  }

  headlines.sort((a, b) => b.date.localeCompare(a.date));
  const urls = new Set();
  const titles = new Set();
  return headlines.filter(({ title, url }) => {
    const key = title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (!key || urls.has(url) || titles.has(key)) return false;
    urls.add(url);
    titles.add(key);
    return true;
  }).slice(0, 300);
}

export async function loadSourceHeadlines(fallback, { now = Date.now(), fetchFeed = fetch } = {}) {
  try {
    const response = await fetchFeed(CANONICAL_FEED, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(2500),
    });
    if (response.ok) {
      const feed = await response.json();
      const updated = Date.parse(feed?.updatedAt);
      if (feed?.ok === true && updated >= now - DAY_MS / 2 && updated <= now + CLOCK_SKEW_MS) {
        const items = normalizeHeadlines(feed.items, now);
        if (items.length) return { items, updatedAt: new Date(updated).toISOString() };
      }
    }
  } catch {
    // Keep source links available from the last bundled snapshot during an upstream outage.
  }

  return { items: normalizeHeadlines(fallback, now), updatedAt: null };
}
