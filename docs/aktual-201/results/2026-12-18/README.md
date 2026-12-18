# Indeksabilnost — nalaz javnog audita (18. 12. 2026.)

Izvor: `docs/aktual-201/index-audit/audit-index.mjs`, pokrenut u GitHub Actionsu na sesijskoj grani
(run `50339033678`, 18. 12. 2026. u 16:32–16:35 UTC). Audit samo čita javne adrese; ništa nije
mijenjao na produkciji. Sirovi odgovori poslužitelja spremljeni su u `raw/`.

## 1. Što radi

| provjera | rezultat |
|---|---|
| `robots.txt` | 200; `User-agent: *` / `Allow: /`; nema zasebne Googlebot grupe; 7 sitemap adresa |
| `sitemap-index.xml` | 46 sitemapa, 0 pogrešaka, 33 page sitemapa |
| URL-ova u page sitemapima | 59.335 (195 duplikata između sitemapa) |
| uzorak stranica | 2.835 pregledano: sve 200, 0 preusmjerenja, 0 pogrešaka |
| `noindex` u sitemapima | 0 |
| canonical na drugu adresu | 0 |
| bez naslova / bez opisa | 0 / 2 (`/aktual/drustvo`, jedna galerija Novosti) |
| kratke stranice (< 400 znakova teksta) | 52 (2 %), sve galerije Novosti |
| `/`, `/en/`, `/objave/`, `/aktual/` s korisničkim agentom Googlebot | sve 200 |

Tehnički, stranice su dostupne Googleu: nema blokade u `robots.txt`, nema `noindex`, canonicali
pokazuju na same sebe.

## 2. Što ne radi

### 2.1. Search Console nije potvrđen

- `https://gnk-asg.hr/google3f31d1251c985c15.html` vraća **307** na
  `/google3f31d1251c985c15` (bez `.html`); tamo je 200 i redak
  `google-site-verification: google3f31d1251c985c15.html` jest u tijelu.
  Preusmjerenje radi Cloudflareova obrada statičkih resursa (`html_handling = auto-trailing-slash`).
  Tri neovisna izvješća drugih razvojnih timova kažu da Googleova provjera datoteke ne prati takvo
  preusmjerenje (nije Googleova dokumentacija):
  <https://github.com/kevinchoy-me/notice/pull/20>,
  <https://github.com/weenas/castbay/pull/204>,
  <https://github.com/Shahablo/apexwellnessnwi-website/pull/22>.
- Meta oznaka `google-site-verification` **nije** na naslovnici. Kod koji je ubacuje
  (`index-contract-injection-v1.js`) uopće se ne izvodi za `/` i `/en`, jer `index-unified-auth-v15.js`
  za te dvije putanje vraća odgovor prije njega (`assetIndex`).
- Zakrpa koja to rješava: `docs/aktual-201/patches/google-verification-file/`.
  Najbrži put bez deploya je DNS TXT zapis za Domain property (vlasnik u Cloudflareu).

### 2.2. Google ne vidi sitemape iz repozitorija

`/sitemap.xml`, `/sitemap-index.xml` i `/robots.txt` na `gnk-asg.hr` ne poslužuje glavni Worker ni
datoteke iz `apps/portal`, nego zasebni Worker:

| putanja | obični zahtjev | s upitnim nizom (`?audit=…`) |
|---|---|---|
| `/sitemap.xml` | 117 URL-ova, 7.796 B, `x-gnk-discovery: 9b84a0d8…` | 208 URL-ova, 77.810 B, `x-gnk-deploy-revision: 3b6a9593…` |
| `/sitemap-index.xml` | 46 sitemapa, 3.567 B, `x-gnk-discovery` | 38 sitemapa, 4.479 B, `x-gnk-deploy-revision` |
| `/robots.txt` | 3.104 B, `x-gnk-discovery` | 10.141 B, `x-gnk-deploy-revision` |

- S upitnim nizom odgovara glavni Worker s datotekama `maina` na reviziji `3b6a9593` (zadnji puni
  deploy toga dana u 16:06–16:10 UTC). Bez upitnog niza odgovara drugi Worker, čiji izvor **nije u
  ovom repozitoriju** (pretraga koda na `mainu` ne nalazi `x-gnk-discovery`).
- Glavni sitemap koji Google vidi ima 117 URL-ova. `main` navodi 208; **142 žive stranice koje main
  navodi nisu u nijednom sitemapu koji Google vidi** (`missing-from-live-sitemaps.csv`): `/about/`,
  `/kontakt/`, `/ai/`, `/digital-workforce/*`, `/en/about/`, `/en/insights/*`, `/gnk-aktual/kolumne/01…`
  i druge. Sve su 200, imaju canonical i naslov, bez `noindex`.
- `izdanja/sitemap.xml` je jednak datoteci s `maina` (70 URL-ova).
- `https://gnk-asg.hr/gnk-aktual/novosti/sitemap-index.xml` postoji (200, indeks s 5 sitemapa) i
  naveden je u `robots.txt`, ali nije u `sitemap-index.xml`. Nije pogreška, samo nedosljednost.
- `/status/` je u sitemapu `maina`, a živo vraća 404.
- Posljedica: izmjene sitemapa u repozitoriju (uključujući zakrpu od 11. 12.) nemaju učinka na Google
  dok god taj Worker preuzima `/sitemap.xml`.

Prijedlog glavnog sitemapa (117 postojećih + 142 dodana = 259 URL-ova):
`proposed-root-sitemap.xml`.

### 2.3. Indeksabilne kopije na drugim domenama

| domaćin | status | canonical | indeksabilno |
|---|---|---|---|
| `gnk-asg-arhiva.pages.dev` | 200 | sam na sebe | da |
| `gnk-asg-dnevnik.pages.dev` | 200 | sam na sebe | da |
| `gnk-asg-tjednik.pages.dev` | 200 | sam na sebe | da |
| `aktual-media-gnk-asg-nlcc.zai-ai.site` | 200 | sam na sebe | da |
| `j1hex9qg03f0-d.space-z.ai` | 200 | `https://aktual.media` | da |
| `www.gnk-asg.hr`, `operator.gnk-asg.hr` | 308 / 301 na `gnk-asg.hr` | — | ne |
| `aktual-media.pages.dev` | 200 | sam na sebe | ne (`Disallow: /`) |
| `aktual-media-world201-staging.vercel.app` | 503 | — | ne |

Prve tri kopije objavljuju se iz ovog repozitorija (`arhiva-deploy.yml`, `dnevnik-deploy.yml`,
`tjednik-deploy.yml`). Za `noindex` treba prije `wrangler pages deploy` dodati datoteku `_headers`
s `X-Robots-Tag: noindex, follow` (za arhivu i dnevnik direktorij `site` gradi se u workflowu).

### 2.4. GitHub Pages: kolumne-nermina-sefica

`https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica/`

- `robots.txt` ne postoji (404) pa se sitemap ne oglašava.
- Sitemap: 26 URL-ova, bez `lastmod`; 26/26 stranica 200; bez `noindex`; sve imaju canonical;
  JSON-LD 25/26; Open Graph 26/26.
- `rss.xml`: 25 stavki, ali `atom:link rel="self"` pokazuje na
  `https://aktual-media.pages.dev/aktual/rss/kolumne.xml`.
- Nijedna provjerena stranica `gnk-asg.hr` ne linka na nju; ni ona ne linka na `gnk-asg.hr`.
- Nema CNAME: stranica je na `github.io` poddomeni, pa u Search Consoleu treba zasebnu
  URL-prefix imovinu (Domain property za `github.io` nije moguća).

### 2.5. Kvaliteta sadržaja (nije blokada)

- 52 pregledane stranice imaju manje od 400 znakova vidljivog teksta; sve su galerije Novosti
  (`/gnk-aktual/novosti/galerija/…`).
- Naslovnica `/` ima H1 na engleskom („Building value. Driving technology.”); otvoreni PR #599 to
  ispravlja.

### 2.6. Vanjski pokazatelj

Web pretraga `site:gnk-asg.hr` 18. 12. daje 5 rezultata, svi na `/en/` — jednako kao 11. 12.
(Rezultat alata za pretragu, ne nužno Googleov indeks.) Bez Search Consolea nema točnog podatka o
broju indeksiranih stranica.

## 3. Redoslijed koraka

1. **Search Console** (vlasnik): otvoriti Domain property `gnk-asg.hr` i dodati Googleov TXT zapis u
   Cloudflare DNS. Alternativa: URL-prefix `https://gnk-asg.hr/` uz zakrpu
   `docs/aktual-201/patches/google-verification-file/` i puni deploy.
2. Nakon potvrde: prijaviti `https://gnk-asg.hr/sitemap-index.xml`; URL Inspection i „Request
   indexing” za `/`, `/en/`, `/about/`, `/kontakt/`, `/objave/`, `/analize/`, `/komentari/`,
   `/gnk-aktual/`, `/radio/`, `/en/radio/`, `/kanal/zagreb/`, `/aktual/` i 10–20 članaka; provjeriti
   „Page indexing”, „Manual actions” i „Security issues”.
3. **Discovery Worker** (vlasnik tog Workera): dodati 142 URL-a iz
   `missing-from-live-sitemaps.csv` u glavni sitemap (`proposed-root-sitemap.xml`), ili ukloniti rutu
   za `/sitemap.xml` i pustiti glavni Worker (tada se gubi 83 URL-a koje taj Worker dodaje, a
   `main` treba dopuniti).
4. **Kopije**: `X-Robots-Tag: noindex` za `gnk-asg-arhiva`, `gnk-asg-dnevnik` i `gnk-asg-tjednik`.
5. **Kolumne**: `robots.txt` sa sitemap adresom, ispravan RSS self-link, link s `gnk-asg.hr`;
   odluka o vlastitoj domeni.
6. Sitno: `/status/` (404) ukloniti iz sitemapa ili vratiti stranicu; dodati
   `/gnk-aktual/novosti/sitemap-index.xml` u `sitemap-index.xml`.

## 4. Datoteke

| datoteka | sadržaj |
|---|---|
| `index-report.md` | cjeloviti izvještaj audita |
| `index-summary.json` | sažetak u strojnom obliku (uključuje usporedbu s revizijom iz zaglavlja) |
| `index-sitemaps.csv` | svih 46 sitemapa: status, vrsta, broj URL-ova, `lastmod` raspon |
| `index-main-only.csv` | 143 URL-a koje `main` navodi, a nijedan živi sitemap ne navodi |
| `missing-from-live-sitemaps.csv` | 142 od njih koja su živa (200), s naslovom i canonicalom |
| `proposed-root-sitemap.xml` | prijedlog glavnog sitemapa: 117 + 142 = 259 URL-ova |
| `index-hosts.csv` | devet provjerenih drugih domaćina |
| `index-pages.csv` | 26 stranica GitHub Pages kolumni |
| `raw/sitemap.xml` | glavni sitemap kakav Google vidi (117 URL-ova, bez `lastmod`) |
| `raw/sitemap-index.xml` | indeks s 46 sitemapa kakav Google vidi |
| `raw/robots.txt` | `robots.txt` kakav Google vidi |
| `raw/izdanja/sitemap.xml` | živi `izdanja` sitemap (70 URL-ova) |
| `raw/home.html` | HTML naslovnice (`<head>`: canonical, hreflang, bez verification meta) |
| `raw/verify-final.html` | odgovor nakon preusmjerenja verifikacijske datoteke |
| `raw/headers.json` | sva zaglavlja odgovora, običnih i s keš-busterom |

`index-urls.csv` (1,3 MB, 2.835 pregledanih stranica) nije u Gitu zbog veličine.
