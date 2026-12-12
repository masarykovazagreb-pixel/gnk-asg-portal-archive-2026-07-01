// Server-rendered source list for edition pages (aktual-v10-edge).
// Purpose: crawlers, Google News and no-JS readers receive real headlines, dates, source names
// and direct source links in the HTML itself; the client app keeps refreshing the display.
// Pure functions only (no Workers APIs) so the module is testable with `node --test`.

const esc = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

export function safeUrl(u) {
  try {
    const x = new URL(String(u))
    return x.protocol === 'https:' && !x.username && !x.password && x.href.length <= 1600 ? x.href : ''
  } catch { return '' }
}

// data = payload of /aktual/api/sync/news/<slug>; lang = 'en' | 'local'
export function selectItems(data, lang, limit = 150) {
  const items = Array.isArray(data?.items) ? data.items : []
  const want = lang === 'en' ? 'en' : (data?.localLanguage || null)
  const seen = new Set()
  const out = []
  for (const x of items) {
    if (!x || typeof x.title !== 'string' || !x.title.trim()) continue
    const link = safeUrl(x.link)
    if (!link || seen.has(link)) continue
    if (want && x.language !== want && !(want === 'sr' && x.language === 'srp')) continue
    const ts = Date.parse(x.date)
    if (!Number.isFinite(ts)) continue
    seen.add(link)
    out.push({ title: x.title.trim().slice(0, 320), link, date: new Date(ts).toISOString(), source: String(x.sourceName || '').trim().slice(0, 120) })
    if (out.length >= limit) break
  }
  return out
}

const TEXT = {
  local: { heading: (n) => `Najnovije vijesti iz izvora — ${n}`, note: (n, d) => `${n} naslova izravno s izvora. Podaci sinkronizacije od ${d}.`, updated: 'Ažurirano' },
  en: { heading: (n) => `Latest headlines from the sources — ${n}`, note: (n, d) => `${n} headlines linked directly to their sources. Sync data from ${d}.`, updated: 'Updated' },
}

export function newsMarkup(items, { lang = 'local', name = '', updated = 0, jsonLdLimit = 50 } = {}) {
  if (!Array.isArray(items) || !items.length) return ''
  const t = lang === 'en' ? TEXT.en : TEXT.local
  const stamp = Number.isFinite(updated) && updated > 0 ? new Date(updated).toISOString() : new Date().toISOString()
  const day = stamp.slice(0, 10)
  const sourceOf = (x) => String(x.source ?? x.sourceName ?? '').trim().slice(0, 120)
  const rows = items.map((x) => `<li><time datetime="${esc(x.date)}">${esc(x.date.slice(0, 10))}</time> <a href="${esc(x.link)}" rel="nofollow noopener">${esc(x.title)}</a>${sourceOf(x) ? ` <span>· ${esc(sourceOf(x))}</span>` : ''}</li>`).join('')
  const list = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t.heading(name),
    numberOfItems: items.length,
    // Plain ListItem entries (name + url). The articles live on the publishers' sites, so they are
    // not marked up as NewsArticle: that type belongs on the page that carries the article itself.
    itemListElement: items.slice(0, jsonLdLimit).map((x, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: x.title,
      url: x.link,
    })),
  }
  // "</script>" and "<!--" must never appear inside the JSON-LD block.
  const json = JSON.stringify(list).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')
  return `<section id="aktual-izvori" aria-labelledby="aktual-izvori-naslov" style="background:#131722;color:#e8e8e8;padding:24px 16px 96px;font:16px/1.5 system-ui,sans-serif">` +
    `<h2 id="aktual-izvori-naslov" style="font-size:20px;margin:0 0 8px">${esc(t.heading(name))}</h2>` +
    `<p style="margin:0 0 12px;color:#b9c0cc">${esc(t.note(items.length, day))} <time datetime="${esc(stamp)}">${esc(t.updated)} ${esc(stamp.slice(11, 16))} UTC</time></p>` +
    `<ul style="margin:0;padding-left:20px">${rows}</ul>` +
    `<script type="application/ld+json">${json}</script>` +
    `</section>`
}

// Name of the edition for the heading: geo.json first, then the page <title>, then the slug.
export function editionName(slug, geo, title = '') {
  for (const g of Object.values(geo || {})) if (g && g.country === slug && g.countryName) return String(g.countryName)
  const fromTitle = String(title).split(/\s*[|–—-]\s*/)[0].trim()
  return (fromTitle || String(slug)).slice(0, 80)
}
