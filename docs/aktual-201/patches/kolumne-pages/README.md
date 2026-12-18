# Zakrpa: kolumne-nermina-sefica (GitHub Pages)

Stranica: `https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica/`
(26 HTML datoteka, `sitemap.xml` s 26 URL-ova bez `lastmod`, `rss.xml` s 25 stavki; nema
`robots.txt`, `.nojekyll` ni CNAME; zadnji commit `e0476ba0e3`, 14. 12. 2026.)

Stanje 18. 12. 2026. (javni audit): 26/26 stranica 200, bez `noindex`, sve imaju canonical,
JSON-LD 25/26, Open Graph 26/26. Indeksiranju nedostaju tri stvari:

| nalaz | posljedica | pripremljeno |
|---|---|---|
| `robots.txt` ne postoji (404) | sitemap se ne oglašava | `robots.txt` |
| `rss.xml`: `atom:link rel="self"` pokazuje na `aktual-media.pages.dev` | pogrešna adresa feeda | `fix-rss-self-link.py` |
| nijedna stranica `gnk-asg.hr` ne linka na ovu stranicu | Google je teže nalazi | odluka vlasnika (vidi dolje) |

## Primjena (u repozitoriju `kolumne-nermina-sefica`, grana `main`)

```bash
cp docs/aktual-201/patches/kolumne-pages/robots.txt robots.txt
python3 docs/aktual-201/patches/kolumne-pages/fix-rss-self-link.py rss.xml
git add robots.txt rss.xml && git commit -m "SEO: robots.txt sa sitemap adresom i ispravan RSS self-link"
```

Nakon objave provjeriti:

```bash
curl -sS https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica/robots.txt
curl -sS https://masarykovazagreb-pixel.github.io/kolumne-nermina-sefica/rss.xml | grep -o '<atom:link[^>]*>'
```

## Što nije pripremljeno

- **Vlastita domena.** Bez CNAME-a stranica ostaje na `github.io` poddomeni i u Search Consoleu
  treba zasebnu URL-prefix imovinu. Ako se domena doda, u `robots.txt` treba promijeniti adresu
  sitemapa, a u `sitemap.xml`, `rss.xml` i canonical oznakama sve adrese `masarykovazagreb-pixel.github.io`.
- **Link s `gnk-asg.hr`.** Na `gnk-asg.hr` postoji zasebna stranica `/gnk-aktual/kolumne/` s drugim
  tekstovima (24.–30. kolovoza 2026.). Povezivanje dviju zbirki je urednička odluka.
- **`lastmod` u sitemapu.** Nije obvezan; izostavljen da zakrpa ostane minimalna.

Ovo je samo priprema. Ništa nije poslano u repozitorij kolumni niti objavljeno.
