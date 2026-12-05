# UPLOAD UPUTE — KRATKA VERZIJA

**Za:** informatičar koji podiže Aktual Media na `gnk-asg.hr/aktual-media/`  
**Datum:** 2026-12-06 · **Paket:** `AKTUAL_MEDIA_gnk-asg-HANDOFF.zip`

---

## BRZI KORACI (5 MINUTA UZ SSH / 15 MINUTA UZ CPANEL)

### 1. Backup

```bash
# Na serveru:
cd /var/www/gnk-asg.hr/aktual-media/   # ili public_html/aktual-media/
tar -czf ~/backup-aktual-media-$(date +%Y%m%d).tar.gz .
```

### 2. Upload

**cPanel File Manager:**
1. Prijavi se u cPanel → File Manager → `public_html/aktual-media/`
2. Ako direktorij ne postoji → kreiraj `aktual-media`
3. Uključi **Show Hidden Files** (Settings → Show Hidden Files)
4. Upload svih datoteka iz zipa OSIM `HANDOFF-README.md` i `UPLOAD-UPUTE.md`
5. Pazljivo prenesi `.htaccess` (skrivena datoteka!)

**FTP (FileZilla):**
- Host: `gnk-asg.hr` · Korisnik: cpanel user · Port: 21 ili 22 (SFTP)
- Remote dir: `/public_html/aktual-media/`
- Prenesi sve, zadržavajući strukturu (rss-feeds/ poddirektorij!)

**SSH:**
```bash
rsync -avz --exclude 'HANDOFF-README.md' --exclude 'UPLOAD-UPUTE.md' \
  --exclude 'DEPLOY-COMMANDS.sh' \
  aktual-media-gnk-asg/ user@gnk-asg.hr:/var/www/gnk-asg.hr/aktual-media/
```

### 3. Permissions

```bash
ssh user@gnk-asg.hr
cd /var/www/gnk-asg.hr/aktual-media/
chown -R www-data:www-data .   # ili apache:apache
find . -type d -exec chmod 755 {} \;
find . -type f -exec chmod 644 {} \;
chmod 644 .htaccess
```

### 4. Apache moduli (samo jednom)

```bash
a2enmod rewrite headers expires deflate
systemctl restart apache2
```

### 5. Cloudflare Purge

1. https://dash.cloudflare.com → odaberi `gnk-asg.hr`
2. Caching → Configuration → **Purge Everything**

### 6. Verifikacija

```bash
# Sve mora vratiti 200 ili 301:
curl -sI https://gnk-asg.hr/aktual-media/svjetska-mreza.html | head -1
curl -sI https://gnk-asg.hr/aktual-media/pro-ideje.html | head -1
curl -sI https://gnk-asg.hr/aktual-media/network.html | head -1
curl -sI https://gnk-asg.hr/aktual-media/sitemap.xml | head -1
curl -sI https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds.csv | head -1

# Provjeri broj ideja (treba 100):
curl -s https://gnk-asg.hr/aktual-media/pro-ideje.html | grep -c 'class="idea"'

# Provjeri sigurnosne headere:
curl -sI https://gnk-asg.hr/aktual-media/svjetska-mreza.html | grep -iE 'strict|x-content|x-frame|referrer'

# Provjeri RSS fidove:
curl -s https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds.csv | wc -l   # treba 406
```

---

## ŠTO NE IDE NA SERVER?

Ove datoteke OSTAJU u tvom lokalnom zipu, NE idu u `public_html`:

- `HANDOFF-README.md` — dokumentacija za tebe
- `UPLOAD-UPUTE.md` — ova datoteka
- `DEPLOY-COMMANDS.sh` — skripta za testiranje

---

## ŠTO IDE NA SERVER?

```
aktual-media/                  ← /var/www/gnk-asg.hr/aktual-media/
├── svjetska-mreza.html        ← GLAVNA STRANICA
├── pro-ideje.html             ← 100 ideja
├── network.html               ← vizualizacija mreže
├── favicon.svg
├── .htaccess                  ← KRITIČNO — bez ovog redirecti i sigurnost ne rade
├── robots-aktual-media.txt    ← (preimenuj u robots.txt ako već postoji u rootu)
├── sitemap.xml
└── rss-feeds/
    ├── all-rss-feeds.json
    ├── rss-feeds-flat.json
    ├── rss-feeds.csv
    ├── rss-feeds-by-language.json
    ├── aktual-media-rss.opml
    └── rss-feeds-overview.md
```

---

## PROBLEM? → ROLLBACK

```bash
cd /var/www/gnk-asg.hr/aktual-media/
tar -xzf ~/backup-aktual-media-YYYYMMDD.tar.gz .
# Cloudflare Purge Everything
```

Detaljna dokumentacija: **HANDOFF-README.md**
