# REFRESH PRAVILO — vijesti svakih 1 sat

Datum: 2026-12-10  
Commit: `c44d29d`

## PRAVILO

**Vijesti se osvježavaju svakih 1 sat (3600 sekundi).**

Razdvojeni intervali:

| Što se osvježava | Interval | Zašto |
|---|---|---|
| News feed (RSS članci) | 1 sat (3600s) | RSS izvori se tipično osvježavaju hourly; smanjuje server load 60x |
| Trending news | 1 sat (3600s) | Isti kao news feed |
| Breaking news | 2 min (120s) | Popup overlay mora brzo uhvatiti novu breaking news |

## Gdje je provedeno

### 1. `src/components/aktual/portal-lite.tsx` (Next.js app — produkcija)

Prije: jedan interval 60s za sve (news + breaking + trending).

Sada: dva zasebna useEffect-a:

```typescript
useEffect(() => {
  const interval = setInterval(() => {
    fetchNews();
    fetchTrending();
  }, 3600000); // vijesti + trending: svakih 1 sat (3600s)
  return () => clearInterval(interval);
}, [fetchNews, fetchTrending]);

/* Breaking news — brže (2 min) zbog popup overlay-a */
useEffect(() => {
  const interval = setInterval(() => {
    fetchBreaking();
  }, 120000); // 120s
  return () => clearInterval(interval);
}, [fetchBreaking]);
```

### 2. `deploy-handoff-page/dist/index.html` (statički deploy)

```javascript
const REFRESH_INTERVAL = 3600; // sekunde — vijesti se osvježavaju svakih 1 sat
```

Countdown prikaz formatiran kao `Xh Ym Zs` ili `Ym Zs` (ne `3600s`).

### 3. `deploy/aktual-media-handoff/aktual-media-app-v5.html`

```javascript
let refreshCountdown = 3600; // 1 sat (3600s)
// ...
refreshCountdown = 3600; // PRAVILO: svakih 1 sat za sve zemlje
```

Prije: TOP_COUNTRIES_20 (top 20 zemalja) su imale 30s, ostale 60s.  
Sada: sve zemlje imaju 3600s (1 sat) — jednako za sve.

## Zašto 1 sat

- RSS izvori (Index.hr, Jutarnji, Večernji, 24sata, Lider, Poslovni dnevnik) tipično osvježavaju svoje feedove hourly
- Smanjuje server load 60x (sa 60s na 3600s)
- Smanjuje bandwidth za mobilne korisnike
- Breaking news je izdvojen na 2 min tako da popup i dalje radi timely

## Korisnik može ručno osvježiti

U svim UI varijantama postoji ručni refresh gumb:
- portal-lite.tsx: refresh button u headeru
- deploy-handoff-page: ↻ button
- aktual-media-app-v5: refresh button

Ako korisnik želi vidjeti najnovije vijesti prije isteka 1h, klikne gumb.
