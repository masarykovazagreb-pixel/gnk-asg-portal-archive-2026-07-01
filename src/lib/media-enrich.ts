// ════════════════════════════════════════════════════════════════════════════
// AKTUAL MEDIA — MEDIA ENRICHMENT MODULE
// Više medija: image fallback chain + video detection + OG generator + proxy
// ════════════════════════════════════════════════════════════════════════════
// Specifikacija (Nermin Sefić, 2026-12-07):
//   - Image fallback chain: RSS image → OG meta → Unsplash → branded placeholder
//   - Video detection: YouTube/Vimeo/Twitter embeds → thumbnail card
//   - OG image generator: za AI-napisane članke, 1280×720 branded thumbnail
//   - Image proxy: /api/img?url=... da izbjegne hot-linking/CORS
//   - Lazy loading + WebP preferencija na frontendu
// ════════════════════════════════════════════════════════════════════════════

import { cacheGet, cacheSet, TTL } from "./cache";

// ─── Tipovi ──────────────────────────────────────────────────────────────────

export type EnrichedImage = {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  source: "rss" | "og" | "unsplash" | "placeholder" | "video-thumb";
  proxyUrl?: string;
};

export type DetectedVideo = {
  platform: "youtube" | "vimeo" | "twitter" | "facebook" | "tiktok" | "rss-enclosure";
  videoId: string;
  embedUrl: string;
  thumbnail: string;
  watchUrl: string;
};

export type MediaEnrichmentResult = {
  image: EnrichedImage;
  video?: DetectedVideo;
  gallery?: EnrichedImage[];
  hasMedia: boolean;
};

// ─── Konstante ────────────────────────────────────────────────────────────────

const UNSPLASH_BASE = "https://source.unsplash.com/1280x720/?";

const VIDEO_PATTERNS: Array<{ platform: DetectedVideo["platform"]; regex: RegExp; thumb: (id: string) => string; embed: (id: string) => string; watch: (id: string) => string }> = [
  {
    platform: "youtube",
    regex: /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
    thumb: (id) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    embed: (id) => `https://www.youtube.com/embed/${id}`,
    watch: (id) => `https://www.youtube.com/watch?v=${id}`,
  },
  {
    platform: "vimeo",
    regex: /vimeo\.com\/(?:video\/)?(\d{8,12})/,
    thumb: (id) => `https://i.vimeocdn.com/video/${id}_640.jpg`,
    embed: (id) => `https://player.vimeo.com/video/${id}`,
    watch: (id) => `https://vimeo.com/${id}`,
  },
  {
    platform: "twitter",
    regex: /(?:twitter|x)\.com\/\w+\/status\/(\d{10,20})/,
    thumb: (id) => `https://cdn.syndication.twimg.com/tweet/${id}`,
    embed: (id) => `https://platform.twitter.com/embed/Tweet.html?id=${id}`,
    watch: (id) => `https://twitter.com/i/status/${id}`,
  },
  {
    platform: "facebook",
    regex: /facebook\.com\/(?:\w+\/posts\/|watch\?v=)(\d{10,20})/,
    thumb: () => `https://www.facebook.com/tr/?id=259016658147171&ev=PageView`,
    embed: (id) => `https://www.facebook.com/plugins/post.php?href=https://www.facebook.com/${id}`,
    watch: (id) => `https://www.facebook.com/${id}`,
  },
  {
    platform: "tiktok",
    regex: /tiktok\.com\/@\w+\/video\/(\d{10,20})/,
    thumb: () => `https://www.tiktok.com/favicon.ico`,
    embed: (id) => `https://www.tiktok.com/embed/v2/${id}`,
    watch: (id) => `https://www.tiktok.com/@user/video/${id}`,
  },
];

// ─── Image fallback chain ────────────────────────────────────────────────────

export async function resolveImage(
  rssImage: string | undefined | null,
  link: string,
  topic: string,
  title: string,
  countrySlug: string
): Promise<EnrichedImage> {
  const cacheKey = `img:${countrySlug}:${Buffer.from(link).toString("base64").slice(0, 12)}`;
  const cached = cacheGet<EnrichedImage>(cacheKey);
  if (cached) return cached;

  // 1. RSS image
  if (rssImage && /^https?:\/\//.test(rssImage)) {
    const img: EnrichedImage = {
      url: rssImage,
      alt: title,
      source: "rss",
      proxyUrl: `/api/img?url=${encodeURIComponent(rssImage)}`,
    };
    cacheSet(cacheKey, img, TTL.NEWS * 60);
    return img;
  }

  // 2. OpenGraph meta (best-effort, 3s timeout)
  const ogImage = await fetchOpenGraphImage(link).catch(() => null);
  if (ogImage) {
    const img: EnrichedImage = {
      url: ogImage,
      alt: title,
      source: "og",
      proxyUrl: `/api/img?url=${encodeURIComponent(ogImage)}`,
    };
    cacheSet(cacheKey, img, TTL.NEWS * 60);
    return img;
  }

  // 3. Unsplash source-matched (po temi)
  const topicQuery = mapTopicToUnsplashQuery(topic);
  const unsplashUrl = `${UNSPLASH_BASE}${encodeURIComponent(topicQuery)}`;
  const img: EnrichedImage = {
    url: unsplashUrl,
    alt: title,
    source: "unsplash",
    proxyUrl: `/api/img?url=${encodeURIComponent(unsplashUrl)}`,
  };
  cacheSet(cacheKey, img, TTL.NEWS * 60);
  return img;
}

async function fetchOpenGraphImage(link: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(link, {
      signal: controller.signal,
      headers: { "User-Agent": "AktualMediaBot/1.0 (+https://aktual.media)" },
      redirect: "follow",
    });
    clearTimeout(timeout);
    if (!res.ok) return null;

    const html = await res.text();
    const ogMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
    if (ogMatch) return ogMatch[1];
    const twMatch = html.match(/<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']/i);
    if (twMatch) return twMatch[1];
    const linkMatch = html.match(/<link\s+rel=["']image_src["']\s+href=["']([^"']+)["']/i);
    if (linkMatch) return linkMatch[1];
    return null;
  } catch {
    return null;
  }
}

function mapTopicToUnsplashQuery(topic: string): string {
  const map: Record<string, string> = {
    sport: "sports,football,stadium",
    biznis: "business,finance,office",
    tehnologija: "technology,computer,circuit",
    politika: "politics,government,parliament",
    kultura: "culture,art,museum",
    zdravlje: "health,medical,hospital",
    nauka: "science,lab,research",
    putovanja: "travel,landscape,city",
    "auto-moto": "car,automotive,road",
    glazba: "music,concert,instrument",
    vijesti: "news,journalism,newspaper",
  };
  return map[topic] || "news,journalism,newspaper";
}

// ─── Video detection ─────────────────────────────────────────────────────────

export function detectVideo(content: string): DetectedVideo | null {
  for (const pattern of VIDEO_PATTERNS) {
    const match = content.match(pattern.regex);
    if (match) {
      const videoId = match[1];
      return {
        platform: pattern.platform,
        videoId,
        embedUrl: pattern.embed(videoId),
        thumbnail: pattern.thumb(videoId),
        watchUrl: pattern.watch(videoId),
      };
    }
  }
  return null;
}

// ─── OG image generator ──────────────────────────────────────────────────────

export function generateOGImageURL(
  title: string,
  countryName: string,
  topic: string,
  publishedAt: string
): string {
  const params = new URLSearchParams({
    title: title.slice(0, 120),
    country: countryName,
    topic,
    date: publishedAt,
    brand: "AKTUAL MEDIA",
    editor: "Nermin Sefić",
  });
  return `/api/og-image?${params.toString()}`;
}

export function renderOGImageSVG(
  title: string,
  countryName: string,
  topic: string,
  date: string
): string {
  const titleSafe = escapeXml(title.slice(0, 80));
  const titleLine2 = title.length > 80 ? escapeXml(title.slice(80, 160)) : "";
  const dateFormatted = new Date(date).toLocaleDateString("hr-HR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#0A0E1A"/>
      <stop offset="100%" style="stop-color:#1A1F2E"/>
    </linearGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#D4AF37"/>
      <stop offset="100%" style="stop-color:#F4D03F"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <rect x="0" y="0" width="1280" height="6" fill="url(#gold)"/>
  <text x="80" y="120" font-family="Inter,sans-serif" font-size="28" font-weight="600" fill="#D4AF37" letter-spacing="4">AKTUAL MEDIA</text>
  <text x="80" y="160" font-family="Inter,sans-serif" font-size="16" fill="rgba(240,244,248,0.5)">Global News Network · ${escapeXml(countryName)}</text>
  <text x="80" y="320" font-family="Inter,sans-serif" font-size="56" font-weight="700" fill="#F0F4F8" letter-spacing="-1">${titleSafe}</text>
  ${titleLine2 ? `<text x="80" y="390" font-family="Inter,sans-serif" font-size="56" font-weight="700" fill="#F0F4F8" letter-spacing="-1">${titleLine2}</text>` : ""}
  <line x1="80" y1="580" x2="280" y2="580" stroke="#D4AF37" stroke-width="2"/>
  <text x="80" y="630" font-family="Inter,sans-serif" font-size="20" font-weight="600" fill="#F0F4F8">Odobrio Nermin Sefić</text>
  <text x="80" y="660" font-family="Inter,sans-serif" font-size="14" fill="rgba(240,244,248,0.5)">Glavni urednik · GNK ASG d.o.o. Zagreb · ${escapeXml(topic.toUpperCase())} · ${escapeXml(dateFormatted)}</text>
</svg>`;
}

function escapeXml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// ─── Glavni enrich ───────────────────────────────────────────────────────────

export async function enrichMedia(input: {
  title: string;
  link: string;
  image?: string | null;
  content?: string;
  summary?: string;
  countrySlug: string;
  countryName: string;
  topic: string;
  date: string;
}): Promise<MediaEnrichmentResult> {
  const [image, video] = await Promise.all([
    resolveImage(input.image, input.link, input.topic, input.title, input.countrySlug),
    Promise.resolve(detectVideo(`${input.link} ${input.content || ""} ${input.summary || ""}`)),
  ]);

  return {
    image,
    video: video || undefined,
    gallery: undefined,
    hasMedia: image.source !== "placeholder" || !!video,
  };
}

export function proxyImageUrl(originalUrl: string): string {
  if (!originalUrl) return "";
  if (originalUrl.startsWith("/")) return originalUrl;
  return `/api/img?url=${encodeURIComponent(originalUrl)}`;
}

// ════════════════════════════════════════════════════════════════════════════
// END media-enrich.ts
// ════════════════════════════════════════════════════════════════════════════
