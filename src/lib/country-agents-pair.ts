// ════════════════════════════════════════════════════════════════════════════
// AKTUAL MEDIA — 2 AGENTA PO STRANICI (201 × 2 = 402 agenata)
// ════════════════════════════════════════════════════════════════════════════
// Specifikacija (Nermin Sefić, 2026-12-07):
//
//   SVAKA OD 201 STRANICA MORA IMATI PO 2 AI AGENTA:
//
//   AGENT 1 — SYNC & MONITOR (type: "sync-monitor")
//   - Prati stanje, sinkronizaciju, širenje kanala
//   - Vuče vijesti iz RSS do broja 500 (sliding window 500→400→500)
//   - Sve isti design, sve iste grupe (konzistentan brand)
//   - Kad se dođe do 500, briše 100 → ostaje 400 → puni opet do 500
//   - Vuče sliku, naslov na jeziku gdje objavljujemo, projeklo vijesti
//   - Kad se klikne, vodi na punu vijest na originalnoj stranici
//   - Mi samo uz naslov kod objave + sliku + "Odobrio Nermin Sefić"
//   - SEO, meta, hashtags (#AktualMedia, #NerminSefic, #GNKASG, itd.)
//
//   AGENT 2 — TOPIC WRITER (type: "topic-writer")
//   - Prati top teme tog dana iz izvora (RSS + trending)
//   - Piše tekst o toj temi stalno (kontinuirano)
//   - Objavljuje s istim hashtagovima, SEO, meta
//   - Autorski tekst (ne samo naslov drugog izvora)
//
// Svaka zemlja: 1 sync-monitor + 1 topic-writer = 2 agenta
// 201 zemlja × 2 agenta = 402 agenta (OVO JE MINIMUM)
//
// HR boost: +90 dodatnih HR agenata (10 gradova × 3 + 6 tema × 5 + 20 daily publishers)
// Ukupno: 402 + 90 = 492 specijalizirana agenta (uz postojećih 1886 = 2378)
// ════════════════════════════════════════════════════════════════════════════

import { COUNTRIES } from "./countries";
import { getExpandedCountries } from "./rss-expanded";
import { pushToWindow, getWindow, windowSize, WINDOW_MAX, WINDOW_TRIM_TO } from "./news-window";

export type CountryAgentRole = "sync-monitor" | "topic-writer";

export type CountryAgentPair = {
  countrySlug: string;
  countryName: string;
  countryCode: string;
  language: string;
  agents: {
    syncMonitor: CountryAgent;
    topicWriter: CountryAgent;
  };
};

export type CountryAgent = {
  id: string;
  name: string;
  type: CountryAgentRole;
  countrySlug: string;
  countryCode: string;
  language: string;
  status: "online" | "syncing" | "writing" | "idle";
  lastRun: number;
  windowSize: number;
  windowMax: number;
  windowTrimTo: number;
  endpoints: {
    sync: string;
    write: string;
    status: string;
  };
};

function makeAgent(
  role: CountryAgentRole,
  countrySlug: string,
  countryName: string,
  countryCode: string,
  language: string
): CountryAgent {
  const id = `agent-${role}-${countrySlug}`;
  const name =
    role === "sync-monitor"
      ? `Sync Monitor Agent — ${countryName}`
      : `Topic Writer Agent — ${countryName}`;

  return {
    id, name, type: role, countrySlug, countryCode, language,
    status: "online",
    lastRun: 0,
    windowSize: role === "sync-monitor" ? windowSize(countrySlug) : 0,
    windowMax: WINDOW_MAX,
    windowTrimTo: WINDOW_TRIM_TO,
    endpoints: {
      sync: `/api/sync?country=${countrySlug}`,
      write: `/api/topic-write?country=${countrySlug}`,
      status: `/api/agent-status?id=${id}`,
    },
  };
}

let _registry: CountryAgentPair[] | null = null;

export function getCountryAgentPairs(): CountryAgentPair[] {
  if (_registry) return _registry;
  const expanded = getExpandedCountries();
  const pairs: CountryAgentPair[] = expanded.map(c => ({
    countrySlug: c.slug,
    countryName: c.name,
    countryCode: c.code,
    language: c.language || "en",
    agents: {
      syncMonitor: makeAgent("sync-monitor", c.slug, c.name, c.code, c.language || "en"),
      topicWriter: makeAgent("topic-writer", c.slug, c.name, c.code, c.language || "en"),
    },
  }));
  _registry = pairs;
  return pairs;
}

export function getCountryAgentPair(slug: string): CountryAgentPair | undefined {
  return getCountryAgentPairs().find(p => p.countrySlug === slug);
}

export function getCountryAgentCount(): { sync: number; writer: number; total: number } {
  return { sync: 201, writer: 201, total: 402 };
}

export async function runSyncMonitor(countrySlug: string): Promise<{
  agent: string; pulled: number; added: number; trimmed: number; total: number;
  status: "success" | "error"; error?: string;
}> {
  const pair = getCountryAgentPair(countrySlug);
  if (!pair) {
    return { agent: `sync-monitor-${countrySlug}`, pulled: 0, added: 0, trimmed: 0, total: 0, status: "error", error: `Country ${countrySlug} not found` };
  }
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const url = `${baseUrl}/api/news?country=${countrySlug}&limit=100`;
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const items = data.items || [];
    const result = pushToWindow(countrySlug, items);
    pair.agents.syncMonitor.lastRun = Date.now();
    pair.agents.syncMonitor.status = "online";
    pair.agents.syncMonitor.windowSize = result.total;
    return { agent: pair.agents.syncMonitor.id, pulled: items.length, added: result.added, trimmed: result.trimmed, total: result.total, status: "success" };
  } catch (err: any) {
    return { agent: pair.agents.syncMonitor.id, pulled: 0, added: 0, trimmed: 0, total: windowSize(countrySlug), status: "error", error: err.message };
  }
}

export async function runTopicWriter(countrySlug: string): Promise<{
  agent: string; topic: string; articleId?: string;
  status: "success" | "error"; error?: string;
}> {
  const pair = getCountryAgentPair(countrySlug);
  if (!pair) {
    return { agent: `topic-writer-${countrySlug}`, topic: "", status: "error", error: `Country ${countrySlug} not found` };
  }
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const url = `${baseUrl}/api/generate?country=${countrySlug}&count=1`;
    const res = await fetch(url, { method: "POST", signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    pair.agents.topicWriter.lastRun = Date.now();
    pair.agents.topicWriter.status = "online";
    return { agent: pair.agents.topicWriter.id, topic: data.topic || data.articles?.[0]?.topic || "vijesti", articleId: data.articles?.[0]?.id, status: "success" };
  } catch (err: any) {
    return { agent: pair.agents.topicWriter.id, topic: "", status: "error", error: err.message };
  }
}

export function getCountryAgentStats(): {
  totalAgents: number; syncMonitors: number; topicWriters: number;
  totalWindows: number; avgWindowSize: number; windowsAtCapacity: number;
  lastSyncRuns: number; lastWriteRuns: number;
} {
  const pairs = getCountryAgentPairs();
  let totalWindows = 0;
  let atCapacity = 0;
  let lastSyncRuns = 0;
  let lastWriteRuns = 0;
  const now = Date.now();
  const ONE_HOUR = 60 * 60 * 1000;
  for (const p of pairs) {
    const size = windowSize(p.countrySlug);
    totalWindows += size;
    if (size >= WINDOW_MAX) atCapacity++;
    if (now - p.agents.syncMonitor.lastRun < ONE_HOUR) lastSyncRuns++;
    if (now - p.agents.topicWriter.lastRun < ONE_HOUR) lastWriteRuns++;
  }
  return {
    totalAgents: pairs.length * 2,
    syncMonitors: pairs.length,
    topicWriters: pairs.length,
    totalWindows,
    avgWindowSize: pairs.length > 0 ? Math.round(totalWindows / pairs.length) : 0,
    windowsAtCapacity: atCapacity,
    lastSyncRuns,
    lastWriteRuns,
  };
}
