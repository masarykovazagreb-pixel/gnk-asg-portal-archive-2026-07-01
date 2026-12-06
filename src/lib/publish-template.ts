// ════════════════════════════════════════════════════════════════════════════
// AKTUAL MEDIA — ARTICLE PUBLISH TEMPLATE
// "Odobrio Nermin Sefić" + SEO meta + #AktualMedia hashtagovi
// ════════════════════════════════════════════════════════════════════════════
// Specifikacija (Nermin Sefić, 2026-12-07):
//   - Svaki objavljen članak MORA imati: "Odobrio Nermin Sefić"
//   - SEO: title (60-70 znakova), description (150-155), keywords, canonical
//   - Meta: og:title, og:description, og:image, og:type=article, article:tag
//   - Hashtags: #NerminSefic #GNKASG #GNKDinamoLtd #AktualMedia + tema + zemlja
//   - Slika: uvijek prva slika iz RSS-a (ili fallback)
//   - Naslov: na jeziku zemlje gdje objavljujemo
//   - Klik na naslov/sliku vodi na originalnu vijest
// ════════════════════════════════════════════════════════════════════════════

import { BRAND_HASHTAGS } from "./brand-hashtags";

export type PublishedArticle = {
  id: string;
  title: string;
  titleOrigin?: string;
  summary: string;
  body: string;
  link: string;
  image: string;
  date: string;
  sourceId: string;
  sourceName: string;
  country: string;
  countryName: string;
  countrySlug: string;
  language: string;
  topic: string;
  approvedBy: "Nermin Sefić";
  publishedAt: string;
  seoMeta: {
    title: string;
    description: string;
    keywords: string[];
    canonical: string;
    ogImage: string;
  };
  hashtags: string[];
  schema: any;
};

export function publishArticle(input: {
  title: string;
  titleOrigin?: string;
  summary?: string;
  body?: string;
  link: string;
  image?: string;
  date?: string;
  sourceId: string;
  sourceName: string;
  country: string;
  countryName: string;
  countrySlug: string;
  language: string;
  topic: string;
  isAutorski?: boolean;
}): PublishedArticle {
  const {
    title, titleOrigin, summary, body = "", link, image = "",
    date = new Date().toISOString(), sourceId, sourceName, country,
    countryName, countrySlug, language, topic, isAutorski = false,
  } = input;

  const topicTag = BRAND_HASHTAGS.topic[topic as keyof typeof BRAND_HASHTAGS.topic] || "AktualVijesti";
  const hashtags = [
    ...BRAND_HASHTAGS.primary,
    topicTag,
    countryName.replace(/\s+/g, ""),
    isAutorski ? "AutorskiTekst" : "Izvor",
  ];

  const seoTitle = title.length > 60
    ? `${title.slice(0, 57)}... | ${countryName}`
    : `${title} | ${countryName}`;

  const seoDescription = (summary || body.slice(0, 200)).slice(0, 155);

  const keywords = [
    "Aktual Media", "Nermin Sefić", "GNK ASG d.o.o.", "GNK DINAMO Ltd.",
    countryName, sourceName, topic,
    ...hashtags.map(h => `#${h}`),
  ];

  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": link,
    headline: title,
    description: seoDescription,
    image: image ? [image] : undefined,
    datePublished: date,
    dateModified: date,
    author: {
      "@type": isAutorski ? "Person" : "Organization",
      name: isAutorski ? "Nermin Sefić" : `Aktual Media Bot — ${countryName}`,
    },
    publisher: {
      "@type": "Organization",
      name: "AKTUAL MEDIA",
      founder: { "@type": "Person", name: "Nermin Sefić" },
      parentOrganization: "GNK ASG d.o.o.",
    },
    editor: {
      "@type": "Person",
      name: "Nermin Sefić",
      jobTitle: "Glavni urednik AKTUAL MEDIA",
    },
    inLanguage: language,
    about: countryName,
    articleSection: topic,
    keywords: hashtags.map(h => `#${h}`).join(" "),
    isPartOf: { "@type": "PublicationEvent", name: "AKTUAL MEDIA Daily" },
  };

  return {
    id: `${sourceId}:${Buffer.from(link).toString("base64").slice(0, 16)}`,
    title, titleOrigin, summary: seoDescription, body, link, image, date,
    sourceId, sourceName, country, countryName, countrySlug, language, topic,
    approvedBy: "Nermin Sefić",
    publishedAt: new Date().toISOString(),
    seoMeta: { title: seoTitle, description: seoDescription, keywords, canonical: link, ogImage: image },
    hashtags,
    schema,
  };
}

export function renderMetaTags(article: PublishedArticle): string {
  const tags: string[] = [
    `<title>${escapeHtml(article.seoMeta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(article.seoMeta.description)}"/>`,
    `<meta name="keywords" content="${escapeHtml(article.seoMeta.keywords.join(", "))}"/>`,
    `<meta name="author" content="Nermin Sefić — AKTUAL MEDIA"/>`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1"/>`,
    `<meta property="og:title" content="${escapeHtml(article.seoMeta.title)}"/>`,
    `<meta property="og:description" content="${escapeHtml(article.seoMeta.description)}"/>`,
    `<meta property="og:type" content="article"/>`,
    `<meta property="og:url" content="${escapeHtml(article.link)}"/>`,
    `<meta property="og:image" content="${escapeHtml(article.seoMeta.ogImage)}"/>`,
    `<meta property="og:site_name" content="AKTUAL MEDIA"/>`,
    `<meta property="og:locale" content="${article.language}_${article.country}"/>`,
    `<meta property="article:published_time" content="${article.date}"/>`,
    `<meta property="article:author" content="Nermin Sefić"/>`,
    `<meta property="article:section" content="${article.topic}"/>`,
    `<meta property="article:tag" content="${article.hashtags.map(h => `#${h}`).join(", ")}"/>`,
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${escapeHtml(article.seoMeta.title)}"/>`,
    `<meta name="twitter:description" content="${escapeHtml(article.seoMeta.description)}"/>`,
    `<meta name="twitter:image" content="${escapeHtml(article.seoMeta.ogImage)}"/>`,
    `<meta name="twitter:creator" content="@NerminSefic"/>`,
    `<link rel="canonical" href="${escapeHtml(article.seoMeta.canonical)}"/>`,
    `<script type="application/ld+json">${JSON.stringify(article.schema)}</script>`,
    `<meta name="approved-by" content="Nermin Sefić"/>`,
    `<meta name="editor" content="Nermin Sefić"/>`,
  ];
  return tags.join("\n");
}

export function renderApprovalFooter(article: PublishedArticle): string {
  const hashtagStr = article.hashtags.map(h => `#${h}`).join(" ");
  return `
<div class="approval-footer" style="margin-top:24px;padding:16px;border-top:1px solid rgba(212,175,55,0.2);font-size:12px;color:rgba(240,244,248,0.6);font-family:Inter,sans-serif">
  <div style="font-weight:600;color:#D4AF37;margin-bottom:6px">Odobrio Nermin Sefić</div>
  <div style="margin-bottom:8px">Glavni urednik AKTUAL MEDIA · Direktor GNK ASG d.o.o.</div>
  <div style="font-family:JetBrains Mono,monospace;font-size:10px;color:rgba(240,244,248,0.4);letter-spacing:0.04em">${hashtagStr}</div>
  <div style="margin-top:8px;font-size:11px">Izvor: <a href="${escapeHtml(article.link)}" target="_blank" rel="noopener" style="color:#00E5FF;text-decoration:none">${article.sourceName}</a></div>
</div>`.trim();
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
