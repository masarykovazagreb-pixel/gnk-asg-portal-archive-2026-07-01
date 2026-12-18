# Zakrpa: Googleova datoteka vlasništva (Search Console)

## Problem

`https://gnk-asg.hr/google3f31d1251c985c15.html` vraća **307** na `/google3f31d1251c985c15`.
Preusmjerenje radi Cloudflareova obrada statičkih resursa (`html_handling = "auto-trailing-slash"` u
`wrangler.workforce-production-no-routes.toml`). Prema iskustvima drugih timova Googleova provjera
datoteke ne prati takvo preusmjerenje, pa potvrda vlasništva tim načinom ne prolazi.

Meta oznaka `google-site-verification` nije alternativa: kod koji je ubacuje
(`src/index-contract-injection-v1.js`) ne izvodi se za `/` i `/en`, jer `src/index-unified-auth-v15.js`
za te putanje vraća odgovor prije njega. Potvrđeno na živoj naslovnici 18. 12. 2026.

## Rješenje

Worker na točnoj putanji `/google3f31d1251c985c15.html` sam vraća 200 i redak

```
google-site-verification: google3f31d1251c985c15.html
```

za `GET` i `HEAD`; ostale metode dobivaju 405. Sve druge putanje ostaju neizmijenjene.

## Datoteke

| datoteka | namjena |
|---|---|
| `entrypoint.patch` | zakrpa za `workers/gnk-asg-direct-operator/src/index-digital-workforce-v1.js` (stanje na `mainu`) |
| `verification-file.test.mjs` | 5 provjera ponašanja zakrpe |
| `cloudflare-loader.mjs`, `cloudflare-email-stub.mjs` | omogućuju učitavanje Workerova `src` u običnom Nodeu (`cloudflare:email`) |

## Primjena i provjera

```bash
git apply -p1 docs/aktual-201/patches/google-verification-file/entrypoint.patch
node docs/aktual-201/patches/google-verification-file/verification-file.test.mjs
```

Rezultat prije zakrpe: pad (404). Nakon zakrpe: `verification-file: 5 provjera prolazi`.
`git apply --check -p1` i `node --check` prolaze na `mainu`.

Nakon punog deploya (`deploy-admin-auth-v6.yml`, način `full`):

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://gnk-asg.hr/google3f31d1251c985c15.html   # 200
curl -sS https://gnk-asg.hr/google3f31d1251c985c15.html                                    # google-site-verification: …
```

## Napomena

Ovo je samo priprema. Zakrpa nije primijenjena na `main` niti objavljena; produkcijski deploy traži
izričito odobrenje vlasnika. Brži put bez deploya je Domain property `gnk-asg.hr` s Googleovim TXT
zapisom u Cloudflare DNS-u.
