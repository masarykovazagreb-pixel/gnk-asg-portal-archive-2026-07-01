# AKTUAL MEDIA 201 — prvi izlaz za IT

**12. prosinca 2026., 16:25 UTC** · izrađeno samo iz javnih adresa i javnog repozitorija
**Opseg:** identifikator Z.AI izvora, aktivni SHA-ovi, popis komponenti, izmjereno stanje pilota 113 → 114.
**Nije učinjeno:** nijedna objava, nijedna izmjena Cloudflarea, nijedan merge.

Rubrike:

- **dokazano javno** — provjereno na javnoj adresi ili u repozitoriju;
- **spremo za test** — radi na testu; produkciju treba potvrditi nakon objave;
- **zapreka** — ne radi ili se ne može provjeriti.

## 0. Traženo i nađeno

| Traženo u handoffu | Rubrika | Rezultat |
|---|---|---|
| Z.AI izvor: repo / branch / mapa / SHA | **zapreka** za izvorni projekt | Izvorni Next.js projekt nije pronađen. Poznat je build i mjesto njegova izvoza (§1.1). |
| SHA aktivnoga glavnog paketa | **dokazano javno** za GitHub | `main` = `f44c4c94b0da…` (15:30 UTC). Aktivna Cloudflare verzija nije provjerena. |
| SHA aktivnoga Novosti paketa | **zapreka** | Izvor Novosti nije u repozitoriju; SHA se ne može zapisati. |
| Lista preuzetih komponenti | **dokazano javno** za popis; **zapreka** za demo sadržaj | Nijedna komponenta nije preuzeta u glavni portal. Popis iz Z.AI builda je u §3. |
| Pilot 113 → 114 (Gvatemala) | **nije objavljen** | Izmjereno 113; Gvatemala ima samo urednički profil (§4). |

## 1. Identifikatori izvora

### 1.1 Z.AI

| Što | Vrijednost | Rubrika |
|---|---|---|
| Javni prikaz | `https://aktual-media-gnk-asg-nlcc.zai-ai.site/` (HTTP 200) | dokazano javno |
| Build ID (Next.js) | `01XCJdtwU4j5o3QEMU9Rp` | dokazano javno |
| Potvrda build ID-a na produkciji | `https://gnk-asg.hr/aktual/_next/static/01XCJdtwU4j5o3QEMU9Rp/_buildManifest.js` (200) | dokazano javno |
| Izvoz builda u repozitoriju | grana `isolated/aktual-v10-edge`, commit `865dc39a398e…`, mapa `aktual-v10-edge/assets/` (`_next/static/…`, `pages/0–287.html`) | dokazano javno |
| Izvorni projekt (repo / branch / mapa / SHA) | nije pronađen | **zapreka** |

Zašto je izvoz Z.AI build: naslov kanala u centralnom RSS-u izvoza gotovo je istovjetan naslovu javnog Z.AI prikaza, a stranice članaka na produkciji u tekstu imaju poveznice na Z.AI domenu.

Što nedostaje: arhiva navedena u handoffu nije pronađena pretragom GitHuba ni Drivea; build ID samog Z.AI prikaza nije se mogao očitati (poslužitelj ne vraća datoteke builda). Stariji prikaz `j1hex9qg03f0-d.space-z.ai` u ovom krugu nije provjeravan.

### 1.2 Glavni portal i `/aktual/`

| Paket | Gdje | SHA | Vrijeme (UTC) | Rubrika |
|---|---|---|---|---|
| Glavni portal | GitHub `main` | `f44c4c94b0da8b77a3ab2085ccc409f7ef467947` | 15:30:30 | dokazano javno (vrh grane) |
| `/aktual/` V10 | `isolated/aktual-v10-edge` | `865dc39a398e8f7a83a8e03f960567ce8e1cfbe9` | 13:49:01 | dokazano javno |
| Sinkronizacija | ista grana, `aktual-sync/` | isti SHA | zadnji uspješni run 11:17 | dokazano javno |
| Novosti | — | — | — | **zapreka** |

- Objava `/aktual/`: Actions run `48981797127` (13:49:05 → 13:50:16 UTC, uspješno).
- Zaglavlje `x-aktual-source: d055b2b7fe15…` nije commit nego konstanta u Workeru (`verify.mjs` je traži); ne služi za identifikaciju verzije.
- `main` se pomiče tijekom rada (u 15:30 UTC je 10 commita iznad `72c6840900`). Vrh grane nije dokaz aktivne Cloudflare verzije.

### 1.3 Novosti

- Javno: `/gnk-aktual/novosti/` (HTTP 200).
- Izvor nije na `main` (`apps/portal/gnk-aktual/novosti` → 404) i nije vidljiv na `isolated/aktual-v10-edge`. Stablo grane skraćeno je na 46.504 unosa, pa odsutnost nije dokazana.
- Posljedica: SHA se ne može zapisati, a pilot se ne može pripremiti iz repozitorija. To je prvo što IT treba dobiti od osobe koja objavljuje.

## 2. Popis komponenti u Z.AI buildu

Popis je očitan iz izvoza na `isolated/aktual-v10-edge`; to je isti build koji se poslužuje na `/aktual/`.

| Komponenta | Mjesto u izvozu | Stanje na produkciji | Rubrika |
|---|---|---|---|
| 17 gradskih kanala (`KanalTabloid`) | `assets/pages/20–24…`, chunk `009v354m5zoo0.js` | `/aktual/kanal/zagreb`: „STALE 15h”, „Osvježava se 3× dnevno” | spremno za test (zastarjelo) |
| Stranice članaka, 20 AI tekstova | `assets/pages/262–281.html` | `/aktual/article/…`: potpis „Aktual Media Bot”, blok „Odobrio tekst” | spremno za test; autorstvo provjeriti |
| Urednički tekstovi (`opinion.js`: analize, komentari, kolumne, vijesti) | `opinion.js` | 21 stavka u centralnom RSS-u | dokazano javno |
| Centralni RSS | `assets/api-rss-central` | `/aktual/api/rss/central`: 71 stavka, od toga **50 demo** | **zapreka** |
| Poveznice na Z.AI domenu u tekstu članaka | `assets/pages/20–24, 262–281` | 24 stranice | **zapreka** |
| Statistike | `assets/api-stats`, `assets/api-network-agents` | 20 članaka, angažman 0 | informativno |
| Karte | `sitemap.xml`, `news-sitemap.xml`, `image-sitemap.xml` | 322 / 34 / 43 URL-a | dokazano javno |

- **Demo kartica nije na HTML stranicama.** Demo stavke su u centralnom RSS-u (`https://www.24ur.com#item-0`, „Demo sadržaj iz 24ur…”), koji oglašava svih 201 stranica izdanja (`<link rel="alternate">`).
- Glavni portal na `main` ima `apps/portal/assets/aktual-media-world-v1.js` s poveznicama na oba Z.AI prikaza.
- U ovom krugu nijedna komponenta nije preuzeta u glavni portal.

## 3. Pilot 113 → 114 (Gvatemala) — izmjereno stanje

| Provjera | Rezultat |
|---|---|
| Imenik izdanja | 201 redak; 113 označenih aktivnim; 88 neaktivnih |
| Vlastiti RSS u imeniku | 113 (112 izdanja + korijenski HR) |
| XML nacionalnih izdanja | 113 URL-ova; 113 jedinstvenih izdanja |
| Skup imenika = skup XML-a | da |
| Gvatemala | urednički profil 200 („još nema zasebno izdanje”); izdanje 404; feed 404; nije u XML-u |

- Pilot **nije objavljen**. Pripada Novostima, a ne `/aktual/`, gdje izdanje `gvatemala` već postoji.
- Uvjet prihvata `noviSkup === stariSkup ∪ {gvatemala}` treba provjeravati na slugovima ruta (XML), ne na slugovima uredničkih profila. Kod 5 izdanja profil ima drugi slug: `irska → irsla`, `sjedinjene-americke-drzave → sad`, `slovacka → slovakia`, `svicarska → svajcarska`, `ujedinjeno-kraljevstvo → velika-britanija`.
- Pilot nije pokrenut: objava nije odobrena, a izvor Novosti nije dostupan.

## 4. Audit `/aktual/` (201 izdanje)

Izvor: GitHub Actions run `48996232477`, završen 16:15:15 UTC (samo čitanje).

### 4.1 Prikaz vijesti

- **44 izdanja** u zadanom (lokalnom) prikazu imaju 0 vijesti; svih 44 imaju vijesti na engleskom.
- **62 izdanja** označena su „stale” u lokalnom prikazu; 18 ih još pokazuje stare lokalne vijesti.
- Nijedno izdanje nije prazno u oba jezika.
- Nijedna od 201 stranice nema vijesti u HTML-u; sve se učitava u pregledniku.

Uzrok: `/api/news` filtrira stavke po jeziku (`x.language === lang`). Kad izdanje nema izvor na lokalnom jeziku, lokalni je prikaz prazan ili zastario, iako engleske vijesti postoje.

### 4.2 Izvori

| Skupina | Broj | Radi | Stanje |
|---|---|---|---|
| Stvarni feedovi | 513 | 484 (94 %) | 26 u mirovanju (backoff), 3 ne rade |
| Google News (katalog + automatski) | 358 | **0** | HTTP 503: 277; 302: 62; 429: 19 |

- Google News u produkciji ne radi ni za jedno izdanje; zadnji uspjeh bio je prije ~110 minuta.
- Lokalni Google upiti vraćaju 302 na valjani RSS (npr. `gl=DZ` → `gl=EG`). Produkcijski parser radi s `redirect: 'manual'`, pa ih tretira kao pogrešku.
- Engleski upiti s GitHub Actions izlaza rade (107 od 120), s Cloudflare izlaza ne (503/429).
- Google News RSS u svom zaglavlju navodi da je namijenjen samo osobnoj upotrebi u čitaču feedova. To je pitanje prava za IT i uredništvo.

### 4.3 Indeksiranje

- 201 od 201 stranice izdanja nalazi se u `/aktual/sitemap.xml` (322 URL-a).
- Root `robots.txt` i root `sitemap-index.xml` **ne navode** `/aktual/sitemap.xml`.
- `/aktual/robots.txt` (zabrane `/aktual/api/`, `/aktual/deploy/`, `/aktual/admin/` i karta) nema učinka: tražilice čitaju samo root `robots.txt`.
- Sve stranice izdanja vraćaju 200, imaju canonical na `gnk-asg.hr` i `index, follow`.

### 4.4 Kandidati za katalog (169 u 17 izdanja)

| Rubrika | Broj |
|---|---|
| dokazano javno (regionalni feedovi koji već rade u produkciji) | 58 |
| spremno za test | 26 |
| zapreka | 85 (http 72, mreža/parser 10, xml 2, bez svježih stavki 1) |

Feed se prikazuje samo ako je njegov jezik jednak jeziku izdanja ili `en`; ostali se ne prikazuju ni u jednom prikazu.

### 4.5 PR #588

- 13 izdanja; 579 → 663 feeda; izdanja bez feeda 19 → 7. Svi novi feedovi su `linkOnly` i jezično usklađeni s izdanjem.
- 57 jedinstvenih novih URL-ova: 54 dokazano javno, 3 zapreke (`kiribati`: michaelwest.com.au; `antigva`: nationnews.com, cnc3.co.tt).
- Stanje: OPEN, nacrt, nije spojen.

### 4.6 Pokrivenost 44 prazna izdanja

| Skupina | Broj | Izdanja |
|---|---|---|
| Pokriva PR #588 | 8 | alzir, lihtenstajn, mauricijus, mauritanija, novi-kaledonija, oman, panama, zapadna-sahara |
| Pokrivaju kandidati | 8 | azerbajdzan, kirgistan, luksemburg, maldivi, monako, myanmar, nauru, tuvalu |
| Bez ijednog kandidata | 28 | bjelorusija, brunej, butan, danska, eritreja, grenland, gruzija, haiti, katari, kazahstan, kuwait, laos, libija, madagaskar, malezija, malta, mongolija, ruanda, samoa, sjeverna-koreja, somalija, sudan, tadzikistan, tanzanija, tonga, turkmenistan, vanuatu, vatikan |

## 5. Preporučeni redoslijed

Ništa od navedenoga nije objavljeno.

1. **Jezični fallback u `/api/news`** — kad nema lokalnih vijesti, vrati sve jezike. To odmah popravlja 44 prazna izdanja. Skica za `worker.js` (nije testirana):
   ```js
   const matched = d.items.filter(matches)
   const useAll = !matched.length
   const stats = useAll ? d.stats : d.stats.filter(matches)
   const items = (useAll ? d.items : matched).slice(0, limit).map((x) => ({ ...x, language: useAll ? (x.language || lang) : lang }))
   ```
   Odgovoru dodati `fallback: useAll` kako bi sučelje moglo pokazati napomenu.
2. **Ukloniti 50 demo stavki** iz centralnog RSS-a i zamijeniti Z.AI poveznice u 24 stranice s `/aktual/?country=<slug>`.
3. **Google News** — ne brojiti kao izvor dok ne radi; ako se zadrži, pratiti 302 i smanjiti učestalost.
4. **Root `robots.txt`** — dodati `Sitemap: https://gnk-asg.hr/aktual/sitemap.xml` i `Disallow: /aktual/api/`.
5. **SEO patch** (poslužiteljski ispisani naslovi izvora) — pripremljen, nije objavljen.
6. **Status stranica** `/aktual/status` — pripremljena, nije objavljena.
7. **PR #588** — ukloniti 3 zapreke, pa spojiti.
8. **Kandidati „spremo za test”** — 26 feedova u 14 izdanja.
9. **28 izdanja bez kandidata** — istražiti lokalne izvore.

## 6. Što nije provjereno

- Aktivna Cloudflare verzija glavnog portala i Novosti (nemam pristup Cloudflareu).
- Search Console (pokrivenost, impresije, klikovi).
- Izvorni projekt Z.AI i njegova prava.
- Pravna dopuštenost Google News feeda i `linkOnly` regionalnih izvora.
- Točnost tvrdnje „Tekst je odobrio urednik” na AI člancima.

## 7. Prilozi

| Datoteka | Sadržaj |
|---|---|
| `docs/aktual-201/audit/` | alati audita; `report.md` nastaje u Actions runu |
| `docs/aktual-201/audit/candidates.json` | 169 kandidata |
| `docs/aktual-201/patches/aktual-v10-edge-seo/` | SEO patch s uputama |
| `docs/aktual-201/patches/aktual-v10-edge-status/` | status stranica s uputama |
| `docs/PATCH-SITEMAP-2026-12-11.diff` | patch karata; primjenjiv na `main` `f44c4c94b0da` |
