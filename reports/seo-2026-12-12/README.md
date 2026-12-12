# GNK ASG i Aktual Media · 12. prosinca 2026.

Mjerenje javnih odgovora i XML-a oko 19.08 UTC. [Glavni indeks](https://gnk-asg.hr/sitemap-index.xml) vodi na 46 XML karata s 68.169 zapisa stranica i 60.699 jedinstvenih URL-ova. Jedna stranica može pripadati više karata. Broj Googleovih indeksiranih stranica i uzrok promjene prikaza ostaju nepoznati bez Search Consolea.

| Provjera | Nalaz |
|---|---|
| [Sve karte](sitemap.csv) | Sve su izravni URL popisi. Uklonjen ugniježđeni indeks i dodani Aktual te Novosti. |
| [Provjera HTML-a](provjera.csv) | 3.454 javne adrese s HTTP 200, vlastitim canonicalom i bez otkrivene oznake noindex. Ostalih 57.245 adresa gradskih članaka uspoređeno je s putanjama datoteka u repozitoriju. |
| [Aktual](aktual.csv) | 375 od 375 URL-ova provjereno, među njima 201 izdanje, 31 zasebna stranica slike i 20 engleskih sažetaka. Središnji RSS ima 31 objavu. Još 20 starijih URL-ova pod /aktual/article/ te dvije povijesne stranice imaju zasebne putanje. |
| [Slike](slike.csv) | 316.902 upućivanja na 1.415 različitih URL-ova. HTTP HEAD potvrdio 1.414 slika na domeni i jednu vanjsku. Sam Aktual ima 116 različitih slikovnih URL-ova u karti slika. |
| [Zagreb za obnovu](zagreb-404.csv) | 281 članak s HTTP 404. Popis se privremeno filtrira iz treće karte slika. Povratak izvornih adresa u zagrebačku kartu ponovno ih uključuje ako ih izvorna karta slika i dalje navodi. |

Usporedba s početnim skupom karata, uključujući tada nepovezane Aktualove karte, daje 37 dodatnih adresa i 391 izostavljenu adresu. Među izostavljenima su 282 odgovora 404, 46 oznaka noindex na stranicama s HTTP 200, 48 alternativnih adresa s drugim canonicalom, jedno preusmjeravanje i 14 tehničkih resursa. Nisu brisani članci ni slike.

U apps/portal na f5a91a36cde745f5852dec61a5152bf44b349da7 evidentirano je 61.152 HTML datoteka i 3.462 slikovne datoteke s 3.334 različita Git sadržaja. Uključene su i tehničke datoteke. Dinamičke adrese u produkciji broje se odvojeno.

## Vidljivost

Od 57.345 adresa pod /kanal/*/clanak/ pregledano je 100 članaka iz početnog sortiranog popisa od 57.626 adresa, slučajnim uzorkom Python Random(3). Nakon uklanjanja HTML oznaka iz prvog article elementa i pretvorbe u mala slova, za svaki članak izdvojeni su jedinstveni nizovi osam uzastopnih riječi. U 80 od 100 članaka više od polovice takvih nizova pojavljuje se u barem pet članaka uzorka. To je razlog za uredničku provjeru predložaka i izvornosti. Ne dokazuje Googleovu sankciju. Preporuka je zamijeniti ponavljane odlomke provjerenim lokalnim informacijama i izravnim izvorima.

U Search Consoleu za gnk-asg.hr prvo provjeriti uklanjanja, ručne mjere, sigurnosne probleme te indeksiranje stranica po razlogu. Usporediti prikaze po danu i URL-u prije i nakon 8. prosinca. Provjeriti posljednje čitanje glavne karte i poslati https://gnk-asg.hr/sitemap-index.xml ako još nije registrirana. Provjeriti Googleov canonical za naslovnicu, /aktual/, /nermin-sefic/ i reprezentativan članak. Dva DNS zapisa za Google ne potvrđuju pristup korisničkom računu.

## Produkcija

- [Aktual](https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/actions/runs/49013584669) · 8b889eabe6dc5ddfc751bb1c57112bb4812359c8
- [Glavne karte i robots.txt](https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/actions/runs/49013793574) · 0396914aeae24510befe6fa8a5586be15922267c
- [Provjera zagrebačkih adresa](https://github.com/masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01/actions/runs/49014118697) · 9b84a0d81d556ecc661fdc62a629d7848d3bd4d4

Worker gnk-asg-sitemap-discovery obrađuje sedam točnih putanja iz discovery/worker.mjs. Preuzima žive izvornike s prethodnih Workera. Dodatne adrese i iznimke u discovery/seed.json odgovaraju stanju u času mjerenja. Nakon promjene kanonskih adresa ili oznaka noindex treba ih ponovno provjeriti. Prije sljedeće objave provjeriti aktivnu verziju i ažurirati očekivani ID prethodne verzije u discovery/publish.mjs.
