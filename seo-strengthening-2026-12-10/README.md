# SEO Strengthening — 2026-12-10

Datum: 2026-12-10  
Projekat: Aktual Media — Nermin Sefić GNK ASG GNK Dinamo Ltd  
Produkcijski URL: https://aktual-media-gnk-asg-nlcc.zai-ai.site

## Što je napravljeno

Pojačane su BRAND_KEYWORDS i BRAND_HASHTAGS liste u **3 kanoničke lokacije**:

1. `src/app/layout.tsx` — root metadata (Next.js Metadata API)
2. `src/app/page.tsx` — per-page metadata (home page generateMetadata)
3. `src/lib/brand-hashtags.ts` — canonical hashtag source za scheduler/publish-matrix

## Dodane varijante spelovanja (ALL spellings)

| Stari set | Novi set |
|---|---|
| `Nermin Sefic` (samo ASCII) | + `Nermin Sefić`, `Nermin Sefič`, `Nermin Šefić` (sa dijakritikom) |
| (nije bilo reversed) | + `Sefic Nermin`, `Sefić Nermin`, `SeficNermin` (reversed) |
| (samo title case) | + `NERMIN SEFIC`, `NERMIN SEFIĆ` (uppercase), `nermin sefic`, `nermin sefić` (lowercase) |

## Dodana nova brand linija: AKTUAL ORGANA

`Aktual Organa` je editorial brand za kanale i rubrike. Dodano:

- **Keywords**: `Aktual Organa`, `AKTUAL ORGANA`, `aktual organa`, `Aktual Organa Nermin Sefic`, `Aktual Organa Nermin Sefić`, `Aktual Organa GNK ASG`, `Aktual Organa GNK Dinamo Ltd`, `Aktual Organa Aktual Media`, `Aktual Organa mreža`, `Aktual Organa rubrike`, `Aktual Organa kanali`
- **Hashtags**: `#AktualOrgana`, `#AKTUALORGANA`, `#AktualOrganaNerminSefic`, `#AktualOrganaNerminSefić`, `#AktualOrganaGNKASG`, `#AktualOrganaGNKDinamoLtd`, `#AktualOrganaMedia`, `#AktualOrganaMreža`, `#AktualOrganaRubrike`, `#AktualOrganaKanali`

## META_TOPICS prošireni (brand monitoring)

U `src/lib/brand-hashtags.ts` su dodane nove meta-teme koje sistem automatski prati:
- `Sefić Nermin` (hr)
- `Sefic Nermin` (en)
- `Aktual Organa` (hr)
- `Aktual Organa Nermin Sefić` (hr)

## Konačni popis primarnih keywordova i hashtagova

**Brand terms (minimum set koji korisnik traži):**
- AKTUAL MEDIA ✓
- NERMIN SEFIĆ ✓ (novo)
- NERMIN SEFIC ✓
- SEFIC NERMIN ✓ (novo, reversed)
- SEFIĆ NERMIN ✓ (novo, reversed sa dijakritikom)
- GNK ASG ✓
- GNK DINAMO LTD ✓
- AKTUAL ORGANA ✓ (novo)

**Hashtags (minimum set):**
- #AktualMedia ✓
- #NerminSefic ✓
- #NerminSefić ✓ (novo)
- #SeficNermin ✓ (novo)
- #SefićNermin ✓ (novo)
- #GNKASG ✓
- #GNKDinamoLtd ✓
- #AktualOrgana ✓ (novo)

## Datoteke u ovom folderu

| Datoteka | Svrha |
|---|---|
| `src/app/layout.tsx` | Root metadata — full file, ready za copy/paste |
| `src/app/page.tsx` | Home page generateMetadata — full file |
| `src/lib/brand-hashtags.ts` | Canonical hashtag source — full file |

## Kako primijeniti na tvom lokalnom projektu

### Opcija 1: Direktno kopiranje (preporučeno)

1. Preuzmi 3 datoteke iz ovog foldera (`src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/brand-hashtags.ts`)
2. Zamijeni iste datoteke u tvom lokalnom projektu:
   - `<project>/src/app/layout.tsx`
   - `<project>/src/app/page.tsx`
   - `<project>/src/lib/brand-hashtags.ts`
3. Restartaj Next.js dev server: `npm run dev` ili `bun run dev`
4. Provjeri na http://localhost:3000/?country=hrvatska da li meta tagovi sadrže `Aktual Organa` i `Nermin Sefić`
5. Redeploy na Vercel/ZCode Sites

### Opcija 2: Samo BRAND_KEYWORDS i BRAND_HASHTAGS blokovi

Ako imaš svoje izmjene u layout.tsx/page.tsx i ne želiš cijeli file overwriteati, kopiraj samo konstante:
- Iz `src/app/layout.tsx` linije 17-99 (BRAND_KEYWORDS + BRAND_HASHTAGS)
- Iz `src/app/page.tsx` linije 26-108 (BRAND_KEYWORDS + BRAND_HASHTAGS)
- Iz `src/lib/brand-hashtags.ts` cijeli file (kanonički izvor)

## Gdje se još mogu dodati (pojačanje za budućnost)

| Lokacija | Trenutno | Što dodati |
|---|---|---|
| `src/app/gnk-asg/page.tsx` | Canonical + OG | Dodati BRAND_KEYWORDS u `keywords` i `other.news_keywords` |
| `src/app/gnk-dinamo/page.tsx` | Canonical + OG | Dodati BRAND_KEYWORDS u `keywords` i `other.news_keywords` |
| `src/app/nermin-sefic/page.tsx` | Canonical + OG | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/gnk-aktual/page.tsx` | Canonical + OG | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/simbioza/page.tsx` | Canonical + OG | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/article/[id]/page.tsx` | Article meta | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/kanal/[city]/page.tsx` | Kanal meta | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/[section]/page.tsx` | Section meta | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/mreza/page.tsx` | Mreža meta | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/topics/page.tsx` | Topics meta | Dodati BRAND_KEYWORDS u `keywords` |
| `src/app/trending/page.tsx` | Trending meta | Dodati BRAND_KEYWORDS u `keywords` |
| `src/components/aktual/article-detail.tsx` | Article JSON-LD | Dodati Aktual Organa u keywords |
| `src/components/aktual/country-station.tsx` | Country JSON-LD | Dodati Aktual Organa u keywords |
| `src/components/aktual/city-station.tsx` | City JSON-LD | Dodati Aktual Organa u keywords |

## Provjera nakon deploya

Nakon deploya, provjeri da li meta tagovi sadrže nove varijante:

```bash
# Test na produkciji
curl -sS https://aktual-media-gnk-asg-nlcc.zai-ai.site/?country=hrvatska | grep -oE 'Aktual Organa|Nermin Sefić|SefićNermin|AktualOrgana'

# Očekivano: sva 4 termina se pojavljuju (svaki najmanje 2 puta)
```

## Commit info

- **Lokalni commit**: `f775906` na main branch-u sandbox projekta
- **GitHub commit**: ovaj push
- **Tip izmjene**: `feat(seo)` — backward compatible, samo dodaje keywordove i hashtagove
- **TypeScript provjera**: prolazi (npx tsc --noEmit)
- **Test na dev serveru**: HTTP 200, meta tagovi sadrže sve nove termine

## Brand sažetak

**Mreža brandova koje pokriva Aktual Media:**
- **Aktual Media** — news network (201 zemlja, 24/7)
- **Aktual Organa** — editorial brand (kanali + rubrike) — NOVO
- **GNK ASG** — GNK ASG d.o.o. Zagreb (Hrvatska)
- **GNK Dinamo Ltd** — GNK DINAMO Ltd. Boulder, Colorado (USA)
- **Nermin Sefić** — osnivač, glavni urednik, UBO (sve varijante spelovanja)
