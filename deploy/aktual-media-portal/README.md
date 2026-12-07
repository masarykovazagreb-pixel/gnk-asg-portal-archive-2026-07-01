# AKTUAL MEDIA — Portal Extension & 100+ Pro Ideje Roadmap

**Brand:** Nermin Sefić · GNK ASG d.o.o. Zagreb · GNK DINAMO Ltd Boulder
**Datum:** 2026-12-05
**Repo:** masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01
**Hashtags:** #NerminSefic #GNKASG #GNKDinamoLtd #AktualMedia

---

## Sažetak

Nastavak rada na AKTUAL MEDIA platformi (201 zemlja · 406 RSS izvora · 1886 AI agenata · 14 jezika). U ovom krugu dodana je nova stranica sa **100+ profesionalnih ideja** za unaprjeđenje sustava, organiziranih u 10 kategorija. Pripremljen je i Netlify-ready deploy paket za oglednu objavu na `aktualmedia.netlify.app` i `aktual-media.netlify.app` uz nastavak objave na glavnoj domeni `aktual-media-v2.surge.sh`.

## Deploy domene

| # | Domena | Status | Napomena |
|---|--------|--------|----------|
| 1 | `aktual-media-v2.surge.sh` | Aktivna | Glavna produkcijska, kontinuirana objava (clock-deploy.sh cron) |
| 2 | `aktualmedia.netlify.app` | Spreman | Prvo Netlify ogledalo — drag&drop zip na app.netlify.com/drop |
| 3 | `aktual-media.netlify.app` | Spreman | Drugo Netlify ogledalo (mirror) |
| 4 | `aktual-media.surge.sh` | Mirror | Rezervna surge domena |

## 100+ Pro Ideja — 10 kategorija × 10+ ideja

1. **AI Agenti & Automatizacija** — hijerarhija urednika, specijalizacija, fact-check, multimodalnost, RAG, anti-spam, daily briefing, live coverage, lokalni agenti, Nermin persona
2. **SEO & Distribucija** — Google News, Apple News, Bing News, Schema.org, Speakable, multi-sitemap, programmatic SEO, RSS mreže, Nostr/Bluesky/Mastodon, Reddit/HN
3. **Monetizacija & Prihodi** — programmatic ads, AdSense, premium tier, B2B API, sponsored, white-label, licenciranje, crypto donacije, affiliate, tiskani magazin
4. **Tehnička Infrastruktura** — Postgres, Cloudflare CDN, Redis, queue, R2 storage, edge funkcije, CI/CD, observabilnost, multi-region, backup 3-2-1
5. **UX & Čitačko Iskustvo** — dark/light, font-size, save for later, reading progress, personalized feed, related, trending sidebar, audio TTS, komentari, PWA
6. **Sadržaj & Višejezičnost** — 77 jezika, sub-domene, RTL, originalni sadržaj, on-this-day, long-form, photo essay, video-reelovi, news quiz, newsletter
7. **Sigurnost & Sukladnost** — AI Act oznaka, GDPR, right to be forgotten, CSP/SRI/HSTS, rate limit, secrets audit, DMCA, ethics policy, audit log, pentest
8. **Analitika & Podaci** — Plausible, real-time čitači, cohort, A/B test, heatmaps, search analytics, article score, predictive trending, admin dashboard, javne statistike
9. **Marketing & Brendiranje** — influencer outreach, podcast gostovanja, YouTube, LinkedIn, brand style guide, PR distribucija, HARO, Wikipedia, link-building, Telegram/Discord
10. **Partnerstva & Ekosustav** — sveučilišta (FER, CU Boulder), RSS partnerstva, white-label B2B, regional news coop, OpenAI/Anthropic, Cloudflare/Vercel, NewsGuard/Trust Project, API klijenti, GNK ASG internal

## Datoteke u ovom push-u

```
deploy/aktual-media-portal/
├── README.md           ← ovaj fajl
├── netlify.toml        ← Netlify konfig (security headers + redirects)
├── _redirects          ← kratke rute (/ideje, /pro-ideje, /100-ideja → /pro-ideje.html)
├── robots.txt          ← crawl pravila za Googlebot/Bingbot/Yandex
└── CNAME               ← aktual-media-v2.surge.sh
```

## Lokacija velikih datoteka

- **`pro-ideje.html`** (70 KB, 100+ ideja) — u `download/aktual-media-netlify-deploy/` direktoriju
- **`index.html`** (112 KB, glavna stranica) — u `download/aktual-media-netlify-deploy/`
- **`sitemap.xml`** (35 KB, 207 URL-ova) — u `download/aktual-media-netlify-deploy/`
- **`network.html`** (318 KB, mreža 201 zemlje) — u `download/aktual-media-netlify-deploy/`
- **`AKTUAL_MEDIA_100_Pro_Ideje.pdf`** (173 KB, 18 stranica) — PDF preview
- **`AKTUAL_MEDIA_Deploy_Izvjestaj.docx`** (~42 KB, 6 stranica) — detaljan izvještaj
- **`AKTUAL_MEDIA_Deploy_Izvjestaj.pdf`** (~124 KB) — PDF verzija izvještaja

## Upute za objavu

### Opcija A: Surge.sh (nastavak)

```bash
export SURGE_TOKEN=xxx   # dobij na surge.sh/account
bash /home/z/my-project/scripts/deploy-all.sh --surge-only
```

Ili interaktivno:

```bash
npx surge login
bash /home/z/my-project/scripts/deploy-all.sh --surge-only
```

### Opcija B: Netlify (drag-and-drop)

1. Otvori https://app.netlify.com/drop u pregledniku
2. Drag & drop datoteku `download/aktual-media-netlify-deploy.zip`
3. Site settings → Change site name → `aktualmedia`
4. Drugi site: ponovi, ime → `aktual-media`

### Opcija C: Sve domene odjednom

```bash
SURGE_TOKEN=xxx bash /home/z/my-project/scripts/deploy-all.sh
```

## Verifikacija

- ✓ Dev server: HTTP 200 (http://localhost:3000/api/health)
- ✓ Pro Ideje stranica: HTTP 200 (http://localhost:3000/pro-ideje.html)
- ✓ Stats: 1737 članaka, 201 zemlja, 406 izvora, 1886 agenata
- ✓ 100 ideja verificirano (10 kategorija × 10)
- ✓ PDF render: 18 stranica, sadržaj prisutan
- ✓ Netlify paket: 60 KB zip, 9 datoteka
- ⚠ SURGE_TOKEN nije u sessionu → publish moraš pokrenuti ti
- ⚠ Drag-and-drop na Netlify → ručna akcija

## Kontakt / Brand

- **Founder:** Nermin Sefić
- **Parent orgs:** GNK ASG d.o.o. Zagreb · GNK DINAMO Ltd Boulder
- **Deploy cron:** `scripts/clock-deploy.sh` (svaki dan, 22:00 CET)
- **Generate cron:** `scripts/orchestrator-evening.sh` + `scripts/cron-scheduler-3x.sh`

---

© 2026 AKTUAL MEDIA · Nermin Sefić · GNK ASG d.o.o. Zagreb · GNK DINAMO Ltd Boulder
#NerminSefic #GNKASG #GNKDinamoLtd #AktualMedia
