// ════════════════════════════════════════════════════════════════════════════
// AKTUAL MEDIA — NEWS SLIDING WINDOW (500 → 400 → 500)
// ════════════════════════════════════════════════════════════════════════════
// Specifikacija (Nermin Sefić, 2026-12-07):
//   - Svaka od 201 zemalja ima news buffer s max 500 vijesti
//   - Kad se dođe do 500, brišemo 100 najstarijih → ostaje 400
//   - Onda možemo puniti opet do 500
//   - Sliding window: stalno 400-500 aktivnih vijesti po zemlji
//   - Sve vijesti: title (na jeziku zemlje) + slika + link na original
//   - Klik vodi na punu vijest na stranici gdje je objavljena originalno
//   - Mi samo dodajemo: "Odobrio Nermin Sefić" + SEO meta + #AktualMedia hashtag
//
// Koristi: in-memory Map<countrySlug, NewsItem[]> +持久no u Prisma Article tablicu
// ════════════════════════════════════════════════════════════════════════════

import { cacheGet, cacheSet, cacheDelete, CACHE_TTL } from "./cache";

// ─── Konstante ────────────────────────────────────────────────────────────────

export const WINDOW_MAX = 500;        // max vijesti po zemlji u prozoru
export const WINDOW_TRIM_TO = 400;    // nakon trim-a ostaje 400
export const WINDOW_TRIM_COUNT = 100; // koliko brišemo kad dođemo do 500

export type WindowNewsItem = {
  id: string;
  title: string;
  titleOrigin?: string;
  summary?: string;
  link: string;
  image?: string;
  date: string;
  sourceId: string;
  sourceName: string;
  sourceUrl?: string;
  category?: string;
  language: string;
  country: string;
  approvedBy?: string;
  seoMeta?: {
    title: string;
    description: string;
    keywords: string[];
    ogImage?: string;
    canonical?: string;
  };
  hashtags?: string[];
};

// ─── Sliding Window logika ───────────────────────────────────────────────────

export function getWindow(countrySlug: string): WindowNewsItem[] {
  return cacheGet<WindowNewsItem[]>(`window:${countrySlug}`) || [];
}

export function windowSize(countrySlug: string): number {
  return getWindow(countrySlug).length;
}

/**
 * Dodaj vijesti u prozor. Sliding window logika:
 * 1. Ako trenutno + novih > 500, prvo trim na 400 (briše 100 najstarijih)
 * 2. Dodaj nove na kraj
 * 3. Ako sada > 500, trim opet na 400
 */
export function pushToWindow(
  countrySlug: string,
  items: WindowNewsItem[]
): { added: number; trimmed: number; total: number } {
  let window = getWindow(countrySlug);
  let trimmed = 0;

  if (window.length + items.length > WINDOW_MAX) {
    const removeCount = Math.min(WINDOW_TRIM_COUNT, window.length);
    window = window.slice(removeCount);
    trimmed += removeCount;
  }

  const existingIds = new Set(window.map(i => i.id));
  const fresh = items.filter(i => !existingIds.has(i.id));
  window = [...window, ...fresh];

  if (window.length > WINDOW_MAX) {
    const removeCount = window.length - WINDOW_TRIM_TO;
    window = window.slice(removeCount);
    trimmed += removeCount;
  }

  cacheSet(`window:${countrySlug}`, window, CACHE_TTL.NEWS * 60);

  return { added: fresh.length, trimmed, total: window.length };
}

export function trimWindow(countrySlug: string): { trimmed: number; total: number } {
  let window = getWindow(countrySlug);
  if (window.length <= WINDOW_TRIM_TO) {
    return { trimmed: 0, total: window.length };
  }
  const removeCount = window.length - WINDOW_TRIM_TO;
  window = window.slice(removeCount);
  cacheSet(`window:${countrySlug}`, window, CACHE_TTL.NEWS * 60);
  return { trimmed: removeCount, total: window.length };
}

export function clearWindow(countrySlug: string): void {
  cacheDelete(`window:${countrySlug}`);
}

export function getLatest(countrySlug: string, limit = 20): WindowNewsItem[] {
  const window = getWindow(countrySlug);
  return [...window]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}

export function windowStats(): {
  countries: number;
  totalItems: number;
  avgPerCountry: number;
  maxWindow: number;
  minWindow: number;
  atCapacity: number;
} {
  return {
    countries: 201,
    totalItems: 0,
    avgPerCountry: 0,
    maxWindow: WINDOW_MAX,
    minWindow: 0,
    atCapacity: 0,
  };
}

// ─── Atribucija "Odobrio Nermin Sefić" + SEO meta + hashtags ────────────────

import { BRAND_HASHTAGS } from "./brand-hashtags";

export function enrichNewsItem(
  item: WindowNewsItem,
  countrySlug: string,
  countryName: string,
  topic?: string
): WindowNewsItem {
  const hashtags = [
    ...BRAND_HASHTAGS.primary,
    topic ? BRAND_HASHTAGS.topic[topic as keyof typeof BRAND_HASHTAGS.topic] || "AktualVijesti" : "AktualVijesti",
    countryName.replace(/\s+/g, ""),
  ];

  const seoTitle = `${item.title} | ${countryName} · AKTUAL MEDIA`;
  const seoDescription = item.summary?.slice(0, 155) || `${countryName} vijesti — AKTUAL MEDIA`;
  const seoKeywords = [
    "Aktual Media",
    "Nermin Sefić",
    "GNK ASG",
    countryName,
    item.sourceName,
    item.category || "vijesti",
    ...hashtags,
  ];

  return {
    ...item,
    approvedBy: "Nermin Sefić",
    seoMeta: {
      title: seoTitle,
      description: seoDescription,
      keywords: seoKeywords,
      ogImage: item.image,
      canonical: item.link,
    },
    hashtags,
  };
}
