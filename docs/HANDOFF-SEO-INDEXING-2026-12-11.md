# Handoff — Google indeksiranje i SEO: gnk-asg.hr i sve podstranice

**Datum nalaza:** 11. 12. 2026.
**Verzija:** 2 (zamjenjuje verziju 1 od istog dana)
**Zadnja izmjena:** 11. 12. 2026. u 17:05 UTC
**Pripremio:** Arena agent (rad u izoliranom sandboxu; na produkciji je objavljen samo PR #556)
**Za:** osoba s pristupom Google Search Consoleu, Cloudflareu i ovom repozitoriju
**Cilj:** hrvatske stranice `gnk-asg.hr` i sve podstranice moraju postati vidljive na Googleu

## 0. Što je napravljeno 11. 12. 2026.

| # | Radnja | Status |
|---|---|---|
| 1 | PR #556: uklonjeno automatsko preusmjerenje prvog posjeta s hrvatske na englesku stranicu (`apps/portal/assets/language-routing.js`) | **objavljeno na produkciji.** Spojeno na `main` u 16:08 UTC (merge commit `50cd3789470`), deploy završen u 16:21 UTC, provjereno na živom webu u 16:23 UTC |
| 2 | Zakrpa sitemapa (commit `a05526526a72`): `/en/radio/` dodan u `izdanja/sitemap.xml`; `lastmod` za 27 stranica koje gradi ciklus; `/objave/`, `/en/publications/`, `/analize/`, `/en/analyses/` dodani u glavni `sitemap.xml` | **nije na `main` ni na produkciji.** Commit je na grani `arena/77d7de65-gnk-asg-portal-archive-2026-07` i time u PR-u #534. Zakrpa za `main`: `docs/PATCH-SITEMAP-2026-12-11.diff` |
| 3 | Ispravci u ovom dokumentu | produkcija se gradi iz ovog repozitorija; članci jesu u gradskim sitemapima |

**Zašto zakrpa nije na `main`:** sesija radi samo na svojoj grani, a ta grana nosi PR #534 (sigurnosni popravci Workera, 3.515 datoteka, u sukobu s `mainom`). Spajanje tog PR-a nije odobreno, pa zakrpa čeka. Da stigne na produkciju, treba je spojiti u `main` (npr. nova grana s `maina` i `git apply docs/PATCH-SITEMAP-2026-12-11.diff`) ili spojiti PR #534.

Provjera zakrpe na `mainu` (`50cd3789470`, 11. 12.): `git apply --check` prolazi, a nakon primjene `sitemap.xml` ima 212 URL-ova, `izdanja/sitemap.xml` 71 URL (27 s `lastmod`, `/en/radio/` prisutan).

Provjera `MREŽA — agenti i sinkronizacija` na grani pada u koraku `Pokreni agente` (`network-standard-agent`: podaci za kairo i peking stari 3 dana). To nije od zakrpe: grana nema zadnje podatke ciklusa, a isti korak pada i na `mainu`.

**Provjera koraka 1 na živom webu (16:23 i 17:02 UTC):**

- `https://gnk-asg.hr/assets/language-routing.js` više ne sadrži `location.replace` ni `navigator.webdriver`; poslužuje ga revizija `50cd3789470`.
- Zahtjev za `https://gnk-asg.hr/` s praznom pohranom ostaje na hrvatskoj stranici (naslov „GNK ASG d.o.o. | GNK DINAMO Ltd. grupa | Nermin Sefić“). Prije spajanja isti je zahtjev završavao na `/en/`.
- Service worker nije prepreka: skriptu poslužuje mrežno (`fetch` s `cache: 'no-store'`), a kopija iz predmemorije koristi se samo bez interneta.
- Provjera `Site Functional Readiness` nad `50cd3789470` prošla je u 16:13 UTC.

Google to još nije obišao. Za vidljivost hrvatskih stranica i dalje je potreban Search Console (korak 6).

## 1. Sažetak

Stranice **nisu tehnički blokirane** za Google: `robots.txt` dopušta Googlebot, na javnim stranicama nema `noindex`, nema `X-Robots-Tag`. Stanje:

| # | Problem | Posljedica | Status |
|---|---|---|---|
| 1 | Skripta `language-routing.js` prvog posjetitelja s hrvatske stranice preusmjerava na englesku | Google vidi samo `/en/` verzije; hrvatska naslovnica i oko 1.367 hrvatskih stranica nisu u indeksu | **riješeno** (PR #556) |
| 2 | Glavni `sitemap.xml` bio je generiran i loše kvalitete | Google ne vjeruje `lastmod` podacima; sitemap pokriva samo oko 100 URL-ova | **riješeno** deployem: živi `sitemap.xml` je statička datoteka s `maina` (208 URL-ova, stvarni `lastmod`) |
| 3 | `/en/radio/` i četiri indeksne stranice objava i analiza nisu bile ni u jednom strančnom sitemapu | tražilice ih mogu naći samo preko linkova | **zakrpa pripremljena**, nije na `main` |
| 4 | Isti sadržaj je na više domena i sve su indeksabilne | Google bira pogrešne kanonske adrese, signali se dijele | otvoreno |
| 5 | Oko 55.000 stranica su kratki sažeci tuđih članaka | Google ih u pravilu ne indeksira („Crawled – currently not indexed“) | otvoreno (odluka vlasnika) |
| 6 | Search Console nije korišten | nema potvrde kako Google vidi stranice | otvoreno |

**Preporučeni redoslijed rada:** spojiti zakrpu sitemapa (korak 3), Search Console (korak 6), domaćini (korak 2), sadržaj (korak 4).

## 2. Pristupi koji su potrebni

| Područje | Što je potrebno | Zašto |
|---|---|---|
| Google Search Console | vlasnički pristup (Owner) ili Full User za `gnk-asg.hr` | izvješća, potvrda renderiranja, slanje sitemapa, zahtjev za indeksiranje |
| Ovaj repozitorij | pravo spajanja u `main` | zakrpa sitemapa i svi daljnji popravci |
| Cloudflare | Workers & Pages (`gnk-asg-direct-operator`), Pages projekti `gnk-asg-arhiva`, `gnk-asg-dnevnik`, `gnk-asg-tjednik`, DNS, WAF | preusmjerenja i `X-Robots-Tag` na kopijama |
| Hosting kopija | `j1hex9qg03f0-d.space-z.ai`, `aktual-media-gnk-asg-nlcc.zai-ai.site`, `aktual-media-world201-staging.vercel.app` | `noindex` |

Za rad na kodu i deploy nije potreban Cloudflare pristup: deploy radi GitHub Actions nakon spajanja u `main`.

## 3. Dokazi

### 3.1 Jezična skripta — glavni uzrok, riješen 11. 12.

**Datoteka:** `apps/portal/assets/language-routing.js`. Učitava je `apps/portal/assets/app.js` (linija 42) na svim stranicama koje koriste `app.js`.

Uklonjeni blok (PR #556):

```js
  if (!isEnglishPage && !isAutomatedBrowser) {
    let hasStoredPreference = true;
    try { hasStoredPreference = localStorage.getItem(KEY) !== null; } catch (error) {}
    if (!hasStoredPreference) {
      const target = alternateHref('en');
      if (target) {
        try { localStorage.setItem(KEY, 'en'); } catch (error) {}
        window.location.replace(target);
        return;
      }
    }
  }
```

Što je značio:

- Svaki **prvi posjet** (nema `localStorage` ključa `gnk_asg_language`) bilo kojoj hrvatskoj stranici koja ima `<link rel="alternate" hreflang="en">` završavao je na engleskoj stranici (`window.location.replace`).
- Skripta **nije provjeravala jezik posjetitelja**: hrvatski korisnik također je dobivao englesku stranicu.
- Iznimka su bili preglednici s `navigator.webdriver === true` (Selenium, Puppeteer). Googlebot nije WebDriver preglednik.
- Obuhvat prema `main`: **1.367 hrvatskih stranica** ima `hreflang="en"` (ukupno 2.020 stranica s tim linkom).

Kako potvrditi da Googlebot sada vidi hrvatsku stranicu: Search Console, URL Inspection, upisati `https://gnk-asg.hr/`, **Test live URL**, **View tested page**, kartice *Screenshot* i *HTML*.

### 3.2 Što je u redu i ne treba dirati

| Provjera | Rezultat (11. 12. 2026.) |
|---|---|
| `robots.txt` | `User-agent: *` i `Allow: /`; Googlebot nije blokiran |
| `meta robots` na `/`, `/en/` i člancima | `index, follow` |
| `canonical` | `/` na `https://gnk-asg.hr/`; `/en/` na `https://gnk-asg.hr/en/`; članci na svoj URL na `gnk-asg.hr` |
| `hreflang` | hr, en i x-default, međusobno usklađeni |
| `X-Robots-Tag` | nema ga ni na jednom provjerenom odgovoru |
| `www.gnk-asg.hr` | 308 na `gnk-asg.hr` |
| Cloudflare „Managed Content“ blok u `robots.txt` | blokira `Google-Extended` i `GoogleOther` (AI), ali **ne** Googlebot |
| `Content-Signal: search=yes` | dopušta indeksiranje za pretragu |

### 3.3 Produkcija se gradi iz ovog repozitorija

| | Živo na `gnk-asg.hr` (11. 12. u 17:01 UTC) | `main` |
|---|---|---|
| `x-gnk-deploy-revision` | `50cd3789470…` | merge commit PR-a #556 (16:08 UTC) |
| `x-gnk-active-entrypoint` | `src/index-digital-workforce-v1.js` | ista datoteka |
| `x-gnk-base-runtime` | `src/index-unified-auth-v23.js` | ista datoteka |
| `robots.txt` | oko 280 redaka, 8 sitemapa | isto |
| `sitemap.xml` | 208 URL-ova, stvarni `lastmod` | ista datoteka (77.810 B) |
| `sitemap-index.xml` | 38 sitemapa | ista datoteka |

U 16:13 UTC živa revizija bila je `7a5801957e3`, dakle commit `REGION: ciklus 2026-12-11 16:00` od 15:49 UTC.

Deploy radi GitHub Actions, bez ručnog koraka:

- nakon spajanja u `main` workflow `Auto deploy main` pokreće `Deploy Admin Auth V6` (`workflow_dispatch`, ulaz `approved_sha`), a ovaj `scripts/deploy-direct-operator-with-retry-v1.sh` (`wrangler deploy`);
- run 48822479018 (16:13–16:21 UTC) objavio je `50cd3789470`, pokrenuo ga je `github-actions[bot]`;
- `REGION — dnevni ciklus izdanja` radi svaka 2 sata i commita na `main` (npr. `7a5801957e3` u 15:49 UTC).

Zaključak: **izmjene u ovom repozitoriju, spojene u `main`, stižu na produkciju.** Verzija 1 ovog dokumenta pogrešno je zaključila da produkcija nije iz ovog repozitorija; razlika je tada bila zato što je na produkciji bio stariji commit.

### 3.4 Sitemapovi

Živi `https://gnk-asg.hr/sitemap.xml` (16:13 UTC):

- statička datoteka s `maina`: 208 URL-ova, 198 s `lastmod`, stvarni datumi, nema ne-HTML URL-ova;
- `Cache-Control: public, max-age=1800`.

`https://gnk-asg.hr/sitemap-index.xml`: 38 sitemapa, među njima 17 gradskih (`/kanal/<grad>/sitemap.xml`, `lastmod` 2026-12-11).

**Članci jesu u sitemapima:** zagrebački sitemap ima 5.021 URL, članci imaju `lastmod`; naslovnice kanala, rubrike i izvori nemaju `lastmod`.

`https://gnk-asg.hr/izdanja/sitemap.xml`: 70 URL-ova (hub izdanja, 9 deskova, 17 kanala, glavni gradovi, `/radio/`, `/galerija/`, `/kanal/`, `/aktual-media/`, `/gnk-aktual/`), **nijedan s `lastmod`**.

Nije bilo ni u jednom strančnom sitemapu (provjereno na svih 38 s `maina`): `/en/radio/`, `/objave/`, `/en/publications/`, `/analize/`, `/en/analyses/`. Ti se URL-ovi pojavljuju samo u slikovnim sitemapima, kao stranica na kojoj je slika.

### 3.5 Više domena (provjereno 11. 12. ujutro)

| Domena | Provjereno | Preporuka |
|---|---|---|
| `gnk-asg.hr` | kanonska | ostaje |
| `operator.gnk-asg.hr` | isti Worker i sadržaj, vlastiti `robots.txt` (`Allow: /`), **nije** preusmjeren na apex; u rezultatima pretrage pronađen članak na toj domeni | 308 na `gnk-asg.hr` za javne rute ili `X-Robots-Tag: noindex` |
| `gnk-asg-arhiva.pages.dev` | 200, `robots.txt` je `Allow: /`, nema `X-Robots-Tag`; indeksna stranica s 55.254 zapisa koja linka na izvornike i na članke na `gnk-asg.hr` | nije duplikat članaka, ali je tanka; odluka vlasnika: ostaviti ili `noindex` |
| `gnk-asg-dnevnik.pages.dev`, `gnk-asg-tjednik.pages.dev` | linkane s naslovnice; sadržaj nije pregledan | provjeriti duplikate; po potrebi `noindex` |
| `j1hex9qg03f0-d.space-z.ai` | 200, Next.js, nema `X-Robots-Tag`; linkana s naslovnice kao „Vanjsko probno izdanje“ | `noindex` (test) |
| `aktual-media-gnk-asg-nlcc.zai-ai.site` | 200, Next.js; README od 10. 12. navodi je kao produkcijski URL te aplikacije | `noindex` ili canonical na `gnk-asg.hr` |
| `aktual-media-world201-staging.vercel.app` | navedena kao „homepage“ arhivnog repozitorija; nije otvarana | `noindex` (staging) |
| GitHub Pages u `aktualmedia/gnk-asg` | custom domena `gnk-asg.hr`, status „built“; zadnji push 13. 6. 2026. | provjeriti DNS; ukloniti custom domenu ako se ne koristi |

### 3.6 Sadržaj i opseg (prema `main`, stanje od 11. 12. ujutro)

- 58.395 `index.html` stranica u `apps/portal`.
- 17 gradskih kanala u sitemapima: ukupno 55.063 URL-a (Zagreb 5.021, Beograd 3.298, Sarajevo 4.747, Bukurešt 4.573, Ljubljana 4.640). Ciklus dodaje nove članke svaka 2 sata.
- 1.359 stranica ima `noindex`; najveće skupine su 758 `podijeli/vijest`, 202 `world/*`, 196 `en/gnk-aktual` i 80 `en/visual-index`.
- Ostali sitemapovi: `editorial-sitemap.xml` 529, `spt-sitemap.xml` 576, `visual-sitemap.xml` 168, `gnk-aktual/media/sitemap.xml` 212, `galerija/sitemap.xml` 108, `izdanja/sitemap.xml` 70.

### 3.7 GitHub i hashtags (kratko)

- `masarykovazagreb-pixel` (račun kreiran 1. 7. 2026.) ima samo arhivni repozitorij (javni, oko 21 GB), bez GitHub Pagesa i bez web-stranice na profilu; polje „homepage“ pokazuje na `aktual-media-world201-staging.vercel.app`. Nema veze prema `gnk-asg.hr`.
- Google ne koristi hashtagove za indeksiranje. `article:tag` i vidljivi hashtagovi na naslovnici nemaju utjecaja na Google. Paket `seo-strengthening-2026-12-10/` odnosi se na drugu aplikaciju (Next.js na `zai-ai.site`) i u arhivi su samo 4 datoteke dokumentacije.

## 4. Plan popravaka

### Korak 1 — automatsko preusmjerenje jezika: napravljeno

- Uklonjen je blok s `window.location.replace` i varijabla `isAutomatedBrowser`; prekidač jezika (`wireButtons()`, `wireStaticLinks()`) i `hreflang` oznake ostali su kakve jesu.
- Dodan je test `scripts/test-language-routing-explicit-choice-v1.mjs` (33 slučaja).
- Nije trebalo dizati verziju u `app.js` ni ime cachea u `sw.js`: skripta se poslužuje mrežno, a `Cache-Control: public, max-age=3600, must-revalidate` tjera preglednike na provjeru.
- **Provjera:** privatni prozor i `https://gnk-asg.hr/` ostaje hrvatska stranica; `curl -s https://gnk-asg.hr/assets/language-routing.js | grep -c "location.replace"` daje 0.

### Korak 2 — jedan kanonski domaćin, kopije izvan indeksa

1. `operator.gnk-asg.hr`: provjeriti koristi li se za operativne rute.
   - Ako ne: u Workeru dodati 308 preusmjerenje na `gnk-asg.hr`, uz postojeći `canonical-host-redirect-v1.js` koji to radi za `www`.
   - Ako da: preusmjeriti samo javne GET rute, a na ostalima dodati `X-Robots-Tag: noindex`.
2. Na sve testne i staging domene dodati `X-Robots-Tag: noindex, nofollow` (Cloudflare Response Header Transform Rule, datoteka `_headers` u Pages projektu, `next.config.js` za Next.js) ili `Disallow: /` u njihov `robots.txt`.
3. S naslovnice ukloniti linkove na testna izdanja (`j1hex9qg03f0-d.space-z.ai`) ili ih označiti `rel="nofollow"`.
4. GitHub Pages: provjeriti pokazuje li DNS za `gnk-asg.hr` na GitHub; ako ne, ukloniti custom domenu u `aktualmedia/gnk-asg` kako stara kopija ne bi bila posluživana.

**Provjera:** `curl -sI https://operator.gnk-asg.hr/kanal/zagreb/` vraća 301 ili 308 na `gnk-asg.hr`, odnosno `X-Robots-Tag: noindex`; `site:operator.gnk-asg.hr` nakon nekoliko tjedana ne vraća ništa.

### Korak 3 — sitemap: zakrpa pripremljena

Pripremljena zakrpa (`docs/PATCH-SITEMAP-2026-12-11.diff`, commit `a05526526a72`):

1. `apps/region/engine/hub.mjs`: u `izdanja/sitemap.xml` dodan `/en/radio/`; `lastmod` se piše samo za stranice koje ciklus gradi (hub, 9 deskova, 17 kanala), kao datum najnovijeg teksta u njihovu opsegu. Statičke stranice (radio, galerija, glavni gradovi) ostaju bez datuma.
2. `apps/portal/sitemap.xml`: dodani `/objave/`, `/en/publications/`, `/analize/`, `/en/analyses/` (bez `lastmod`, jer se te stranice prepisuju pri svakoj objavi).

Namjerno **nisu** dodani fiksni `lastmod` na 10 zapisa u glavnom sitemapu koji ga nemaju: te se stranice prepisuju automatski, pa bi fiksni datum postao netočan. Google netočan `lastmod` tretira gore od onoga koji nedostaje.

Provjereno prije commita: `hub.mjs` odrađen s podacima s `maina` (exit 0); oba su sitemapa well-formed; `generate_sitewide_seo.py` i `finalize_sitewide_seo.py` prolaze bez izmjene datoteke; prolaze `audit-seo-entity-integrity-v1.mjs`, `audit-core-entity-seo-v1.mjs`, `tests/test-aktual-media-discovery-v1.mjs`, `scripts/factory/test-sitemap-dates-v1.mjs` i `audit-aktual-brand-indexability-v1.mjs`.

Još treba:

3. Spojiti zakrpu u `main` (vidi poglavlje 0).
4. U `robots.txt` može ostati više `Sitemap:` redaka; dovoljno je da je `sitemap-index.xml` među njima.
5. Nakon objave u Search Consoleu, Sitemaps, provjeriti da nema grešaka.

### Korak 4 — sadržaj (odluka vlasnika)

Za gradske kanale (oko 55.000 članaka) odabrati jedno:

- **A)** dodati vlastitu vrijednost (komentar, analiza, kontekst, vlastiti podaci) kako bi stranice imale razlog za indeksiranje;
- **B)** članke koji su samo sažetak i link na izvor označiti s `noindex` i ukloniti iz sitemapa; zadržati kanalske naslovnice i rubrike kao indeksabilne.

Dodatno: stranice s `noindex` (`podijeli/vijest`, `world/*`, `en/gnk-aktual`, `en/visual-index`) ne smiju biti u sitemapima niti linkane s indeksabilnih stranica. Provjereno je da ih naslovnica i članci ne linkaju.

### Korak 5 — produkcija i repozitorij: usklađeno

Produkcija se gradi iz `maina` ovog repozitorija (poglavlje 3.3). Nije potreban drugi repozitorij.

### Korak 6 — Google Search Console

1. Potvrditi vlasništvo: datoteka `https://gnk-asg.hr/google3f31d1251c985c15.html` je živa, a Worker ubacuje `<meta name="google-site-verification" content="vm8dzy11_…">` u `/` i `/en`.
2. Sitemaps: poslati `https://gnk-asg.hr/sitemap-index.xml` i ukloniti stare prijave koje više ne postoje.
3. Page indexing: zabilježiti stanje po razlozima prije popravaka („Crawled – currently not indexed“, „Duplicate, Google chose different canonical“, „Page with redirect“, „Alternate page with proper canonical tag“) i pratiti nakon njih.
4. URL Inspection i Request indexing za `/`, `/radio/`, `/en/radio/`, `/gnk-aktual/`, `/objave/`, `/analize/`, `/komentari/`, `/kanal/zagreb/`, `/group-network/`, `/nermin-sefic/` i 10 do 20 najvažnijih članaka.
5. Provjeriti Manual actions i Security issues.

### Korak 7 — opcionalno

- HTML odgovorima dati `Cache-Control: public, max-age=0, s-maxage=600, stale-while-revalidate=86400` umjesto `no-store` (Worker: `assetIndex()` u `index-unified-auth-v15.js` i `patchIndexContractResponse()` u `index-contract-injection-v1.js`).
- Smanjiti oko 40 `x-gnk-*` zaglavlja (oko 20 KB po odgovoru) na nekoliko korisnih.
- Dodati vezu na `gnk-asg.hr` u GitHub profil, repozitorij i na `ict.hr`.
- Provjeriti Cloudflare WAF i Bot Management pravila za Googlebot (iz sandboxa nije vidljivo).

## 5. Kontrolna lista (definicija gotovog)

| # | Kriterij | Kako provjeriti | Status |
|---|---|---|---|
| 1 | `/` se ne preusmjerava na `/en/` | privatni prozor preglednika | napravljeno |
| 2 | Googlebot vidi hrvatsku naslovnicu | Search Console, URL Inspection, View tested page | čeka Search Console |
| 3 | `sitemap.xml` ima različite `lastmod` i samo HTML URL-ove | naredbe u Dodatku A | napravljeno |
| 4 | `/en/radio/` i hubovi objava i analiza u sitemapu | naredbe u Dodatku A | čeka spajanje zakrpe |
| 5 | `operator.gnk-asg.hr` i kopije nisu indeksabilne | `curl -I` i `site:` pretraga | otvoreno |
| 6 | Search Console, Sitemaps: 0 grešaka | Search Console | otvoreno |
| 7 | Udio „Crawled – currently not indexed“ pada | Search Console, kroz 4 do 8 tjedana | otvoreno |
| 8 | `site:gnk-asg.hr` prikazuje hrvatske adrese | Google | otvoreno |

## 6. Ograničenja ovog nalaza i otvorena pitanja

- Iz sandboxa nije bilo pristupa Search Consoleu ni Cloudflare postavkama. Sve je provjereno javnim HTTP zahtjevima i čitanjem repozitorija.
- Pretraga `site:` rađena je alatom u sandboxu, koji nije nužno Googleov indeks. Rezultat 11. 12.: 5 adresa, sve pod `/en/`; Brave prikazuje dvanaestak stranica, većinom `/en/`, ali i hrvatsku naslovnicu; Bing ne prikazuje ništa.
- Nije potvrđeno kako Googlebot renderira stranicu; potvrda je u koraku 6.
- Nije pregledan sadržaj `gnk-asg-dnevnik.pages.dev`, `gnk-asg-tjednik.pages.dev` i `aktual-media-world201-staging.vercel.app`.
- Nije provjereno postoje li `/vijesti/`, `/news/` i `/en/news/`; nisu ni u jednom sitemapu.
- Očekivani rok: Googleu obično treba nekoliko tjedana nakon popravaka.

## 7. Dodatak A — naredbe za brzu provjeru

```bash
# Zaglavlja naslovnice
curl -sI https://gnk-asg.hr/ | grep -iE '^(HTTP|cache-control|x-robots-tag|cf-cache-status|x-gnk-deploy-revision|x-gnk-active-entrypoint)'

# Jezična skripta: preusmjerenje mora nestati (rezultat 0)
curl -s https://gnk-asg.hr/assets/language-routing.js | grep -c "location.replace"

# Sitemap: lastmod po URL-u i ne-HTML URL-ovi (drugi redak mora biti prazan)
curl -s https://gnk-asg.hr/sitemap.xml | grep -o '<lastmod>[^<]*' | sort | uniq -c | sort -rn | head
curl -s https://gnk-asg.hr/sitemap.xml | grep -o '<loc>[^<]*' | grep -E '\.(css|js|svg|xml|webmanifest|json)(\?|$)'

# Radio i hubovi u sitemapima (svaki redak mora dati 1)
curl -s https://gnk-asg.hr/izdanja/sitemap.xml | grep -c '<loc>https://gnk-asg.hr/en/radio/</loc>'
curl -s https://gnk-asg.hr/sitemap.xml | grep -c -E '<loc>https://gnk-asg.hr/(objave|en/publications|analize|en/analyses)/</loc>'

# robots.txt
curl -s https://gnk-asg.hr/robots.txt | tail -12

# Kopije
for h in operator.gnk-asg.hr gnk-asg-arhiva.pages.dev gnk-asg-dnevnik.pages.dev gnk-asg-tjednik.pages.dev j1hex9qg03f0-d.space-z.ai aktual-media-gnk-asg-nlcc.zai-ai.site aktual-media-world201-staging.vercel.app; do
  printf '%-45s ' "$h"
  curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "https://$h/"
  curl -sI "https://$h/" | grep -i '^x-robots-tag' | tr -d '\r' || printf '(nema X-Robots-Tag)'
  echo
done
```

## 8. Dodatak B — datoteke i putanje (u ovom repozitoriju)

| Datoteka | Uloga |
|---|---|
| `apps/portal/assets/language-routing.js` | bivše preusmjerenje prvog posjeta (korak 1, riješeno) |
| `scripts/test-language-routing-explicit-choice-v1.mjs` | test da se jezik mijenja samo izričitim odabirom |
| `apps/portal/assets/app.js` | učitava skriptu, verzija `VERSION` |
| `apps/portal/sw.js` | service worker, `CACHE_NAME`, popis za precache |
| `apps/portal/index.html`, `apps/portal/en/index.html` | naslovnice, `hreflang`, canonical |
| `apps/portal/robots.txt` | robots (isti kao živi) |
| `apps/portal/sitemap.xml`, `apps/portal/sitemap-index.xml` | glavni sitemap i indeks (isti kao živi) |
| `apps/region/engine/hub.mjs` | gradi `apps/portal/izdanja/sitemap.xml` (zakrpa: `/en/radio/` i `lastmod`) |
| `apps/portal/izdanja/sitemap.xml` | sitemap izdanja, kanala i radija |
| `docs/PATCH-SITEMAP-2026-12-11.diff` | zakrpa sitemapa za `main` |
| `workers/gnk-asg-direct-operator/src/index-unified-auth-v15.js` | `assetIndex()` postavlja `no-store` za HTML |
| `workers/gnk-asg-direct-operator/src/index-contract-injection-v1.js` | ubacuje Google verifikaciju u `/` i `/en` |
| `workers/gnk-asg-direct-operator/src/canonical-host-redirect-v1.js` | 308 s `www` na apex |
| `seo-strengthening-2026-12-10/` | dokumentacija za drugu aplikaciju (Next.js) |

## 9. Zamke (iz iskustva s arhivom)

- Ne pokretati masovne generatore nad `apps/portal` bez `--only`: `ensure-website-jsonld-v1.mjs --write` prepisuje oko 48.000 datoteka, a `apply-house-ribbon-v1.mjs`, `apply-design-tokens-v1.mjs`, `apply-social-card-meta-v1.mjs` i `apply-author-band-v1.mjs` bez `--only` prepisuju stotine nepovezanih stranica.
- `apps/portal` ima 6,1 GB i 61.213 datoteka, a nema `.assetsignore`; svaki deploy šalje sve.
- Ne dodavati `noindex` na `/` i ne blokirati Googlebot u WAF-u.
- Ne uklanjati `hreflang` oznake.
- Ne dodavati fiksni `lastmod` stranicama koje se automatski prepisuju (hubovi objava, `top-teme`, mreža): datum bi nakon sljedećeg ciklusa bio netočan. To je u skladu s testom `scripts/factory/test-sitemap-dates-v1.mjs` („ne izmišlja lastmod iz dana gradnje“).
- `apps/portal/izdanja/sitemap.xml` prepisuje se svaka 2 sata: ručna izmjena te datoteke ne preživljava ciklus, treba mijenjati `hub.mjs`.
