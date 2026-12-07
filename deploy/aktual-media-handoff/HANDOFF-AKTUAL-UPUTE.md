# HANDOFF — UPUTE ZA INFORMATIČARA

## Objaviti na: `gnk-asg.hr/aktual`

---

## 1. JAVNI LINK (već objavljeno)

**Glavna handoff stranica (web):**
```
https://gnk-asg-aktual-handoff-57d2.zai-ai.site
```

Ova stranica sadrži:
- Pregled svih isporučenih fajlova
- Linkove na GitHub repozitorij
- 6 koraka za deploy
- Sve naredbe (DEPLOY-COMMANDS.sh modovi)
- Tablicu RSS feed-ova (4404)
- 11 tipova agenata (2378 ukupno)
- Cron raspored automatizacije
- Kontakt podatke

---

## 2. GITHUB REPOZITORIJ

Svi source fajlovi su na GitHubu:

```
Repo:     masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01
Putanja:  deploy/aktual-media-handoff/
```

**Web pregled:**
```
https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/tree/main/deploy/aktual-media-handoff
```

**Git clone (preporučeno):**
```bash
git clone https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01.git
cd gnk-asg-portal-archive-2026-07-01/deploy/aktual-media-handoff
```

**Raw URL-ovi (za direktno preuzimanje pojedinog fajla):**
```bash
# Handoff glavni dokument (16 KB)
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/HANDOFF-README.md

# Deploy skripta (5 KB)
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/DEPLOY-COMMANDS.sh

# .htaccess
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/.htaccess

# Sitemap
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/sitemap.xml

# Robots
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/robots-aktual-media.txt

# Favicon
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/favicon.svg

# README + UPLOAD-UPUTE
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/README.md
curl -O https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/UPLOAD-UPUTE.md
```

---

## 3. DEPLOY NA `gnk-asg.hr/aktual`

### Opcija A — cPanel (preporučeno ako imaš cPanel pristup)

#### Korak 1: Kloniraj repozitorij lokalno
```bash
git clone https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01.git
cd gnk-asg-portal-archive-2026-07-01/deploy/aktual-media-handoff
```

#### Korak 2: Build Next.js aplikacije
```bash
cd /home/z/my-project   # Next.js projekt root
npm install
npm run build
# Output: .next/ (za Node.js server) ili out/ (za statički export)
```

Ako trebaš samo statičke HTML stranice (bez Node.js servera):
```bash
npm run build:static
# Output: out/ sa statičkim fajlovima
```

#### Korak 3: Upload na cPanel
1. Ulogiraj se u cPanel: `https://gnk-asg.hr:2083`
2. Otvori **File Manager**
3. Idi u `public_html/aktual/` (kreiraj folder ako ne postoji)
4. Uploadaj sljedeće fajlove:

```
public_html/aktual/
├── index.html              ← glavna stranica (svjetska-mreza.html preimenuj u index.html)
├── network.html            ← stranica agenata
├── pro-ideje.html          ← pro ideje landing
├── .htaccess               ← rewrite pravila + SEO
├── sitemap.xml             ← sitemap
├── robots.txt              ← (preimenuj robots-aktual-media.txt)
├── favicon.svg             ← logo
└── rss-feeds-expanded/     ← folder s RSS feed podacima (CSV + JSON)
    ├── rss-feeds-expanded.csv       (821 KB)
    ├── rss-feeds-expanded-flat.json (1.6 MB)
    └── all-rss-feeds-expanded.json  (1.6 MB)
```

#### Korak 4: Konfiguriraj .htaccess
Otvori `.htaccess` u cPanel File Manager-u i provjeri:
- `RewriteBase /aktual/`
- RewriteRule-ovi preusmjeravaju `/zemlja/[slug]` na odgovarajući HTML
- SSL force redirect: `RewriteEngine On` + `RewriteCond %{HTTPS} off` + `RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]`

#### Korak 5: Testiraj
```bash
# Glavna stranica
curl -I https://gnk-asg.hr/aktual/
# Očekuj: HTTP/2 200

# RSS feed lista
curl -I https://gnk-asg.hr/aktual/rss-feeds-expanded/
# Očekuj: HTTP/2 200

# Sitemap
curl -I https://gnk-asg.hr/aktual/sitemap.xml
# Očekuj: HTTP/2 200
```

Pokreni i `DEPLOY-COMMANDS.sh`:
```bash
bash DEPLOY-COMMANDS.sh all
```

#### Korak 6: Pokreni automate (cron job-ovi)
U cPanel → **Cron Jobs** dodaj:

```cron
# Hourly sync (svaki sat)
0 * * * * curl -X POST http://localhost:3000/api/automation/hourly-sync-all

# Daily publish morning (06:00 Zagreb)
0 6 * * * curl -X POST http://localhost:3000/api/automation/daily-publish-morning

# Daily publish noon (12:00 Zagreb)
0 12 * * * curl -X POST http://localhost:3000/api/automation/daily-publish-noon

# Daily publish evening (18:00 Zagreb)
0 18 * * * curl -X POST http://localhost:3000/api/automation/daily-publish-evening

# Daily publish night (22:00 Zagreb)
0 22 * * * curl -X POST http://localhost:3000/api/automation/daily-publish-night

# HR daily publish 1 (07:00 Zagreb)
0 7 * * * curl -X POST "http://localhost:3000/api/generate-all?count=10&start=1&limit=1&country=HR"

# HR daily publish 2 (13:00 Zagreb)
0 13 * * * curl -X POST "http://localhost:3000/api/generate-all?count=10&start=1&limit=1&country=HR"

# HR daily publish 3 (19:00 Zagreb)
0 19 * * * curl -X POST "http://localhost:3000/api/generate-all?count=10&start=1&limit=1&country=HR"
```

> **Napomena:** Ako Next.js server nije na istom serveru kao gnk-asg.hr, zamijeni `localhost:3000` stvarnim URL-om Next.js servera (npr. `https://api.gnk-asg.hr`).

---

### Opcija B — Netlify (ako cPanel nije dostupan)

1. Registriraj account na `https://app.netlify.com/user/settings`
2. Odi na `https://app.netlify.com/drop`
3. Drag & drop zip `AKTUAL_MEDIA_netlify-deploy.zip` (290 KB)
4. Netlify automatski deploja u 30 sekundi — dobićeš privremeni URL tipa `https://random-name-1234.netlify.app`
5. U Netlify **Domain Settings** dodaj `gnk-asg.hr` kao custom domain
6. Kod DNS providera (trenutno Cloudflare prema HTTP header-ima) dodaj CNAME record:
   ```
   gnk-asg.hr  →  random-name-1234.netlify.app
   ```
7. Netlify automatski izdaje Let's Encrypt SSL certifikat
8. Stranica će biti dostupna na `https://gnk-asg.hr`

---

### Opcija C — Cloudflare Pages (također besplatno)

Pošto gnk-asg.hr već koristi Cloudflare:
1. Ulogiraj se u Cloudflare dashboard
2. **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**
3. Odaberi repozitorij `masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01`
4. Build command: `npm run build:static`
5. Build output directory: `out`
6. Cloudflare automatski deploja na `https://gnk-asg-portal-archive-2026-07-01.pages.dev`
7. U **Custom domains** dodaj `gnk-asg.hr` (Cloudflare već upravlja DNS-om, pa će automatski konfigurirati)

---

## 4. STATISTIKA (najnovija verzija)

| Metrika | Vrijednost |
|---|---:|
| Zemalja | 201 |
| RSS izvora | 4404 |
| AI agenata | 2378 |
| Jezika | 14 |
| HR RSS feed-ova | 103 |
| HR boost agenata | 90 |
| Članaka dnevno | ~3010 |
| Tipova agenata | 11 |

---

## 5. STRUKTURA FAJLOVA U HANDOFF PAKETU

```
aktual-media-handoff/
├── HANDOFF-README.md          ← GLAVNI dokument (16 KB, 11 poglavlja)
├── DEPLOY-COMMANDS.sh         ← sve naredbe (5 KB)
├── UPLOAD-UPUTE.md            ← kratke upute (4 KB)
├── README.md                  ← kratki README (5 KB)
├── .htaccess                  ← Apache rewrite + SEO
├── sitemap.xml                ← sitemap
├── robots-aktual-media.txt    ← SEO robots
├── favicon.svg                ← logo
├── svjetska-mreza.html        ← glavna stranica (111 KB)
├── network.html               ← stranica agenata (319 KB)
├── pro-ideje.html             ← pro ideje (71 KB)
└── rss-feeds-expanded/        ← RSS feed podaci
    ├── EXPANDED-RSS-SUMMARY.md  (9 KB sažetak)
    ├── rss-feeds-expanded.csv   (821 KB)
    ├── rss-feeds-expanded-flat.json (1.6 MB)
    └── all-rss-feeds-expanded.json  (1.6 MB)
```

---

## 6. KONTAKT

**Nermin Sefić**
- Direktor GNK ASG d.o.o.
- Glavni urednik AKTUAL MEDIA
- Ovlašteni predstavnik GNK DINAMO Ltd.

- Web: https://gnk-asg.hr
- LinkedIn: https://www.linkedin.com/in/nermin-sefic-18573196
- OIB: 75227917632
- Adresa: Zagrebačka cesta 130, Zagreb, Hrvatska
- Grupa: GNK DINAMO Ltd. (Boulder, Colorado, USA)

---

## TL;DR (za informatičara — 30 sekundi)

1. **Javna stranica s uputama:** https://gnk-asg-aktual-handoff-57d2.zai-ai.site
2. **Svi fajlovi:** `git clone https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01.git`
3. **Glavni handoff:** `cat deploy/aktual-media-handoff/HANDOFF-README.md`
4. **Upload na cPanel:** `public_html/aktual/` — stavi `svjetska-mreza.html` kao `index.html`, `.htaccess`, `sitemap.xml`, `robots.txt`, `favicon.svg`
5. **Test:** `bash DEPLOY-COMMANDS.sh all`
6. **Cron:** Dodaj 8 cron job-ova (hourly sync + 4 daily publish + 3 HR daily publish)

---

_Dokument verzija: 2026.12.07_
_Aktual Media · GNK ASG d.o.o. · Zagreb_
