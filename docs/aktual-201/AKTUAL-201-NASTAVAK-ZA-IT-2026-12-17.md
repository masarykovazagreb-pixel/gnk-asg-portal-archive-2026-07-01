# AKTUAL 201 — nastavak za IT (17. 12. 2026.)

**Prethodni izlaz:** `docs/aktual-201/AKTUAL-201-IZLAZ-ZA-IT-2026-12-12.md` (commit `c67571b6359b`)
**Grana sesije:** `arena/77d7de65-gnk-asg-portal-archive-2026-07`, vrh `108a6ebdcba0`
**Javni audit:** run `50022897738`, završen 17. 12. 2026. 09:41 UTC (samo čitanje)
**Produkcijska grana `/aktual/`:** `isolated/aktual-v10-edge`, vrh `f54ec04fca39` (17. 12. 09:38 UTC)

Rubrika: **dokazano javno** = provjereno na javnom sustavu · **spremno za test** = provjereno izvan produkcije, čeka objavu · **zapreka** = ne prolazi ili nedostaje.

## 0. Sažetak

| stavka | ocjena | dokaz |
|---|---|---|
| 201 izdanje na `/aktual/` (HTTP 200, canonical, u `/aktual/sitemap.xml`) | dokazano javno | audit 17. 12. |
| 113 izdanja Novosti paketa s vlastitim RSS-om | dokazano javno | audit 17. 12. |
| 114. izdanje (Gvatemala) | **zapreka** | izdanje i feed HTTP 404; profil 200 |
| 43 izdanja bez ijedne vanjske vijesti u lokalnom jeziku | **zapreka** | audit 17. 12., odjeljak 3 |
| U izdanjima bez lokalnih vijesti prikazuju se vlastiti članci iz drugih država | **zapreka** | odjeljak 3 |
| SEO patch (vanjski naslovi u HTML-u stranice izdanja) | spremno za test | odjeljak 4 |
| Patch stranice `/aktual/status` | spremno za test | odjeljak 4 |
| PR #588 (novi izvori) | spremno za test, ali 35 commitova iza edge grane | odjeljak 5 |
| PR #534 (grana sesije) | **zapreka za spajanje**: konflikt s `main` | odjeljak 5 |

Produkcija se od 12. 12. popravila bez zahvata ove sesije: izvori koji rade 56 % → 71 %, Google News
fallback 0 → 143 od 358, demo stavke u središnjem RSS-u su nestale, a root `sitemap-index.xml` i
`robots.txt` sada navode `/aktual/` karte. Sinkronizacija radi svakih 5 min.

## 1. Što se promijenilo na produkcijskoj grani

Od 12. 12. grana `isolated/aktual-v10-edge` dobila je 35 commitova (34 do 16. 12. 14:48 UTC, vrh
`4834a7ae91d7`; zadnji 17. 12. 09:38 UTC, `f54ec04fca39`, mijenja samo `devices.json`). U `worker.js` je
od 12. 12.:

- `/aktual/api/news` više ne vraća samo vanjske kartice: u odgovor miješa vlastite članke Aktual Medije
  (`sourceId: aktual-media`, relativne poveznice), i to svaki peti element (`mix` u `world.js`);
- na svaku stranicu Worker poslužiteljski dodaje traku vlastitih članaka (`am-own`) i skriptu `desk-v3.js`;
- dodana je stranica `/aktual/izvori-uzivo/?country=<oznaka>` (`noindex, follow`): naslovi i izravne
  poveznice na izdavače iz zadnjeg ciklusa, bez preslika članaka i fotografija;
- `api/breaking` je izdvojen u zaseban handler; u podnožju su poveznice na RSS imenik i izvore.

Zato je stari `worker.patch` iz 12. 12. prestao prolaziti i morao je biti izrađen ponovno (odjeljak 4).

## 2. Usporedba audita 12. 12. → 17. 12.

| pokazatelj | 12. 12. (run 48996232477) | 17. 12. (run 50022897738) |
|---|---|---|
| izdanja / status dostupan | 201 / 201 | 201 / 201 |
| izvori konfigurirani / uspješni | 871 / 484 (56 %) | 872 / 618 (71 %) |
| Google News fallback izvori koji rade | 0 od 358 | 143 od 358 |
| izdanja s 0 vijesti u lokalnom jeziku | 44 | 43 |
| zastarjeli prikaz (`stale`) | 62 | 48 |
| središnji RSS: stavki / demo stavki | 71 / 50 | 53 / 0 |
| `/aktual/sitemap.xml`: URL-ova | 322 | 437 (201 izdanje + članci) |
| root `sitemap-index.xml` i `robots.txt` navode `/aktual/` | ne / ne | da / da |
| vanjske vijesti u HTML-u stranice izdanja | 0 od 201 | 0 od 201 |
| vlastiti članci u HTML-u stranice izdanja | – | 201 od 201 |
| test feedova s runnera: radi / ne radi | 639 / 114 (753) | 633 / 121 (754) |
| kandidati: dokazano javno / spremno za test / zapreka | 58 / 26 / 85 | 57 / 27 / 85 |
| Novosti: aktivna izdanja / vlastiti feedovi | 113 / 113 | 113 / 113 |
| Gvatemala: izdanje / feed / profil | 404 / 404 / 200 | 404 / 404 / 200 |

Brojevi jednog pokretanja nisu stabilna mjera (sinkronizacija radi u ciklusima), ali smjer promjene je jasan.

## 3. Nalaz: 43 izdanja bez lokalnih vijesti

Prema stanju sinkronizacije 17. 12. 09:41 UTC, 43 izdanja u lokalnom prikazu nemaju nijednu vanjsku
vijest. Sva imaju engleske vijesti (Google News fallback ili engleski feedovi), ali jezik izdanja nije
engleski. Po uzroku (katalog prema testu s GitHub Actions runnera, stanje sinkronizacije iz produkcije):

| uzrok | broj | izdanja |
|---|---|---|
| u katalogu nema nijednog feeda (u produkciji rade samo automatski Google News fallback izvori) | 14 | alzir, brunej, grenland, kirgistan, lihtenstajn, madagaskar, maldivi, mauricijus, mauritanija, myanmar, novi-kaledonija, oman, panama, zapadna-sahara |
| feedovi u katalogu postoje, ali nijedan ne radi ni u produkciji ni na testu | 2 | nauru, sudan |
| u katalogu rade samo engleski feedovi | 27 | bjelorusija, butan, danska, eritreja, gruzija, haiti, katari, kazahstan, kuwait, laos, libija, luksemburg, malezija, malta, monako, mongolija, ruanda, samoa, sjeverna-koreja, somalija, tadzikistan, tanzanija, tonga, turkmenistan, tuvalu, vanuatu, vatikan |

**Što korisnik vidi.** Budući da `/aktual/api/news` od 12. 12. miješa vlastite članke, izdanje bez lokalnih
vijesti umjesto praznog popisa prikazuje tuđe vlastite članke. Primjer (Vatikan, lokalni jezik `it`,
odgovor na `/aktual/api/news?country=vatikan&limit=4`, 17. 12.): četiri stavke, sve `sourceId:
aktual-media`, `country: hrvatska`, `language: en` („Why Croatia's 8.3% price rise…”, „Seventeen women
build a paper nativity scene in Solin”…), uz `sourcesOk: 0`, `stale: true`, `lastSuccess: null`.
To odstupa od standarda iz handoffa (lokalni jezik; vlastiti članci prije vanjskih kartica; EN samo uz
stvarni prijevod): sadržaj nije lažan, ali nije o izdanju i nije na njegovu jeziku.

U cijelom sustavu u lokalnom prikazu ima 4 496 vlastitih članaka u 201 izdanju, a samo 7 izdanja imaju
vlastiti članak o samom izdanju (hrvatska, srbija, bih, slovenija, crna-gora, kosovo, makedonija).

**Što bi pomoglo.**

- PR #588 prema testu s runnera donosi ispravan jezik za 12 od 43 izdanja (alzir, kirgistan, lihtenstajn,
  luksemburg, maldivi, mauricijus, mauritanija, monako, myanmar, novi-kaledonija, panama, zapadna-sahara);
  ostaje 31. To je procjena s GitHub Actions runnera, ne iz produkcije.
- Kandidati „spremno za test” postoje za 8 od 43 izdanja (brunej 1, kirgistan 4, madagaskar 1, maldivi 2,
  monako 1, myanmar 2, nauru 3, tuvalu 2); prije objave treba provjeriti jezik svakog feeda.
- Za preostalih 27 izdanja s engleskim feedovima odluka je proizvodna: dodavati lokalne izvore ili
  dopustiti engleski prikaz uz jasnu oznaku.

**Odluka koja nedostaje (nova).** Kako prikazivati izdanje bez lokalnih vijesti:

1. ne prikazivati vlastite članke iz drugih država; prikazati poruku da lokalnih vijesti nema i ponuditi
   engleske vanjske kartice s oznakom jezika;
2. vlastite članke prikazivati samo kada su o izdanju;
3. ostaviti sadašnje stanje.

Preporuka: 1 + 2. Promjena je u `world.js` (`selectDesk`, `mix`) i `worker.js` (`/api/news`), koje
održava vlasnik edge grane, pa objava ide kroz njega.

## 4. Patchevi — spremno za test, nisu objavljeni

Oba su u `docs/aktual-201/patches/`, na novom vrhu edge grane. Ova sesija ne gura na produkcijsku granu.

**SEO patch (`aktual-v10-edge-seo`).** Stari `worker.patch` više se nije primjenjivao (uvoz
`editionLinks` je uklonjen, `/api/news` prepisan, lanac `HTMLRewriter` promijenjen). Nova inačica
provjerena je na `4834a7ae91d7` (`worker.js` je na `f54ec04fca39` identičan):

- `git apply -p1` na svježoj kopiji prolazi, `node --check` prolazi, testovi 6/6;
- izvršna provjera umetanja (`html-rewriter-wasm`): odjeljak `#aktual-izvori` završava neposredno prije
  `</body>`, iza skripti i elemenata koje dodaje Worker; u odjeljku su samo naslovi u jeziku izdanja;
- `validateBaseline` dopušta datoteke pod `aktual-v10-edge/`; `verify.mjs` traži točno jednu traku
  `.am-strip`, a patch je ne dodaje.

Učinak: tražilice i Google News na stranici izdanja vide do 150 naslova s datumom, izvorom i izravnom
poveznicom te `ItemList` JSON-LD (bez `NewsArticle`, jer su članci na stranicama izvora). Danas je
vanjskih vijesti u HTML-u 0 od 201.

**Status patch (`aktual-v10-edge-status`).** `pages.json` na novom vrhu i dalje ima 290 ključeva;
`apply-pages.py` daje 291 i idempotentan je. Ispravljeno „osam kartica” → **devet**. Budući da
`/aktual/api/news` sada miješa vlastite članke iz drugih država, izvješće „Jučer” uzima samo vlastite
članke o odabranom izdanju i prihvaća relativne poveznice; testovi 8/8.

## 5. Što nije promijenjeno

- **Gvatemala (113 → 114):** izdanje i feed i dalje HTTP 404. Izvor Novosti paketa nije u repozitoriju,
  pa se pilot ne može pripremiti iz grane.
- **Z.AI izvor:** projekt nije pronađen; izvoz je statička imovina na edge grani.
- **PR #588:** i dalje otvoren u nacrtu, 3 commita ispred i 35 iza edge grane. Edge grana je u međuvremenu
  sama dodala azerbajdžanski izvor (`president.az/az/rss`), pa #588 za tu državu treba uskladiti prije
  spajanja. Od 57 novih feedova iz #588: 53 dokazano javno, 1 spreman za test, 3 zapreka.
- **PR #534:** otvoren, ali u konfliktu s `main` (grana je 21 commit ispred i 157 iza; najmanje 1 000
  datoteka). Današnji commit `108a6ebdcba0` samo dodaje datoteke pod `docs/aktual-201/` i
  `docs/HANDOFF-ZA-IT-…`, kojih nema na `main`, pa nije uzrok konflikta. Spajanje `main` u granu sesije
  treba napraviti vlasnik PR-a; radni prostor sesije ima 3 502 nepredane datoteke koje nisu dio ovog
  zadatka, pa spajanje ovdje nije sigurno.
- **Root SEO:** više nije zapreka — `sitemap-index.xml` (46 zapisa) i `robots.txt` navode
  `/aktual/sitemap.xml`, `/aktual/news-sitemap.xml` i `/aktual/image-sitemap.xml`.

## 6. Odluke koje čekaju

1. Spojiti PR #588 nakon usklađivanja s edge granom (učinak: 43 → oko 31 izdanje bez lokalnih vijesti).
2. Objaviti SEO patch i/ili status patch na edge grani (vlasnik grane).
3. Ponašanje izdanja bez lokalnih vijesti (odjeljak 3).
4. PR #534: spojiti `main` u granu ili zatvoriti PR; dokumenti se mogu prenijeti u zaseban, čist PR.
Prijenos na Drive obavljen je 17. 12. (ovaj dokument i izlaz od 12. 12.).

## 7. Dokazi

- Commiti na grani sesije: `108a6ebdcba0` (patchevi, audit alati, handoff) i `7594d1bf134b` (ovaj dokument i sažetak audita).
- Audit: run `50022897738`; rezultati su u check-runovima commita `108a6ebdcba0`:
  `python3 docs/aktual-201/audit/read-checkruns.py 50022897738 <direktorij>`.
- Sažetak audita: `docs/aktual-201/results/2026-12-17/live-summary.json` i `report.md`.
- Parser i katalog za test feedova uzeti su s vrha edge grane u trenutku pokretanja (`f54ec04fca39`).
