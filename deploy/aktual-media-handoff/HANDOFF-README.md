# AKTUAL MEDIA — HANDOFF PAKET ZA INFORMATIČARA

**Verzija:** 1.0 · **Datum:** 2026-12-06 · **Klijent:** GNK ASG d.o.o. Zagreb  
**Kontakt:** Nermin Sefić · **Destinacija:** `https://gnk-asg.hr/aktual-media/`

---

## 1. ŠTO JE AKTUAL MEDIA?

Aktual Media je AI-pokretana vijesna mreža koja:

- pokriva **201 zemlju** svijeta,
- prati **405 RSS fidova** (51 direktni izvor + 354 Google News agregatora),
- objavljuje članke na **14 jezika**,
- koristi **1886 AI agenata** za obradu i prevođenje vijesti,
- do sada je generirala preko **1700 članaka**.

Cijeli sustav se sastoji od:

1. **Next.js aplikacije** (dev server `localhost:3000`) — generira članke, prevodi, optimizira SEO, šalje u IndexNow, WebSub i backlink mrežu.
2. **Statičkih HTML stranica** (`svjetska-mreza.html`, `pro-ideje.html`, `network.html`) — javni portal koji prikazuje mrežu i 100+ profesionalnih ideja za unapređenje.
3. **RSS fidova** — izvor sirovih vijesti iz cijelog svijeta.

Ovaj paket sadrži **samo statičke datoteke** koje treba podići na domenu `gnk-asg.hr` u poddirektorij `/aktual-media/`. Next.js aplikacija ostaje na postojećem serveru i automatski objavljuje ažurirane verzije stranica na postojeće domene.

---

## 2. ŠTO SADRŽI OVAJ ZIP?

```
aktual-media-gnk-asg/
├── HANDOFF-README.md            ← OVA DATOTEKA — pročitaj prvo!
├── UPLOAD-UPUTE.md              ← Kratke upute za cPanel/FTP upload
├── DEPLOY-COMMANDS.sh           ← Sve naredbe (curl verify, deploy, test)
│
├── svjetska-mreza.html          ← GLAVNA PORTALNA STRANICA (111 KB)
├── pro-ideje.html               ← 100+ profesionalnih ideja (71 KB)
├── network.html                 ← Vizualizacija mreže 201 zemlje (319 KB)
├── favicon.svg                  ← Ikona stranice
├── .htaccess                    ← Apache konfiguracija (redirects + sigurnost + cache)
├── robots-aktual-media.txt      ← Pravila za crawlere (preimenuj u robots.txt ako treba)
├── sitemap.xml                  ← Sitemap za Google/Bing
│
└── rss-feeds/                   ← SVI RSS FIDOVI (za implementaciju u CMS)
    ├── all-rss-feeds.json       ← Pun JSON: 200 zemalja + 405 fidova (185 KB)
    ├── rss-feeds-flat.json      ← Ravna lista: 405 fidova (140 KB)
    ├── rss-feeds.csv            ← CSV: country,id,name,url,rss,category,lang (61 KB)
    ├── rss-feeds-by-language.json  ← Grupirano po jeziku (152 KB)
    ├── aktual-media-rss.opml    ← OPML za uvoz u RSS čitač (73 KB)
    └── rss-feeds-overview.md    ← Pregled prvih 200 fidova u tablici
```

---

## 3. POSLUŽIVELJSKI STACK (gnk-asg.hr)

Detektirano s postojećeg servera:

| Komponenta | Stanje |
|---|---|
| **Cloudflare** | Aktivan (DNS + CDN + SSL) |
| **Apache** | 2.4.x (mod_rewrite, mod_headers, mod_expires, mod_deflate — provjeri da su uključeni) |
| **HTTPS / TLS** | Cloudflare edge cert + HSTS preload već postavljen |
| **HTTP/2** | Da (Cloudflare) |
| **PHP** | Nije potrebno (sve je statički HTML) |
| **Baze podataka** | Nije potrebno |

**Važno:** Stranica `/aktual-media/` već postoji na serveru (tamo je "Podatkovni desk" članak). Zato glavna stranica u ovom paketu nije `index.html` nego `svjetska-mreza.html`. Datoteka `.htaccess` postavlja `DirectoryIndex svjetska-mreza.html index.html`, tako da posjetitelj koji uđe na `gnk-asg.hr/aktual-media/` vidi naš portal, a stari "Podatkovni desk" članak ostaje dostupan na svom URL-u.

---

## 4. KORACI DEPLOYA — KORAK PO KORAK

### KORAK 1: Backup postojećeg sadržaja

```bash
# Na serveru, prije bilo čega:
cd /var/www/gnk-asg.hr/aktual-media/   # ili gdje je DocumentRoot
sudo tar -czf /root/backup-aktual-media-$(date +%Y%m%d).tar.gz .
```

Ako nešto krene po zlu, vraćaš s:
```bash
sudo tar -xzf /root/backup-aktual-media-YYYYMMDD.tar.gz -C /var/www/gnk-asg.hr/aktual-media/
```

### KORAK 2: Upload datoteka (cPanel File Manager ili FTP)

**Opcija A — cPanel File Manager:**

1. Prijavi se u cPanel (`https://gnk-asg.hr:2083` ili `https://cpanel.gnk-asg.hr`)
2. **File Manager** → `public_html/aktual-media/`
3. Ako direktorij `aktual-media/` ne postoji, kreiraj ga
4. Klikni **Upload** i prenesi sve datoteke iz ovog zip-a (OSIM `HANDOFF-README.md` i `UPLOAD-UPUTE.md` — to je dokumentacija, ne ide na server)
5. **Važno:** Provjeri da je `.htaccess` prenesen (cPanel često skriva skrivene datoteke — uključi "Show Hidden Files" u postavkama File Managera)

**Opcija B — FTP (FileZilla, WinSCP):**

```bash
# Server: gnk-asg.hr
# Korisnik: [cPanel username]
# Lozinka: [cpanel password]
# Port: 21 (FTP) ili 22 (SFTP)
# Remote dir: /public_html/aktual-media/
```

Prenesi sve datoteke u `/public_html/aktual-media/` zadržavajući strukturu direktorija (`rss-feeds/` mora ostati poddirektorij).

**Opcija C — SSH/SCP (ako imaš shell pristup):**

```bash
# Lokalno (nakon unzip-a):
scp -r aktual-media-gnk-asg/* korisnik@gnk-asg.hr:/var/www/gnk-asg.hr/aktual-media/

# Ili rsync (bolje — sinkronizira):
rsync -avz --delete \
  --exclude 'HANDOFF-README.md' \
  --exclude 'UPLOAD-UPUTE.md' \
  --exclude 'DEPLOY-COMMANDS.sh' \
  aktual-media-gnk-asg/ \
  korisnik@gnk-asg.hr:/var/www/gnk-asg.hr/aktual-media/
```

### KORAK 3: Postavi dozvole (permissions)

```bash
# SSH na server:
cd /var/www/gnk-asg.hr/aktual-media/
sudo chown -R www-data:www-data .   # ili apache:apache ovisno o distribuciji
sudo find . -type d -exec chmod 755 {} \;
sudo find . -type f -exec chmod 644 {} \;
sudo chmod 644 .htaccess
sudo chmod 644 rss-feeds/*.json rss-feeds/*.csv rss-feeds/*.opml rss-feeds/*.md
```

### KORAK 4: Omogući Apache module (ako nisu)

```bash
sudo a2enmod rewrite headers expires deflate
sudo systemctl restart apache2
# ili:
sudo systemctl reload httpd
```

Bez `mod_rewrite` `.htaccess` redirecti neće raditi. Bez `mod_headers` sigurnosni headeri neće biti postavljeni.

### KORAK 5: Cloudflare Cache Purge

Nakon uploada, obavezno isprazni Cloudflare cache:

1. Prijavi se na `https://dash.cloudflare.com`
2. Odaberi domenu `gnk-asg.hr`
3. **Caching** → **Configuration** → **Purge Cache** → **Purge Everything**
4. Pričekaj 30–60 sekundi

Alternativno, pojedinačni URL-ovi:
```
https://gnk-asg.hr/aktual-media/
https://gnk-asg.hr/aktual-media/pro-ideje.html
https://gnk-asg.hr/aktual-media/network.html
https://gnk-asg.hr/aktual-media/svjetska-mreza.html
https://gnk-asg.hr/aktual-media/sitemap.xml
```

### KORAK 6: Verifikacija

Pokreni sve curl testove iz datoteke `DEPLOY-COMMANDS.sh` (sekcija "VERIFIKACIJA"). Svi URL-ovi moraju vratiti **HTTP 200** ili **301** (za short-route redirectove).

---

## 5. ŠTO IMPLEMENTIRATI U "AKTUAL MEDIA" STRANICU?

Ovaj paket je **samo statički HTML layer**. Punu dinamiku (AI generiranje članaka, RSS polling, prevođenje, SEO) omogućuje Next.js aplikacija koja ostaje na postojećem serveru. Ali informatičar može:

### 5.1 RSS fidovi — uvođenje u CMS ili WordPress

Ako `gnk-asg.hr` već ima WordPress ili drugi CMS, RSS fidovi iz `rss-feeds/rss-feeds.csv` mogu se importati pomoću:

- **WP RSS Aggregator** (WordPress plugin) — uvezi CSV s 405 fidova
- **FeedWordPress** (plugin) — sinhronizira fidove kao postove
- **Custom PHP script** — `simplepie` ili `magpierss` biblioteka

CSV format:
```
country_code,country_slug,country_name,language,source_id,source_name,source_url,rss_url,category,reliability,type
```

Primjer uvoza u PHP:
```php
<?php
// import-rss.php — učitaj CSV i postavi WP RSS Aggregator feedove
$csv = array_map('str_getcsv', file('rss-feeds.csv'));
$header = array_shift($csv);
foreach ($csv as $row) {
    $feed = array_combine($header, $row);
    // wp_insert_post ili wprss_insert_feed_source()
    // $feed['rss_url'] je RSS URL, $feed['source_name'] je naslov
}
```

### 5.2 Short-route URLovi za marketing

`.htaccess` omogućuje kratke URL-ove za vizitke i društvene mreže:

| Kratki URL | Vodi na |
|---|---|
| `gnk-asg.hr/aktual-media/ideje` | `pro-ideje.html` |
| `gnk-asg.hr/aktual-media/pro-ideje` | `pro-ideje.html` |
| `gnk-asg.hr/aktual-media/100-ideja` | `pro-ideje.html` |
| `gnk-asg.hr/aktual-media/mreza` | `network.html` |
| `gnk-asg.hr/aktual-media/portal` | `svjetska-mreza.html` |
| `gnk-asg.hr/aktual-media/rss` | `rss-feeds/rss-feeds.csv` |

### 5.3 Sigurnosni headeri (već u .htaccess)

Stranica automatski šalje:
- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(), microphone=(), camera=()`
- `Content-Security-Policy: default-src 'self' https: data: 'unsafe-inline' 'unsafe-eval'...`

### 5.4 Cache pravila (već u .htaccess)

- HTML: 1 sat
- CSS/JS: 7 dana
- SVG ikone: 30 dana
- JSON/CSV: 1 sat

### 5.5 Moguće nadogradnje (ako želiš ići korak dalje)

1. **RSS cron job** — postavi `cron` na serveru da pull-a fidove svaki sat:
   ```bash
   0 * * * * /usr/bin/php /var/www/gnk-asg.hr/aktual-media/scripts/refresh-rss.php
   ```
2. **WebSub/PubSubHubbub** — za real-time obavijesti o novim člancima (već integrirano u Next.js)
3. **IndexNow ping** — automatsko prijavljivanje Bing/Yandex (već integrirano u Next.js)
4. **Sitemap submission** — prijavi `https://gnk-asg.hr/aktual-media/sitemap.xml` na:
   - Google Search Console: https://search.google.com/search-console
   - Bing Webmaster Tools: https://www.bing.com/webmasters
   - Yandex Webmaster: https://webmaster.yandex.com

---

## 6. NAREDBE ZA TESTIRANJE I VERIFIKACIJU

Sve naredbe su u `DEPLOY-COMMANDS.sh`. Najvažnije:

### 6.1 Provjera HTTP statusa (svi moraju biti 200 ili 301)

```bash
curl -sI https://gnk-asg.hr/aktual-media/svjetska-mreza.html | head -1
curl -sI https://gnk-asg.hr/aktual-media/pro-ideje.html | head -1
curl -sI https://gnk-asg.hr/aktual-media/network.html | head -1
curl -sI https://gnk-asg.hr/aktual-media/sitemap.xml | head -1
curl -sI https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds.csv | head -1

# Short-route redirecti (trebaju biti 301):
curl -sI https://gnk-asg.hr/aktual-media/ideje | head -1
curl -sI https://gnk-asg.hr/aktual-media/100-ideja | head -1
```

### 6.2 Provjera sigurnosnih headera

```bash
curl -sI https://gnk-asg.hr/aktual-media/svjetska-mreza.html | grep -iE 'strict-transport|x-content|x-frame|referrer|permissions|content-security'
```

Očekivano: svih 6 headera prisutno.

### 6.3 Provjera HTTPS redirekta

```bash
curl -sI http://gnk-asg.hr/aktual-media/ | grep -i location
# Očekivano: Location: https://gnk-asg.hr/aktual-media/
```

### 6.4 Provjera da je sadržaj doista nov

```bash
# Pretraži ključne stringove:
curl -s https://gnk-asg.hr/aktual-media/pro-ideje.html | grep -c 'class="idea"'
# Očekivano: 100 (sto ideja)

curl -s https://gnk-asg.hr/aktual-media/svjetska-mreza.html | grep -c 'gnk-asg.hr/aktual-media'
# Očekivano: >10 (canonical URL je postavljen)
```

### 6.5 Provjera RSS fidova

```bash
# Broj fidova u CSV:
curl -s https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds.csv | wc -l
# Očekivano: 406 (405 fidova + header redak)

# Prvi fid:
curl -s https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds.csv | head -2
```

---

## 7. ČESTI PROBLEMI I RJEŠENJA

### Problem 1: `gnk-asg.hr/aktual-media/` pokazuje staru stranicu

**Uzrok:** Cloudflare cache još služi staru verziju.  
**Rješenje:** Cloudflare dashboard → Caching → Purge Everything. Pričekaj 60 sekundi.

### Problem 2: `.htaccess` redirecti ne rade (404)

**Uzrok:** `mod_rewrite` nije omogućen.  
**Rješenje:**
```bash
sudo a2enmod rewrite
sudo systemctl restart apache2
```

Provjeri i da `AllowOverride` u Apache virtual host konfiguraciji dozvoljava `.htaccess`:
```apache
<Directory /var/www/gnk-asg.hr>
    AllowOverride All
    Require all granted
</Directory>
```

### Problem 3: Sigurnosni headeri nedostaju

**Uzrok:** `mod_headers` nije omogućen ili Cloudflare strippinga.  
**Rješenje:**
```bash
sudo a2enmod headers
sudo systemctl restart apache2
```
Cloudflare: **Rules** → **Transform Rules** → provjeri da nema pravila koja brišu header.

### Problem 4: HTTPS redirect ne radi

**Uzrok:** Cloudflare SSL/TLS mode je "Flexible" umjesto "Full".  
**Rješenje:** Cloudflare → **SSL/TLS** → **Overview** → postavi na **Full (strict)**.

### Problem 5: Slike/fontovi ne učitavaju

**Uzrok:** CSP `default-src` blokira vanjske resurse.  
**Rješenje:** U `.htaccess` provjeri `Content-Security-Policy` redak — sadrži `'self' https: data:` što dozvoljava sve HTTPS i data: resurse.

### Problem 6: CSV/JSON se ne prikazuje (download umjesto pregleda)

To je očekivano ponašanje — preglednici downloadaju CSV/JSON. Za pregled u browseru:
```bash
curl -s https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds-flat.json | python3 -m json.tool | head -30
```

---

## 8. ROLLBACK (POVRATAK NA STARO)

Ako bilo što krene po zlu:

```bash
# 1. Vrati backup iz KORAKA 1:
sudo tar -xzf /root/backup-aktual-media-YYYYMMDD.tar.gz -C /var/www/gnk-asg.hr/aktual-media/

# 2. Cloudflare Purge Everything

# 3. Verificiraj:
curl -sI https://gnk-asg.hr/aktual-media/ | head -1
```

Alternativno, obriši sve nove datoteke ručno i ostavi samo originalni `index.html`.

---

## 9. ODRŽAVANJE

### 9.1 Ažuriranje sadržaja

Stranice u ovom paketu su statičke. Next.js aplikacija na centralnom serveru automatski generira nove verzije i push-a ih na postojeće domene (`aktual-media-v2.surge.sh`, Netlify mirror, `space-z.ai`). Za sinkronizaciju s `gnk-asg.hr`:

- **Opcija A (jednokratno):** informatičar periodično preuzima novi zip iz istočnog izvora i ponavlja KORAKE 2–6.
- **Opcija B (automatsko):** postavi cron na serveru koji povlači najnoviji paket s GitHub raw URL-a svake noći:
  ```bash
  0 3 * * * wget -q -O /tmp/aktual-media-latest.zip \
    https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/svjetska-mreza.html \
    && unzip -o /tmp/aktual-media-latest.zip -d /var/www/gnk-asg.hr/aktual-media/ \
    && curl -X POST "https://api.cloudflare.com/client/v4/zones/ZONE_ID/purge_cache" \
       -H "Authorization: Bearer CF_API_TOKEN" \
       -d '{"purge_everything":true}'
  ```

### 9.2 Praćenje (monitoring)

Preporučuje se postavljanje uptime monitoringa na:
- `https://gnk-asg.hr/aktual-media/svjetska-mreza.html`
- `https://gnk-asg.hr/aktual-media/pro-ideje.html`

Servisi: **UptimeRobot** (besplatno), **Better Stack**, **Pingdom**.

### 9.3 SEO izvještaji

Nakon 2 tjedna provjeri Google Search Console za:
- Indeksirane stranice
- Klikove iz pretrage
- CTR i prosječnu poziciju

---

## 10. KONTAKT I ESKALACIJA

| Pitanje | Kontakt |
|---|---|
| Sadržaj, ideje, brendiranje | **Nermin Sefić** — GNK ASG d.o.o. Zagreb |
| Next.js aplikacija, AI agenti | Razvojni tim (preko Nermina) |
| Server, cPanel, Cloudflare | Informatičar na kojeg se ovaj paket prenosi |
| Hitna intervencija | Prvo pokušaj ROLLBACK (sekcija 8), pa kontaktiraj |

---

## 11. SAŽETAK ZA INFORMATIČARA (TL;DR)

1. **Backup** postojećeg `/aktual-media/` direktorija
2. **Upload** svih datoteka iz `aktual-media-gnk-asg/` (OSIM `HANDOFF-README.md` i `UPLOAD-UPUTE.md`) u `public_html/aktual-media/` putem cPanel/FTP/SSH
3. **Permissions**: dirs 755, files 644, `.htaccess` 644
4. **Apache moduli**: `rewrite headers expires deflate` moraju biti ON
5. **Cloudflare Purge Everything**
6. **Verificiraj** sa `curl -sI https://gnk-asg.hr/aktual-media/pro-ideje.html` → mora biti `HTTP/2 200`
7. Ako bilo što ne valja → **ROLLBACK** iz backupa

**Vrijeme izvedbe:** ~15 minuta (uz cPanel) ili ~5 minuta (uz SSH).

---

*Pripremio: Aktual Media tim · Verzija 1.0 · 2026-12-06*
