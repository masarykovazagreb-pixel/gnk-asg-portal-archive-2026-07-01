# Aktual Media 201 — javni audit (samo čitanje)

Alati kojima se mjeri javno stanje aplikacije na `https://gnk-asg.hr/aktual` i njezinih RSS izvora.
Audit ništa ne objavljuje, ne mijenja Cloudflare i ne piše u repozitorij. Pokreće se u GitHub Actionsu
(`.github/workflows/aktual-201-audit.yml`) jer radni prostor sesije nema izlaz na `gnk-asg.hr`.

## Datoteke

| datoteka | što radi |
|---|---|
| `audit-live.mjs` | 201 izdanje: status sinkronizacije, prikazane vijesti, SEO stranice, root SEO datoteke, 30 ključnih stranica, središnji RSS, direktorij Novosti. Izlaz: `live-editions.json`, `live-editions.csv`, `live-summary.json`, `novosti-directory.html`, `novosti-sitemap.xml`. |
| `audit-feeds.mjs` | svaki jedinstveni feed ispituje produkcijskim parserom (`aktual-sync/feeds.js`), simulira Google News fallback. Izlaz: `feeds-audit.json`, `feeds-audit.csv`, `fallback-audit.json`. |
| `build-candidates.py` | iz kataloga i statusa gradi `candidates.json` (mogući novi izvori). |
| `make-report.mjs` | spaja izlaze u `report.md` i ocjenjuje kandidate (`candidates-eval.json`). |
| `emit-annotations.mjs`, `decode-annotations.mjs` | prijenos rezultata kroz bilješke (dijelovi ≤ 3900 znakova). |
| `read-checkruns.py` | `python3 read-checkruns.py <run_id> <out_dir> [repo]` — čita rezultate iz check-runova. |

## Pokretanje

Push na granu sesije koji mijenja `docs/aktual-201/audit/**` ili sam workflow pokreće audit
(`workflow_dispatch` nije dostupan sesiji: 403). Rezultati se čitaju kroz check-runove:

```bash
python3 docs/aktual-201/audit/read-checkruns.py <run_id> /tmp/aktual/audit-out
```

Preuzimanje artefakata i logova (`gh run download`, `gh run view --log`) iz ovog okruženja ne radi.

## Što se broji (stanje 17. 12. 2026.)

- `/aktual/api/news` od 12. 12. miješa vanjske kartice i vlastite članke Aktual Medije
  (`sourceId: aktual-media`, relativne poveznice, često iz drugih država). Audit ih broji odvojeno:
  `items` su vanjske kartice u traženom jeziku, `own` vlastiti članci u istom odgovoru,
  `ownEdition` vlastiti članci o samom izdanju.
- Worker vlastite članke prikazuje poslužiteljski u traci `am-own`; audit to bilježi kao `serverOwnRail`,
  a `serverNews` i dalje znači „vanjske vijesti u HTML-u” (oznaka `aktual-izvori`, `<article>` ili
  najmanje tri izlazne poveznice na izdavače).
- Brojevi se između pokretanja razlikuju (sinkronizacija radi svake minute), pa jedno pokretanje nije
  stabilna mjera; usporediti treba više pokretanja.
