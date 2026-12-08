# Worker — autentifikacija ruta (`gnk-asg-direct-operator`)

Kratki vodič za svakoga tko dodaje rutu u glavni Worker. Napisano nakon
incidenta 2026-12-03, kada su `/api/ga/*` i `/api/linkedin/*` bili javno
dostupni na produkciji (`gnk-asg.hr`) bez ikakve provjere sesije.

## Kako auth uopće radi

Ulazna točka je `src/index-digital-workforce-v1.js` (vidi `wrangler.toml` →
`main`). Ona poziva slojeve ovim redom:

```
index-digital-workforce-v1.js
  └─ index-unified-auth-v23.js   ← ovdje se poslužuju LinkedIn, GA, S+Chat, katalog…
       └─ index-unified-auth-v22 … v15
            └─ index-unified-auth-v14.js   ← STVarni auth sloj
                 └─ index-portal-final-v13.js …
```

`index-unified-auth-v14.js` štiti **popis prefiksa** (`isProtectedApi`, `UI`) i
sve ostalo prepušta baznom appu. To je **denylist**: ako ruta nije na popisu,
a nitko je ne provjeri prije `app.fetch()`, ona je javna.

Zato svaki sloj iznad v14 koji posluži rutu sam (prije nego što pozove
`app.fetch()`) mora sam provjeriti sesiju. Moduli `admin-ahd-v1.js`,
`operator-github-status-v1.js` i `digital-workforce-api-v1.js` to rade preko
`/api/operator-auth-check`. Moduli `linkedin-oauth-v1.js` i `ga-data-api-v1.js`
to nisu radili — pa je v23 sloj dobio `operatorAuthenticated()` gate.

## Pravila za novu rutu

1. **Javna ruta** (namjerno javna): dokumentiraj zašto je javna u PR opisu.
2. **Zaštićena ruta u modulu koji sam poslužuje zahtjev** (iznad v14): obvezno
   `await operatorAuthenticated(request, env, ctx)` prije posla. Iznimka je
   jedino OAuth callback (`/api/linkedin/callback`) jer ga vanjski servis
   poziva kao cross-site redirect, a `SameSite=Strict` kolačić se tada ne
   šalje; njega štiti `state` spremljen u KV-u.
3. **Zaštićena ruta koju poslužuje bazni app**: prefiks mora biti u
   `isProtectedApi()` ili `UI` u `index-unified-auth-v14.js`.
4. **Obvezno**: dodaj rutu u `test/entry-route-auth.test.mjs`
   (`PROTECTED_API` ili popis admin stranica). Gate `Worker — autentifikacija
   ruta na ulaznoj točki` u `scripts/test-all-v1.mjs` pada ako se osjetljiva
   ruta ponaša kao javna. Test gađa stvarni ulaz, s lažnim `env` objektom i
   bez mreže.

## Što je provjereno testom

| Skupina | Primjeri | Očekivano bez sesije |
|---|---|---|
| LinkedIn | `/api/linkedin/{status,drafts,connect,approve,reject}` | 401 `unauthorized` |
| GA4 | `/api/ga/{status,daily-visits,traffic-sources,top-pages}` | 401 `unauthorized` |
| Operater/admin API | `/api/operator-*`, `/api/admin-*`, `/api/mail-*`, `/api/news-admin`, `/api/media-command-center/*`, `/api/campaign-mailer`, … | 401 `unauthorized` |
| Admin stranice | `/admin-center/`, `/operator-dashboard/`, `/mail-studio/`, `/worker-ops/` | 401 + login obrazac |
| OAuth callback | `/api/linkedin/callback` | 400 (javno, ali bez `code`) |
| Javno | `/api/public/digital-workforce/*`, `/api/public/editor-desk` | 200 |
| Prijava/odjava sa stranica | `POST /api/operator-session-login`, `/api/operator-session-logout` | 401 `invalid_token` / 303 |

S valjanim `Authorization: Bearer <OPERATOR_TOKEN>` ili sesijskim kolačićem
`gnk_asg_admin_session` sve zaštićene rute rade kao prije.

## Prijava i odjava (aliasi)

Stranice `/admin-login/` i nadzorna ploča AHD zovu putanje bez kose crte:

| Stranica zove | Kanonska ruta u v14 | Ponašanje |
|---|---|---|
| `POST /api/operator-session-login` | `POST /api/operator-session/login` | 200 + kolačić `gnk_asg_admin_session`; krivi token 401 `invalid_token` |
| `/api/operator-session-logout` | `/operator/session/logout` | 303 + brisanje kolačića |

Oba aliasa idu kroz isti `login()` u `index-unified-auth-v14.js` (uspoređivanje
tokena u konstantnom vremenu, HMAC potpisani kolačić). Prije 2026-12-08 aliasa
nije bilo: putanja je upadala u čuvara prefiksa `/api/operator-`, koji traži
već postojeću sesiju, pa je prijava kroz obrazac uvijek vraćala 401.

## Poznato ograničenje (dug)

Auth je i dalje denylist. Potpuni popravak je allowlist za `/api/*` rute
(eksplicitni `PUBLIC_API` popis + sve ostalo 401), ali to je migracija koja
traži inventar svih javnih endpointa i produkcijski prozor. Do tada je
regresijski test iz točke 4 obvezna zaštitna mreža.
