# Postcard Trail / Poznej město

## Zadání od Petra

Aktuální pravidla určuje [třetí revize](ZMENY-PO-REVIZI-3.md) upravená **novým formátem hry podle obtížnosti** ([návrh](NAVRH-MIX.md), varianta A schválená Petrem 30. 11. 2026, postaveno 1. 12. 2026). Nadále platí slučitelné požadavky z [druhé revize](ZMENY-PO-REVIZI-2.md), [první revize](ZMENY-PO-REVIZI.md) a [původního zadání](ZADANI-PRO-DESIGNERA.md); kde mluví o trasách po městech jako o způsobu hraní, platí tento dokument. První verze nabídne 20 evropských hlavních měst, 200 samostatných scén a 200 poznávacích otázek v EN a CS. Hra má 10 otázek jedné úrovně, každou z jiného města; pohlednici a razítka každého města hráč sbírá za správné odpovědi (§7). Další aktualizace doplní evropské hlavní metropole podle pořadí v §5. Rozhodnutí ke stavbě nového formátu jsou v [LOG.md](../decisions/LOG.md) od 30. 11. 2026.

## 1. Shrnutí

Projdi deset ilustrovaných míst deseti evropských metropolí, přečti stopy v obraze a sbírej pohlednice s razítky. Jde o zeměpisně-kulturní kvíz s cestou po Evropě a sbírkou. [Průzkum konkurence a názvu](RESEARCH.md), [rozpracovaný koncept](CONCEPTS.md)

Hra je rozdělená podle obtížnosti: Lehká, Těžká a Expert. Každá hra je mix deseti otázek jedné úrovně z deseti různých měst, město se tak střídá po každé otázce a krátký přelet po mapě ukáže, kam hráč letí. Hráč spojuje viditelnou stopu ve scéně se skutečným názvem místa, dominanty, řeky nebo typického místního symbolu. Dvě otázky (PAR02 a P01) pracují se státní vlajkou. Zpětná vazba pojmenuje místo a detail. Hra cílí na příležitostné hráče od 12 let včetně těch, kteří města nenavštívili. Hra zabere přibližně 3–4 minuty, denní výzva asi 2 minuty. HTML5 pro CrazyGames a Poki, desktop i mobil, na výšku i na šířku. Výchozí angličtina, přepínač English / Čeština v nastavení. První spuštění použije první podporovaný jazyk prohlížeče (en, cs), jinak angličtina; volba hráče má přednost (LOG 8. 12. 2026). Změna se uloží a projeví i v rozehrané otázce se stejným pořadím voleb.

## 2. Herní smyčky

- **Otázka** — nad scénou je název města a pořadí, například „Řím · 3/10“ (u otázky na vlajku jen „3/10“, §5). Po zobrazení celé scény běží čas. Hráč prohlédne obraz, vidí, o co hraje (sázka, §7), zvolí odpověď nebo žolíka, přečte jednu větu o místě a klikne na „Další“ / „Next“. Zpětná vazba zůstává do potvrzení.
- **Hra** — 10 otázek jedné úrovně z 10 různých měst v pořadí, které určí hra. Mezi otázkami přeletí tečka po mapě Evropy z jednoho města do druhého (400 ms). Každý výsledek hru posune, i když se hráč splete. Souhrn hry ukáže skóre, hvězdy, nejlepší sérii, 10 měst se ✓/✗, nově získané pohlednice a razítka, nejbližší cíle sbírky a případně nově odemčenou úroveň. Hlavní akce je „Další hra“ stejné úrovně.
- **Kola** — otázky úrovně se neopakují, dokud hráč neprojde všechny v jejím kole (§3). Postup kola je vidět na obrazovce úrovní.
- **Návrat** — odemykání Těžké a Expertu, sbírka pohlednic s razítky, mapa znalostí s detailem města, zlepšování nejlepšího výsledku úrovně a denní výzva s pěti otázkami a sérií dnů.

## 3. Pravidla

Každé město má deset stabilně identifikovaných otázek (zastávek): 4 lehké, 4 těžké a 2 expertní, každá se čtyřmi unikátními volbami a jedinou správnou odpovědí. Otázky jsou samostatné, žádná nenavazuje na jinou otázku téhož města (§5). Hra je buď **hra úrovně** (10 otázek jedné úrovně z 10 různých měst), nebo **denní výzva** (5 otázek z 5 různých měst). Stav hry drží ID hry, druh a úroveň, čas startu, otázky (ID otázky a města, úroveň, číslo kola, zobrazené pořadí voleb, příznak skrytí města), index, fázi, zbývající čas v ms, použité žolíky, výsledky, aktuální a nejlepší sérii a stav sbírky při startu. Fáze hry jsou načítání scény, otázka, zpětná vazba a souhrn. Pauza překrývá aktuální fázi.

- **Čas podle úrovně:** Lehká 25 s, Těžká 20 s, Expert 18 s, v denní výzvě podle úrovně slotu (25, 25, 20, 20, 18 s). Čas otázky běží od okamžiku, kdy jsou připraveny scéna i volby a otázka je v popředí (po přeletu). Hráč má v nastavení volbu „Bez časového limitu“ / „Untimed“. Použije se od příští nové hry, hry úrovně i denní výzvy, se stejnými odměnami a se skrytým žolíkem +10 s. Rozhoduje kvalita odpovědi.
- Kliknutí na volbu ji ihned uzamkne. Správná se zvýrazní a v případě chyby se označí i zvolená chybná. Timeout nebo přeskočení zvýrazní správnou. Ve všech případech je vidět výsledek slovem i symbolem a stejná informativní věta ze zastávky. Na nízkém rámu na šířku (výška do 30rem, například 568 × 320) výsledek ponechá jen zvolenou a správnou volbu, aby se celá věta vešla (LOG 1. 12. 2026, K15); vyšší obrazovky ukazují všechny čtyři.
- **Pořadí voleb:** u hry úrovně se při startu pořadí voleb každé otázky zamíchá rovnoměrným Fisherovým–Yatesovým postupem a uloží jako ID voleb. U denní výzvy dostane stejné datum stejné pořadí na všech zařízeních se stejnou verzí katalogu: zdrojem je FNV-1a 32bit z textu `YYYY-MM-DD:cityId:questionId` a zbytek po dělení 24 vybere jednu z 24 permutací v lexikografickém pořadí podle zdrojových indexů. Žolíky, klávesy i čtečka používají skutečné zobrazené pořadí. Obnovení a jazyková změna ponechají původní permutace. B09 vždy zobrazuje M1, M2, M3, M4 v tomto pořadí.
- **Žolíky:** **50:50** a **+10 s** jsou ve hře poprvé zdarma, každé další použití stojí 30, resp. 20 mincí, nebo dobrovolné video (hráč volí způsob platby: mince jsou hlavní možnost, video vedlejší a jen když ho portál nabízí). Každý z nich lze použít nejvýš 1× na otázku. **50:50** ihned skryje dvě nesprávné volby. Zůstane první nesprávná v původním zobrazeném pořadí otázky, číselné zkratky ostatních se vypnou. **+10 s** přičte 10 000 ms. Oba nechají možnost započítat správnou odpověď. **Přeskočit otázku** je v pauze od třetí otázky hry, v hře úrovně tedy u 3. až 10. otázky a v denní výzvě u 3. až 5. (LOG 30. 11. 2026, schválení plánu stavby), za 60 mincí nebo za video, nejvýš 1× za hru. Placená pomoc se potvrzuje v okně pomoci, čas zůstává pozastavený. Při nedostatku mincí se platba mincemi odmítne a okno ukáže chybějící částku. Platba mincemi se uloží jedním zápisem s použitím pomoci do rozehrané hry: obnova stránky ji nevrátí, nestrhne znovu a pomoc znovu neodemkne. Mince ani video nikdy nekoupí správnou odpověď, hvězdu, kus sbírky ani odemčení. Přeskočení uzavře otázku jako přeskočenou: zachová aktuální sérii a nepřičte správnou odpověď ani mince. Při stornu, nedostupnosti nebo nedokončení videa se odměna nepřizná, mince zůstanou a pomoc zůstane k dispozici. Křížek v oknech vrací do pauzy. Na jednu otázku lze kombinovat 50:50 a +10 s.
- Hra končí po potvrzení desáté zpětné vazby (v denní výzvě páté) včetně chyb a timeoutů. Dohraná hra je dokončena i s nulou správných.
- **Kola úrovní (otázky bez opakování):** každá úroveň má vlastní kolo s číslem, pevným seznamem měst a množinou otázek, které v něm už padly. Při startu hry se vybere 10 různých měst, kterým v kole zbývá aspoň jedna otázka, přednost mají města s nejvíc zbývajícími otázkami a remízy, výběr otázky města i pořadí deseti otázek rozhodne náhoda. První město hry se liší od města poslední odehrané otázky v jakékoli hře včetně denní výzvy. Otázka se do kola započítá, jakmile hráč uvidí její výsledek (správně, chybně, vypršení i přeskočení). Když v kole zbývají otázky jen z méně než 10 měst, hra z každého vezme jednu a zbytek doplní z dalšího kola bez měst, která už ve hře jsou; doplněné otázky se hrají po otázkách běžícího kola a v dalším kole se počítají jako předem odehrané. Kolo skončí, když v něm padly všechny otázky jeho měst; další kolo převezme všechna města aktuálního katalogu. Nové město se tak do hry dostane až v dalším kole každé úrovně. Při 20 městech má kolo Lehké a Těžké 8 her a kolo Expertu 4 hry.
- **Odemykání úrovní:** Lehká je volná. Těžká se odemkne dohranou Lehkou hrou se 4 a více správnými (1 ★), Expert dohranou Těžkou hrou se 7 a více správnými (2 ★). Zamčená úroveň ukazuje podmínku. Zahozená hra nic neodemkne.
- **Denní výzva:** datum se určuje v UTC. Vydání obsahuje seznam verzí katalogu `{effectiveUtcDate, orderedCityIds}`; vybere se poslední verze účinná v daném dni a její seznam obsahuje právě všechna vydaná města. Před první verzí se denní výzva nenabízí a obrazovka ukáže datum první výzvy. Výzva je dostupná od začátku bez zámku a jedna expertní otázka denně je vědomá ochutnávka i při zamčeném Expertu. Pro n měst a D celých UTC dnů od účinnosti verze je číslo kola R = floor(D / 2n) a den v kole k = D mod 2n. Pořadí měst C je Fisherova–Yatesova permutace `orderedCityIds` s generátorem mulberry32 a seedem FNV-1a 32bit textu `effectiveUtcDate:R`. Slot j (0–4) má úroveň Lehká, Lehká, Těžká, Těžká, Expert a město C[(k + floor(j · n / 5)) mod n]; s t = floor(k / n) hrají sloty 0–3 otázku s pořadím q = 2 · (j mod 2) + t v rámci úrovně města a slot 4 otázku s pořadím t (pořadí ze souboru města, `questionIds`). Každý den má tak 5 různých měst a každá otázka padne v kole denní výzvy (2n dní, při 20 městech 40 dní) právě jednou. Po vydání nové verze katalogu začne od data účinnosti nové kolo. Kolo denní výzvy je oddělené od kol úrovní. Datum, verze a otázky se uloží při startu, takže změna dne či katalogu rozehranou výzvu nezmění. Rozvrh je stejný pro všechny hráče bez ohledu na postup. Denní výsledek je nejvýš jeden na datum, nepřidává hvězdy ani odemčení, ale správné odpovědi se počítají do sbírky a mapy.
- **Jedna rozehraná hra:** zařízení drží jednu rozehranou hru jakéhokoli druhu. Při startu jiné hry se ukáže potvrzení s druhem rozehrané hry, například „Zahodit rozehranou lehkou hru?“ / „Discard your Easy game in progress?“, pozicí „na otázce 4 z 10“ a větou, že odpovědi, které už padly, se počítají a nezodpovězené otázky se vrátí do kola. Zrušení vrátí do okna výběru. Potvrzení zahodí jen rozehranou hru včetně jejích žolíků a série; zobrazené výsledky zůstanou započtené a dokončené odměny zůstávají.

| Situace | Výsledek |
|---|---|
| Volba nebo žolík přesně na nule | Nejdřív se vyhodnotí vypršení, čas zpracované akce musí být přísně před termínem. |
| Dvojklik nebo opakovaná klávesa | Platí první přijatá akce v dané fázi. Opakovaný vstup přes přechod se ignoruje, nová otázka má vlastní číslo kola akcí. |
| Skrytí panelu, pauza nebo změna orientace | Skrytí ihned zmrazí otázku, po návratu čeká „Pokračovat“. Změna orientace pouze přepočítá layout. Ruční pauza i otevřená nastavení drží čas zmrazený. |
| Obnova stránky nebo odchod na úvod | Uložený kontrolní bod obnoví scénu, fázi, žolíky, výsledek, čas a pořadí, vždy pozastavené. Úvod nabídne „Pokračovat · Lehká 4/10“. Zápis při akci, průchodu celou sekundou během odpočtu a skrytí stránky. Tvrdé zavření může přidat nejvýše neuložený zlomek sekundy. Přerušená reklama se obnoví jako nedokončená. |
| Zpožděný nebo opakovaný callback reklamy | Výsledek přijme jen právě probíhající pokus se správným ID, nejvýš jednou. Bez potvrzeného úspěchu přeskočení nevznikne. |
| Došla otázka, po odpovědi se čeká | Čas stojí a Další je jediná akce posouvající hru. Poslední výsledek se uloží s dokončením při jeho potvrzení. |
| Hra uložená ve fázi souhrnu (dokončení přerušené před zápisem odměn) | Při dalším startu nebo v jiné kartě se sama dokončí bez „Pokračovat“ a bez souhrnu; nic se nezapočítá dvakrát. |
| Otázky nebo scéna se nenačetly | Čas nezačne. „Zkusit znovu“ a „Úvod“ umožní návrat, další pokus stahuje stejný asset; rozehraná hra zůstane uložená beze změny. |
| Uložená hra neodpovídá verzi hry (jiný build, ruční úprava) | Zahodí se jen ona, postup zůstane a hráč jednou uvidí „Uložená hra už neodpovídá této verzi hry, a proto byla odstraněna. Pohlednice a hvězdy ti zůstaly.“ |
| Chybějící či poškozené uložené údaje | Neznámé verze či nevalidní pole se nepoužijí. Validní nastavení a postup se zachovají po jednotlivých oddílech (§12). Při nedostupném úložišti hra pokračuje v paměti a ukáže jednou upozornění. |
| Denní výzva přes půlnoc, aktualizaci nebo návrat hodin | Výsledek náleží dni startu. Uložené otázky mají přednost před výpočtem z nové verze. Datum s výsledkem už další pokus neotevře. |
| Dvě karty | Rozehranou hru si vlastní poslední karta, která ji začala nebo obnovila; předchozí ji zastaví s oknem „Hra pozastavena“. Postup se slučuje po oddílech (§12). |

## 4. Ovládání

Myš a dotyk aktivují viditelná tlačítka. Klávesy 1–4 odpovídají pozicím voleb, Tab/Shift+Tab prochází prvky, Enter/Mezerník aktivují tlačítko ve fokusu. Po výsledku se fokus přesune na „Další“. Escape při hraní pozastaví, v okně funguje jako křížek. Adresát akce musí být aktuálně zobrazený a povolený. Kliknutí mimo cíl nic neprovede. Všechna tlačítka 44 × 44 CSS px nebo větší, zřetelný fokus, žádné funkce výhradně na hover. Dialog drží fokus, po zavření ho vrátí na otevírací prvek. Čtečka oznamuje výsledek a popis scény bez skryté odpovědi; čas neoznamuje každou sekundu.

## 5. Úrovně a obtížnost

Hra má tři úrovně podle obtížnosti otázek: **Lehká** (25 s na otázku, volná od začátku), **Těžká** (20 s, odemkne ji Lehká hra s 1 ★) a **Expert** (18 s, odemkne ji Těžká hra se 2 ★). Při 20 městech má Lehká a Těžká po 80 otázkách (4 na město) a Expert 40 (2 na město); po celém atlasu 188, 188 a 94. Každá úroveň má vlastní kolo, ve kterém se otázky neopakují, dokud hráč neprojde všechny (§3); kolo Lehké a Těžké trvá při 20 městech 8 her, kolo Expertu 4 hry. Hraje se vždy mix všech vydaných měst, pořadí měst níže určuje jen katalog.

### Pořadí a rozsah vydání

Pořadí katalogu (mapa, sbírka, denní výzva) je redakční odhad známosti pro mezinárodní publikum založený na viditelnosti měst v cestovním ruchu a rozpoznatelnosti jejich dominant. Paříž, Londýn a Řím jsou zadáním určený začátek. Bratislava má zadané 8. místo kvůli známosti pro české a slovenské hráče. Žebříčky nepokrývají všechna hlavní města stejnou metodou, proto je u dalších měst pořadí návrhem pro hru. [Euromonitor – City Destinations Index](https://www.euromonitor.com/newsroom/press-releases/december-2025/euromonitor-international-unveils-worlds-top-100-city-destinations-for-2025), [Europe’s Best Cities 2025](https://cdn.paris.fr/paris/2025/05/07/best-cities-europes-best-cities-2025-Pu5y.pdf)

| Pořadí | První verze | Pořadí | První verze |
|---:|---|---:|---|
| 1 | [Paříž](cities/paris.md) | 11 | [Lisabon](cities/lisbon.md) |
| 2 | [Londýn](cities/london.md) | 12 | [Dublin](cities/dublin.md) |
| 3 | [Řím](cities/rome.md) | 13 | [Kodaň](cities/copenhagen.md) |
| 4 | [Berlín](cities/berlin.md) | 14 | [Stockholm](cities/stockholm.md) |
| 5 | [Madrid](cities/madrid.md) | 15 | [Brusel](cities/brussels.md) |
| 6 | [Amsterdam](cities/amsterdam.md) | 16 | [Budapešť](cities/budapest.md) |
| 7 | [Atény](cities/athens.md) | 17 | [Varšava](cities/warsaw.md) |
| 8 | [Bratislava](cities/bratislava.md) | 18 | [Oslo](cities/oslo.md) |
| 9 | [Vídeň](cities/vienna.md) | 19 | [Helsinky](cities/helsinki.md) |
| 10 | [Praha](cities/prague.md) | 20 | [Reykjavík](cities/reykjavik.md) |

Evropský atlas má v plánu 47 měst. Zahrnuje 41 státních hlavních měst z evropského regionu OSN M49 po výjimkách z §16, pět státních hlavních měst členů Rady Evropy se statistickým zařazením do Asie a Prištinu z dosavadního katalogu. U Prištiny se politický status neboduje. Londýn je hlavní město Spojeného království. Bern je sídlem spolkových orgánů Švýcarska. Vatikán má vlastní město se scénami odlišnými od římských. [OSN M49](https://unstats.un.org/unsd/methodology/m49/overview/), [Rada Evropy](https://www.coe.int/en/web/about-us/our-member-states), [Švýcarsko – Bern](https://www.eda.admin.ch/aboutswitzerland/en/home/politik-geschichte/politisches-system/bundesstadt-bern.html)

Dosavadní vymezení už pokrývá způsobilé státní metropole. Po vyřazení tří měst proto poslední balík obsahuje 7 měst. Hry úrovní, mapa, sbírka i denní výzva pracují pouze s vydanými městy.

| Aktualizace | Pořadí v katalogu v rámci balíku |
|---|---|
| A, 21–30 | 21 Vatikán · 22 Bukurešť · 23 Bělehrad · 24 Tallinn · 25 Ankara · 26 Riga · 27 Záhřeb · 28 Tbilisi · 29 Lublaň · 30 Sofie |
| B, 31–40 | 31 Sarajevo · 32 Vilnius · 33 Valletta · 34 Lucemburk · 35 Bern · 36 Monako · 37 Nikósie · 38 Tirana · 39 Skopje · 40 Jerevan |
| C, 41–47 | 41 Baku · 42 Kišiněv · 43 Podgorica · 44 Priština · 45 San Marino · 46 Andorra la Vella · 47 Vaduz |

Balíky se přidávají na konec katalogu a ID starších měst i postup hráčů se zachovají. Otázky nových měst se do her přidají od dalšího kola každé úrovně (§3), do denní výzvy od data účinnosti nové verze katalogu a do mapy a sbírky hned. Každé město přidá 10 scén a 10 otázek v EN/CS (4 lehké, 4 těžké, 2 expertní). Balíky A a B tedy přidají po 100 scénách a otázkách a balík C přidá 70. Platí stejná validace jako u první verze.

### Tvorba otázek

Každé město má v souboru otázky v pevném pořadí. Úroveň určuje, do které hry otázka patří, a toto pořadí v rámci úrovně používá denní výzva (`questionIds`, §3).

| Pořadí v souboru města | Úroveň | Požadavek na obsah |
|---|---|---|
| 1–4 | Lehká / Easy | Všechny 4 otázky vyžadují spojit scénu se známou dominantou, řekou, místem nebo městským symbolem. Výjimkou jsou dvě otázky na stát podle vlajky (PAR02, P01). Odpověď zvládne hráč bez návštěvy ze všeobecného přehledu či známé siluety. |
| 5–8 | Těžká / Hard | Rozpoznat konkrétní místní stavbu, náměstí, trasu, park nebo detail s místní identitou. Volby jsou uvěřitelné a v obraze je patrný rozdíl. |
| 9–10 | Expert | Méně známé místo nebo místní detail s jednoznačným znakem, který pomůže postupně vyloučit tři nesprávné možnosti. Vzor je nízké nástupiště se žlutou soupravou M1. |

**Otázky samostatně.** Otázky se v jedné hře mísí z deseti měst, proto každá funguje sama nad aktuální scénou, bez předchozí nebo další otázky téhož města, i v denní výzvě. Otázka, volby, popis scény, alternativní text ani věta po odpovědi nesmějí navazovat na jinou zastávku („zpátky na povrchu“, „most před tebou“) ani jmenovat odpověď jiné otázky téhož města. Úpravy všech dotčených otázek jsou provedené podle [NAVRH-MIX-OTAZKY.md](NAVRH-MIX-OTAZKY.md) (skupiny A, B1, B2, C) a jsou ověřené zdroji (LOG 30. 11. a 1. 12. 2026).

**Název města ve volbách.** Hlavička otázky jmenuje město, proto žádná správná volba nesmí být jediná, která obsahuje název města nebo jeho tvar (například „Buda“ / „Budín“ u Budapešti), a chybné volby nesmějí patřit zjevně jiným městům („Eiffelova věž · Pisa · CN Tower“), protože by odpověď vybral sám název města. Pravidlo platí pro všech 200 otázek v EN i CS a hlídá ho validátor obsahu s tabulkou tvarů názvů měst. Oprava jde od nejmenšího zásahu: znění otázky, zavedený název bez města, teprve pak ověřená chybná volba s názvem města (arbitr 30. 11. 2026).

**Otázky na vlajku.** PAR02 a P01 mají příznak `hidesCityBeforeAnswer`: před výsledkem neukáže název ani polohu města žádný prvek obrazovky otázky ani pauzy. Hlavička ukáže jen „3/10“, přelet skončí otazníkem nad Evropou, sázka je bez stavu x/2 a ani alternativní text a čtečka město nejmenují. Město se ukáže až s výsledkem. Zdrojem příznaku je pevný seznam v importéru (`tools/content/import.ts`) a validátor ověří, že ho mají právě tyto dvě otázky.

Barva, tvar, počet, materiál a podobné vlastnosti slouží jako stopy k rozpoznání, jednoduché vyjmenování toho, co je v obraze, správnou volbu neurčuje. Vynechej letopočty, zakladatele, bývalé obyvatele, kapely a názvy slohů jako odpovědi. Název řešení drž mimo viditelné nápisy, zadání, alternativní text i popisek aktuální zastávky před odpovědí. Každé město má nejvýš 1 otázku, jejímž řešením je název chrámu včetně katedrály či baziliky; používej jen architektonicky rozpoznatelný exemplář. Všechny volby musí odpovídat položené otázce. Podobné budovy jsou vhodnými možnostmi jen tehdy, pokud je scéna umí odlišit. Dobový výjev lze pro rozpoznání použít s doloženou scénou, nikoli jako test historie. Scény a formulace volit tak, aby hra byla vhodná i pro děti.

Stát nebo státní vlajka jako předmět otázky se počítají společně do limitu dvou otázek při vydání: PAR02 (Paříž) a P01 (Praha). Ve všech ostatních otázkách je předmětem konkrétní místní název nebo symbol.

Pro redakční ověření u každé lehké otázky popiš obraz bez názvů a zkus určit, zda čistý popis, znění otázky, název města v hlavičce nebo popisek obrazovky sám vybírá správnou možnost. V takovém případě uprav otázku nebo volby. U každého experta popis **Rozlišovací znak** v městském souboru určuje potřebný záběr a vysvětluje, čím scéna vyloučí ostatní volby. Před schválením ilustrace ověř viditelnost znaku na mobilu a připoj fotopodklad konkrétního místa.

Data v `src/content`: město má stabilní `id` shodné s názvem souboru, `name:{en,cs}`, souřadnice, `postcardQuestionId` a přesně deset zastávek; katalog navíc nese `questionIds` města po úrovních (4 lehké, 4 těžké, 2 expertní v pořadí souboru). Zastávka má `id`, `place:{en,cs}`, `difficulty`, `sceneAsset`, `sceneAlt:{en,cs}`, `question:{en,cs}`, čtyři `choices` s ID a `label:{en,cs}`, `correctChoiceId`, `feedback:{en,cs}`, `sourceUrls`, `photoReferenceUrls`, `verifiedOn`, `stability: stable|changeable` a u PAR02 a P01 `hidesCityBeforeAnswer: true`. Scéna a fotografie se vážou na jedno ID, datum ze záhlaví městského souboru se přenese ke všem jeho záznamům. Strany o architektuře dokumentují skutečný objekt a fotografie slouží ke kontrole konkrétního rozlišovacího detailu. Při vydání se měnící se údaje ověří v dopravních podkladech. Pro B09 použij statický plán [GTFS BKK](https://opendata.bkk.hu/data-sources), pro LIS03 zveřejněnou trasu [Carris 28E](https://www.carris.pt/viaje/carreiras/28e/) a to, že [Carris 24E](https://www.carris.pt/viaje/carreiras/24e/) kolem Sé nevede. Při neplatném měnícím se faktu stopne validace stavbu vydání k opravě obsahu. Městské soubory jsou psané s konkrétními záběry a veřejnými zdroji, otázky a ilustrace se při hraní negenerují.

### Papírové průchody otázek

Každý řádek je samostatná otázka v mixu, před ní hráč z téhož města nic neviděl.

| Otázka | Rozhodnutí pozorováním | Výsledek |
|---|---|---|
| PAR01 | Hráč vidí čtyři nohy, příhradový kov a siluetu celé věže; vyloučí kamennou Tour Saint-Jacques, středověkou Tour Jean-sans-Peur i hladký mrakodrap Tour Montparnasse. | Zvolí Eiffelovu věž, získá 1 správnou, přečte větu a „Další“ ho přenese přeletem do dalšího města. |
| PAR02 | Hlavička ukazuje jen pořadí, ne město. Svislá modrá, bílá a červená v tomto pořadí ho dovedou k francouzské trikolóře. | Zvolí Francii; až výsledek ukáže, že stojí v Paříži. |
| PAR03 | Pohled mezi Trocadérem a věží ukazuje známý pařížský tok. Hráč může spotřebovat 50:50. | Zůstanou Seina a první nesprávná volba v zobrazeném pořadí. Správná Seina prodlouží sérii. |
| PAR04 | Zlatá kupole a nízká křídla dvora odliší pařížský komplex od Panthéonu, Sainte-Chapelle i Versailles. | Zvolí Invalidovnu; když je to jeho druhá správná lehká otázka Paříže, sázka ohlásí „Nová pohlednice!“. |
| PAR05 (Těžká) | Hráč zkoumá nízký most a okřídlené siluety na vysokých sloupech. Při váhání může použít +10 s nebo od 3. otázky hry v pauze nabídku videa. | Správná volba prodlouží sérii a posune stříbrné razítko Paříže. Úspěšné video přeskočí otázku a sérii zachová bez bodu. |
| PAR09 (Expert) | Z mostů vybírá podle kamenných oblouků, půlkruhových výstupků a cípu ostrova. | Rozpozná Pont Neuf nebo se po volbě dozví jeho název z výsledku. |
| B09 (Expert) | Žlutý vůz a nízká stanice odlišují linku M1; volby jsou vždy v pořadí M1, M2, M3, M4. | Výsledek potvrdí linku M1 pod Andrássyho třídou; „Další“ vede přeletem do dalšího města. |
| P10 (Expert) | Hráč hledá uličku podle drobných domků vestavěných pod hradbu. | Zlatá ulička; druhá správná expertní otázka Prahy otiskne zlaté razítko. |

## 6. Učení hry

1. Na první otázce hráč vidí název města, scénu, otázku, sázku a čtyři volby ve čteném pořadí. První výsledek zavede jednu větu a tlačítko „Další“; po něm přelet ukáže střídání měst.
2. Druhá otázka ukáže počitadlo série, pokud je série aspoň 2. Prvních 1 500 ms se u 50:50 jednou zobrazí popisek „Odebere dvě volby“ / „Removes two choices“. Popisek čas ani interakci nezastaví, je i v přístupném názvu.
3. Třetí otázka zvýrazní posun značky na řadě teček hry. Každý žolík má stručný přístupný název. Při první sérii délky 3 se u pauzy jednou ukáže, že uvnitř lze najít přeskočení, pokud adaptér odměnu nabízí.
4. Souhrn první hry ukáže nejbližší cíle sbírky („Paříž · pohlednice 1/2“) a při 4 a více správných odemčení Těžké s jejím časem na otázku. Zamčené úrovně na obrazovce úrovní říkají, čím se odemknou.

## 7. Skóre a odměny

Správná volba přidá 1 správnou odpověď a prodlouží sérii o 1. Chyba a timeout ji vynulují. Přeskočení za potvrzené video ji ponechá beze změny. Série se vede uvnitř hry, nejlepší se ukazuje v souhrnu.

**Hvězdy.** Za hru úrovně 0–3 správně = 0 ★, 4–6 = 1 ★, 7–8 = 2 ★, 9–10 = 3 ★. Celkový počet hvězd na úvodu je součet hvězd ze všech dohraných her a hvězd „z předchozí verze“ (migrace, §12); nemá strop. U každé úrovně je nejlepší výsledek („nejlepší 9/10“) a počet dohraných her. Denní výzva hvězdy nedává.

**Odemykání.** Těžká za Lehkou hru s aspoň 1 ★ (4 správné), Expert za Těžkou hru s aspoň 2 ★ (7 správných), §3.

**Pohlednice a razítka.** Každé vydané město má jednu pohlednici se třemi kusy, při 20 městech 60 kusů:

| Kus | Podmínka |
|---|---|
| Pohlednice (bronz) | 2 různé lehké otázky města zodpovězené správně |
| Stříbrné razítko | 2 různé těžké otázky města zodpovězené správně |
| Zlaté razítko | obě expertní otázky města zodpovězené správně |

Počítá se správná odpověď bez přeskočení ze všech her i z denní výzvy, a to jednou za otázku („někdy správně“), takže pozdější chyba nic neubere a nic se nezíská dvakrát. Razítko se otiskne i dřív, než hráč pohlednici má; karta pak „čeká na pohlednici“. **Sázka** na obrazovce otázky ukazuje, o co otázka hraje, například „V sázce: Stříbrné razítko 1/2“, nikdy s názvem města; u otázky na vlajku jen druh kusu. Kus získaný odpovědí se hned ohlásí („Nová pohlednice!“) se zvukem pohlednice.

**Sbírka a karta.** Sbírka ukazuje jednu pozici za každé vydané město, počet pohlednic a kusů („Pohlednice 6/20 · sbírka 9/60“) a stav karty slovy: zatím nezískaná, čeká na pohlednici, pohlednice získaná, hotová. Karta ukazuje ilustraci zastávky `postcardQuestionId` a jméno města; **věta po odpovědi se na kartě ukáže, až když hráč tuto zastávku sám odehrál**, jinak „Tahle zastávka tě ještě čeká.“, protože polovina pohlednic je ze scén Těžké nebo Expertu.

**Mapa znalostí.** U každého města počet otázek někdy zodpovězených správně z 10 („Řím 6/10“) a stav pohlednice a razítek. Detail města má 10 dlaždic (Lehká 4, Těžká 4, Expert 2) ve stavech správně, chybně (hraná, zatím ne správně) a nehraná. Odehraná dlaždice ukáže scénu, otázku, správnou odpověď a větu po odpovědi, nehraná nic neprozradí. Z mapy se nehraje.

**Mince.** Jedna měna, kterou hráč získává hrou a utrácí za pomoc a vzhledy; nikdy nekoupí sbírku, hvězdy, odemčení ani správnou odpověď (§3). Čísla jsou výchozí podle STYLE.md § Odměny a ladí se podle metrik.

| Za co | Mince |
|---|---|
| správná odpověď (hra úrovně i denní výzva, i s pomocí; přeskočení nic) | 2 |
| hvězda za hru úrovně (0–3 za hru) | 5 za každou |
| nový kus sbírky (pohlednice, stříbrné, zlaté razítko) | 10 za kus |
| odemčení úrovně (Těžká, Expert) | 25 |
| denní odměna | 10, 15, 20, 25, 30, 40, 100 |

- **Připsání.** Mince za hru se připíšou na jejím konci spolu s hvězdami a sbírkou (§3 „Hra uložená ve fázi souhrnu“), pod ID hry. Nejdřív se uloží hra ve fázi souhrnu, pak mince, pak hvězdy, sbírka a odemčení, takže přerušení kdykoli mezi zápisy nikdy neukáže hvězdy ani odemčení dohrané hry bez jejích mincí a po obnovení stránky se hra dokončí (kus sbírky se zapíše už s odpovědí, která ho dokončí, mince za něj s koncem hry). Obnova stránky, druhá karta ani opakované dokončení je nepřipíšou dvakrát. Zahozená hra mince nepřipíše, platby za pomoc v ní zůstávají zaplacené. Dokončení vrátí rozpis: odpovědi, hvězdy, kusy, odemčení a celkem.
- **Zdvojení.** Dobrovolné video zdvojí jen mince za odpovědi a hvězdy, ne kusy ani odemčení. Nabídne se jen když je tato část větší než 0, nejvýš 1× za výsledek. Příznak se ukládá k výsledku, takže po obnově stránky ani v druhé kartě se nenabídne znovu. Nabídka je tlačítko „Zdvojit +N“ na kartě mincí v souhrnu (§10); souhrn mince sám nepřipisuje, zdvojení zapíše jen `doubleResult` po dokončeném videu.
- **Pomoc** stojí 30 (50:50), 20 (+10 s) a 60 mincí (přeskočení), první 50:50 a +10 s ve hře jsou zdarma (§3).
- **Vzhledy.** Tři sloty: značka na trase, rám scény a motiv karty otázky. Každý slot má výchozí vzhled zdarma, který hráč vždy vlastní: letadlo, bílý okraj, bílá karta. Placených je 7 za 1 700 mincí: značka Vlak 50, Jachta 200, Lanovka 400; rám Mosazná lišta 100, Letecká pošta 500; karta Letenka 150, Poledníky 300. Koupě odečte cenu a vzhled rovnou použije; nedostatek mincí ji odmítne a ukáže chybějící částku. Koupě vlastněného vzhledu nic nestrhne, takže koupě proběhne nejvýš 1× i při dvou kartách. Použití vlastněného vzhledu změní jen jeho slot. Obchod je samostatná obrazovka (z úvodu tlačítkem Obchod, ze souhrnu řádkem „Do další odměny“, který otevře obchod s tímto vzhledem v náhledu; × vrací na místo, odkud hráč přišel). V průběhu hry ani v pauze obchod není. Náhled používá stejný vzhled jako hra (`data-frame`, `data-card`, značka trasy); nevlastněný vzhled ukáže cenu a „Chybí N mincí“, vlastněný „Použít“. Koupený vzhled je ve hře vidět.
- **Do další odměny.** Cíl je nejlevnější dosud nekoupený vzhled (při shodě ceny první v katalogu), zbývá `max(0, cena − zůstatek)`. Když je koupené všechno, cíl není.
- **Denní odměna** se nabízí od druhého dne hraní, tedy dne UTC jiného, než je první den hraní (první den nic). Hranice dne je UTC jako u denní výzvy. Řada má 7 dnů (10, 15, 20, 25, 30, 40, 100), po 7. dni začíná znovu od 1. dne a vynechaný den vrací na 1. den. Za video je dvojnásobek místo základu, ne navíc. Vyzvednout lze nejvýš 1× za den, i po obnově stránky a ve druhé kartě. Hráč z verze před mincemi dostane první den hraní z nejstaršího data, které uložení ještě ukazuje. Okno nad úvodem ukáže sedm dnů řady, částku a zůstatek; „Vyzvednout“, × i Escape vyzvednou základ, „Zdvojit“ (video, jen když portál odměny nabízí) zaplatí dvojnásobek místo základu. Po zrušeném nebo nedostupném videu okno zůstane a základ jde vyzvednout. O výplatě rozhoduje den UTC v okamžiku vyzvednutí; opožděný nebo opakovaný výsledek nic nepřičte.

**Denní výzva** ukazuje dnešní výsledek z 5 a počet po sobě jdoucích dnů s výsledkem; výsledky z verze s trasami zůstávají jako „x/3“ a do série se počítají. Série končí včerejškem nebo dneškem, jinak je 0. Pro souběh přes půlnoc se spočítá z uložených dat bez ohledu na pořadí dokončení. Po dokončení dne ukazuje přehled dnešní skóre, sérii a dnešních 5 měst s ✓ nebo ✗ podle výsledků otázek dne, které hra ukládá spolu se skóre (LOG 2. 12. 2026). Výsledek dne uložený bez nich (z verze před touto změnou) ukáže ✓ nebo ✗ jen u měst, kde je verdikt jistý z otázek „někdy správně“, jinak bez značky s vysvětlující poznámkou (LOG 1. 12. 2026); nepravdivý verdikt se neukáže nikdy.

## 8. Pocit ze hry

| Událost | Animace a easing | Zvuk | Vibrace |
|---|---|---|---|
| Volba | 120 ms, ease-out, zvýraznění rámečku | tlumené kliknutí | žádná |
| Správně / chybně | 220 ms, ease-out, symbol a změna rámečku | dva tóny / jeden měkký tón | 25 ms jen správně, pokud podporováno a povoleno |
| Zaplacení pomoci mincemi | zůstatek se odpočítá po deseti krocích po 40 ms, okno se po 200 ms zavře | zvuk mince | 15 ms, pokud podporováno a povoleno |
| Další otázka | přelet tečky po malované mapě z města do města 400 ms, pak příchod scény 500 ms ease-out (vyjde ze světla: z průhlednosti, jasu a lehkého přiblížení) a značka na řadě teček o krok | žádný | žádná |
| Získání pohlednice nebo razítka | 550 ms, ease-out, kus se vysune | krátký akord | 35 ms podle nastavení |
| Přechod mezi obrazovkami | nová obrazovka se 480 ms ease-in-out prolne z pískové plochy; nic pod ní se nehýbe ani nemění velikost | žádný | žádná |
| Úvod | smyčka ze čtyř denních ilustrací přes celou obrazovku: každá 6 000 ms pod pomalou jízdou kamery (oddálení z 1,12 na 1,02), prolínání 1 200 ms; na další ilustraci až po jejím načtení | bez zvukových podnětů, po prvním vstupu hudba úvodu (§11) | žádná |

Při `prefers-reduced-motion` a v herním nastavení Bez animací nahradí pohyb statický obraz nebo změna stavu do 100 ms. Úvod je pak jediná nehybná ilustrace (přístav CPH06) a ostatní tři se ani nenačtou; když systém omezí pohyb až při otevřeném úvodu, zůstane stát ilustrace, která je právě vidět. Délky jsou tokeny v `src/styles/tokens.css`.

## 9. Vizuální styl

### Ilustrace

Tři [budapešťské reference](reference/STYLE.md) určují styl. Horní ilustrace v referenčních obrazovkách jsou přibližně čtvercové a odlišené od ovládání. Vyrábí se samostatná scéna **1:1, 1280 × 1280 px**, ve hře jako WebP 1024 × 1024 px `public/scenes/<ID>.webp` (největší rám, zvětšení na 1920 × 1080, má 1019 px), bez ovládacích prvků. Dominanta a otázková stopa mají být v centrálních 80 % šířky a 80 % výšky, silueta má zůstat čitelná při 304 px. Zobrazit s `contain`, detail lze otevřít do dostupné plochy, při zvětšení se čas pozastaví a odpovědi zakryje. Křížek vrací stejnou otázku. Klamné prvky smějí být jen v možnostech, samotná scéna má věrně zobrazit místo.

| Vrstva | Barvy a provedení |
|---|---|
| Osvětlený kámen | medová `#E4A855`, krémová `#FFD796`, světla `#FFF0C8` |
| Stíny a obrys | tmavá námořnická `#202740`, stín do fialova `#514568`, okrové detaily `#91562F` |
| Voda, obloha, vegetace | modrá `#426FAD`, odrazy `#E7A36C`, večerní nebe `#D184A8`, listy `#6D773F` |
| Podzemí | teplá žluť `#F3AD18` proti patinované zeleni `#3E5B46` a lesklé slonovině `#F0DEC0`; konkrétní materiály podle stanice |

V měřítku 1280 px má silueta popředí 4–6 px, architektonické dělení 2–3 px a vzdálené detaily 1–2 px nebo barevnou hranu. Kontura má odstín podle materiálu a světla. Budovy mají čitelné římsy, okna a střechy, stíny mají viditelné hrany i měkčí odražené světlo. Pouliční scénu kreslit ve výšce očí (cca 1,6 m), běžná perspektiva s dojmem 30–40 mm, široké panoráma jen pokud pomáhá stopě. V ulici zachovat směr stínů, monumentální měřítko a sousedství průčelí. Západ a pouliční světla zdůrazní odrazy v řece, otevřené náměstí může být v ostrém slunci a podzemí pod žárovkami. Detaily a sytost ubývají směrem do dálky. Jediná hlavní stopa má lokální kontrast jasem a tvarem.

**Převod finálních scén.** Hotové PNG (název = ID zastávky) se převádějí jedním postupem, aby šel zopakovat:

- nástroj sharp 0.34.5 (libvips 8.17.3, libwebp 1.6.0) v dočasné složce mimo projekt, projekt ho nemá v závislostech;
- reference: `sharp(png).resize(1024, 1024, { kernel: 'lanczos3' })`;
- kódování: `webp({ quality: q, effort: 6, smartSubsample: true })`, bez alfa kanálu a metadat;
- metrika: SSIMULACRA 2 (Python port `ssimulacra2` 0.3.0) dekódovaného výsledného souboru proti referenci 1024 px;
- kvalita po scénách: nejnižší celé q v rozsahu 30–100, při kterém má výsledný soubor S2 ≥ 70,0 (vady těžko postřehnutelné bez srovnání), hledá se půlením; orientační cíl 100–150 kB na scénu ustupuje prahu kvality (LOG 8. 12. 2026);
- limit finální scény 350 000 B. Scéna, která S2 ≥ 70 do limitu nesplní, zůstává zástupná; kvalita ani práh se nesnižují.

Zástupné scény (seznam `public/scenes/placeholders.json`) kreslí generátor `npm run content:placeholders` s limitem 150 000 B a jen pod nimi se ukazuje popis scény. Validátor (`npm run validate:content`) hlídá u každé scény WebP 1024 × 1024 a limit podle druhu. První dodávka (29. 11. 2026): 170 scén 17 měst, q 78–89 (medián 83), 236 470–576 558 B na scénu (největší HEL05), celkem 64 820 722 B. Stejným postupem všech deset scén Stockholmu ze složky stockholm-nove (29. 11. 2026), q 81–87, 273 310–466 630 B na scénu, celkem 3 571 238 B. Kvalitu q, S2, bajty a zdroj každé finální scény zapisuje [záznam převodu](scene-conversion.md). Druhá dodávka (2. 12. 2026): stejným postupem všech 20 scén Vídně a Varšavy z `hotove/`, q 81–86 (medián 83), 247 944–505 158 B na scénu, celkem 7 478 374 B. Všech 200 scén 20 měst je tím finálních (celkem 75 870 334 B, po přegenerování osmi scén z 3. 12. 2026 stejným postupem 75 668 588 B) a seznam zástupných scén je prázdný. Pro portálové vydání (8. 12. 2026) jsou všechny scény převedené znovu na 1024 px se S2 ≥ 70: q 46–81, 113 678–302 518 B na scénu (medián 192 028 B), celkem 38 989 236 B; generátor, validátor i hra s ním dál počítají pro scénu, která by práh nesplnila. WebP je ověřené v Chromiu (Playwright), Safari a iOS jen podporou formátu (WebP od Safari 14 a iOS 14), ne během na zařízení.

**Opakovatelný prompt pro generování**

> Square 1280×1280 richly drawn travel-quiz illustration of [exact place, city], viewed from [real camera location and direction] at [time and weather]. Use the three Budapest illustrations as style references. Draw [verified landmark geometry, materials and surrounding features] as observed in the location photo, including [feature needed to answer], within the central 80% of the frame. Eye-level travel perspective, clear foreground, layered architecture and atmospheric distance. Deep saturated navy and violet shadows, warm amber reflected light, crisp 4–6 px foreground silhouettes, 2–3 px architectural contours, fine colored distant detail, hand-drawn ink and painterly light together. Preserve plausible scale, roof shapes, window rhythm and street layout. Include [one purposeful small foreground or motion cue]. Full-bleed art only, no game UI, invented lettering, logos, answer labels, unrelated landmarks, collage or flat paper-cut treatment.

**Praha P04 k překreslení.** Z [obsahové reference](reference/praha-01-karluv-most.png) ponechat Vltavu, Karlův most, Staroměstskou mosteckou věž a siluetu Hradčan. Použít doložený pohled z pravého břehu jižně od mostu a přizpůsobit vzájemnou polohu stavbám, zakreslit věž na správném konci mostu. Na vodě modrofialové stíny a jantarové odrazy, syté střechy a jasně členěné pískovcové oblouky ve stylu Budapešti. Přesný pohled vychází z fotopodkladu P04 v [pražské trase](cities/prague.md#p04--lehká).

U všech otázek postavit výstup vedle fotopodkladu daného místa a zkontrolovat stopu, architekturu a skutečný směr pohledu. Jestliže podklad zachycuje jen detail nebo je pořízený z jiného stanoviště, produkce doplní snímek z předepsaného místa dřív, než scénu schválí. Pokud znak nesedí nebo je na mobilu nečitelný, scénu upravit nebo přegenerovat. Fotografie se nepřibaluje. Alternativní text pojmenuje přímo vnímatelné stopy, například tvar, barvu, počet či polohu předmětů. U otázek na název místa, linky nebo odvozenou kategorii popíše identifikační znaky, samotné řešení vysloví až výsledek. M1 využije referenci pro výtvarný styl a fotku Hősök tere pro skutečné nástupiště, výzdobu a vlak. Text tabulí odpovídá místu, číslo linky u B09 zůstane mimo záběr.

### Rozhraní

Vzhled „Denní přístav“: varianta B z [návrhu stylů](../design/style-variants/) v denních barvách, jako slunečné dopoledne v přístavu ([docs/design/README.md](../design/README.md)). Jediným zdrojem barev, písma, mezer a pohybu je `src/styles/tokens.css`.

- **Písmo.** Logo, titulky lišt, nadpisy oken a oddílů, skóre a čísla voleb mají patkové písmo Source Serif 4 s nízkým kontrastem tahů v řezu SemiBold (600, nikdy slabší), aby tenké tahy jako příčka v A zůstaly vidět i na telefonu (OFL 1.1, vložené s hrou v `public/fonts/` pod jménem Postcard Serif, váha 600–700, latinka a latinka rozšířená A, 35 kB), logo a titulky lišt verzálkami s prostrkáním. Text, otázky, volby a tlačítka mají systémové `system-ui`. Tlačítka nejsou verzálkami, aby se dlouhé popisky nelámaly; verzálky mají jen krátké „Úvod“ v liště a štítky úrovně a série, které se nezalamují.
- **Velikosti.** Na telefonu a nízkém rámu na šířku nadpisy 24–40 px, otázka 18–24 px, volby a ovládání 16 px, tlačítka 44 px (hlavní 56 px). Na počítači (šířka od 1024 px a výška od 720 px) otázka 26–32 px, volby a ovládání 19 px, popisky 16 px, titulek lišty 20 px, volby 64 px, tlačítka a žolíky 56 px, hlavní tlačítko 64 px.
- **Barvy.** Podklad pískový kámen `#F7F2E8`, hlubší písek `#ECE2CF`, plocha voleb a karet `#FFFDF8`, lišty světlá obloha `#E4EFF6` se zlatou linkou, text hluboká přístavní modř `#12324D` (11,8:1 na podkladu), tlumený text `#445A6E` (6,4:1), obrys ovládání mořská modř `#1F5F8A` (6,2:1), hlavní tlačítko zlato `#E9B04F` s tmavým textem (6,8:1) a zlacenou hranou `#7A5719`, zlatý text `#7A5719`, dekorativní zlatá linka `#B98A3E`. Správně `#1D6B45` s bílou (6,5:1), chyba `#A83A32` s bílou (6,3:1); barvu vždy doprovází symbol. Razítka: pohlednice okrová `#9A5A2C`, stříbrné chladná modrošedá ocel `#6B7788`, zlaté sytě teplé zlato `#B07A1C` se zlacenou hranou; získaný kus se od nezískaného liší aspoň 3:1, na 8px tečkách mapy je zlato světlé `#E9B04F` se zlacenou hranou, aby se nepletlo s pohlednicí. Hotová karta má na mapě tvar zeleného kosočtverce `#1D6B45` s bílým prstencem.
- **Ilustrace v rámu.** Ilustrace hry, výsledku a zvětšení mají bílý prstenec 3 px a měkký stín; pohlednice a scéna v detailu města, odehrané otázce a detailu karty bílý prstenec s linkou a stínem; obrázek na kartě sbírky bez rámu.
- **Přístupnost.** Všechny textové kombinace WCAG AA, hrany ovládacích prvků a získaných kusů nejméně 3:1 proti podkladu, fokus s nejméně 3:1 proti sousední ploše (obrys v barvě textu s pískovým okrajem). Dotykové cíle nejméně 44 px, mezery 8 px. Podpora od 320 × 568 na výšku a 568 × 320 na šířku. Vysoký text nebo delší překlad dovolí svislé posouvání. Dlaždice a karta se dlouhým otázkám a názvům přizpůsobí (menší, bez čísla, pak menší scéna u té otázky), aby byly všechny čtyři volby vidět bez posunu; do jednoho sloupce se 2×2 volby přelomí až jako poslední možnost. V horizontální hře je scéna vlevo a panel s otázkou vpravo. Herní obrazovka a okna pomoci mají vzhled varianty B (skleněné prvky nad rozmazaným pozadím ze scény, dlaždice voleb s hranou, překlopená karta otázky, zápalná šňůra času; [STYLE.md](../design/STYLE.md)); hrany ovládání proti měnícímu se pozadí se neměří, každé ovládání se pozná podle obsahu na vlastní ploše (text 4,5:1, ikona 3:1).

```text
Úvod na výšku              Úvod na šířku
┌─────────────────────┐    ┌──────────────────────────────────────────────┐
│ ilustrace přes      │    │ ilustrace přes celou obrazovku ░ POSTCARD    │
│ celou obrazovku     │    │ (4 denní scény,              ░   TRAIL       │
│ (4 denní scény)     │    │  prolínání)                  ░ [Hrát·Lehká] │
│░░░░░░░░░░░░░░░░░░░░░│    │                              ░ Úrovně/Denní │
│   POSTCARD TRAIL    │    │                              ░ Mapa/Sbírka  │
│ [ Hrát · Lehká ]    │    │                              ░ Nastavení    │
│ Úrovně / Denní      │    │                              ░ ✉ 0/20 · 0/60│
│ Mapa / Sbírka       │    └──────────────────────────────────────────────┘
│ Nastavení           │    ░ = skleněný panel nad rozmazanou ilustrací
│ ✉ 0/20 · 0/60 · ★ 0 │
└─────────────────────┘

Hra na výšku             Hra na šířku
[×] Řím · Otázka 4 z 10 [Pauza]   [×] Řím · Otázka 4 z 10               [Pauza]
[● ● ● ◉ ○ ○ ○ ○ ○ ○]    [ obraz + zvětšit ] | [otázka + sázka + volby 2×2]
[obraz + zvětšit]        [                   ] | [žolíky + čas / další]
[otázka + sázka]
[volby 2×2]
[čas + žolíky / další]
```

## 10. Obrazovky a stavy

Úvod je samostatná celoplošná obrazovka. Celou plochu zaplňují čtyři hotové denní ilustrace ze hry, které se pod pomalou jízdou kamery prolínají ve smyčce (§8): slunný přístav s plachetnicemi (CPH06) jako první, kamenná věž u moře (LIS08), zvedací most přes řeku (LON10) a antická aréna (ROM01). Ilustrace jsou v plné kvalitě herních scén jako bajtově shodné kopie v `public/title/`. V počátečním payloadu je jen první (celkem 504,4 kB gzip z limitu 700 kB podle §14), každou další úvod začne stahovat v polovině výdrže předchozí a přejde na ni, až když je načtená a dekódovaná. Soubory scén ze `scenes/` se při úvodu nenačítají. Žádná vlastní kresba. Logo „Postcard Trail“ má patkové písmo Source Serif 4 (vložené jako Postcard Serif, SemiBold) verzálkami s prostrkáním ve dvou řádcích písmem Postcard Logo (bez dekorativní linky). V UI ani v alternativním textu se místa ilustrací nejmenují. Text a ovládání stojí na skleněném panelu nad rozmazanou ilustrací, takže kontrast nezávisí na obraze: na výšku dole, na šířku vpravo, na nízkém rámu na šířku se panel posouvá a signál pokračování ukáže, že pod ním je další obsah. Nad menu je řádek trasy s letadlem; menu je mřížka 2×3 a šesté místo je „Obchod · (mince) 120“ se zůstatkem (otevře obchod, × vrací na úvod s fokusem na tlačítku Obchod). Jediné plné tlačítko o výšce 56 px (na počítači 64 px) „Hrát · Lehká“ / „Play · Easy“ začne novou hru poslední hrané úrovně (na začátku Lehké). Při rozehrané hře je místo něj „Pokračovat · Těžká 4/10“ (u denní výzvy „Pokračovat · Denní výzva 3/5“) a otevře uloženou otázku. Vedlejší ovládání „Úrovně“, „Denní výzva“, „Mapa“, „Sbírka“, „Nastavení“ a „Obchod“ je seřazené pod hlavní akcí. Při prvním ukázání úvodu v novém dni UTC od druhého dne hraní se nad ním sama otevře okno denní odměny (§7). Postup ukazuje pohlednice x/20, sbírku x/60 (pohlednice a razítka), celkové hvězdy a sérii dnů. Po migraci z verze s trasami se nad obrazovkou jednou ukáže „Hra má nový formát. Pohlednice a hvězdy zůstávají.“, pokud migrace zahodila rozehranou trasu.

V ostatních oknech je nahoře viditelný **×** a odkaz **Úvod / Home**: samostatná okna mají skleněnou lištu s × vlevo, názvem a „Úvod“ vpravo, dialogy hlavičku s názvem, „Úvod“ a × vpravo. Křížek v modálním okně vrací do rodiče, u samostatného okna na úvod a na herní ploše uloží hru a vrátí na úvod. Escape z herní plochy otevírá pauzu. V reklamním přehrávači má ovládání spotu SDK.

| Obrazovka | Obsah a cesty |
|---|---|
| Načítání | Logo na skleněném panelu nad rozmazanou první ilustrací, řádek trasy, stav načítání a při chybě věta s „Zkusit znovu“ (blok `#boot` v `index.html`, bez skriptu). Úvod se zobrazí po načtení jeho základního rozhraní, otázky a scény hry se řeší zvlášť. |
| Úrovně | Obrazovka se skleněnou lištou a kartami. Žlutá je jediná akce: „Pokračovat“ u rozehrané hry, jinak „Hrát“ nejvyšší odemčené úrovně; ostatní jsou vedlejší. Věta, že každá hra má 10 otázek z 10 různých měst a otázky se neopakují do konce kola. Pro každou úroveň čas na otázku, kolo a jeho postup („25 s na otázku · kolo 1 · 34 z 80“), nejlepší výsledek s hvězdami a počet her, „Hrát“, u rozehrané hry této úrovně „Pokračovat 4/10“. Zamčená úroveň je tlumená s ikonou zámku a ukáže podmínku („Odemkne se za Těžkou hru se 2 ★“). |
| Otázka a výsledek | Skleněná lišta „Město · Otázka n z m“ (v denní výzvě n z 5, u otázky na vlajku jen „Otázka n z m“) s × a pauzou, řada teček hry, karta s úrovní, sérií a otázkou, scéna se štítkem sázky a zvětšením, čtyři volby, žolíky s případnou cenou a čas. Po odpovědi se karta překlopí na verdikt a větu, volby ukážou správnou a zvolenou chybnou, žolíky zmizí a zůstane počet správných a Další. Mezi otázkami přelet tečky po mapě Evropy 400 ms, při omezení pohybu okamžitá změna. Křížek ukládá a vrací na úvod. |
| Pauza a nastavení | Okna mají hlavičku s názvem, „Úvod“ a × (× i Escape vrací do rodiče). Pauza: pozice („Lehká hra · otázka 4 z 10“), Pokračovat, Nastavení, Úvod a Přeskočit otázku, pokud je dostupné (od 3. otázky). Nastavení: jazyk, zvuk, hudba, vibrace, omezení pohybu a režim bez časového limitu s termínem účinku. Křížek pauzy pokračuje, křížek nastavení vrátí do rodiče. |
| Souhrn hry | Skleněná lišta s × (na úvod) a titulkem „Hra dokončena“ s úrovní, mozaika deseti scén v pozadí, skóre z 10, hvězdy, nejlepší série, nově odemčená úroveň, 10 měst se ✓/✗, nově získané pohlednice a razítka jako nálepky (jinak věta, že tentokrát nic nového), nejbližší cíle sbírky a karta mincí: „+N mincí“, „máš N“ (skutečný zůstatek z uložení), řádek „K další odměně“ a, když portál nabízí videa a hra ještě není zdvojená, vedlejší „Zdvojit +N“ (video za odměnu; po dokončení čísla naběhnou a ukáže se „✓ Zdvojeno“, po zrušení nebo nedostupnosti okno „Video není k dispozici“ a nic se nepřipíše; zdvojit jde nejvýš jednou). Jediné žluté tlačítko je „Další hra · úroveň“ (stejná úroveň), vedlejší „Jiná úroveň“ a „Sbírka“. Po denní výzvě titulek „Denní výzva hotová“, skóre z 5 bez hvězd, série dnů místo úrovně, 5 měst se ✓/✗, věta, že denní výzva nepřidává hvězdy, ale počítá se do sbírky, stejná karta mincí, primární „Hrát · úroveň“ (nebo „Pokračovat …“ jako na úvodu) a vedlejší jen „Sbírka“. |
| Mapa a detail města | Vlastní schéma Evropy v bílé kartě (moře `--sea`, pevnina bílá s obrysem) s vydanými městy: bílý kroužek s počtem otázek někdy správně a třemi tečkami pohlednice a razítek, hotová karta jako zelený kosočtverec s bílým prstencem místo kruhu, legenda značek v kartě včetně hotové karty. Blízká města tvoří skupiny (pilulka s počtem slovy), kliknutí mapu přiblíží a v rohu rámu se objeví skleněné „Oddálit“; každé město je dosažitelné cílem aspoň 44 × 44 px přímo nebo po přiblížení. Seznam „Města“ v kartě (na šířku vedle mapy) má všechna města s x/10, třemi známkami a šipkou. Novému hráči mapa řekne, že se města začnou plnit první hrou. Detail města (okno): pohlednice vedle skóre „5/10 správně“, tři razítka s podmínkami a 10 dlaždic po úrovních; odehraná dlaždice otevře nad detailem okno se scénou, verdiktem, otázkou, správnou odpovědí a větou (při načítání kostra a „Načítám otázku…“, při chybě „Zkusit znovu“). Z mapy se nehraje. |
| Potvrzení změny hry | Název „Nová hra“, otázka „Zahodit rozehranou lehkou hru?“ podle druhu hry, pozice uložené hry a věta, že odpovědi se počítají a nezodpovězené otázky se vrátí do kola. Volby „Ponechat rozehranou hru“ (primární) a „Zahodit a začít lehkou hru“ podle nové hry. Křížek i první volba vracejí do okna výběru, Úvod zachová rozehranou hru. |
| Sbírka a detail karty | Počet pohlednic a kusů, pravidla razítek, jedna karta za každé vydané město se stavem slovy (čitelným na všech velikostech; na počítači 7 × 3 karet bez posouvání). Detail karty: ilustrace, město, věta jen po odehrání zastávky karty, pohlednice a razítka s podmínkami. Detail × vrací do sbírky. |
| Denní výzva | Kalendářní lístek s dnem (celé „Dnes, 1. prosince“ čte čtečka), „5 otázek · 5 měst“, pět zastávek jako trasa s úrovní a časem (Lehká, Lehká, Těžká, Těžká, Expert), stav, dnešní skóre a série dnů. Start nebo „Pokračovat 3/5“. Po dokončení dne skóre x/5, dnešní města jako kroužky ✓/✗ na trase z uložených výsledků otázek dne (u staršího záznamu jen jistý verdikt, §7) a jedno plné tlačítko pod kartou u spodní hrany (Pokračovat, nebo Hrát · úroveň). Před první verzí katalogu datum první výzvy. |
| Okno pomoci | Pro 50:50 a +10 s od druhého použití ve hře a pro přeskočení z pauzy: zůstatek mincí, věta o pomoci, hlavní „Použít za (mince) N“ a vedlejší „… za video“, jen když portál reklamy nabízí. Při nedostatku mincí je hlavní zakázané a říká „Chybí N mincí“. Video ukáže blokující okno „Načítám video…“; po dokončení se pomoc použije, po zrušení nebo nedostupnosti okno „Video není k dispozici“ s „Zpět“ a nic se neúčtuje. Čas stojí, × a Escape vrací do pauzy nebo do otázky. Zaplacení mincemi se po obnově stránky nevrací. |
| Hra pozastavena | Když hru převezme jiná karta: věta „Hra pokračuje v jiné kartě.“ a „Úvod“. |
| Chyba načtení | Otázky se nenačetly: věta „Otázky se nepodařilo načíst.“, „Zkusit znovu“, × a „Úvod“. Scéna se nenačetla: jen tečky hry, věta s číslem otázky, „Zkusit znovu“, × a „Úvod“. |

## 11. Zvuk

Web Audio syntéza pro kliknutí, správnou/chybnou odpověď, zaplacení pomoci mincemi a získání pohlednice nebo razítka. Výchozí hlasitost 60 % po prvním vstupu. Úvod nemá zvukové podněty. Vypnutí zvuku platí ihned a uloží se. Reklama ztlumí zvuk po dobu přehrávání, pak se obnoví uložená úroveň. Každá zvuková odezva má viditelný ekvivalent.

Hudba (Petr, 28. 11. 2026): dvě smyčky ze Suno (placený plán, komerční použití), schválené jen ve verzi v2. `menu-loop-v2.mp3` hraje na úvodu, úrovních, mapě, sbírce, denním přehledu a souhrnu hry, `window-seat-loop-v2.mp3` ve hře (otázka, výsledek, pauza, zvětšení, okna pomoci). Při přechodu úvod ↔ hra se skladby prolnou zhruba za 1 s. Hraje přes Web Audio ve smyčce bez mezery a je zřetelně tišší než zvukové podněty. Nastavení má samostatný přepínač Hudba (výchozí zapnutý), nezávislý na zvuku; změna platí ihned a uloží se. Hudba mlčí během reklamy, při ztlumení z portálu (to nemění uložené nastavení) a ve skryté stránce. Načítá se líně až po prvním vstupu hráče, takže není ve startovním payloadu, a nejdřív skladba aktuální obrazovky. V paměti je rozbalená jen skladba, která hraje; druhá zůstává jen komprimovaná a rozbalí se až při přechodu, kvůli slabším mobilům. Hudba je doplněk: když se nenačte, hra pokračuje bez ní a bez chybové hlášky. Viditelný ekvivalent nemá, nenese žádnou informaci.

## 12. Portál a monetizace

Průběžné reklamy mají četnost 0. Dobrovolný video spot za odměnu je pro přeskočení (nejvýš jednou úspěšně na hru), pro pomoc (50:50, čas), pro zdvojení odměny za hru a pro zdvojení denní odměny; vždy po potvrzení uživatelem a vždy s alternativou za mince, takže hra jde hrát i bez videa. Po spotu za odměnu se v témže přechodu žádná jiná reklama nepouští. SDK signály mají pokrýt zahájení a dokončení načtení, start a stop aktivního hraní při přechodech do pauzy, pozadí, souhrnu a reklamy. První signál hraní na Poki vznikne při vstupu hráče, dvojité signály startu i konce se sloučí a během reklamy se herní signály pozastaví. Detail katalogu, načítání a interaktivní hra mají samostatné stavy. Reklama běží přes adaptér. V lokálním režimu se bez SDK nabídne stav nedostupnosti, pro automatické testy umí lokální adaptér simulovat úspěch, chybu a duplicitní callback. Pokud adaptér předem hlásí, že portál odměny neposkytuje (např. Basic Launch), ve hře žolík skrýt. Selhání po vyžádání spotu vede na stav nedostupnosti s návratem, bez sdělení o blokátoru. Pro Poki ověřit plné využití náhledu 16:9 na 640 × 360, 836 × 470 a 1031 × 580, bez posouvání rodičovské stránky. Publikační podklady zahrnou statickou i animovanou miniaturu. Při implementaci ověřit aktuální podmínky. Před vydáním po nahrání buildu na Poki a CrazyGames ověřit, že CDN portálu odpovídá na požadavek s hlavičkou `Range` u souborů hudby (`public/music/*.mp3`) stavem 206 s `Content-Range` (a validátorem `ETag` nebo `Last-Modified`); bez toho hra hudbu kvůli scéně nepřeruší a okamžitý start hry nebo denní výzvy bude na pomalé síti pomalejší (§14, LOG 30. 11. 2026). [CrazyGames – reklamy](https://docs.crazygames.com/requirements/ads/), [Poki – požadavky](https://developers.poki.com/guide/requirements-quality)

Verzované uložení v lokálním úložišti podle profilu browseru, případné portálové ukládání pouze přes adaptér. Každý oddíl má vlastní klíč a verzi; nevalidní oddíl se nahradí výchozím a ostatní zůstanou. Při současné hře ve dvou kartách si rozehranou hru vlastní poslední karta, která ji výslovně začala nebo obnovila, předchozí ji zastaví. Každý zápis postupu přečte uložený oddíl a sloučí ho s novou hodnotou, takže druhá karta nic nepřepíše, nic se neztratí a nic se nezíská dvakrát:

| Oddíl | Obsah | Sloučení dvou karet |
|---|---|---|
| Správně zodpovězené otázky | ID otázek „někdy správně“ | sjednocení |
| Odehrané otázky | ID otázek „někdy hrané“ | sjednocení |
| Kola úrovní | pro každou úroveň číslo kola, jeho města, odehrané a předem odehrané otázky | vyšší číslo kola, při shodě sjednocení |
| Hry | `ID hry → { úroveň, správně }` dohraných her úrovní | sjednocení (stejné ID: vyšší skóre) |
| Hvězdy z předchozí verze | součet nejlepších hvězd měst z verze s trasami | maximum |
| Odemčené úrovně | množina | sjednocení |
| Pohlednice z předchozí verze | ID měst | sjednocení |
| Poslední odehrané město | město, start jeho hry a pořadí otázky | pozdější |
| Poslední hraná úroveň | úroveň a start hry („Hrát“ na úvodu) | pozdější |
| Denní výsledky | `datum → { správně, počet otázek 3 nebo 5, u x/5 výsledky 5 otázek dne (město, otázka, výsledek) }`; starší záznamy bez výsledků otázek zůstávají platné | stejný den zachová celý první uložený výsledek i s výsledky otázek (nebo bez nich) |

Pohlednice a razítka se počítají z množiny správných otázek a pohlednic z předchozí verze, hvězdy z her, takže je sloučení nikdy nezdvojí. Hotová hra se zapíše dřív, než se odstraní, takže obnovení stránky ani ukončení aplikace po posledním „Další“ odměnu nezdvojí ani neztratí. **Migrace z verze s trasami** proběhne jednou: získané pohlednice zůstanou jako pohlednice (bronz), součet nejlepších hvězd se převede jako jedna položka „z předchozí verze“, aspoň jedno dohrané město odemkne Těžkou a město dohrané s aspoň 2 ★ i Expert, denní výsledky a série zůstanou jako „x/3“ a nastavení beze změny. Které otázky hráč zodpověděl správně, verze s trasami neukládala, proto mapa, kola a razítka začínají od nuly. Rozehraná trasa nebo denní výzva se zahodí s jedním oznámením; dohraná trasa čekající na zápis se před převodem započte. Staré klíče se jen čtou, nikdy nepřepisují.

## 13. Měření

Vývojový lokální záznam a portálové standardní události přes adaptér. Podle možností portálu použít agregované události bez identifikátorů hráče. Režim `mode` je úroveň hry (`easy`, `hard`, `expert`) nebo `daily`.

- `game_started` (režim, `resumed`: nová hra, nebo obnovená přes „Pokračovat“),
- `question_resolved` (ID města, pořadí otázky ve hře 1–10, v denní výzvě 1–5, režim, správně/chybně/čas/přeskočeno),
- `game_completed` (režim, správně, hvězdy; denní výzva posílá 0 hvězd),
- `game_left` (režim, pořadí otázky, `paused` při odchodu na úvod s uložením, `abandoned` při zahození),
- `lifeline_used` (typ, režim), `rewarded_ad_offered` a `rewarded_ad_outcome` (místo: `help_fifty`, `help_time`, `skip`, `double`, `daily`; výsledek completed/cancelled/unavailable), `daily_completed` (datum, správně),
- `coins_earned` (částka, důvod), `coins_spent` (částka, důvod), `cosmetic_bought` (id, cena), `cosmetic_equipped` (id, slot), `daily_reward_claimed` (den řady, mince, zdvojeno; zdvojení denní odměny jde jen sem a do `coins_earned` s důvodem `daily`),
- `postcard_unlocked` (město), `stamp_earned` (město, stříbro/zlato), `level_unlocked` (Těžká/Expert).

Odpovědět, kolik her dojde na 1., 5. a 10. otázku, kde hráči odcházejí, kolik hráčů začne druhou hru, kolik odemkne Těžkou a získá první pohlednici a který žolík pomáhá. Výsledek spotu je v lokálním vývojovém záznamu, Poki ho měří samo. Na Poki se vlastní události posílají přes `measure` podle tabulky v [API.md](../plan/API.md), CrazyGames vlastní události nemá. Lokální export z testovacího běhu ověří tok i bez portálu. Do vydání bez analytické služby třetí strany. [Poki – herní události](https://developers.poki.com/guide/game-events)

## 14. Technické zadání

TypeScript + Vite, statický build bez backendu a účtů. Čistý deterministický modul ve `src/game/logic`, čas přijímá od rozhraní v ms a browserové stavy řeší vrstva aplikace. DOM/CSS v `src/game/render` pro přístupné ovládání a statické ilustrace, bez herního enginu. Volbu stacku zaznamenat při stavbě. `src/platform` pro obě portálová SDK a lokální adaptér, `src/content` pro otázky, `src/i18n/en.json` a `cs.json` pro ostatní texty. Build servíruje vlastní assety ze stejného původu a za běhu odkazuje jen na potřebné SDK. Lazy-load: otázky (trasy) jen deseti měst hry při startu, přednačtení jedné další scény. Cíl 60 fps u animací na středním mobilu, při laboratorním připojení 5 Mb/s a RTT 100 ms interaktivní úvod do 3 s. Přenesený startovní payload úvodu do 700 kB, měřeno bez SDK.

**Velikost a portály.** Poki podle aktuálních požadavků (sdk.poki.com/new-requirements) hlídá jen počáteční stažení pod 8 MB, celkový limit nemá; „8 MB in total“ pochází ze starší příručky. CrazyGames povoluje build nejvýš 250 MB a 1500 souborů, počáteční stažení nejvýš 50 MB a mobilní úvod nejvýš 20 MB. Scény se načítají až u zastávky (aktuální a jedna přednačtená), proto se kvalita ilustrací kvůli celkové velikosti nesnižuje a hlídá se:

- celý build ≤ 250 000 000 B a ≤ 1500 souborů;
- stažení do první otázky < 8 000 000 B: vše přenesené od načtení stránky po zobrazení první otázky, včetně hudby a přednačtené scény;
- finální scéna ≤ 350 000 B, zástupná ≤ 150 000 B (§9).

Naměřeno 30. 11. 2026 na produkčním buildu přes `vite preview`, Chromium, bez SDK, první otázka Paříže po ustálení sítě, 5 běhů na každém buildu se shodným výsledkem: `build:poki` 4 709 096 B v 9 požadavcích, `build:crazygames` 4 709 025 B v 9 požadavcích (HTML, CSS a vstupní JS 41 kB, trasa 4,1 kB, `placeholders.json`, obě hudební smyčky 4 050 975 B, PAR01 a PAR02 611 666 B). Celý build, přeměřený 30. 11. 2026: `build:poki` 73 296 666 B a 227 souborů, `build:crazygames` 73 296 400 B a 227 souborů. Po finálních scénách Vídně a Varšavy (2. 12. 2026, součet souborů v `dist/`): `build:poki` 80 371 846 B, `build:crazygames` 80 371 479 B, výchozí build 80 369 949 B, vždy 227 souborů; dvě největší scény katalogu (HEL05, CPH10) a tím horní mez první otázky se nezměnily. Čísla pro `build:poki` a `build:crazygames` jsou ruční měření přes `vite preview` z 30. 11. 2026, `e2e/performance.spec.ts` při každém běhu měří jen výchozí build (`vite build` bez `VITE_PLATFORM`).

Denní výzva 9. 3. 2027 (Helsinky od HEL05, hráč s dohranou Paříží), měřeno stejně 30. 11. 2026, 5 běhů na každém buildu se shodným výsledkem: `build:poki` 5 201 579 B v 9 požadavcích, `build:crazygames` 5 201 508 B v 9 požadavcích (každá hudební smyčka stažená jednou, 4 050 975 B, trasa Helsinek 4,1 kB, HEL05 a HEL06 1 104 062 B).

Nejhorší případ pro libovolnou trasu i denní výzvu: obojí stáhne do první otázky start, svou trasu, `placeholders.json`, hudbu a dvě scény (první a přednačtenou). Horní mez = naměřený start bez scén 4 097 430 B − trasa Paříže 4 053 B + největší trasa (Praha, ≈ 4,5 kB gzip) + dvě největší scény celého katalogu (HEL05 576 558 B a CPH10 574 502 B, 1 151 060 B) + rezerva na bajty ztracené při přerušení stahování hudby (1 560 000 B) ≈ 6,81 MB < 8 MB; zůstává i pod mobilním úvodem CrazyGames 20 MB. Přerušený požadavek ztratí jen bajty, které už byly na cestě a stránka je nepřečetla: na laboratorním připojení 5 Mb/s a RTT 100 ms je to okno přenosu ≈ 62,5 kB a jeden čtený blok prohlížeče (nejvýš 64 KiB), rezerva počítá 130 000 B na požadavek. Každý hold přeruší každou ze dvou skladeb nejvýš jednou a hudba se mezi holdy stahuje jen v těchto oknech: před startem trasy, po dobu Nastavení otevřeného během načítání trasy, od dekódování první scény ve skryté stránce do jejího zobrazení (přednačtení začne až s ním) a po každé chybě trasy nebo scény do „Zkusit znovu“. Do první otázky se tak přeruší nejvýš 2 × (1 + 1 za Nastavení + 1 za skrytou stránku + 1 za každé „Zkusit znovu“) požadavků; rezerva pokrývá start, Nastavení, skrytou stránku a tři „Zkusit znovu“, tedy nejvýš 12 požadavků. `tools/content/build-size.test.ts` počítá totéž i s rezervou ještě přísněji s celým rozpočtem startu 700 kB (≈ 7,47 MB), `e2e/performance.spec.ts` měří skutečné stažení do první otázky. Lint, typecheck, test, build a test:e2e jsou samostatné příkazy.

**Scény 1024 px (8. 12. 2026).** Čísla výše jsou ze scén 1280 px; po převodu (§9) je build CrazyGames 233 souborů a 44,3 MB, scény 38 989 236 B. Na Fast 4G (9 Mbit/s, 60 ms, bez SDK) se do úvodu přenese 0,30 MB a do první otázky nové hry 0,7 MB, z toho dvě scény (docs/plan/PORTALS.md).

**Nový formát.** Měření výše je z verze s trasami (30. 11. 2026). Hra nového formátu stáhne do první otázky místo jedné trasy otázky všech deseti měst hry (každý soubor ≈ 4–4,5 kB gzip) a dvě scény z různých měst; horní mez tak vzroste jen o desítky kilobajtů a zůstává pod 8 MB. Pro výchozí build to při každém běhu měří `e2e/performance.spec.ts` (první otázka nové hry, trasy přesně jejích deseti měst, dvě scény, hudba); ruční přeměření `build:poki` a `build:crazygames` přes `vite preview` pro nový formát zatím neproběhlo.

Výpočet nejhoršího případu počítá s jedním přijetím každé hudební skladby v běžném průběhu. Scéna má před hudbou přednost: během načítání trasy, aktuální scény a přednačtené scény se hudba nestahuje, a rozběhnuté stažení se přeruší jen tehdy, když server na první požadavek `Range: bytes=0-` odpověděl 206 s velikostí souboru a s validátorem verze (silný `ETag`, jinak `Last-Modified`); po načtení scén se dožádá jen zbytek (`Range: bytes=N-` s `If-Range`). Server, který rozsah ignoruje (odpověď 200) nebo validátor neposílá, pošle skladbu celou jednou a ta se nepřerušuje; bajty dvou verzí souboru se nikdy neskládají, ani u souboru stejné velikosti. V běžném průběhu se žádný bajt nestahuje dvakrát; výjimkou je chybová odpověď nebo jiná verze souboru na dožádání, po které se přijatý začátek zahodí a soubor přijde znovu celý (to výpočet nejhoršího případu nepočítá, nastává jen při chybě serveru nebo výměně souboru během relace). Hlídá to `e2e/music-downloads.spec.ts` na zpomalené síti: v denní výzvě s okamžitým Startem i při „Hrát“ během stahování menu neběží během stahování první a přednačtené scény žádný požadavek na hudbu, po chybě trasy i scény se hudba dostáhne, součet přijatých bajtů těla každého souboru nepřekročí jeho velikost o víc než 64 KiB na přerušený požadavek a se serverem, který rozsah ignoruje, přijde každý soubor jednou celý. Pravidla přerušení a dožádání hlídají unit testy M8 v `src/game/feedback/feedback.test.ts` (platform S11.7).

**Uložení odměn (verze oddílů 2).** K oddílům postupu (§12) přibývají tři oddíly. Jen ty mají formát verze 2; ostatní oddíly se dál zapisují verzí 1, protože jejich formát se nezměnil, a rozehraná hra jen získala pole, která verze 1 přijme a ponese dál. Každý má vlastní klíč a validaci po záznamech, neplatná data dostanou výchozí hodnotu a ostatní oddíly zůstanou.

| Oddíl | Obsah | Sloučení dvou karet |
|---|---|---|
| Mince (`wallet`) | záznamy s pevným klíčem: mince hry podle ID hry (odpovědi, hvězdy, kusy, odemčení, příznak zdvojení), útrata za pomoc podle ID hry, denní odměny podle data (den řady, mince, video), koupené vzhledy s cenou. Zůstatek se neukládá, počítá se z nich a z útraty rozehrané hry | sjednocení podle klíče, u shody větší záznam a příznak zdvojení platí, takže nic nezdvojí |
| Vzhledy (`appearance`) | použitý vzhled ve třech slotech; nevlastněný nebo neznámý se nahradí výchozím | poslední zápis platí |
| První den hraní (`first-played`) | datum UTC prvního dne hraní | dřívější |

Platba mincemi za pomoc je součástí rozehrané hry (`coinsSpent`, pomoc použitá na otázce, čekající video), takže se zapíše s ní jedním zápisem. Do oddílu mincí se přesune, až hra skončí (dokončení, zahození, nahrazení novou hrou); dokud tam zapsaná není, hra zůstane v úložišti, takže selhání zápisu platbu nevrátí. Když se mince za dohranou hru nepodaří zapsat, nezapíšou se ani její hvězdy a odemčení; hra zůstane uložená a dokončí se po obnovení. Koupě vzhledu a vyzvednutí denní odměny čtou čerstvý uložený stav těsně před zápisem, proto je druhá karta nezopakuje.

**Migrace z verze oddílů 1.** Oddíly verze 1 se čtou beze změny a verzí 1 zůstanou. Hráč nic neztratí: začíná s 0 mincemi, výchozími vzhledy a prázdnou řadou denní odměny. Rozehraná hra z verze 1 se načte bez placených pomocí (nic zaplaceno; 50:50 se skrytými volbami a +10 s s časem nad limitem otázky platí za použité na otázce). První den hraní se hráči z verze 1 určí z nejstaršího data, které uložení ukazuje (výsledek denní výzvy, start poslední hry i rozehrané hry); čas mimo rozsah data se přeskočí. Denní odměnu tak dostane nejdřív v další den. Oddíl vyšší verze než 2 se nepoužije ani nepřepíše (§3).

**Návrat na starší build.** Build verze 1 čte všechny oddíly, které zná, včetně rozehrané hry z verze 2, takže hráč po návratu neztratí postup, nastavení ani rozehranou hru. Pomoc, kterou hráč mezitím použil ve verzi 1, verze 2 při načtení dopočítá z otázky (skryté volby, čas nad limitem), takže hru neodmítne. Oddíly odměn verze 1 nezná a nechá je beze změny; po dalším přechodu na verzi 2 platí dál.

## 15. Akceptační kritéria

1. Validátor ověří 20 měst ve schváleném pořadí, 200 stabilních jedinečných ID otázek a scén, čtyři různé volby s jednou označenou správnou ve stejném slotu v obou jazycích, fotopodklad, zdroj, datum a stálost, `questionIds` katalogu shodné s trasami, příznak skrytí města právě u PAR02 a P01 a pravidlo názvu města ve volbách (§5). B09 přesně zobrazuje „Na kterou linku metra právě čekáš?“ a M1 / M2 / M3 / M4.
2. **Pravidla hry a kola** (unit testy): timeout, vstup na hranici odpočtu, dvojklik, skóre, série, restart, kombinace žolíků, nečasovaný režim a stavy z §3; různé permutace hry úrovně s kontrolovanou náhodou, zachování po obnově a v jiném jazyce, shoda denní permutace a pevné B09. Kolo bez opakování pro katalogy s 20, 30, 40 a 47 městy i s náhodně zahozenými hrami: každá otázka úrovně padne v kole právě jednou a každá hra má 10 různých měst včetně hry, která přechází do dalšího kola. První město hry úrovně se liší od města poslední odehrané otázky v jakékoli hře, denní výzvu nevyjímaje. Nezodpovězené otázky zahozené hry se vrátí do kola, ze kterého byly vzaté, i na přelomu kola. Po rozšíření katalogu se otázky nového města objeví až v dalším kole každé úrovně. Odemykání: Lehká se 3 správnými Těžkou neodemkne, se 4 ano; Těžká se 6 správnými Expert neodemkne, se 7 ano. Pohlednice a razítka přesně podle tabulky §7, přeskočená otázka se nepočítá, po obnovení stránky ani při souběhu dvou karet se nic nezíská dvakrát. Migrace uložení z verze s trasami podle §12, poškozené oddíly se nepoužijí a ostatní zůstanou; sloučení dvou karet podle tabulky §12.
3. **Playwright** na desktopu i v mobilním zobrazení: první Lehká hra se 4 správnými odemkne Těžkou, obnova rozehrané otázky a výsledku po obnovení stránky, souhrn hry, mapa a detail města, sbírka, denní výzva, přepnutí jazyka a orientace. Otázky na vlajku PAR02 a P01 před výsledkem neprozradí název ani polohu města v hlavičce, přeletu, sázce, alternativním textu ani pro čtečku, ani v pauze. Věta karty sbírky se ukáže až po odehrání její zastávky, ověřeno na pohlednici ze scény Expertu. Každá nová obrazovka má funkční ×, cestu na úvod, ovládání klávesnicí a cíle 44 px. Výsledek na šířku (K15): hned po odpovědi je celá věta, verdikt, „Další“, zvolená a správná volba ve viditelné ploše u všech 200 otázek v EN i CS na 568 × 320, 640 × 360 a 844 × 390 po správné, chybné odpovědi, vypršení a po 50:50, i s fontem DejaVu Sans. Firefox projde smoke průchodem celou Lehkou hrou, mapou a sbírkou (`e2e/firefox-smoke.spec.ts`).
4. **Denní výzva** (unit testy): pro 20, 30, 40 a 47 měst má každý den 5 různých měst ve slotech L, L, T, T, E s časy 25, 25, 20, 20 a 18 s; každá otázka padne v kole denní výzvy právě jednou; stejné datum dá na všech zařízeních stejné otázky a pořadí voleb; nová verze katalogu začne nové kolo od data účinnosti; průchod přes půlnoc a aktualizaci zachová uložené otázky a výsledek patří dni startu. Výsledek x/5 nepřidá hvězdy ani odemčení, správné odpovědi se počítají do sbírky.
5. Lokální adaptér pokryje úspěch, odmítnutí, nedostupnost, přerušené video a duplicitní callback. Automatický spot se nespustí. Úspěšné přeskočení zachová sérii i skóre. Při předem známé nedostupnosti je reklamní žolík skrytý.
6. Každé herní okno má funkční křížek a přímou cestu na úvod. Ověřit klávesnici, kontrast WCAG AA, cíle 44 px, obě minimální velikosti, rozměry Poki a delší překlad. U každého náhledu je stopa čitelná na mobilu nebo přes zvětšení.
7. Každý výsledný obrázek porovnat s fotkou konkrétního záběru nebo znaku a každou otázku zodpovědět samostatně bez jiné otázky téhož města, s názvem města v hlavičce. U 80 lehkých ověřit, že prostý popis obrazu, název města ani textové nápovědy UI nevyberou správný název. U 40 expertních zkontrolovat viditelnost zapsaného rozlišovacího znaku a možnost vyloučit zbylé volby. V každém městě ověřit strop 1 poznávací otázky na chrám a vhodnost všech 10 otázek pro děti. V katalogu první verze jsou jen dvě otázky na stát nebo státní vlajku, PAR02 a P01. P04 překreslit ve stylu Budapešti. Ověřit načítání a výkon podle §14.

## 16. Mimo rozsah první verze

Dalších 27 měst je v plánu podle §5. Moskva, Kyjev a Minsk jsou mimo vydání i mimo tyto tři aktualizace. Lze je přidat později samostatným rozhodnutím. Po dokončení evropského atlasu lze navrhnout samostatné rozšíření s globálně známými světovými metropolemi. Mimo první verzi jsou také volný pohyb, uživatelské trasy, multiplayer, účty, nákupy, žebříčky, synchronizace mezi portály a generování otázek za běhu.

## 17. Rizika a otevřené body

- **K potvrzení Petrem před vydáním** — pro název **Postcard Trail** se ve zkontrolované veřejné nabídce čtyř katalogů nenašla doslovná titulová shoda. Google Play nabízí **Postcard Trails** a App Store hru **Postcard Trails:Word Solitaire**. Oba názvy jsou zaměnitelné zejména ve vyhledávání. Rozhodnutí o názvu pro zveřejnění zůstává Petrovi. [Záznam vyhledávání](RESEARCH.md#anglický-název)
- Výtvarná výroba první verze znamená 200 originálních scén. Prvních 10 ověří průchod celým městem a kvalitu stylu, v testovací sadě mají být i otázky B09 a P10 pro méně nápadné stopy. Po úpravě vzoru pokračuje tvorba po městech podle pořadí z §5.
- U bruselského Atomia ověřit před komerčním zveřejněním podmínky pro kresbu v cílových portálech a pro její případné použití v propagaci. [Držitel práv k Atomiu](https://copyright.atomium.be/en), [Belgická výjimka pro veřejný prostor](https://www.wipo.int/en/web/wipolex/w/news/2016/article_0015)
- Fotografie jsou pracovní podklady. Při produkci záběr nebo kontrolní fotografii zpřesnit, pokud neukazuje příslušnou stopu ze stejného stanoviště. Rozpoznatelnost konkrétního místa na malém obraze ověřit před výrobou celé sady.

## 18. Test s lidmi (dělá Petr)

Po dokončení hratelné verze nového formátu dej hru bez vysvětlení 20 lidem. Alespoň 12 z nich nezná osobně většinu z 20 měst a alespoň 10 začne na mobilu. Sleduj první volbu do 10 s, **dohrání první Lehké hry**, **začátek druhé hry**, **odemčení Těžké**, **první pohlednici**, délku sezení a případné sdílení. Po hře se zeptej, kterou všeobecně známou dominantu nebo symbol hráči na lehké scéně poznali a podle čeho, a jestli jim střídání měst a přelet pomohly, nebo mátly. Rozlož mezi hráče i otázky BRA09, B09 a P10, které se v mixu hrají bez jiné otázky téhož města. U experta si nech ukázat znak a vysvětlit vyloučení aspoň 2 chybných možností.

Pokračovat, pokud první volbu zkusí nejméně 16/20, první Lehkou hru dohraje nejméně 13/20 a druhou hru začne nejméně 8/20. Odemčení Těžké a první pohlednici zapiš jako doplňkové údaje pro nastavení čísel 2 / 2 / 2 a hranic odemčení (NAVRH-MIX, varianta A). Při 8–12 dohraných prvních hrách nebo 4–7 začátcích druhé hry upravit nalezený problém a test opakovat. Při nejvýš 7 dohraných nebo nejvýš 3 začátcích druhé hry i po druhém testu pozastavit výrobu zbývajících scén a upravit herní smyčku.
