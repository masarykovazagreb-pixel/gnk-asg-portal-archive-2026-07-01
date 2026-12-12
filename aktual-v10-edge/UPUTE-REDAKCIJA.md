# Aktual Media · Brze objave V2
## BRZE OBJAVE

U ovlaštenom razgovoru naredba **BRZE OBJAVE** pokreće provjeru. **NACRT** ostaje privatan. **OBJAVI** ili **ZAKAŽI** pokreće automatsku autorizaciju samo za pripremljeni paket preko postojećeg GitHub pristupa. Urednik ne registrira uređaj i ne prenosi JSON. Ovlast vrijedi do 30 minuta. Nova sesija mora imati isti ovlašteni pristup repozitoriju. Provjera pristupa ne jamči uspjeh objave. Prekinutu objavu prvo provjerite u javnoj arhivi.

Za agenta je primarni postupak na čistoj aktualnoj grani pokrenuti `node brze-objave.mjs check`, a zatim nakon zahtjeva za objavu i provjera sadržaja `node brze-objave.mjs publish /privatna/putanja/paket.json`. Odvojite ljudske i AI pakete. Slijedite PRESS.md za format i provjere. Alat sam generira ključ, objavljuje isključivo javni zapis s otiscima paketa na izoliranoj grani, čeka uspješan workflow za točan SHA, potpisuje zahtjev i uklanja privremene datoteke. Ne pokrećite dodatnu ručnu registraciju.


## Što poslati u ChatGPT

U razgovoru koji ima ovlašteni pristup Aktual Mediji napišite **NACRT** za pripremu ili **OBJAVI** za javnu objavu. Za zakazivanje napišite datum, sat i vremensku zonu. Možete poslati jedan članak ili više njih.

> OBJAVI · Hrvatska · hrvatski · Aktual Media · Kultura · Vijest
> Naslov — …
> Tekst ili tema za obradu — …
> Autor i provjereni izvori — …
> Slika u prilogu, opis, autor slike i dopuštenje za objavu — …
> Odmah, na naslovnicu. Dodatne oznake — …

Odaberite **vijest, komentar, analizu, intervju, kolumnu ili priopćenje**. Za intervju priložite stvarne odgovore. Za priopćenje navedite izdavatelja i izvornik. Ako šaljete gotov vlastiti tekst, navedite je li pregledan i smije li se objaviti bez izmjena. Za AI tekst navode se izvori i oznaka o njegovu nastanku. Za sliku bez potvrđenih prava zatražite vlastitu ilustraciju.

## Što sustav radi

- Provjerava format i duplikate, sprema članak i dodaje ga u izdanje, rubriku, arhivu, RSS i po izboru na naslovnicu. Zakazana objava postaje dostupna u zadano vrijeme.
- Generira naslov za pretraživanje, META opis, canonical, Open Graph, karticu za X, strukturirane podatke, oznake mreže i dodatne teme iz teksta. Stvarni autor navodi se odvojeno.
- Svaka V2 slika ima WebP, ALT i svoju HTML adresu unutar članka. Sitemap članaka i slika osvježava se automatski. Aktualne vijesti ulaze i u News sitemap.
- Za potvrdu tražite javne poveznice, provjeru članka, slika, arhive i sitemapova. IndexNow može odgoditi zahtjev. Google indeksiranje provjerava se zasebno u Search Consoleu.

Urednik ne šalje lozinke, ključeve ni tokene. U razgovoru bez ovlasti objava ostaje nacrt dok se ne omogući pristup. Ista se ovlast ne prenosi dijeljenjem ovih uputa.

[Arhiva](https://gnk-asg.hr/aktual/arhiva/) · [Sitemap](https://gnk-asg.hr/aktual/sitemap.xml) · [Sitemap slika](https://gnk-asg.hr/aktual/image-sitemap.xml)

## Brza urednička pravila

**OBJAVI** znači objavi nakon provjera. **NACRT** znači pripremi bez javne objave. **ZAKAŽI** traži točan datum, sat i zonu, primjerice 18. prosinca 2026. u 09.00 po Zagrebu. Za seriju razdvojite tekstove i označite koja slika ide uz koji naslov. Ovlaštena sesija predaje zapise redom. Paket može sadržavati više od 100 priloga. Potvrda se traži za stvarnu nejasnoću, primjerice neriješeno pravo na sliku.

| Polje | Preporuka | Granica obrasca |
|---|---|---|
| Naslov | 45–85 znakova, najvažnija činjenica na početku | 180 znakova |
| Podnaslov | 1–2 rečenice s novom informacijom | 500 znakova |
| Vijest ili priopćenje | 150–450 riječi | 40.000 znakova teksta |
| Komentar ili kolumna | 400–900 riječi | 40.000 znakova teksta |
| Analiza ili intervju | 700–1.800 riječi uz izvore ili izvorne odgovore | 40.000 znakova teksta |
| SEO naslov i META opis | oko 50–65 i 130–160 znakova | 180 i 320 znakova |
| Slike | JPG, PNG ili WebP, oštar vodoravni kadar 1600 × 900 ili 1200 × 675, središnji motiv bez sitnog teksta | 1 naslovna i do 5 dodatnih |
| ALT i kredit | Opišite prizor i navedite autora, izvor i pravo korištenja | do 200 znakova za svako polje |

Obrazac pretvara slike u WebP na 84 % kvalitete, bez povećavanja malih izvornika. Duža stranica ima do 1600 px. Cilj je 150–450 KB po fotografiji, najviše oko 3 MB po obrađenoj slici i 16 MB za cijeli zapis s kodiranim slikama. ChatGPT mora pripremiti odgovarajući WebP prije predaje API-ju. Ne šaljite snimke zaslona s privatnim podacima.

**Potpis.** Za vlastiti dovršeni tekst Nermina Sefića zadani je potpis Nermin Sefić. Kod tuđeg rada navedite stvarnog autora. Generirani prilozi imaju potpis Aktual Media uz vidljivu AI oznaku. RSS članci nose svoj izvor. Urednički identitet nije dokaz autorstva ili osobne recenzije.

**Odredišta.** Aktual Media, Aktual Radio i GNK Aktual nalaze se unutar /aktual/. Birajte izdanje, jezik, rubriku i opcije naslovnice, isticanja i hitnosti. Za višejezičnu objavu pripremite stvarne prijevode ili zasebno označene sažetke. Hrvatska ima domaće izdanje, regija domaće komentare, a međunarodna izdanja mogu prikazivati provjerene engleske sažetke. Vrijeme i prognoza odnose se na grad uz sat.

**Automatske oznake.** #NerminSefic #GNKASG #GNKDinamoLtd #Hrvatska #USA #AktualMedia #Aktual #AktualRadio #RadioAktual. Dodaju se rubrika, prepoznate teme i dodatne relevantne oznake iz zahtjeva. Autorstvo se ne određuje prema hashtagovima.

**Provjera prije i nakon objave.** Provjeriti tvrdnje, datume, imena, prava i izvore. Zatim provjeriti javni sadržaj i kanonsku adresu, oznaku izvora, vidljivost u izdanju i rubrici, otvaranje svake slike i njezine stranice, arhivu, RSS i sitemapove. Datum objave je stvarno vrijeme spremanja ili zakazani termin. Otvoreni popis vijesti traži promjene svakih 30 sekundi. Za hitnu ispravku pošaljite javnu adresu i točan zahtjev. Ovlašteni urednik može povući prilog bez brisanja zapisa.

**Prikaz.** Na naslovnici potražite pomičnu traku Aktual Media i kartice s istim nazivom izvora među drugim vijestima. Traku možete pauzirati. U pretraživanje upišite Aktual Media za filtriranje po izvoru. Hitni prozor namijenjen je samo objavama označenim kao hitne, do dva sata od objave. Asistent pretražuje lokalne naslove i objašnjava funkcije portala. Za prognozu pitajte, primjerice, „Vrijeme Zagreb”. Prognoza se osvježava svakih 30 minuta prema dostupnosti izvora.

[Izvještaj za 201 izdanje](IZDANJA-2026-12-12.csv) · [Primjeri članaka i pripadajućih slika](OBJAVE-2026-12-12.md) · [Rezervni urednički obrazac](https://gnk-asg.hr/aktual/objavi/)

Izvještaj je snimka javnih odgovora 12. prosinca 2026. oko 18.06 UTC. Broj kartica u prva 24 mjesta nije broj lokalno napisanih članaka. U dva retka pojavljuje se Gana, pod različitim postojećim oznakama izdanja.

**Međunarodna distribucija.** Ako želite međunarodni prikaz hrvatskog AI teksta, dodajte zahtjev „Uključi provjeren engleski sažetak”. Za pripremljeni sažetak sustav stvara jedno englesko odredište s nastavkom en/ i povezuje ga s izvornikom. Izvornik i odredište dijele istu sliku. Kartice se prikazuju na međunarodnim izdanjima i u engleskoj opciji. To nije prijevod na svih 201 jezika.

**Primjer poruke za ChatGPT**

> OBJAVI odmah na Aktual Media, Hrvatska, rubrika Znanost, vrsta Analiza. Provjeri priložene izvore. Pripremi izvornu analizu od oko 600 riječi i provjeren engleski sažetak. Priloženu fotografiju smijemo objaviti, autor je naveden uz fotografiju. Uključi naslovnicu, bez hitnog upozorenja. Vrati javni URL članka i slike te rezultate provjera.

## Provjera nakon objave

Otvorite članak i zasebnu stranicu fotografije u privatnom prozoru. Provjerite naslov, potpis, izvor, fotografiju i poveznice. Ako postoje drugi članci istog jezika i izdanja, ispod novog članka prikazuju se do tri kartice, s prednošću za istu rubriku. Provjerite naslov i sličicu u [središnjem RSS-u](https://gnk-asg.hr/aktual/api/rss/central) među posljednjih 100 novih objava. Za međunarodnu distribuciju uključite provjeren engleski sažetak i prikaz na naslovnici. Zapis u karti weba omogućuje otkrivanje URL-a, a Google sam odlučuje o indeksiranju.
