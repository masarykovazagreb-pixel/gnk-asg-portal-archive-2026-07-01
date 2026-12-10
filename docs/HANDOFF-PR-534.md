# Handoff — GNK ASG portal, PR #534

Stanje 10. prosinca 2026., commit `4cdeb5fc61fe`, grana `arena/77d7de65-gnk-asg-portal-archive-2026-07`.
Za sljedeću osobu ili agenta. Sve naredbe su iz korijena repozitorija.

## 1. Gdje smo

| | |
|---|---|
| PR | [#534](https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/pull/534) — otvoren, 12 commita, 3 514 datoteka, **trenutno `CONFLICTING`** |
| Grana | 12 commita ispred `main`, **34 iza** (`d91117007ea9`) |
| Lokalno | `node scripts/test-all-v1.mjs` → 121/121 |
| GitHub Actions | `All gates (portal)` ✓ (24 min), `MREŽA — agenti i sinkronizacija` ✓, `Knowledge Center Contract` ✓ |
| Crveno | samo `Publication Sitemap Registry Gate` — pada na svakom PR-u u repozitoriju |
| Produkcija | nije dirana; `main` nije diran |
| Stvarni opseg | 33 datoteke, +842 −56 u `workers/ scripts/ tests/ .github/ apps/shared/ tools/ docs/`; ostalo su generirani izlazi |

PR se ne može spojiti dok se grana ne osvježi s `main` (korak 1). Sve ostalo može čekati.

## 2. Što bih napravio, tim redom

| # | Posao | Tko | Vrijeme | Zašto baš to |
|---|---|---|---|---|
| 1 | Osvježiti granu s `main` i spojiti PR | agent, pa vlasnik | 1 h + 15 min | PR je u konfliktu; `main` je crven na `autonomija-365` i `MREŽA` |
| 2 | Deploy Workera | vlasnik (odobrenje) + netko s Cloudflare tokenom | 30 min | Tek tada prijava na `/admin-login/` radi, a GA4 i LinkedIn API su zatvoreni |
| 3 | Zatvoriti `/linkedin-daily/` | agent | 15 min | API je zatvoren, ali HTML ljuska alata ostaje javna |
| 4 | `apps/sites` i slojevi na `main` | agent | 2 h | Inače se ista crvena vrata vraćaju svaki tjedan |
| 5 | Tjedna kuracija (≥ 8 stavki) | urednik | 1 h tjedno | Jedina crvena provjera na PR-u |
| 6 | Sigurnosne sitnice: `xlsx`, BCC, Maps ključ | agent | 2 h | `npm audit`: high, bez popravka na npm-u |
| 7 | Higijena repozitorija | agent | 30 min | 9 datoteka je u git-u, a ignorirane su |

## 3. Kako

### 3.1 Osvježiti granu i spojiti (korak 1)

`main` je otišao 34 commita naprijed. Probni merge (`git merge-tree`) pokazuje **6 konflikata, svi u generiranim datotekama**:

```
apps/portal/autonomija/index.html
apps/portal/en/autonomy/index.html
apps/portal/data/autonomy-status.json
artifacts/autonomy-status.json
apps/portal/data/public_service_status.json
apps/portal/gnk-aktual/index.html
```

Postupak (isti kao u prethodna tri spajanja):

```bash
df -h /                                   # treba ≥ 5 GB slobodno
git fetch --no-tags origin main
git merge origin/main --no-commit --no-ff
# uzmi mainovu verziju svih 6 datoteka
git checkout --theirs apps/portal/autonomija/index.html apps/portal/en/autonomy/index.html \
  apps/portal/data/autonomy-status.json artifacts/autonomy-status.json \
  apps/portal/data/public_service_status.json apps/portal/gnk-aktual/index.html
git add apps/portal/autonomija apps/portal/en/autonomy apps/portal/data/autonomy-status.json \
  artifacts/autonomy-status.json apps/portal/data/public_service_status.json apps/portal/gnk-aktual/index.html
# regeneriraj slojeve nad spojenim stablom
node scripts/build-autonomy-v1.mjs
node scripts/ensure-website-jsonld-v1.mjs --write --only=autonomija --only=en/autonomy
python3 scripts/factory/apply_standard.py --only=autonomija --only=en/autonomy
node scripts/public-status-snapshot-v1.mjs
node scripts/apply-refresh-v1.mjs
node scripts/apply-impressum-v1.mjs --icon
node apps/sites/build.mjs
node scripts/prune-image-sitemap-v1.mjs
```

Zatim cijeli niz provjera i **commit svega što generatori promijene** (`git add -A`). Ne vraćati izlaze generatora — time su jednom obrisani izlazi koje vrata traže.

Nakon spajanja provjeriti `tests/test-image-proxy-coverage-v1.mjs`: `main` je u međuvremenu dodao nove izvore slika, pa će popis hostova možda trebati dopuniti.

Kad je grana gurnuta i zelena:

```bash
gh pr view 534 --web
git diff --stat origin/main...HEAD -- workers scripts tests .github apps/shared tools docs package.json README.md AGENTS.md
gh pr merge 534 --merge
```

Posljedica spajanja: `autonomija-365` na `main` pada na svakom ciklusu (zadnja 4 od 4), na koraku „Signal tvrdih kriterija". Kriterij `proxy-popis` (92/96; nedostaju `cdn.avaz.ba`, `nation.africahttps`, `amayei.nyc3.digitaloceanspaces.com`, `ychef.files.bbci.co.uk`) ova grana popravlja, pa bi posao nakon spajanja trebao postati zelen. `MREŽA` (`network-agents-daily.yml`) na `main` pada svaki dan (5 od 5).

### 3.2 Deploy Workera (korak 2)

**Koja ulazna točka je u produkciji.** U repou su dvije:

| Konfiguracija | `main` | Lanac | Ima `/api/img`, GA, LinkedIn |
|---|---|---|---|
| `wrangler.toml` (review), `wrangler.workforce-production-no-routes.toml` | `index-digital-workforce-v1.js` | 97 modula | da |
| `wrangler.runtime.toml` („kanonski produkcijski izvor" u validacijskom workflowu) | `index-final-admin-gateway-v2.js` | 114 modula | ne |

Portal koristi `/api/img` u 37 804 datoteke, a produkcija je 8. prosinca odgovarala na `/api/ga/top-pages` (143 retka) — to može poslužiti samo prvi lanac. Popravak prijave (`index-unified-auth-v14.js`) je u oba lanca; v23 vrata, AHD preusmjerenje i ograničenje posrednika slika samo u prvom.

**Prije:**

```bash
cd workers/gnk-asg-direct-operator
npx wrangler whoami
# snimak ruta (usporediti nakon deploya)
curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT/workers/scripts/gnk-asg-direct-operator/routes" \
  -H "Authorization: Bearer $CF_TOKEN"
npx wrangler deploy --dry-run --config wrangler.workforce-production-no-routes.toml
```

Rute nisu deklarirane ni u jednoj aktualnoj konfiguraciji, pa snimak ruta prije i poslije mora biti isti.

**Deploy** iz čistog checkouta spojenog `main`:

```bash
npx wrangler deploy --config wrangler.workforce-production-no-routes.toml
```

Konfiguracija kao assets učitava `apps/portal` (6,1 GB, 61 213 datoteka, bez `.assetsignore`) pa će upload trajati. Ako wrangler odbije veličinu, portal se objavljuje drugim putem i tada treba deployati samo kod.

**Poslije (smoke test):**

```bash
for u in /api/ga/top-pages /api/linkedin/drafts; do
  curl -s -o /dev/null -w "$u -> %{http_code}\n" "https://gnk-asg.hr$u"; done          # 401
curl -s -o /dev/null -w "ahd -> %{http_code} %{redirect_url}\n" https://gnk-asg.hr/admin-center/ahd   # 302 -> /admin-login/?next=...
curl -s -X POST https://gnk-asg.hr/api/operator-session-login \
  -H 'content-type: application/json' -d '{"token":"<token>"}'                          # 200 authenticated + kolačić
curl -s -X POST https://gnk-asg.hr/api/operator-session-login \
  -H 'content-type: application/json' -d '{"token":"x"}'                                 # 401 invalid_token
curl -s -o /dev/null -w "portal -> %{http_code}\n" https://gnk-asg.hr/                   # 200
```

Povrat: `npx wrangler rollback` (prethodna verzija).

### 3.3 `/linkedin-daily/` (korak 3)

`PROTECTED_UI_PREFIXES` u `src/index-unified-auth-v16.js` ne sadrži `/linkedin-daily`, a ostali alati jesu (`/admin-center`, `/operator-dashboard`, `/mail-studio`, `/media-registration-admin`, `/worker-ops` …). Dodati `'/linkedin-daily'`, dodati slučaj u `test/entry-route-auth.test.mjs`, `node --test`, deploy. Anonimni `GET /linkedin-daily/` tada ide na `/admin-login/?next=%2Flinkedin-daily%2F`.

### 3.4 `apps/sites` i slojevi na `main` (korak 4)

- `autonomija-365.yml` — ovaj PR već dodaje korak „Vrati standardne slojeve na ploču".
- `apps/sites` — `sites-deploy.yml` svaki sat gradi šest stranica i objavljuje ih na Cloudflare Pages s runnera, ali izlaz nikad ne commita. Zato je kopija u repou zastarjela od 26. studenoga, a `tests/test-sites-network-v1.mjs` na `main` pada.
  - A (preporuka): na kraju gradnje `git add apps/sites && git commit -m "sites: rebuild [skip ci]"`, push uz istu provjeru „main se pomaknuo" kakvu ima `autonomija-365.yml`.
  - B: vrata prvo grade pa provjeravaju — kopija u repou tada može trunuti neopaženo.
- `apps/portal/world` — prema mjerenju 8. prosinca 202 stranice na `main` nemaju modul osvježavanja. Piše ih `scripts/world-topics-materialize-v1.mjs` (`world-topics-materialize.yml`); prije commita dodati `node scripts/apply-refresh-v1.mjs --only=portal`.
- `proxy-popis` će opet pasti kad news feed dobije novog image hosta. Hostove ne dodavati automatski — popis je sigurnosni. Prije toga: u `autonomija-365.yml` (postojeći raspored, bez novog crona) dodati korak koji na padu tvrdog kriterija otvara ili ažurira issue s popisom hostova (`issues: write`). Dok toga nema: crveni `autonomija-365` znači da u `apps/portal/data/autonomy-status.json` treba pročitati `note.hr`, dodati legitimne CDN-ove u `src/image-hosts-v1.js` i popraviti pokvarene URL-ove u `apps/region/data/*.json`.

### 3.5 Tjedna kuracija (korak 5)

`Publication Sitemap Registry Gate` pokreće `scripts/build-aktual-media-weekly-v1.mjs --check`. Traži `apps/portal/data/aktual-weekly-curation.json` s `issue_week` jednakim ponedjeljku najnovije vijesti u `news.json` i najmanje 8 stavki.

```bash
node scripts/build-aktual-media-weekly-v1.mjs --readiness   # ispiše issue_week i curated_count
# urediti aktual-weekly-curation.json (obrazac je postojeći tjedan 2026-11-09)
node scripts/build-aktual-media-weekly-v1.mjs               # upisuje aktual-weekly.json
```

Stavka ima: `section, title, title_en, summary, summary_en, url, image, imageAlt, source, source_title, published_at, imagePolicy, imageCredit, imageRights, verified_facts, editorial_note`. To je urednička odluka — agent je ne smije izmišljati.

### 3.6 Sigurnosne sitnice (korak 6)

- `xlsx@0.18.5` (`campaign-mailer-v1.js` parsira učitane tablice): `npm audit` → high, prototype pollution (GHSA-4r6h-8v6p-xvw6) i ReDoS (GHSA-5pgg-2g8v-p4x9), na npm-u nema popravka. `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (sandbox ne može do tog hosta) ili zamjena s `exceljs`; commitati lockfile.
- Obvezni BCC: osobna Gmail adresa je hardkodirana kao zadana u `email-signature-contract-v1.js`, `index-portal-experience-v10.js`, `index-unified-auth-v18.js`. Ako je adresa namjerna, preseliti je u `[vars]` ili secret; ako je zaostala, ukloniti. Bez odluke vlasnika ne dirati.
- Maps ključ: klijentski ključ koji se učitava s `maps.googleapis.com` na živoj stranici (vidi se u `artifacts/lh-*.json`); u HTML-u repozitorija ga nema. Ograničiti ga po HTTP referreru i API-ju u Google Cloudu, rotirati i ne commitarati Lighthouse izvješća s ključem.
- Rate limit: `public-ai-v10.js` i `intelligence-desk-chat-v1.js` koriste samo `cf-connecting-ip`, pa svi zahtjevi bez te zaglavlja dijele jedan `unknown` koš. Dodati `x-forwarded-for` fallback kao u ostala tri modula. Nizak prioritet.

### 3.7 Higijena (korak 7)

- 9 datoteka je u git-u, a ignorirane su (`git ls-files -ci --exclude-standard`): dva demo ZIP-a u `apps/adria-bank-demo/`, `apps/portal/reports/index.html`, `apps/portal/en/reports/index.html`, pet datoteka u `reports/`. Za svaku: `git rm --cached <putanja>` ili maknuti pravilo iz `.gitignore`.
- Opis, homepage i teme repozitorija: `gh auth refresh -h github.com -s repo`, pa `gh repo edit --description … --homepage https://gnk-asg.hr --add-topic …`. Sadašnji token dobiva 403.
- `docs/DEPLOY_ALL_HANDOFF.md` (5. srpnja) je zastario — arhivirati ili obrisati da ne zbunjuje.

## 4. Operativno — zamke za sljedeću sesiju

- **Disk.** Korijen ima 21 GB; repozitorij 14 GB (`.git` 6,8 GB, `apps` 6,5 GB). Platforma u `/tmp/arena-workspace` drži diff grane prema izvornoj bazi (~2,5 GB po sesiji), jer je `main` otišao 100+ commita naprijed. Na početku sesije: `df -h /`; ako je puno, obrisati `/tmp/arena-workspace/coding.patch` (artefakt prethodne sesije). Spoj se jednom prekinuo zbog „No space left on device".
- **Plitki clone.** Prije `git merge origin/main` provjeriti `git rev-parse --is-shallow-repository`; po potrebi `git fetch --deepen=150 origin main`.
- **Okruženje za provjere.** `python3 -m venv /tmp/gate-venv && /tmp/gate-venv/bin/pip install -r requirements-factory.txt`, pa `PATH=/tmp/gate-venv/bin:$PATH node scripts/test-all-v1.mjs` (~25 min, 121 provjera).
- **Nuspojave provjera.** Nakon cijelog niza vratiti: `apps/portal/autonomija/index.html`, `apps/portal/en/autonomy/index.html`, `artifacts/factory/audit.json`, `artifacts/factory/image-quality.json`, `artifacts/public-portal-audit.json`.
- **Ne raditi:** `ensure-website-jsonld-v1.mjs --write` bez `--only` (48 684 datoteke), `apply_standard.py` bez `--only`, `git checkout -- .` nakon spajanja i generatora.
- **Pregled:** `node tools/portal-preview-server.mjs` (port 4173).

## 5. Otvorena pitanja za vlasnika

1. Što znači „sve radnje na najmu" iz ranijeg naloga?
2. Je li osobna Gmail adresa kao obvezni BCC namjerna?
3. Tko i kada radi tjednu kuraciju?
4. Odobrenje za deploy i tko ima Cloudflare token?

## 6. Što je već riješeno na ovoj grani

- Prijava kroz `/admin-login/`: aliasi `/api/operator-session-login` i `/api/operator-session-logout` u `index-unified-auth-v14.js` (prije je bila 401 čak i s točnim tokenom).
- Operatorska sesija ispred `/api/ga/*` i `/api/linkedin/*` (`index-unified-auth-v23.js`); `/admin-center/ahd` bez sesije → `/admin-login/`.
- Posrednik slika broji tijelo u letu i prekida iznad 8 MiB.
- Injekcija skripte u `no-en-en-canonical-contract.yml` (ref kroz `env`).
- `build-coverage-page-v1.mjs` upisuje i provjerava modul osvježavanja.
- Dvije nove obavezne provjere (AHD ugovor, prijava na admin stranicama); `all-gates-v1.yml` timeout 20 → 45 min.
- 12 obaveznih provjera s crvenog na zeleno; lokalno 121/121.
