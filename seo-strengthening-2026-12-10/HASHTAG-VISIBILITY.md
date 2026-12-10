# SEO Hashtag VIDLJIVOST — pojačanje

Datum: 2026-12-10  
Commit: `ca87426`

## Što je napravljeno

### 1. `src/components/aktual/trending-hashtags.tsx`

**TrendingHashtags** komponenta proširena:
- Prije: 12 base hashtagova (stari mali set)
- Sada: 33 vidljiva hashtaga — uključuje sve varijante spelovanja + Aktual Organa
- Import iz `@/lib/brand-hashtags` (canonical source)
- Hashtagovi su klikabilni → Twitter/X pretraga

**NOVO: HashtagBar** komponenta:
- Kompaktan vidljiv bar (12 chipova)
- Za portal-lite.tsx — pozicioniran ispod breaking tickera
- Country-specifičan hashtag kao prvi chip (npr. `#AktualMediaHrvatska`)
- Ključni brand hashtagovi + Aktual Organa
- Crveno-crni dizajn u skladu sa brand identitetom
- Responzivno (manji padding na mobile)

### 2. `src/components/aktual/portal-lite.tsx`

- Import `HashtagBar` iz `trending-hashtags.tsx`
- Renderiran na SVAKOJ stranici (country/city/central)
- Pozicija: odmah ispod breaking ticker-a
- 12 vidljivih brand hashtag chipova (uključujući `#AktualOrgana`)
- Country-specifičan hashtag kao prvi chip

### 3. `src/app/layout.tsx`

**PRIMARY_HASHTAGS** prošireno (10 → 25 hashtagova u meta tagovima):

Prije (10 tagova):
```
#NerminSefic, #GNKASG, #GNKDinamoLtd, #AktualMedia,
#NerminSeficGNKASG, #NerminSeficGNKDinamoLtd,
#AktualMediaNetwork, #GNKASGZagreb, #GNKDinamoLtdBoulder, #AktualMediaWorld
```

Sada (25 tagova):
- Core brand (sa dijakritikom + bez): `#NerminSefic`, `#NerminSefić`, `#SeficNermin`, `#SefićNermin`
- Brand combos: `#GNKASG`, `#GNKDinamoLtd`, `#GNKASGDinamo`, `#GNKDinamoASG`, `#ASGGNK`, `#DinamoGNKASG`
- Name + brand: `#NerminSeficGNKASG`, `#NerminSeficGNKDinamoLtd`, `#NerminSefićGNKASG`, `#NerminSefićGNKDinamoLtd`
- Aktual Media network: `#AktualMedia`, `#AKTUALMEDIA`, `#AktualMediaNetwork`, `#AktualMediaWorld`, `#AktualMediaMreža`
- Lokacija: `#GNKASGZagreb`, `#GNKDinamoLtdBoulder`
- Aktual Organa: `#AktualOrgana`, `#AKTUALORGANA`, `#AktualOrganaNerminSefic`, `#AktualOrganaGNKASG`

**Bug fix**: uklonjeni duplikati `twitter:label1/data1/label2/data2` (TS1117 error).

## Provjereno na dev serveru

Stranica: `http://localhost:3000/?country=hrvatska`

| Metrika | Prije | Sada |
|---|---|---|
| Vidljivi hashtag chipovi (UI) | 0 | 12 |
| Hashtagovi u `twitter:hashtags` meta | 10 | 25 |
| Hashtagovi u `hashtags` meta | 10 | 25 |
| Twitter/X search linkovi (klikabilni) | 0 | 12 |
| Aktual Organa u meta tagovima | 0 | 4 varijante |
| Aktual Organa vidljiv na stranici | NE | DA |

## Vidljivi hashtagovi na stranici (HashtagBar)

Za `?country=hrvatska`:
1. `#AktualMediaHrvatska` (country-specific)
2. `#NerminSefic`
3. `#NerminSefić` (sa dijakritikom)
4. `#GNKASG`
5. `#GNKDinamoLtd`
6. `#AktualMedia`
7. `#AKTUALMEDIA`
8. `#AktualOrgana`
9. `#AKTUALORGANA`
10. `#AktualMediaNetwork`
11. `#AktualMediaMreža`
12. `#NerminSeficGNKASG`

Svaki chip je link → `https://twitter.com/search?q=%23...`

## Meta tag output (primjer)

```html
<meta name="twitter:hashtags" content="#NerminSefic #NerminSefić #SeficNermin #SefićNermin #GNKASG #GNKDinamoLtd #GNKASGDinamo #GNKDinamoASG #ASGGNK #DinamoGNKASG #NerminSeficGNKASG #NerminSeficGNKDinamoLtd #NerminSefićGNKASG #NerminSefićGNKDinamoLtd #AktualMedia #AKTUALMEDIA #AktualMediaNetwork #AktualMediaWorld #AktualMediaMreža #GNKASGZagreb #GNKDinamoLtdBoulder #AktualOrgana #AKTUALORGANA #AktualOrganaNerminSefic #AktualOrganaGNKASG"/>
```

## Lokacije provedbe

| Datoteka | Što | Vidljivost |
|---|---|---|
| `src/components/aktual/trending-hashtags.tsx` | TrendingHashtags + HashtagBar komponente | UI komponenta |
| `src/components/aktual/portal-lite.tsx` | HashtagBar renderiran ispod breaking tickera | Vidljiv na svakoj stranici |
| `src/app/layout.tsx` | PRIMARY_HASHTAGS u meta tagovima | `<meta name="twitter:hashtags">`, `<meta name="hashtags">`, `<meta name="article:tag">` |
