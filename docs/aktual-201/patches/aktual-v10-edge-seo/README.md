# Patch: poslužiteljski prikaz vijesti na stranicama izdanja (SEO)

**Grana:** `isolated/aktual-v10-edge` · **Baza:** `865dc39a398e8f7a83a8e03f960567ce8e1cfbe9` (12. 12. 2026. 13:49 UTC)
**Vlasnik grane:** račun `beckuphome-gnk` (commitove potpisuje `codex`). Ova sesija ne gura na tu granu.

## Zašto

Stranice `/aktual/` i `/aktual/?country=<oznaka>` u HTML-u nemaju nijednu vijest. Popis vijesti učitava se
tek u pregledniku (`/aktual/api/news`), pa tražilice i Google News vide samo naslov, opis i praznu ljusku.
Zato se 201 stranica izdanja ne može rangirati na vijesti iz tih zemalja, a ni na upite poput
„vijesti Antigva i Barbuda”.

## Što patch radi

Na početnoj stranici `/aktual/` i na svakoj stranici izdanja dodaje, **na kraj `<body>`**, odjeljak
`#aktual-izvori` s do 150 naslova iz sinkronizacije: datum, naslov, izravna poveznica na članak izvora
(`rel="nofollow noopener"`) i ime izvora. U isti odjeljak dodaje `ItemList` JSON-LD s `ListItem` stavkama (prvih 50); članci nisu označeni kao
`NewsArticle` jer se nalaze na stranicama izvora, a ne na ovoj stranici. Sadržaj se uzima iz istog javnog servisa koji koristi i aplikacija
(`SYNC` → `/aktual/api/sync/news/<oznaka>`), s vremenskim ograničenjem od 2,5 s; ako servis ne odgovori,
stranica se prikazuje bez odjeljka. Aplikacija u pregledniku nastavlja raditi kao prije.

Jezik odjeljka prati `?lang=en` (inače lokalni jezik izdanja), kao i `/aktual/api/news`.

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
točnog SHA-a i `verify.mjs`). `validateBaseline` u `deploy.mjs` dopušta samo datoteke pod
`aktual-v10-edge/`, pa patch ne izlazi iz dopuštenog opsega.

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
  se predmemorira 60 s (`public,max-age=60`), pa je opterećenje ograničeno.
