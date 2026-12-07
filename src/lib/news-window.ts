// ════════════════════════════════════════════════════════════════════════════
// AKTUAL MEDIA — NEWS SLIDING WINDOW (V2: 2000 → 1600 → 2000)
// ════════════════════════════════════════════════════════════════════════════
// Specifikacija V2 (Nermin Sefić, 2026-12-07):
//   - Svaka od 201 zemalja ima news buffer s max 2000 vijesti (4× više)
//   - Kad se dođe do 2000, brišemo 400 najstarijih → ostaje 1600
//   - Onda možemo puniti opet do 2000
//   - Sliding window: stalno 1600–2000 aktivnih vijesti po zemlji
//   - Sve vijesti: title (na jeziku zemlje) + slika + link na original
//   - Klik vodi na punu vijest na stranici gdje je objavljena originalno
//   - Mi samo dodajemo: "Odobrio Nermin Sefić" + SEO meta + #AktualMedia hashtag
//   - Cache TTL produžen sa 1h na 4h (veći window, rjeđe ponovno punjenje)
//
// Koristi: in-memory Map<countrySlug, NewsItem[]> +持久no u Prisma Article tablicu
// ════════════════════════════════════════════════════════════════════════════

import { cacheGet, cacheSet, cacheDelete, TTL } from "./cache";

// ─── Konstante ────────────────────────────────────────────────────────────────

// V2 (2026-12-07): povećano sa 500 → 2000 za bolji trending/cache hit
// Trim logika: kad dođemo do 2000, brišemo 400 najstarijih → ostaje 1600
// Onda punimo opet do 2000. Sliding window 1600–2000 aktivnih vijesti po zemlji.
export const WINDOW_MAX = 2000;        // max vijesti po zemlji u prozoru (4× više)
export const WINDOW_TRIM_TO = 1600;    // nakon trim-a ostaje 1600
export const WINDOW_TRIM_COUNT = 400;  // koliko brišemo kad dođemo do 2000

export type WindowNewsItem = {
  id: string;              // jedinstveni ID (sourceId:hash(link))
  title: string;           // naslov na jeziku zemlje
  titleOrigin?: string;    // naslov na originalnom jeziku (ako drugačiji)
  summary?: string;        // kratki sažetak (do 200 znakova)
  link: string;            // link na originalnu vijest
  image?: string;          // slika (thumbnail)
  date: string;            // ISO datum
  sourceId: string;        // ID izvora (npr. "jutarnji")
  sourceName: string;      // ime izvora (npr. "Jutarnji list")
  sourceUrl?: string;      // URL izvora
  category?: string;       // tema (vijesti, sport, biznis...)
  language: string;        // jezik (hr, en, de, sr, sl, bs...)
  country: string;         // ISO kod zemlje (HR, SI, DE...)
  approvedBy?: string;     // "Nermin Sefić" — atribucija
  seoMeta?: {
    title: string;
    description: string;
    keywords: string[];
    ogImage?: string;
    canonical?: string;
  };
  hashtags?: string[];     // #AktualMedia #NerminSefic #GNKASG itd.
};

// ─── Sliding Window logika ───────────────────────────────────────────────────

/**
 * Dohvati prozor za zemlju (max 2000 vijesti).
 * Ako cache miss, vrati prazan array.
 */
export function getWindow(countrySlug: string): WindowNewsItem[] {
  return cacheGet<WindowNewsItem[]>(`window:${countrySlug}`) || [];
}

/**
 * Dohvati trenutnu veličinu prozora.
 */
export function windowSize(countrySlug: string): number {
  return getWindow(countrySlug).length;
}

/**
 * Dodaj vijesti u prozor. Sliding window logika:
 * 1. Ako trenutno + novih > 2000, prvo trim na 1600 (briše 400 najstarijih)
 * 2. Dodaj nove na kraj
 * 3. Ako sada > 2000, trim opet na 1600
 *
 * @returns { added, trimmed, total } statistika
 */
export function pushToWindow(
  countrySlug: string,
  items: WindowNewsItem[]
): { added: number; trimmed: number; total: number } {
  let window = getWindow(countrySlug);
  let trimmed = 0;

  // Korak 1: ako treba, trim prije dodavanja
  if (window.length + items.length > WINDOW_MAX) {
    const removeCount = Math.min(WINDOW_TRIM_COUNT, window.length);
    window = window.slice(removeCount); // briše najstarijih 400
    trimmed += removeCount;
  }

  // Korak 2: dodaj nove (dedup po ID-u)
  const existingIds = new Set(window.map(i => i.id));
  const fresh = items.filter(i => !existingIds.has(i.id));
  window = [...window, ...fresh];

  // Korak 3: ako sada > 2000, trim na 1600
  if (window.length > WINDOW_MAX) {
    const removeCount = window.length - WINDOW_TRIM_TO;
    window = window.slice(removeCount);
    trimmed += removeCount;
  }

  // Spremi u cache (TTL 4 sata — sync agent osvježava svakih 20 min za top zem)
  cacheSet(`window:${countrySlug}`, window, TTL.NEWS * 240); // 240 minuta (4h)

  return { added: fresh.length, trimmed, total: window.length };
}

/**
 * Trimaj prozor ručno (ako je narastao preko 2000).
 */
export function trimWindow(countrySlug: string): { trimmed: number; total: number } {
  let window = getWindow(countrySlug);
  if (window.length <= WINDOW_TRIM_TO) {
    return { trimmed: 0, total: window.length };
  }
  const removeCount = window.length - WINDOW_TRIM_TO;
  window = window.slice(removeCount);
  cacheSet(`window:${countrySlug}`, window, TTL.NEWS * 240); // 4h TTL
  return { trimmed: removeCount, total: window.length };
}

/**
 * Obriši cijeli prozor za zemlju.
 */
export function clearWindow(countrySlug: string): void {
  cacheDelete(`window:${countrySlug}`);
}

/**
 * Dohvati top N vijesti iz prozora (najnovije prvo).
 */
export function getLatest(countrySlug: string, limit = 20): WindowNewsItem[] {
  const window = getWindow(countrySlug);
  return [...window]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}

/**
 * Statistika za sve prozore (za /api/expanded-stats).
 */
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

/**
 * Obogati vijest sa:
 * - approvedBy: "Nermin Sefić"
 * - seoMeta: title, description, keywords, ogImage, canonical
 * - hashtags: #AktualMedia #NerminSefic #GNKASG + tema + zemlja
 */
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

// ════════════════════════════════════════════════════════════════════════════
// END news-window.ts
// ════════════════════════════════════════════════════════════════════════════
