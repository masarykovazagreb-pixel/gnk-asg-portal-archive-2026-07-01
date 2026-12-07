# Aktual Media — Handoff za informatičara (gnk-asg.hr)

**Datum:** 2026-12-06  
**Klijent:** GNK ASG d.o.o. Zagreb · Nermin Sefić  
**Repo:** `masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01`  
**Putanja:** `deploy/aktual-media-handoff/`

---

## ŠTO JE OVO?

Ovaj direktorij sadrži **kompletan paket za podizanje Aktual Media portala** na domeni `gnk-asg.hr/aktual-media/`. Paket je namijenjen informatičaru koji treba:

1. Preuzeti datoteke s ovog repoa
2. Uploadati ih na server `gnk-asg.hr` u direktorij `/aktual-media/`
3. Provjeriti da sve radi

**Vrijeme izvedbe:** ~15 minuta (cPanel) ili ~5 minuta (SSH).

---

## KAKO PREUZETI?

### Opcija A — Git clone (preporučeno)

```bash
git clone https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01.git
cd gnk-asg-portal-archive-2026-07-01/deploy/aktual-media-handoff/
```

Ako nemaš git pristup, koristi Personal Access Token ili traži od Nermina pristup.

### Opcija B — Download ZIP cijelog repozitorija

1. Otvori: https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01
2. Zeleni gumb **Code** → **Download ZIP**
3. Otpakiraj, uđi u `deploy/aktual-media-handoff/`

### Opcija C — Pojedinačne datoteke (raw)

Sve datoteke su dostupne na raw URL-ovima:

```
https://raw.githubusercontent.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/main/deploy/aktual-media-handoff/<filename>
```

---

## ŠTO SADRŽI OVAJ DIREKTORIJ?

| Datoteka | Opis | Ide na server? |
|---|---|---|
| **README.md** | Ova datoteka (ulazna točka) | NE |
| **HANDOFF-README.md** | Glavna dokumentacija (16 KB, 11 sekcija) | NE |
| **UPLOAD-UPUTE.md** | Kratke upute (TL;DR, 5 minuta) | NE |
| **DEPLOY-COMMANDS.sh** | Bash skripta za verifikaciju (curl testovi) | NE (samo za test) |
| **svjetska-mreza.html** | Glavna portalna stranica (111 KB) | DA |
| **pro-ideje.html** | 100+ profesionalnih ideja (71 KB) | DA |
| **network.html** | Vizualizacija mreže 201 zemlje (319 KB) | DA |
| **favicon.svg** | Ikona stranice | DA |
| **.htaccess** | Apache konfiguracija (redirecti + sigurnost + cache) | DA |
| **robots-aktual-media.txt** | Pravila za crawlers | DA |
| **sitemap.xml** | Sitemap za Google/Bing | DA |
| **rss-feeds/** | Svih **405 RSS fidova** u 6 formata | DA (cijeli direktorij) |

---

## PRVI KORAK: PROČITAJ DOKUMENTACIJU

**Nakon preuzimanja, prvo otvori:**

1. **`UPLOAD-UPUTE.md`** — kratka verzija (5 min čitanja)
2. **`HANDOFF-README.md`** — puna verzija (15 min čitanja, svih 11 sekcija)

Unutra su detaljno objašnjeni:
- Server stack (Cloudflare + Apache + HSTS)
- 6 koraka deploya (backup → upload → permissions → Apache moduli → Cloudflare Purge → verifikacija)
- Sigurnosni headeri i cache pravila
- Implementacija RSS fidova u CMS/WordPress
- Česti problemi i rješenja (6 scenarija)
- Rollback procedura

---

## BRZI SAŽETAK ZA INFORMATIČARA

```
1. SSH/cPanel na gnk-asg.hr
2. Backup postojećeg /aktual-media/ direktorija:
   tar -czf ~/backup-aktual-media-$(date +%Y%m%d).tar.gz /var/www/gnk-asg.hr/aktual-media/
3. Preuzmi datoteke s ovog repozitorija:
   git clone https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01.git
   cd gnk-asg-portal-archive-2026-07-01/deploy/aktual-media-handoff
4. Kopiraj sve (OSIM *.md i DEPLOY-COMMANDS.sh) u /var/www/gnk-asg.hr/aktual-media/:
   rsync -av --exclude='*.md' --exclude='DEPLOY-COMMANDS.sh' . /var/www/gnk-asg.hr/aktual-media/
5. Postavi dozvole:
   chown -R www-data:www-data /var/www/gnk-asg.hr/aktual-media/
   find /var/www/gnk-asg.hr/aktual-media/ -type d -exec chmod 755 {} \;
   find /var/www/gnk-asg.hr/aktual-media/ -type f -exec chmod 644 {} \;
6. Omogući Apache module:
   a2enmod rewrite headers expires deflate && systemctl restart apache2
7. Cloudflare Purge Everything (https://dash.cloudflare.com → gnk-asg.hr → Caching → Purge)
8. Verificiraj:
   curl -sI https://gnk-asg.hr/aktual-media/pro-ideje.html | head -1   # treba 200
   curl -s https://gnk-asg.hr/aktual-media/pro-ideje.html | grep -c 'class="idea"'   # treba 100
   curl -s https://gnk-asg.hr/aktual-media/rss-feeds/rss-feeds.csv | wc -l   # treba 406
```

---

## RSS FIDOVI — UKUPNO 405

Direktorij `rss-feeds/` sadrži sve RSS fidove iz mreže (200 zemalja):

- `rss-feeds.csv` — CSV s 405 redaka (61 KB) — za uvoz u Excel, WordPress, baze
- `rss-feeds-flat.json` — JSON lista za programski uvoz (140 KB)
- `all-rss-feeds.json` — JSON grupirano po 200 zemalja (185 KB)
- `rss-feeds-by-language.json` — JSON grupirano po 14 jezika (152 KB)
- `aktual-media-rss.opml` — OPML za uvoz u RSS čitače (73 KB)
- `rss-feeds-overview.md` — pregled prvih 200 fidova u tablici

**Raspodjela:**
- 51 direktni izvor (Jutarnji, Večernji, 24sata, Klix, B92, ORF, Delo…)
- 354 Google News agregatora
- 14 jezika, 200 zemalja

---

## KONTAKT

- **Sadržaj, brendiranje:** Nermin Sefić — GNK ASG d.o.o. Zagreb
- **Repo održavanje:** Razvojni tim (preko Nermina)
- **Server, cPanel, Cloudflare:** Informatičar (primatelj ovog paketa)

---

*Pripremljeno: 2026-12-06 · Verzija 1.0*
