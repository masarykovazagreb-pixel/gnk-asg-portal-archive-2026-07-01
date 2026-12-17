# Patch: poslužiteljski prikaz vijesti na stranicama izdanja (SEO)

**Grana:** `isolated/aktual-v10-edge` · **Baza:** `4834a7ae91d7503cf8ad86ab5d712a97db4a3d43` (16. 12. 2026. 14:48 UTC)
**Vlasnik grane:** račun `beckuphome-gnk` (commitove potpisuje `codex`). Ova sesija ne gura na tu granu.
**Noviji vrh grane:** `f54ec04fca39afd833dfc813dabfa5c2e83d4e5e` (17. 12. 2026. 09:38 UTC) razlikuje se od baze
samo u `devices.json`; `worker.js` i `pages.json` su identični, pa patch vrijedi i na njemu.

> **Promjena baze 17. 12. 2026.** Grana je od 12. 12. dobila 34 commita, a `worker.js` je izmijenjen
> (uklonjen uvoz `editionLinks`, prepisan `/aktual/api/news`, drukčiji lanac `HTMLRewriter`). Ranija
> inačica `worker.patch` (baza `865dc39a398e…`) više se ne primjenjuje; ova je ponovno izrađena za
> `4834a7ae91d7` i na njemu provjerena. Stara inačica ostaje u povijesti grane sesije (commit `c67571b6359b`).

## Zašto

Stranice `/aktual/` i `/aktual/?country=<oznaka>` u HTML-u nemaju nijednu vanjsku vijest. Popis vijesti učitava se
tek u pregledniku (`/aktual/api/news`), pa tražilice i Google News vide samo naslov, opis i praznu ljusku.
Zato se 201 stranica izdanja ne može rangirati na vijesti iz tih zemalja, a ni na upite poput
„vijesti Antigva i Barbuda”. (Vlastite članke Aktual Medije Worker od 12. 12. prikazuje poslužiteljski
u traci `am-own`; ovaj patch dodaje ono što nedostaje — naslove iz vanjskih izvora.)

## Što patch radi

Na početnoj stranici `/aktual/` i na svakoj stranici izdanja dodaje, **neposredno prije `</body>`**, odjeljak
`#aktual-izvori` s do 150 naslova iz sinkronizacije: datum, naslov, izravna poveznica na članak izvora
(`rel="nofollow noopener"`) i ime izvora. U isti odjeljak dodaje `ItemList` JSON-LD s `ListItem` stavkama (prvih 50); članci nisu označeni kao
`NewsArticle` jer se nalaze na stranicama izvora, a ne na ovoj stranici. Sadržaj se uzima iz istog javnog servisa koji koristi i aplikacija
(`SYNC` → `/aktual/api/sync/news/<oznaka>`), s vremenskim ograničenjem od 2,5 s; ako servis ne odgovori,
stranica se prikazuje bez odjeljka. Aplikacija u pregledniku nastavlja raditi kao prije.

Jezik odjeljka prati `?lang=en` (inače lokalni jezik izdanja), kao i `/aktual/api/news`. Odjeljak uzima samo
vanjske izvore; vlastiti članci koje Worker već ubacuje u prikaz (`sourceId: aktual-media`) ne ulaze u njega.

## Datoteke

| datoteka | promjena |
|---|---|
| `aktual-v10-edge/seo-news.js` | nova: `safeUrl`, `selectItems`, `newsMarkup`, `editionName` (čiste funkcije) |
| `aktual-v10-edge/seo-news.test.mjs` | nova: 6 testova (`node --test`) |
| `aktual-v10-edge/worker.js` | `worker.patch`: uvoz modula, funkcija `editionSeo`, poziv u `HTMLRewriter` (`onEndTag`) |

## Primjena (za vlasnika grane)

```bash
git switch isolated/aktual-v10-edge && git pull
cp docs/aktual-201/patches/aktual-v10-edge-seo/seo-news.js       aktual-v10-edge/
cp docs/aktual-201/patches/aktual-v10-edge-seo/seo-news.test.mjs aktual-v10-edge/
git apply docs/aktual-201/patches/aktual-v10-edge-seo/worker.patch   # ako ne prođe, tri hunk-a unijeti ručno
node --test aktual-v10-edge/seo-news.test.mjs
node --check aktual-v10-edge/worker.js
git add aktual-v10-edge && git commit -m "Render source headlines on edition pages for crawlers" && git push
```

Push na granu pokreće postojeći `aktual-v10.yml` (provjera grane, `wrangler deploy --dry-run`, objava
točnog SHA-a i `verify.mjs`). `validateBaseline` u `release-provenance.mjs` (poziva ga `deploy.mjs`)
dopušta samo datoteke pod `aktual-v10-edge/` i `aktual-sync/`, pa patch ne izlazi iz dopuštenog opsega
(provjereno 17. 12. na `4834a7ae91d7`). `verify.mjs` traži točno jednu traku `.am-strip`; patch je ne dodaje.

## Provjera prije objave (17. 12. 2026., baza `4834a7ae91d7`)

- `git apply --check -p1` i `git apply -p1` na svježoj kopiji `worker.js`: prolazi, rezultat identičan očekivanom.
- `node --check` zakrpanog `worker.js`: prolazi.
- `node --test seo-news.test.mjs`: 6/6.
- Izvršna provjera umetanja (`html-rewriter-wasm`, iste API-je kao Workers): odjeljak završava
  neposredno prije `</body>`, iza skripti i nakon elemenata koje Worker dodaje s `el.append`;
  u odjeljku su samo naslovi u jeziku izdanja (hrvatski naslov u engleskom izdanju nije ušao), JSON-LD je prisutan.
- `env.SYNC` i oblik odgovora `/aktual/api/sync/news/<oznaka>` potvrđeni su na živom sustavu (isti servis
  koristi i postojeći kod Workera).

## Provjera nakon objave

```bash
curl -s 'https://gnk-asg.hr/aktual/?country=antigva' | grep -c 'id="aktual-izvori"'      # 1
curl -s 'https://gnk-asg.hr/aktual/?country=antigva' | grep -c 'antiguaobserver.com'      # > 0
curl -s 'https://gnk-asg.hr/aktual/?country=antigva' | grep -o 'application/ld+json' | wc -l
curl -s -o /dev/null -w '%{http_code}\n' 'https://gnk-asg.hr/aktual/api/news?country=antigva&limit=1'
```

## Ograničenja i povrat

- Odjeljak nije zamjena za uređene članke: to su naslovi i poveznice tuđih izvora, bez slika i bez teksta.
- Google News i dalje traži vlastite članke s autorom, slikom i izdavačem; `ItemList` pomaže indeksiranju
  stranice izdanja, ne pretvara je u članak.
- Izlazna veza je `nofollow`: portal ne prenosi autoritet na tuđe domene.
- Povrat: `git revert` commita i push; `deploy.mjs` sam vraća prethodnu verziju ako `verify.mjs` ne prođe.
- Svaki nepredmemorirani zahtjev stranice sada čita stanje sinkronizacije (jedan poziv servisa). Stranica
  se predmemorira 60 s (`asset()` u `worker.js`: `public,max-age=60`), pa je opterećenje ograničeno.
