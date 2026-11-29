import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSourceHeadlines, normalizeHeadlines } from "../src/source-headlines.mjs";

const now = Date.parse("2026-11-29T13:00:00Z");
const item = {
  title: "Pregled digitalnih usluga",
  sourceTitle: "Izvorni izdavač",
  link: "https://example.test/vijesti?id=5&utm_source=rss#naslov",
  publishedAt: "2026-11-29T12:30:00Z",
};
const fallback = [{ title: "Ranije spremljen naslov", source: "Arhiva", url: "https://example.test/arhiva", date: "2026-11-28T13:00:00Z" }];

test("normalize both feed formats and exclude stale, unsafe or duplicate headlines", () => {
  const items = normalizeHeadlines([
    null, item, { ...item, title: "PREGLED DIGITALNIH USLUGA!" },
    { ...item, title: "Stariji naslov", publishedAt: "2026-11-24T13:00:00Z" },
    { ...item, title: "Neispravna poveznica", link: "javascript:void(0)" },
    ...fallback,
  ], now);
  assert.deepEqual(items.map(({ url }) => url), ["https://example.test/vijesti?id=5", fallback[0].url]);
});

test("fetch the existing portal feed with the actual production response shape", async () => {
  const data = await loadSourceHeadlines(fallback, {
    now,
    fetchFeed: async (url, options) => {
      assert.equal(url, "https://gnk-asg.hr/data/news.json");
      assert.equal(options.redirect, "error");
      return Response.json({ ok: true, updatedAt: "2026-11-29T12:40:00Z", items: [item] });
    },
  });
  assert.equal(data.items[0].title, item.title);
  assert.equal(data.updatedAt, "2026-11-29T12:40:00.000Z");
});

test("keep the last usable snapshot through error, invalid data and stale feed", async () => {
  const upstreamFailures = [
    () => { throw Error("Offline"); },
    () => new Response(null, { status: 503 }),
    () => Response.json({ ok: true, updatedAt: "2026-11-27T12:00:00Z", items: [item] }),
    () => Response.json({ ok: true, updatedAt: "2026-11-29T12:40:00Z", items: [] }),
  ];
  for (const fetchFeed of upstreamFailures) {
    const data = await loadSourceHeadlines(fallback, { now, fetchFeed });
    assert.equal(data.items[0].title, fallback[0].title);
    assert.equal(data.updatedAt, null);
  }
  const expired = await loadSourceHeadlines(fallback, { now: now + 4 * 86400000, fetchFeed: upstreamFailures[0] });
  assert.deepEqual(expired, { items: [], updatedAt: null });
});
