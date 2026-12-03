# Řím: porovnání finálních ilustrací s texty

Porovnáno 29. 11. 2026. Zdroj: `postcard-trail-obrazky/hotove/ROM01.png` až `ROM10.png` (1254 × 1254 px), prohlíženo ve zmenšenině 768 px. Pole Scéna a Popis scény z `docs/game/cities/rome.md` ve větvi `release/final-scenes`. Otázky a volby se nemění.

`hotove/ROM02.png` (SHA-1 `ed41a3fe53da2b21228387db0877cbb7e98313b3`) a `hotove/ROM09.png` (SHA-1 `d78a9a8b0db198c14e564e0a422486b0e75aa061`) jsou shodné se soubory `hotove/ROM02.png` a `hotove/ROM09.png` v `~/Downloads/Atlas-Rome-v2.zip`, ze kterých vznikly texty v PR #7.

| ID | Co obrázek ukazuje | Verdikt | Proč a co se změnilo |
| --- | --- | --- | --- |
| ROM01 | Z dlážděného prostranství za nízkým zábradlím: oválný amfiteátr se třemi patry kamenných arkád a horní plnou stěnou, vpravo nižší přerušený obvod. | sedí | Pohlednice města; nemění se. |
| ROM02 | Čelně na oblouk se třemi průchody (vysoký uprostřed, dva menší), kruhové reliéfy nad bočními průchody, sochy na atice; průchody je vidět zelený kopec s piniemi. | přepsáno (únik odpovědi) | Záběr se shoduje s texty z PR #7. Pole Scéna začínalo „Pohled od Kolosea“, tedy názvem správné volby ROM01; nahrazeno „Čelní pohled na severní stranu oblouku“. Popis scény, Místo a ostatní pole beze změny (Místo se v UI nevykresluje, podle rozhodnutí z 29. 11. 2026 se kvůli úniku nemění). Úpravu pole Scéna dovoluje rozhodnutí projektového manažera z 29. 11. 2026 o úniku odpovědi (`docs/decisions/LOG.md`, „Mají se přepisovat pole Scéna a Popis scény i u zastávek, kde záběr sedí, ale text jmenuje správnou odpověď…“); to má přednost před pokynem „neopravuj“ u ROM02 v TASK, který se týkal nesouladu s obrázkem. |
| ROM03 | Mezi ruinami a cihlovými zbytky zdí skupina tří sloupů vlevo, řada osmi sloupů s kladím vpravo, v pozadí další sloupy a kostel s kupolí. | sedí | Stanoviště je spíš na úrovni ruin než „nad“ Fórem; Místo se v UI nezobrazuje a stopa sedí, proto beze změny. |
| ROM04 | Šikmo zespodu na bílý mramorový pomník: široké schodiště, zakřivený sloupový ochoz, dvě bronzová čtyřspřeží na nárožích, uprostřed jezdecká socha, vlevo socha se lvem. | sedí | |
| ROM05 | Kamenným obloukem na náměstí: oválný hvězdicový vzor dlažby, uprostřed jezdecká socha, za ní palác s dvojitým schodištěm a věží s hodinami a vlajkami. | sedí | Oblouk v popředí je navíc. |
| ROM06 | Z kavárenského stolku u zábradlí: velká tyrkysová nádrž, sochy na skalách a uprostřed obří nika v průčelí paláce. | sedí | |
| ROM07 | Večer na dlážděném náměstí: portik s trojúhelným štítem a sloupy před kruhovou cihlovou stavbou s nízkou kupolí. | sedí | |
| ROM08 | Uprostřed dlouhého náměstí skalní skupina se čtyřmi postavami a obeliskem nad ní, vlevo kostel s kupolí a dvěma věžemi, vpravo řada domů. | sedí | |
| ROM09 | Pohled po mokré dlážděné mostovce k městu mezi dvěma řadami okřídlených soch s nástroji umučení (kříž, koruna z trní, žebřík, rouška) na zábradlí, na konci dvě sochy světců a okrové domy. | sedí | Shoda s texty z PR #7. Žádný nesoulad. |
| ROM10 | Noc, z nábřežní promenády přes řeku na nízkou válcovou pevnost s nástavbou, okřídlenou sochou na vrcholu a hranatými baštami s vnější hradbou. | přepsáno (jen Scéna, únik odpovědi) | Záběr sedí, řeka v popředí odpovídá doplnění z PR #7. Pole Scéna jmenovalo „andělem na vrcholu“, tedy část správné volby ROM09 i ROM10 (Andělský most, Andělský hrad); nahrazeno „okřídlenou sochou na vrcholu“ jako v Popisu scény. Věta Po odpovědi „andělem“ zůstává, zobrazuje se až po odpovědi. |

Záběr žádné římské zastávky se nemění. Kvůli úniku odpovědi se mění jen pole Scéna ROM02 a ROM10; `src/content/routes/rome.json` je přegenerovaný `npm run content:import`.

## Kontrola prozrazení

Prošlo se všech 10 zastávek, pole Scéna a Popis scény CS/EN, proti správným volbám všech římských zastávek (Koloseum / Colosseum, Konstantinův oblouk / Arch of Constantine, Forum Romanum / Roman Forum, Vittoriano, Piazza del Campidoglio, Fontána di Trevi / Trevi Fountain, Pantheon, Fontána čtyř řek / Fountain of the Four Rivers, Andělský most / Ponte Sant’Angelo, Andělský hrad / Castel Sant’Angelo), jejich jednoznačným částem, synonymům a překladům, skriptem (hledání kmenů jako „kolos“, „konstantin“, „anděl“, „angel“, „sant“, „trevi“, „řek“) a čtením. Nalezeno a opraveno: ROM02 Scéna „Kolosea“, ROM10 Scéna „andělem“. Obecná slova, která používá i otázka nebo všechny volby („oblouk“ u ROM02, „most“ u ROM09), se za únik nepovažují. Hraniční případy ponechané, protože slovo není v názvu žádné volby: ROM01 „amfiteátr“ (i Arena di Verona je amfiteátr), ROM04 Scéna „pomník“, ROM10 „pevnost“ / „fortress“ (schváleno arbitrem 29. 11. 2026). Pole Místo se nehodnotí (v UI se nevykresluje).

## Otevřené otázky pro Petra

Žádné nové. Body k ROM10 (volby) a ROM02 (zrcadlení) Petr rozhodl 29. 11. 2026.

- **Vyřešeno 3. 12. 2026:** Chybné volby ROM10 Palazzo Farnese a Marcellovo divadlo, které nestojí přímo u Tibery, nahrazeny podle Petrova pokynu Velkou synagogou v Římě (Lungotevere de’ Cenci, en.wikipedia) a Muzeem Ara Pacis (Lungotevere in Augusta); Justiční palác (Lungotevere) zůstává.
