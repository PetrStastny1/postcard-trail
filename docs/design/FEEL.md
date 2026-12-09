# Pocit ze hry: herní obrazovka, výsledek a souhrn

Specifikace odezvy pro schválenou variantu B. Hodnoty a tokeny jsou v [STYLE.md](STYLE.md) (§ Pohyb, § Zvuk), vzhled stavů v prototypu [variants/b/index.html](variants/b/index.html) (`?state=…`) a ve snímcích [approved/](approved/). Zvuky jsou ty, které hra už má (`src/game/feedback/index.ts`): `choice`, `correct`, `wrong`, `postcard`. Žádný nový zvuk nevzniká.

Zkratky: `--ease` = `cubic-bezier(.2,.8,.2,1)`, `--spring` = `cubic-bezier(.34,1.56,.64,1)`. Vibrace jen když je zapnutá v nastavení a zařízení ji umí. Zvuk jen po prvním vstupu hráče a když není ztlumený hrou ani portálem.

## Stavy tlačítek

Každý stisk má viditelnou odezvu do 100 ms (90 ms posun). Hover jen na zařízení s myší (`@media (hover: hover)`), nikdy jako jediný nosič informace.

| Prvek | Výchozí | Najetí myší | Stisk | Fokus (klávesnice) | Zakázané |
|---|---|---|---|---|---|
| Dlaždice volby | `--tile`, okraj `--tile-rim` 2 px, hrana `--tile-ledge` 5 px, bílý text, bílé číslo s `--tile` | zvedne se o 2 px, hrana 7 px, 90 ms `--ease` | klesne o 5 px, hrana 0, 90 ms | bílý obrys 3 px + prstenec `--ink` 6 px | při načítání: `rgba(255,255,255,.55)`, text a číslo `--ink-soft`, bez kurzoru a bez posunu |
| Hlavní tlačítko („Další“, „Další hra“, „Pokračovat“, „Zkusit znovu“) | `--accent`, okraj a hrana `--accent-ledge` | jako dlaždice | jako dlaždice | jako dlaždice | nevyskytuje se; hlavní akce je vždy povolená, jinak se nezobrazí |
| Bílé tlačítko (žolíky 50:50, +10 s, „Úvod“) | bílá plocha, hrana `rgba(18,50,77,.45)` | jako dlaždice | jako dlaždice | jako dlaždice | při načítání jako dlaždice; použitý žolík: sklo, čárkovaný okraj `--ink-soft`, přeškrtnutý text `--ink-soft`, bez hrany |
| Skleněné ikonové tlačítko (×, pauza, zvětšení) | sklo, ikona `--ink` | jako dlaždice | jako dlaždice | jako dlaždice | nevyskytuje se |
| Tlačítko v okně (Nastavení, Úvod, Přeskočit za video) | `--mist`, hrana `rgba(18,50,77,.3)` | jako dlaždice | jako dlaždice | jako dlaždice | „Přeskočit za video“ se při nedostupném žolíku nezobrazí, nezešediví |
| Místo po 50:50 | čárkovaný bílý obrys 2 px, bez plochy a textu | nic | nic | nedostává fokus | – |

## Herní obrazovka a výsledek

| Spouštěč | Vizuální odezva | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Příchod otázky po přeletu | scéna vyjde ze světla (průhlednost, jas, oddálení z 1,04), rozostřené pozadí se prolne na novou scénu, aktuální kroužek trasy se přesune o zastávku; doutnák plný, čas začne běžet až po příchodu | žádný | žádná | přelet 400 ms ease-out, pak 500 ms ease-out |
| Běh času | doutnák u spodní hrany karty ubývá zprava, čip ukazuje celé sekundy | žádný | žádná | plynule, lineárně |
| Posledních 5 s | doutnák a čip času mají výplň `--wrong`, číslo bílé | žádný (čas se neohlašuje ani čtečce po sekundách) | žádná | změna barvy 200 ms `--ease` |
| Tap nebo klávesa 1–4 na volbu | volba se uzamkne (ostatní přestanou reagovat), hned poté výsledek níže | `choice` (660 Hz, 30 ms) | žádná | 120 ms `--ease` |
| Výsledek: správně | karta otázky se otočí na „✓ Správně!“, série „Série 5“ a větu; správná volba zezelená (`--correct`) a poskočí; ostatní zbělají (`rgba(255,255,255,.88)`, text `--ink-soft`); kroužek trasy se změní na ✓ a poskočí; čip série ukáže nové číslo; místo žolíků a času je „Další“ (na počítači vlevo „8 z 10 správně“) | `correct` (C5 → G5, 90 + 140 ms) | 25 ms | barva 220 ms `--ease`, karta 380 ms `--ease`, poskočení 260 ms `--spring` |
| Výsledek: nový kus sbírky | čip sázky zmizí, na jeho místo se plácne nálepka „Nové stříbrné razítko! · Paříž 2/2“ s konfetami | `postcard` (akord C5-E5-G5, 500 ms) současně s `correct` | 35 ms (místo 25 ms) | 480 ms `--spring`, začne po 160 ms |
| Výsledek: správně, ale kus nepřibyl | čip sázky zmizí, nálepka se neukáže; stav kusu je ve větě souhrnu | jen `correct` | 25 ms | jako správně |
| Výsledek: chybně | karta „✗ Vedle“ a věta; zvolená volba zčervená (`--wrong`), správná zezelená a poskočí; kroužek trasy ✗; čip série zmizí | `wrong` (196 Hz, 220 ms) | žádná | jako správně |
| Výsledek: čas vypršel | karta „Čas vypršel“ s ikonou `timer` v kroužku `--ink-soft`; zvýrazní se jen správná volba; kroužek trasy ✗; série zmizí | `wrong` | žádná | jako správně |
| Nízký rám po výsledku (K15, výška do 479 px) | zůstane jen zvolená a správná volba vedle sebe (jinak jen správná přes celou šířku), ostatní a místa po 50:50 zmizí bez animace; věta je celá vidět bez posouvání | – | – | okamžitě se změnou výsledku |
| Fokus po výsledku | z klávesnice přejde na „Další“ (obrys je vidět); po tapu myší nebo prstem se fokus přesune bez viditelného obrysu | – | – | okamžitě |
| „Další“ (tap nebo Enter) | stisk tlačítka, pak přelet a příchod další otázky; po 10. otázce přechod na souhrn | žádný | žádná | 90 ms + přelet 400 ms; přechod obrazovky 480 ms ease-in-out |
| Žolík 50:50 | dvě volby se změní na prázdná čárkovaná místa, mřížka se nepřeskládá, jejich čísla nereagují; žolík je použitý | žádný | žádná | průhlednost 200 ms `--ease` |
| Žolík +10 s | doutnák se doplní o 10 s, číslo v čipu přeskočí na nový čas a čip jednou poskočí; žolík je použitý | žádný | žádná | doutnák 300 ms `--ease`, čip 260 ms `--spring` |
| Zvětšení scény | okno se scénou přes celou dostupnou plochu bez čipů, čas stojí, volby jsou zakryté; × a Escape vrací | žádný | žádná | 280 ms `--ease` (průhlednost a měřítko z 0,96), zavření 200 ms |
| Pauza (tlačítko, Escape, P, mezerník, skrytí karty) | ztmavení `--scrim`, uprostřed okno „Pauza“ (448 px): pozice „Těžká hra · otázka 10 z 10“, „Pokračovat“, „Přeskočit za video“ (od 3. otázky, je-li žolík dostupný), „Nastavení“, „Úvod“; čas stojí, fokus na „Pokračovat“ | žádný, hudba hraje dál (při skrytí karty mlčí) | žádná | ztmavení 200 ms, okno 280 ms `--ease` (posun 16 px a průhlednost) |
| Zavření okna (Pokračovat, ×, Escape) | okno zmizí, ztmavení odejde, fokus se vrátí na otevírací prvek, čas pokračuje | žádný | žádná | 200 ms `--ease` |

## Stavy

| Stav | Co hráč vidí | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Načítání scény | místo obrazu skeleton v barvách `#DCE6EE`/`--mist` se zaoblením scény; trasa, karta otázky a volby jsou na místě, volby a žolíky neaktivní (viz Stavy tlačítek), čip času ukazuje plný limit („20 s“), čas neběží; čipy na scéně se neukážou. Rozvržení se při načtení nepohne. | žádný | žádná | lesk 1 400 ms lineárně ve smyčce; obraz pak vyjde ze světla 500 ms |
| Chyba načtení scény | jen lišta s trasou; ve čtverci scény bílá karta „Scénu 10. otázky se nepodařilo načíst.“, „Zkusit znovu“ (hlavní, ikona `rotate-ccw`) a „Úvod“. Karta otázky, volby a žolíky jsou skryté, ale drží místo. „Zkusit znovu“ vrací do načítání. Platí i bez připojení. | žádný | žádná | okamžitě |
| Chyba načtení otázek | stejné uspořádání s větou „Otázky se nepodařilo načíst.“ | žádný | žádná | okamžitě |
| Pauza | viz tabulka výše | – | – | – |
| Přeskočit za video: potvrzení | okno „Přeskočit otázku?“ s větou „Přeskočíš tuto otázku a zachováš sérii. Správná odpověď se nepřičte.“ a dvěma stejně velkými žlutými tlačítky: „Zpět k odpovědi“ vlevo (nahoře na úzkém okně) a „Pustit video“ s ikonou `clapperboard`. Nikdy zelené. | žádný | žádná | okno 280 ms `--ease` |
| Čekání na spot | okno se zavře, hra zůstane pod ztmavením, uprostřed skleněný čip s točícím se kroužkem a „Načítám video…“; vstup je zablokovaný až do výsledku SDK. Zvuk se ztlumí, až spot opravdu začne. | ztlumení při začátku spotu | žádná | kroužek 1 000 ms lineárně ve smyčce |
| Spot doběhl | otázka se uzavře jako přeskočená: karta „Přeskočeno“ s ikonou `clapperboard` v kroužku `--ink-soft`, věta, zvýrazněná správná volba, série beze změny, kroužek trasy bílý s čárkovaným okrajem; „Další“ | zvuk se obnoví, bez podnětu | žádná | jako výsledek |
| Reklama nedostupná (chyba, cooldown, adblock, nedokončený spot) | okno „Video není k dispozici“: „Video se teď nepodařilo pustit. Otázka i žolík ti zůstávají, čas stojí.“ a jediné tlačítko „Zpět k odpovědi“; × vrací do pauzy. Žádná odměna, žádná hláška o adblocku. | zvuk se obnoví | žádná | okno 280 ms `--ease` |
| Hra pokračuje v jiné kartě | okno „Hra pozastavena“, věta „Hra pokračuje v jiné kartě.“ a „Úvod“ | žádný | žádná | okno 280 ms |
| Uložená hra po obnovení stránky | obrazovka v uloženém stavu pod oknem pauzy, čas stojí | žádný | žádná | bez animace příchodu |
| `prefers-reduced-motion` a „Bez animací“ | nic se nehýbe: stisk se projeví okamžitě (posun o hranu bez přechodu), karta, nálepka, kroužek trasy, hvězdy a okna jsou rovnou v konečném stavu do 100 ms, přelet se přeskočí, skeleton nemá lesk, točící se kroužek je nahrazen statickou ikonou `timer` a textem | zvuky beze změny | beze změny | do 100 ms |

## Souhrn hry

| Spouštěč | Vizuální odezva | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Příchod souhrnu | obrazovka se prolne, pozadí se změní na rozostřenou mozaiku 10 scén; hudba přejde na `menu` | prolnutí hudby asi 1 s | žádná | 480 ms ease-in-out |
| Hvězdy | získané hvězdy naskočí jedna po druhé ze zmenšení a natočení; prázdná je hned na místě | žádný | žádná | 420 ms `--spring`, odstup 180 ms, začíná po přechodu |
| Nové kusy | nálepky jsou na místě, pootočené o −2° a 1,5° | žádný (akord zazněl u otázky) | žádná | bez animace |
| Prázdný stav: nic nového | místo nálepek skleněný řádek „Tentokrát nic nového do sbírky.“ ve stejné výšce jako nálepky | – | – | – |
| Odemčená úroveň | fakt „Odemčeno: Expert · 18 s“ ve žluté | – | – | bez animace |
| Denní výzva | stejné uspořádání: skóre z 5 bez hvězd, „Série dnů 4“ místo úrovně, 5 měst, hlavní „Hrát · úroveň“ a vedlejší jen „Sbírka“ | – | – | – |
| Tap na akci | stavy tlačítek výše; „Další hra“ vede rovnou do přeletu první otázky | žádný | žádná | 90 ms, přechod 480 ms |

## Zvuky

| Podnět | Kdy | Syntéza (beze změny) | Viditelný ekvivalent |
|---|---|---|---|
| `choice` | volba | trojúhelník 660 Hz, 30 ms, zisk 0,25 | stisk tlačítka |
| `correct` | správná odpověď | sinus C5 90 ms, pak G5 140 ms, zisk 0,3 | zelená volba, ✓ na kartě a trase |
| `wrong` | chybná odpověď, timeout | trojúhelník 196 Hz, 220 ms, zisk 0,3 | červená volba nebo „Čas vypršel“, ✗ na trase |
| `postcard` | nový kus sbírky | akord C5-E5-G5, 500 ms, 3 × 0,18 | nálepka na scéně |

Hlasitost 60 %, hudba 25 %. Přechody, okna, hvězdy, trasa a čas jsou bez zvuku. Reklama ztlumí zvuk i hudbu po dobu spotu.
