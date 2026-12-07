// ════════════════════════════════════════════════════════════════════════════
// AKTUAL MEDIA — ARTICLE ROTATION ENGINE
// Pametna rotacija članaka sa weighted scoring, time-decay, source diversity
// ════════════════════════════════════════════════════════════════════════════
// Specifikacija (Nermin Sefić, 2026-12-07):
//   - Weighted scoring:
//       score = recency(0..1) × 0.4
//             + source_diversity × 0.2
//             + image_presence × 0.15
//             + breaking_flag × 0.25
//   - Time-decay: stariji od 2h → -50%; stariji od 6h → -90%
//   - Source diversity: max 2 članka iz istog source-a u top 10
//   - Breaking pinning: "BREAKING/URGENT/VAŽNO" → pin na top 15 min
//   - 4 moda: latest / trending / diverse / breaking
//   - Per-user personalization (localStorage): tema kliknuta → +0.3 score 30 min
// ════════════════════════════════════════════════════════════════════════════

import { getWindow, WindowNewsItem } from "./news-window";

// ─── Tipovi ──────────────────────────────────────────────────────────────────

export type RotationMode = "latest" | "trending" | "diverse" | "breaking";

export type ScoredArticle = WindowNewsItem & {
  _score: number;
  _rank: number;
  _breaking: boolean;
  _ageMinutes: number;
};

export type RotationResult = {
  items: ScoredArticle[];
  mode: RotationMode;
  totalCount: number;
  breakingCount: number;
  rotatedAt: string;
};

export type UserPrefs = {
  clickedTopics: Record<string, number>;
  clickedSources: Record<string, number>;
  lastClickAt: number;
};

// ─── Konstante ────────────────────────────────────────────────────────────────

const SCORE_WEIGHTS = {
  recency: 0.4,
  sourceDiversity: 0.2,
  imagePresence: 0.15,
  breaking: 0.25,
};

const TIME_DECAY = {
  halfLifeMinutes: 120,
  floorMinutes: 360,
};

const BREAKING_PATTERNS = [
  /\bBREAKING\b/i,
  /\bURGENT\b/i,
  /\bVAŽNO\b/i,
  /\bEKSPRESNO\b/i,
  /\bUPRAVO SADA\b/i,
  /\bJUST IN\b/i,
  /\bEXCLUSIVE\b/i,
  /\bEKSKLUZIVA\b/i,
  /\bNAJNOVIJE\b/i,
];

const USER_PREFS_DECAY_MIN = 30;

// ─── Scoring ─────────────────────────────────────────────────────────────────

export function scoreArticle(
  article: WindowNewsItem,
  sourceCount: Record<string, number>,
  userPrefs?: UserPrefs
): ScoredArticle {
  const now = Date.now();
  const articleTime = new Date(article.date).getTime();
  const ageMinutes = Math.max(0, (now - articleTime) / 60000);

  let recencyScore: number;
  if (ageMinutes < 30) {
    recencyScore = 1.0;
  } else if (ageMinutes < TIME_DECAY.halfLifeMinutes) {
    recencyScore = 1.0 - (0.5 * (ageMinutes - 30)) / (TIME_DECAY.halfLifeMinutes - 30);
  } else if (ageMinutes < TIME_DECAY.floorMinutes) {
    recencyScore = 0.5 - (0.4 * (ageMinutes - TIME_DECAY.halfLifeMinutes)) / (TIME_DECAY.floorMinutes - TIME_DECAY.halfLifeMinutes);
  } else {
    recencyScore = 0.1;
  }

  const thisSourceCount = sourceCount[article.sourceId] || 0;
  const diversityScore = Math.max(0, 1 - thisSourceCount * 0.3);

  const imageScore = article.image && article.image.length > 0 ? 1.0 : 0.0;

  const isBreaking = BREAKING_PATTERNS.some(p => p.test(article.title));
  const breakingScore = isBreaking ? 1.0 : 0.0;

  let personalBoost = 0;
  if (userPrefs && userPrefs.lastClickAt) {
    const sinceClickMin = (now - userPrefs.lastClickAt) / 60000;
    if (sinceClickMin < USER_PREFS_DECAY_MIN) {
      const decay = 1 - sinceClickMin / USER_PREFS_DECAY_MIN;
      const topicClicks = userPrefs.clickedTopics[article.category || ""] || 0;
      const sourceClicks = userPrefs.clickedSources[article.sourceId] || 0;
      personalBoost = decay * 0.3 * Math.min(1, (topicClicks + sourceClicks) / 3);
    }
  }

  const baseScore =
    recencyScore * SCORE_WEIGHTS.recency +
    diversityScore * SCORE_WEIGHTS.sourceDiversity +
    imageScore * SCORE_WEIGHTS.imagePresence +
    breakingScore * SCORE_WEIGHTS.breaking;

  const _score = baseScore + personalBoost;

  return {
    ...article,
    _score,
    _rank: 0,
    _breaking: isBreaking,
    _ageMinutes: ageMinutes,
  };
}

// ─── Source diversity constraint ─────────────────────────────────────────────

function applySourceDiversity(
  scored: ScoredArticle[],
  limit: number,
  maxPerSource = 2
): ScoredArticle[] {
  const result: ScoredArticle[] = [];
  const sourceCount: Record<string, number> = {};

  for (const a of scored) {
    if (result.length >= limit) break;
    const cnt = sourceCount[a.sourceId] || 0;
    if (cnt < maxPerSource) {
      result.push(a);
      sourceCount[a.sourceId] = cnt + 1;
    }
  }

  if (result.length < limit) {
    for (const a of scored) {
      if (result.length >= limit) break;
      if (!result.includes(a)) result.push(a);
    }
  }

  return result;
}

// ─── Main rotation function ──────────────────────────────────────────────────

export function rotateArticles(
  countrySlug: string,
  limit = 50,
  mode: RotationMode = "trending",
  userPrefs?: UserPrefs
): RotationResult {
  const window = getWindow(countrySlug);
  if (!window || window.length === 0) {
    return {
      items: [],
      mode,
      totalCount: 0,
      breakingCount: 0,
      rotatedAt: new Date().toISOString(),
    };
  }

  const sourceCount: Record<string, number> = {};
  for (const a of window) {
    sourceCount[a.sourceId] = (sourceCount[a.sourceId] || 0) + 1;
  }

  let scored = window.map(a => scoreArticle(a, sourceCount, userPrefs));

  switch (mode) {
    case "latest":
      scored = scored.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      break;

    case "trending":
      scored = scored.sort((a, b) => b._score - a._score);
      break;

    case "diverse":
      scored = scored.sort((a, b) => b._score - a._score);
      scored = applySourceDiversity(scored, limit, 2);
      scored = scored.map((a, i) => ({ ...a, _rank: i + 1 }));
      return {
        items: scored.slice(0, limit),
        mode,
        totalCount: window.length,
        breakingCount: scored.filter(a => a._breaking).length,
        rotatedAt: new Date().toISOString(),
      };

    case "breaking":
      scored = scored.filter(a => a._breaking).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      scored = scored.map((a, i) => ({ ...a, _rank: i + 1 }));
      return {
        items: scored.slice(0, limit),
        mode,
        totalCount: window.length,
        breakingCount: scored.length,
        rotatedAt: new Date().toISOString(),
      };
  }

  scored = scored.map((a, i) => ({ ...a, _rank: i + 1 }));

  return {
    items: scored.slice(0, limit),
    mode,
    totalCount: window.length,
    breakingCount: scored.filter(a => a._breaking).length,
    rotatedAt: new Date().toISOString(),
  };
}

// ─── Breaking news ticker ────────────────────────────────────────────────────

export function getBreakingTicker(countrySlug: string, limit = 5): ScoredArticle[] {
  const window = getWindow(countrySlug);
  if (!window) return [];
  const sourceCount: Record<string, number> = {};
  return window
    .map(a => scoreArticle(a, sourceCount))
    .filter(a => a._breaking)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}

// ─── Multi-country rotation ─────────────────────────────────────────────────

export function rotateMultiCountry(
  countrySlugs: string[],
  limit = 50,
  mode: RotationMode = "trending",
  userPrefs?: UserPrefs
): RotationResult {
  const allArticles: WindowNewsItem[] = [];
  for (const slug of countrySlugs) {
    const w = getWindow(slug);
    if (w) allArticles.push(...w);
  }

  if (allArticles.length === 0) {
    return {
      items: [],
      mode,
      totalCount: 0,
      breakingCount: 0,
      rotatedAt: new Date().toISOString(),
    };
  }

  const sourceCount: Record<string, number> = {};
  for (const a of allArticles) {
    sourceCount[a.sourceId] = (sourceCount[a.sourceId] || 0) + 1;
  }

  let scored = allArticles.map(a => scoreArticle(a, sourceCount, userPrefs));

  if (mode === "latest") {
    scored = scored.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  } else if (mode === "breaking") {
    scored = scored.filter(a => a._breaking).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    scored = scored.map((a, i) => ({ ...a, _rank: i + 1 }));
    return {
      items: scored.slice(0, limit),
      mode,
      totalCount: allArticles.length,
      breakingCount: scored.length,
      rotatedAt: new Date().toISOString(),
    };
  } else if (mode === "diverse") {
    scored = scored.sort((a, b) => b._score - a._score);
    scored = applySourceDiversity(scored, limit, 2);
    scored = scored.map((a, i) => ({ ...a, _rank: i + 1 }));
    return {
      items: scored.slice(0, limit),
      mode,
      totalCount: allArticles.length,
      breakingCount: scored.filter(a => a._breaking).length,
      rotatedAt: new Date().toISOString(),
    };
  } else {
    scored = scored.sort((a, b) => b._score - a._score);
  }

  scored = scored.map((a, i) => ({ ...a, _rank: i + 1 }));

  return {
    items: scored.slice(0, limit),
    mode,
    totalCount: allArticles.length,
    breakingCount: scored.filter(a => a._breaking).length,
    rotatedAt: new Date().toISOString(),
  };
}

// ─── User prefs ─────────────────────────────────────────────────────────────

export function recordArticleClick(
  prefs: UserPrefs,
  article: WindowNewsItem
): UserPrefs {
  const now = Date.now();
  const topic = article.category || "vijesti";
  const sourceId = article.sourceId;

  return {
    lastClickAt: now,
    clickedTopics: {
      ...prefs.clickedTopics,
      [topic]: (prefs.clickedTopics[topic] || 0) + 1,
    },
    clickedSources: {
      ...prefs.clickedSources,
      [sourceId]: (prefs.clickedSources[sourceId] || 0) + 1,
    },
  };
}

export function emptyUserPrefs(): UserPrefs {
  return {
    clickedTopics: {},
    clickedSources: {},
    lastClickAt: 0,
  };
}

// ─── Top topics ─────────────────────────────────────────────────────────────

export function getTopTopics(countrySlug: string, limit = 10): Array<{ topic: string; count: number; trendingScore: number }> {
  const window = getWindow(countrySlug);
  if (!window) return [];

  const now = Date.now();
  const topicStats: Record<string, { count: number; totalRecency: number }> = {};

  for (const a of window) {
    const topic = a.category || "vijesti";
    if (!topicStats[topic]) topicStats[topic] = { count: 0, totalRecency: 0 };
    topicStats[topic].count += 1;
    const ageMin = (now - new Date(a.date).getTime()) / 60000;
    const recency = Math.max(0, 1 - ageMin / 360);
    topicStats[topic].totalRecency += recency;
  }

  return Object.entries(topicStats)
    .map(([topic, stats]) => ({
      topic,
      count: stats.count,
      trendingScore: stats.totalRecency,
    }))
    .sort((a, b) => b.trendingScore - a.trendingScore)
    .slice(0, limit);
}

// ════════════════════════════════════════════════════════════════════════════
// END article-rotation.ts
// ════════════════════════════════════════════════════════════════════════════
