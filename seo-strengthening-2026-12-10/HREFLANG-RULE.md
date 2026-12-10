# HREFLANG PRAVILO — uvijek domicilni jezik + engleski

Datum: 2026-12-10  
Commit: `08b72ed`

## PRAVILO

**Svaka stranica u Aktual Media mreži mora imati hreflang alternates za:**
1. **Domicilni jezik** (jezik zemlje/grada/kanala)
2. **Engleski** (uvijek, bez iznimki)

Ne dodajemo automatski hrvatski za sve zemlje. Ako je netko u Portugalu, hreflang = `pt + en`. Ne `pt + hr + en`.

## Lokacije koje provode pravilo

### 1. Root layout (`src/app/layout.tsx`)

Centralna stanica. Domicile = `hr` (Aktual Media — Zagreb/Balkan).

```typescript
alternates: {
  canonical: SITE_URL,
  languages: {
    // PRAVILO: uvijek domicilni jezik + engleski.
    hr: `${SITE_URL}/hrvatska`,
    en: SITE_URL,
    "en-US": SITE_URL,
  },
},
openGraph: {
  locale: "hr_HR",
  alternateLocale: ["en_US"],  // samo en, ne 8 jezika
},
```

**Prije:** `sl, hr, bs, sr, es, de, en-US` (7 jezika)  
**Sada:** `hr, en, en-US` (domicile + English)

### 2. Country station (`src/app/page.tsx` — generateMetadata)

Za svaku od 201 zemlje. Domicile = `c.language` iz `COUNTRY_BY_SLUG`.

```typescript
// PRAVILO: uvijek domicilni jezik + engleski (bez iznimki).
const languages: Record<string, string> = {
  "x-default": url, // default = domicilni jezik
};
// Domicilni jezik (npr. pt za Portugal, de za Njemačku, hr za Hrvatsku)
languages[c.language] = `${url}&lang=${c.language}`;
// Engleski — uvijek (ako već nije domicilni)
if (c.language !== "en") languages["en"] = `${url}&lang=en`;
```

**Prije:** x-default + domicile + hr (auto) + en  
**Sada:** x-default + domicile + en

### 3. City station (`src/app/page.tsx` — generateMetadata, NOVO)

Za sve kanale gradova (Zagreb, Split, Rijeka, Osijek, Beograd, Sarajevo, etc.). Domicile = `c.language` iz `CITY_BY_SLUG`.

```typescript
alternates: {
  canonical: url,
  // PRAVILO: uvijek domicilni jezik + engleski (bez iznimki)
  languages: {
    "x-default": url,
    [c.language]: `${url}&lang=${c.language}`,
    ...(c.language !== "en" ? { en: `${url}&lang=en` } : {}),
  },
  types: { "application/rss+xml": `${SITE_URL}/api/rss/${c.country}` },
},
openGraph: {
  locale: c.language,  // dinamično, ne hardcodirano hr_HR
  alternateLocale: c.language !== "en" ? ["en"] : [],
},
```

**Prije:** Nije postojao hreflang za gradove.  
**Sada:** x-default + domicile + en.

## Provjereno na dev serveru

| Zemlja | Domicile | Hreflang output | HR auto-added? |
|---|---|---|---|
| hrvatska | hr | x-default + hr + en | N/A (hr je domicile) |
| slovenija | sl | x-default + sl + en | NE ✓ |
| bih | bs | x-default + bs + en | NE ✓ |
| srbija | sr | x-default + sr + en | NE ✓ |
| portugal | pt | x-default + pt + en | NE ✓ |
| francuska | fr | x-default + fr + en | NE ✓ |
| italija | it | x-default + it + en | NE ✓ |
| njemacka | de | x-default + de + en | NE ✓ |

| Grad | Domicile | Hreflang output |
|---|---|---|
| zagreb | hr | x-default + hr + en |
| split | hr | x-default + hr + en |
| rijeka | hr | x-default + hr + en |
| osijek | hr | x-default + hr + en |

## Zašto ovo postoji

Google treba hreflang da bi shvatio koja jezična verzija stranice je za koju publiku. Ako Portugalac traži vijesti iz Portugala, Google mu treba pokazati `?country=portugal&lang=pt` (domicilni) ili `?country=portugal&lang=en` (engleski).

Ako smo automatski dodavali `hr` za sve zemlje, Google je mislio da svaka stranica ima i hrvatsku verziju — što nije istina za Portugal/Njemačku/Italiju. To je zbunilo Google i smanjilo SEO učinkovitost.

Pravilo **domicile + English only** je standard za višejezične portale i najbolja praksa za Google Search Console.
