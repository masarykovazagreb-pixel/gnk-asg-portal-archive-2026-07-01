# GNK ASG i Aktual Media · javna provjera 12. prosinca 2026.

[Arhiva](https://gnk-asg.hr/aktual/arhiva/) · [Galerija](https://gnk-asg.hr/aktual/nermin-sefic-fotografije/) · [Sitemap](https://gnk-asg.hr/aktual/sitemap.xml)

## Rezultati

- [Sitemapovi](sitemapovi.csv) obuhvaćaju 48 XML dokumenata i 60.623 različite adrese prije objave nove arhive. Uključeni su glavni indeks, Novosti i zasebne karte Aktuala.
- [Javni uzorak](provjera.csv) sadrži 3.024 zahtjeva bez automatskog praćenja preusmjeravanja. HTTP 200 dobila je 3.021 adresa. Ukupno 46 odgovora imalo je HTML oznaku noindex. Za kanale je odabran ponovljiv slučajni uzorak od 120 adresa. [Neprovjereno](neprovjereno.csv) prikazuje ostatak po skupinama.
- [Za provjeru](za-provjeru.csv) izdvaja preusmjeravanja, izostanak ili razliku canonical adrese, noindex i HTTP greške. Datoteke poput CSS-a ne trebaju HTML canonical. Razlike mogu biti namjerne. Jedina 404 u uzorku bila je /status/. Nakon provjere iz karte Aktuala uklonjen je izlazni redirect za ?napadi=1, a dodane su arhiva i galerija. Trenutna karta Aktuala ima 302 adrese.
- [Naslovi](arhiva.csv) sadrže 955 pojedinačno provjerenih poveznica iz nove arhive. [Galerija](slike.csv) sadrži 65 provjerenih slika. Svi ti GET zahtjevi vratili su 200. Riječ je o poveznicama, naslovi na različitim URL-ovima mogu se ponavljati.
- Provjera ne dokazuje prisutnost u Googleovu indeksu. Za razdoblje od 8. prosinca treba usporediti klikove i pojavljivanja po upitima i URL-ovima, provjeriti odabrane canonical adrese, ručne mjere, uklanjanja i dostupnost Googlebotu u vlasničkom Search Consoleu. Google ne koristi IndexNow.

## Objavljivanje

[Obrazac](https://gnk-asg.hr/aktual/objavi/) priprema jednu datoteku u pregledniku. Sadržaj ostaje na uređaju do učitavanja na GitHub. Ovlašteni urednik učitava datoteku na granu isolated/aktual-v10-edge u mapu aktual-v10-edge/objave. Zadržava se povijest objava. Spremanje pokreće provjeru i izolirani deploy. Pri neuspjehu provjere nakon prijenosa postupak pokušava vratiti prethodnu verziju. Bez odobrene objave ne koristiti produkciju za probne članke.
