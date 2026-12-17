# Patch: stranica „Stanje sinkronizacije” i izvješće „dan poslije” (`/aktual/status`)

**Grana:** `isolated/aktual-v10-edge` · **Baza:** `4834a7ae91d7503cf8ad86ab5d712a97db4a3d43` (16. 12. 2026. 14:48 UTC)
**Vlasnik grane:** račun `beckuphome-gnk` (commitove potpisuje `codex`). Ova sesija ne gura na tu granu.
**Noviji vrh grane:** `f54ec04fca39afd833dfc813dabfa5c2e83d4e5e` (17. 12. 2026. 09:38 UTC) razlikuje se od baze
samo u `devices.json`; `worker.js` i `pages.json` su identični, pa patch vrijedi i na njemu.

> **Promjena baze 17. 12. 2026.** `pages.json` na novom vrhu grane i dalje ima 290 ključeva i nema
> `/aktual/status`, pa `apply-pages.py` radi bez izmjena (290 → 291, idempotentno). Promijenio se
> `/aktual/api/news`: od 12. 12. u odgovor miješa vlastite članke Aktual Medije (`sourceId: aktual-media`,
> relativne poveznice, često iz drugih država). „Jučer” zato uzima samo vlastite članke o odabranom
> izdanju i prihvaća relativne poveznice; testovi su dopunjeni (8/8).

## Zašto

Korisnikov zahtjev: ugraditi `aktualmedia.netlify.app` „kroz izvješća, kroz dan poslije ili kroz živu
traku pri otvaranju”. Vanjski prikaz je simulirani sigurnosni zaslon (SENTINEL SHIELD SOC) i ne smije se
prikazivati kao stvarno izvješće. Zato ova stranica spaja oboje na pošten način:

- **živa traka** na vrhu: broj izdanja, izvori koji rade, izdanja bez vijesti, starost zadnjeg ciklusa;
- **izvješće**: tablica svih 201 izdanja s brojem vijesti, stanjem izvora, dostupnošću u zadnja 24 sata
  (iz `history` sinkronizacije) i popisom izvora koji ne rade;
- **dan poslije**: svi naslovi objavljeni jučer (UTC) za odabrano izdanje, grupirani po izvoru, s izravnim
  poveznicama;
- **SOC**: jasna oznaka da je riječ o simulaciji i gumb koji ga otvara u novom prozoru.

Svi podaci su stvarni i dolaze s javnih krajnjih točaka istog portala (`/aktual/izdanja.json`,
`/aktual/api/sync/status/<oznaka>`, `/aktual/api/news`).

## Datoteke

| datoteka | promjena |
|---|---|
| `aktual-v10-edge/assets/status.html` | nova, samostalna stranica (bez vanjskih skripti i stilova) |
| `aktual-v10-edge/pages.json` | `apply-pages.py` dodaje jedan ključ: `"/aktual/status": "/status.html"` |
| `status.test.mjs`, `status.smoke.test.mjs` | testovi čistih funkcija i cijele skripte s lažnim DOM-om i API-jem |

Stranica je `noindex, follow` i nije u sitemapu: podaci se stalno mijenjaju i ne bi trebali ući u indeks
kao tanak sadržaj. Nema izmjene `worker.js`.

## Primjena (za vlasnika grane)

```bash
git switch isolated/aktual-v10-edge && git pull
cp docs/aktual-201/patches/aktual-v10-edge-status/status.html aktual-v10-edge/assets/status.html
python3 docs/aktual-201/patches/aktual-v10-edge-status/apply-pages.py aktual-v10-edge/pages.json
node --test docs/aktual-201/patches/aktual-v10-edge-status/status.test.mjs docs/aktual-201/patches/aktual-v10-edge-status/status.smoke.test.mjs
git add aktual-v10-edge && git commit -m "Add public sync status and previous-day report page" && git push
```

Push pokreće postojeći `aktual-v10.yml`. `validateBaseline` u `release-provenance.mjs` dopušta datoteke
pod `aktual-v10-edge/` (provjereno 17. 12. na `4834a7ae91d7`).

## Provjera nakon objave

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://gnk-asg.hr/aktual/status          # 200
curl -s -o /dev/null -w '%{http_code}\n' https://gnk-asg.hr/aktual/status/         # 308 -> /aktual/status
curl -s https://gnk-asg.hr/aktual/status | grep -c 'content="noindex, follow"'     # 1
```

U pregledniku: traka na vrhu, devet kartica, tablica s filtrima „P0 / 1–99 / 100–399 / 400+”, gumb
„Jučer” uz svako izdanje i odjeljak o SOC-u.

## Ograničenja i povrat

- Stranica učitava 201 status (šest istodobno) pri otvaranju i svake dvije minute dok je kartica vidljiva.
  To je namjerno ograničeno; za nadzor u pozadini i dalje treba poslužiteljska provjera.
- „Vijesti” u tablici su naslovi u sinkronizaciji (svi jezici), a ne broj koji aplikacija prikazuje nakon
  filtriranja po jeziku.
- „Jučer” računa prethodni UTC dan; izdanja u drugim vremenskim zonama mogu imati drukčiji lokalni prijelaz.
  Vlastiti članci iz drugih država, koje `/aktual/api/news` ubacuje u svaki prikaz, nisu dio izvješća.
- Povrat: `git revert` commita i push.
