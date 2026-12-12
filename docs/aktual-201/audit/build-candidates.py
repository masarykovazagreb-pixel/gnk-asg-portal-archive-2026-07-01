#!/usr/bin/env python3
"""Gradi candidates.json: prijedlozi izvora za Aktual Media 201 koje treba testirati.

Ulaz:  aktual-sync/catalog.json i editions.json s grane isolated/aktual-v10-edge
Izlaz: candidates.json  {slug: [ {name,url,language,category,linkOnly,sourceCountry?,regionalFallback?,new?} ]}

Pravila (korisnikov handoff):
  * regionalni izvor = kopija postojećeg izvora druge zemlje, linkOnly (bez slika i teksta),
    s jasnom oznakom izvora i zemlje podrijetla (sourceCountry);
  * domaći izvor bez RSS-a traži se tek nakon što regionalni ne postoji;
  * novi URL-ovi (new: true) nisu u katalogu i moraju proći test prije uporabe.
"""
import json, sys, pathlib

base_dir = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(".")
out_path = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path("candidates.json")
catalog = json.loads((base_dir / "catalog.json").read_text(encoding="utf-8"))
editions = json.loads((base_dir / "editions.json").read_text(encoding="utf-8"))

out = {}


def regional(target, sources, limit=None):
    """Kopira izvore iz kataloga zemalja `sources` u izdanje `target` kao regionalne."""
    rows = []
    for src in sources:
        for f in catalog[src]:
            if "news.google.com" in f["url"]:
                continue
            if f.get("linkOnly"):
                continue
            rows.append({
                "name": f"{f['name']} · Regional ({editions[src]['en']})",
                "url": f["url"],
                "language": f["language"],
                "category": f["category"],
                "linkOnly": True,
                "sourceCountry": src,
                "regionalFallback": True,
            })
    if limit:
        rows = rows[:limit]
    out.setdefault(target, []).extend(rows)


def new(target, rows, link_only=False):
    for name, url, language, category in rows:
        out.setdefault(target, []).append({
            "name": name, "url": url, "language": language, "category": category,
            "linkOnly": link_only, "new": True,
        })


# --- 1. Regionalni izvori prema tablici iz handoffa (izdanja koja PR #588 ne pokriva) ---
regional("dominika-karibi", ["sveta-lucija", "grenada", "barbados"])            # Dominika -> Sveta Lucija, Grenada, Barbados
regional("san-marino", ["italija"])                                              # San Marino -> Italija
regional("monako", ["francuska"])                                                # Monako -> Francuska
regional("tuvalu", ["fidzi", "australija", "novi-zeland"])                       # Tuvalu -> Fidži, Australija, Novi Zeland
regional("nauru", ["australija", "fidzi"])                                       # Nauru -> Australija, Fidži
regional("crna-gora", ["srbija"], limit=6)                                       # Crna Gora -> Srbija, BiH, Hrvatska
regional("crna-gora", ["bih"], limit=4)
regional("crna-gora", ["hrvatska"], limit=4)
regional("luksemburg", ["francuska"])                                            # Luksemburg -> Francuska, Belgija, Njemačka
regional("luksemburg", ["njemacka"])

# --- 2. Novi regionalni URL-ovi koje treba testirati ---
new("andora", [  # Andora -> Katalonija, Španjolska (katalonski)
    ("VilaWeb", "https://www.vilaweb.cat/feed/", "ca", "vijesti"),
    ("Ara", "https://www.ara.cat/rss/", "ca", "vijesti"),
    ("El Nacional", "https://www.elnacional.cat/feed", "ca", "vijesti"),
    ("3Cat 324", "https://www.3cat.cat/324/rss/", "ca", "vijesti"),
    ("RAC1", "https://www.rac1.cat/feed/", "ca", "vijesti"),
    ("El Punt Avui", "https://www.elpuntavui.cat/feed.html", "ca", "vijesti"),
    ("Diari de Girona", "https://www.diaridegirona.cat/rss/", "ca", "vijesti"),
    ("Regió7", "https://www.regio7.cat/rss/", "ca", "vijesti"),
    ("Segre", "https://www.segre.com/rss/", "ca", "vijesti"),
])
new("luksemburg", [  # Belgija (francuski)
    ("RTBF", "https://www.rtbf.be/rss/news.xml", "fr", "vijesti"),
    ("RTL Info", "https://rss.rtl.be/infos.xml", "fr", "vijesti"),
    ("La Libre", "https://www.lalibre.be/arc/outboundfeeds/rss/", "fr", "vijesti"),
    ("Le Soir", "https://www.lesoir.be/arc/outboundfeeds/rss/", "fr", "vijesti"),
    ("7sur7", "https://www.7sur7.be/rss.xml", "fr", "vijesti"),
])
new("komori", [  # Komori -> Madagaskar, Mayotte (francuski)
    ("NewsMada", "https://newsmada.com/feed/", "fr", "vijesti"),
    ("Madagascar Tribune", "https://www.madagascar-tribune.com/feed", "fr", "vijesti"),
    ("L'Express de Madagascar", "https://lexpress.mg/feed/", "fr", "vijesti"),
    ("Midi Madagasikara", "https://www.midi-madagasikara.mg/feed/", "fr", "vijesti"),
    ("2424.mg", "https://2424.mg/feed/", "fr", "vijesti"),
    ("Mayotte Hebdo", "https://www.mayotte-hebdo.com/feed/", "fr", "vijesti"),
    ("Le Journal de Mayotte", "https://lejournaldemayotte.fr/feed/", "fr", "vijesti"),
    ("Mayotte Infos", "https://www.mayotte-infos.fr/feed/", "fr", "vijesti"),
    ("France TV Mayotte", "https://la1ere.francetvinfo.fr/mayotte/rss", "fr", "vijesti"),
])

# --- 3. Izdanja bez ijednog izvora (P0): kandidati iz PR #588 + dodatni ---
new("azerbajdzan", [
    ("Oxu.az", "https://oxu.az/feed", "az", "vijesti"),
    ("Publika", "https://publika.az/rss", "az", "vijesti"),
    ("SIA", "https://sia.az/feed.php", "az", "vijesti"),
    ("Report.az", "https://report.az/feed", "az", "vijesti"),
    ("APA", "https://apa.az/en/rss", "en", "vijesti"),
    ("News.az", "https://news.az/rss", "en", "vijesti"),
    ("Trend News Agency", "https://en.trend.az/feeds/index.rss", "en", "vijesti"),
    ("Turan", "https://www.turan.az/rss", "az", "vijesti"),
])
new("myanmar", [
    ("BBC Burmese", "https://feeds.bbci.co.uk/burmese/rss.xml", "my", "vijesti"),
    ("VOA Burmese", "https://www.voanews.com/api/z-pqpiev-qqi", "my", "vijesti"),
    ("RFA Burmese", "https://www.rfa.org/burmese/rss2.xml", "my", "vijesti"),
    ("The Irrawaddy", "https://www.irrawaddy.com/feed", "en", "vijesti"),
    ("Myanmar Now", "https://www.myanmar-now.org/feed/", "en", "vijesti"),
    ("7Day News", "https://7day.news/feed/", "my", "vijesti"),
])
new("kirgistan", [
    ("Azattyk News", "https://www.azattyk.org/api/z_jitl-vomx-tpev__q", "ky", "vijesti"),
    ("Azattyk Kyrgyzstan", "https://www.azattyk.org/api/zoooml-vomx-tpepkpy", "ky", "vijesti"),
    ("Kaktus Media", "https://kaktus.media/rss", "ru", "vijesti"),
    ("24.kg", "https://24.kg/rss/", "ru", "vijesti"),
    ("Sputnik Kyrgyzstan", "https://sputnik.kg/export/rss2/archive/index.xml", "ru", "vijesti"),
    ("Kabar", "https://kabar.kg/rss", "ky", "vijesti"),
])
new("grenland", [
    ("KNR", "https://www.knr.gl/kl/news/rss", "kl", "vijesti"),
    ("KNR English", "https://www.knr.gl/en/news/rss", "en", "vijesti"),
    ("Sermitsiaq", "https://www.sermitsiaq.gl/rss", "kl", "vijesti"),
])
new("madagaskar", [
    ("NewsMada (mixed Malagasy/French)", "https://newsmada.com/feed/", "und", "vijesti"),
    ("Madagascar Tribune", "https://www.madagascar-tribune.com/feed", "fr", "vijesti"),
    ("L'Express de Madagascar", "https://lexpress.mg/feed/", "fr", "vijesti"),
    ("Midi Madagasikara", "https://www.midi-madagasikara.mg/feed/", "fr", "vijesti"),
    ("2424.mg", "https://2424.mg/feed/", "fr", "vijesti"),
    ("Orange Actu Madagascar", "https://actu.orange.mg/feed", "fr", "vijesti"),
])
new("maldivi", [
    ("Mihaaru", "https://mihaaru.com/rss", "dv", "vijesti"),
    ("CNM", "https://cnm.mv/rss", "dv", "vijesti"),
    ("Thiladhun", "https://thiladhun.com/feed/", "dv", "vijesti"),
    ("PSM", "https://psmnews.mv/feed/", "dv", "vijesti"),
    ("Sun", "https://en.sun.mv/rss", "en", "vijesti"),
    ("Raajje", "https://raajje.mv/feed/", "dv", "vijesti"),
    ("Edition", "https://edition.mv/feed/", "dv", "vijesti"),
    ("Dhauru", "https://dhauru.com/feed/", "dv", "vijesti"),
])
new("brunej", [
    ("Media Permata", "https://mediapermata.com.bn/feed/", "ms", "vijesti"),
    ("Borneo Bulletin", "https://borneobulletin.com.bn/feed/", "en", "vijesti"),
    ("The Scoop", "https://thescoop.co/feed/", "en", "vijesti"),
    ("Brunei News Gazette", "https://www.bruneinews.net/feed/", "en", "vijesti"),
])

# --- 4. Dodatni karipski i pacifički kandidati (domaći izvori bez RSS-a u katalogu) ---
new("dominika-karibi", [
    ("The Dominican.net", "https://thedominican.net/feed/", "en", "world"),
    ("WIC News", "https://wicnews.com/feed", "en", "world"),
    ("Caribbean Loop", "https://caribbean.loopnews.com/rss", "en", "world"),
    ("Dominica News Online (glavni feed)", "https://dominicanewsonline.com/feed/", "en", "world"),
])
new("antigva", [
    ("ABS TV Antigua", "https://abstv.com/feed/", "en", "world"),
    ("268Antigua", "https://268antigua.com/feed", "en", "world"),
    ("Antigua News Room", "https://antiguanewsroom.com/feed/", "en", "world"),
    ("WIC News", "https://wicnews.com/feed", "en", "world"),
])
new("tuvalu", [
    ("Islands Business (svi članci)", "https://islandsbusiness.com/feed/", "en", "vijesti"),
    ("RNZ Pacific", "https://www.rnz.co.nz/rss/pacific.xml", "en", "world"),
    ("Fiji Times", "https://www.fijitimes.com.fj/feed/", "en", "world"),
    ("Fiji Sun", "https://fijisun.com.fj/feed/", "en", "world"),
    ("ABC Pacific Beat", "https://www.abc.net.au/pacificbeat/feed/51120/rss.xml", "en", "world"),
])
new("nauru", [
    ("Islands Business (svi članci)", "https://islandsbusiness.com/feed/", "en", "vijesti"),
    ("RNZ Pacific", "https://www.rnz.co.nz/rss/pacific.xml", "en", "world"),
    ("Fiji Times", "https://www.fijitimes.com.fj/feed/", "en", "world"),
    ("Fiji Sun", "https://fijisun.com.fj/feed/", "en", "world"),
    ("Loop PNG", "https://www.looppng.com/rss", "en", "world"),
    ("Post-Courier PNG", "https://postcourier.com.pg/feed/", "en", "world"),
])
new("san-marino", [
    ("RTV San Marino", "https://www.sanmarinortv.sm/rss", "it", "world"),
    ("San Marino RTV (alternativa)", "https://www.sanmarinortv.sm/feed", "it", "world"),
    ("Giornale.sm (glavni feed)", "https://giornalesm.com/feed/", "it", "world"),
    ("Libertas.sm", "https://www.libertas.sm/rss", "it", "world"),
])
new("monako", [
    ("Monaco Tribune", "https://www.monacotribune.com/feed/", "en", "world"),
    ("Monaco Life (glavni feed)", "https://monacolife.net/feed/", "en", "world"),
    ("Monaco-Matin", "https://www.monacomatin.mc/rss", "fr", "world"),
    ("HelloMonaco", "https://www.hellomonaco.com/feed/", "en", "world"),
])
new("andora", [
    ("El Periòdic d'Andorra (glavni feed)", "https://elperiodic.ad/feed/", "ca", "world"),
    ("Diari d'Andorra", "https://www.diariandorra.ad/rss", "ca", "world"),
    ("Andorra Difusió", "https://www.andorradifusio.ad/rss", "ca", "world"),
])
new("luksemburg", [
    ("RTL Lëtzebuerg", "https://www.rtl.lu/rss/news", "lb", "vijesti"),
    ("100,7", "https://www.100komma7.lu/rss", "lb", "vijesti"),
    ("Luxemburger Wort", "https://www.wort.lu/rss", "de", "vijesti"),
    ("L'essentiel", "https://www.lessentiel.lu/rss", "fr", "vijesti"),
    ("Luxembourg Times", "https://www.luxembourg-times.lu/rss", "en", "vijesti"),
])
new("crna-gora", [
    ("CDM", "https://www.cdm.me/feed/", "sr", "vijesti"),
    ("Pobjeda", "https://www.pobjeda.me/rss", "sr", "vijesti"),
    ("Dan", "https://www.dan.co.me/rss", "sr", "vijesti"),
    ("RTCG", "https://www.rtcg.me/rss", "sr", "vijesti"),
    ("Mina", "https://www.mina.news/feed/", "sr", "vijesti"),
    ("Monitor", "https://www.monitor.co.me/feed/", "sr", "vijesti"),
    ("Vijesti.me (glavni feed)", "https://www.vijesti.me/rss", "srp", "vijesti"),
])
new("komori", [
    ("Comores Infos (glavni feed)", "https://www.comoresinfos.net/feed/", "fr", "world"),
    ("La Gazette des Comores", "https://www.lagazettedescomores.com/feed/", "fr", "world"),
    ("Al Watwan", "https://www.alwatwan.net/feed/", "fr", "world"),
    ("Comoresinfos.net (alternativa)", "https://comoresinfos.net/feed/", "fr", "world"),
])

# --- normalizacija: bez duplikata URL-a unutar izdanja i bez URL-ova koji su već u katalogu izdanja ---
dropped = 0
for slug, rows in out.items():
    seen, uniq = set(), []
    have = {f["url"] for f in catalog.get(slug, [])}
    for r in rows:
        if r["url"] in seen or r["url"] in have:
            dropped += 1
            continue
        seen.add(r["url"])
        uniq.append(r)
    out[slug] = uniq

total = sum(len(v) for v in out.values())
new_count = sum(1 for v in out.values() for r in v if r.get("new"))
regional_count = sum(1 for v in out.values() for r in v if r.get("regionalFallback"))
out_path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"izdanja={len(out)} ukupno={total} regionalnih={regional_count} novih={new_count} izbačeno(već u katalogu ili duplikat)={dropped}")
for slug, rows in out.items():
    print(f"  {slug:18s} {len(rows):3d}  (regionalnih {sum(1 for r in rows if r.get('regionalFallback'))}, novih {sum(1 for r in rows if r.get('new'))})")
