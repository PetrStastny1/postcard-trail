# Pocit ze hry: herní obrazovka, výsledek, souhrn, odměny a obrazovky mimo hru

Specifikace odezvy pro schválenou variantu B. Hodnoty a tokeny jsou v [STYLE.md](STYLE.md) (§ Pohyb, § Zvuk), vzhled stavů v prototypu [variants/b/index.html](variants/b/index.html) (`?state=…`) a ve snímcích [approved/](approved/). Zvuky jsou ty, které hra už má (`src/game/feedback/index.ts`): `choice`, `correct`, `wrong`, `postcard`. Jediný nový zvuk je `coin` pro připsané a utracené mince (§ Odměny).

Zkratky: `--ease` = `cubic-bezier(.2,.8,.2,1)`, `--spring` = `cubic-bezier(.34,1.56,.64,1)`. Vibrace jen když je zapnutá v nastavení a zařízení ji umí. Zvuk jen po prvním vstupu hráče a když není ztlumený hrou ani portálem.

## Stavy tlačítek

Každý stisk má viditelnou odezvu do 100 ms (90 ms posun). Hover jen na zařízení s myší (`@media (hover: hover)`), nikdy jako jediný nosič informace.

| Prvek | Výchozí | Najetí myší | Stisk | Fokus (klávesnice) | Zakázané |
|---|---|---|---|---|---|
| Dlaždice volby | `--tile`, okraj `--tile-rim` 2 px, hrana `--tile-ledge` 5 px, bílý text, bílé číslo s `--tile` | zvedne se o 2 px, hrana 7 px, 90 ms `--ease` | klesne o 5 px, hrana 0, 90 ms | bílý obrys 3 px + prstenec `--ink` 6 px | při načítání: `rgba(255,255,255,.55)`, text a číslo `--ink-soft`, bez kurzoru a bez posunu |
| Hlavní tlačítko („Další“, „Další hra“, „Pokračovat“, „Zkusit znovu“) | `--accent`, okraj a hrana `--accent-ledge` | jako dlaždice | jako dlaždice | jako dlaždice | nevyskytuje se; hlavní akce je vždy povolená, jinak se nezobrazí |
| Bílé tlačítko (žolíky 50:50, +10 s, „Úvod“) | bílá plocha, hrana `rgba(18,50,77,.45)`; placený žolík navíc čip ceny (mince a číslo na `--mist`) | jako dlaždice | jako dlaždice | jako dlaždice | při načítání jako dlaždice; žolík použitý na této otázce: sklo, čárkovaný okraj `--ink-soft`, přeškrtnutý text `--ink-soft`, bez hrany |
| Tlačítko za mince v okně („Použít za 30“, „Koupit za 100“, „Vyzvednout 20“) | jako hlavní tlačítko | jako dlaždice | jako dlaždice | jako dlaždice | málo mincí nebo už používáš: `--mist`, čárkovaný okraj 2 px `--ink-soft`, text `--ink-soft` („Chybí 12 mincí“, „Používáš“), bez hrany a bez odezvy na stisk |
| Tlačítko videa („50:50 za video“, „Zdvojit +26“, „40 mincí za video“) | `--mist`, hrana `rgba(18,50,77,.3)`, ikona `clapperboard`, nikdy zelené | jako dlaždice | jako dlaždice | jako dlaždice | nezešediví; bez reklam se nezobrazí |
| Dlaždice obchodu | `--mist`, okraj 2 px průhledný | zvedne se o 2 px | zmenší se na 0,97, 90 ms | jako dlaždice | nevyskytuje se; i nedostupná se dá vybrat k náhledu |
| Skleněné ikonové tlačítko (×, pauza, zvětšení) | sklo, ikona `--ink` | jako dlaždice | jako dlaždice | jako dlaždice | nevyskytuje se |
| Tlačítko v okně (Nastavení, Úvod, Přeskočit za video) | `--mist`, hrana `rgba(18,50,77,.3)` | jako dlaždice | jako dlaždice | jako dlaždice | „Přeskočit za video“ se při nedostupném žolíku nezobrazí, nezešediví |
| Tlačítko na skle (úvod: Úrovně, Mapa…, Obchod; lišta: ×, „Úvod“) | bílá (na panelu úvodu) nebo sklo (lišta), hrana `rgba(18,50,77,.45)` | jako dlaždice | jako dlaždice | jako dlaždice | nevyskytuje se |
| Vedlejší tlačítko na kartě („Hrát“ u úrovně, „Zahodit a začít…“, „Úvod“ a × v hlavičce okna) | `--mist`, hrana `rgba(18,50,77,.3)` | jako dlaždice | jako dlaždice | jako dlaždice | nevyskytuje se |
| Řádek seznamu (město, přepínač) | bez plochy | podbarvení `--mist`, 90 ms | podbarvení `--mist` | obrys fokusu uvnitř řádku (odstup −3 px) | nevyskytuje se |
| Karta města ve sbírce | bílá, hrana 5 px | zvedne se o 2 px | klesne o hranu | jako dlaždice | nevyskytuje se |
| Dlaždice otázky v detailu města | `--correct` / `--wrong`, hrana 4 px | zvedne se o 2 px | klesne o hranu | jako dlaždice | nehraná: čárkovaná, bez odezvy, nedostává fokus |
| Město a skupina na mapě | kroužek nebo pilulka `--tile` | skupina se zvedne o 2 px, kroužek bez změny | skupina klesne o hranu, kroužek se zmenší na 0,94 | obrys fokusu kolem cíle 44 px | – |
| Přepínač | dráha podle stavu | nic navíc | jezdec přeskočí | obrys kolem celého řádku | nevyskytuje se |
| Segment jazyka | nevybraný bez plochy | `--ink` text | vybere se | jako dlaždice | nevyskytuje se |
| Místo po 50:50 | čárkovaný bílý obrys 2 px, bez plochy a textu | nic | nic | nedostává fokus | – |

## Herní obrazovka a výsledek

| Spouštěč | Vizuální odezva | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Příchod otázky po přeletu | scéna vyjde ze světla (průhlednost, jas, oddálení z 1,04), rozostřené pozadí se prolne na novou scénu, aktuální kroužek trasy se přesune o zastávku; doutnák plný, čas začne běžet až po příchodu | žádný | žádná | přelet 400 ms ease-out, pak 500 ms ease-out |
| Běh času | doutnák u spodní hrany karty ubývá zprava, čip ukazuje celé sekundy | žádný | žádná | plynule, lineárně |
| Posledních 5 s | doutnák a čip času mají výplň `--wrong`, číslo bílé; každou sekundu od čipu odejde červený prstenec a číslo pulzuje (§ Oslavy) | žádný (čas se neohlašuje ani čtečce po sekundách) | žádná | změna barvy 200 ms `--ease` |
| Tap nebo klávesa 1–4 na volbu | volba se uzamkne (ostatní přestanou reagovat), hned poté výsledek níže | `choice` (660 Hz, 30 ms) | žádná | 120 ms `--ease` |
| Výsledek: správně | karta otázky se otočí na „✓ Správně!“, série „Série 5“ a větu; správná volba zezelená (`--correct`) s překmitem; ostatní zbělají (`rgba(255,255,255,.88)`, text `--ink-soft`); kroužek trasy se změní na ✓ a naskočí, značka trasy přeskočí na další zastávku; čip série ukáže nové číslo; na scéně čip mincí této hry, oslava podle § Oslavy; místo žolíků a času je „Další“ (na počítači vlevo „8 z 10 správně“) | `correct` (C5 → G5, 90 + 140 ms) | 25 ms | barva 220 ms `--ease`, karta 380 ms `--ease`, poskočení 260 ms `--spring` |
| Výsledek: nový kus sbírky | čip sázky zmizí, na jeho místo se plácne nálepka „Nové stříbrné razítko! · Paříž 2/2“ s konfetami; razítko na ni dopadne, pohlednice se místo plácnutí otočí s paprsky za sebou (§ Oslavy) | `postcard` (akord C5-E5-G5, 500 ms) současně s `correct` | 35 ms (místo 25 ms) | 480 ms `--spring`, začne po 160 ms |
| Výsledek: správně, ale kus nepřibyl | čip sázky zmizí, nálepka se neukáže; stav kusu je ve větě souhrnu | jen `correct` | 25 ms | jako správně |
| Výsledek: chybně | karta „✗ Vedle“ a věta; zvolená volba zčervená (`--wrong`) a zatřese se, okraj obrazovky jednou zčervená, správná zezelená a dvakrát pulzuje; kroužek trasy ✗; čip série zmizí | `wrong` (196 Hz, 220 ms) | žádná | jako správně |
| Výsledek: čas vypršel | karta „Čas vypršel“ s ikonou `timer` v kroužku `--ink-soft`; zvýrazní se jen správná volba; kroužek trasy ✗; série zmizí | `wrong` | žádná | jako správně |
| Nízký rám po výsledku (K15, výška do 479 px) | zůstane jen zvolená a správná volba vedle sebe (jinak jen správná přes celou šířku), ostatní a místa po 50:50 zmizí bez animace; věta je celá vidět bez posouvání | – | – | okamžitě se změnou výsledku |
| Fokus po výsledku | z klávesnice přejde na „Další“ (obrys je vidět); po tapu myší nebo prstem se fokus přesune bez viditelného obrysu | – | – | okamžitě |
| „Další“ (tap nebo Enter) | stisk tlačítka, pak přelet a příchod další otázky; po 10. otázce přechod na souhrn | žádný | žádná | 90 ms + přelet 400 ms; přechod obrazovky 480 ms ease-in-out |
| Žolík 50:50 | dvě volby se změní na prázdná čárkovaná místa, mřížka se nepřeskládá, jejich čísla nereagují; žolík je použitý | žádný | žádná | průhlednost 200 ms `--ease` |
| Žolík +10 s | doutnák se doplní o 10 s, číslo v čipu přeskočí na nový čas a čip jednou poskočí; žolík je použitý | žádný | žádná | doutnák 300 ms `--ease`, čip 260 ms `--spring` |
| Zvětšení scény | ztmavení s rozostřením, scéna jako velký čtverec bez čipů (STYLE § Okna nad hrou), čas stojí, volby jsou zakryté; fokus na ×; × a Escape vrací do hry, „Úvod“ jako dnes | žádný | žádná | 280 ms `--ease` (průhlednost a měřítko z 0,96), zavření 200 ms |
| Pauza (tlačítko, Escape, P, mezerník, skrytí karty) | ztmavení `--scrim`, uprostřed okno „Pauza“ (448 px): pozice „Těžká hra · otázka 10 z 10“, „Pokračovat“, „Přeskočit otázku“ (od 3. otázky, dokud ve hře nebyla přeskočená; otevře okno pomoci), „Nastavení“, „Úvod“; čas stojí, fokus na „Pokračovat“ | žádný, hudba hraje dál (při skrytí karty mlčí) | žádná | ztmavení 200 ms, okno 280 ms `--ease` (posun 16 px a průhlednost) |
| Zavření okna (Pokračovat, ×, Escape) | okno zmizí, ztmavení odejde, fokus se vrátí na otevírací prvek, čas pokračuje | žádný | žádná | 200 ms `--ease` |

## Stavy

| Stav | Co hráč vidí | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Načítání scény | místo obrazu skeleton v barvách `#DCE6EE`/`--mist` se zaoblením scény; trasa, karta otázky a volby jsou na místě, volby a žolíky neaktivní (viz Stavy tlačítek), čip času ukazuje plný limit („20 s“), čas neběží; čipy na scéně se neukážou. Rozvržení se při načtení nepohne. | žádný | žádná | lesk 1 400 ms lineárně ve smyčce; obraz pak vyjde ze světla 500 ms |
| Chyba načtení scény | jen lišta s trasou; ve čtverci scény bílá karta „Scénu 10. otázky se nepodařilo načíst.“, „Zkusit znovu“ (hlavní, ikona `rotate-ccw`) a „Úvod“. Karta otázky, volby a žolíky jsou skryté, ale drží místo. „Zkusit znovu“ vrací do načítání. Platí i bez připojení. | žádný | žádná | okamžitě |
| Chyba načtení otázek | stejné uspořádání s větou „Otázky se nepodařilo načíst.“ | žádný | žádná | okamžitě |
| Pauza | viz tabulka výše | – | – | – |
| Přeskočit otázku: okno | okno pomoci „Přeskočit otázku“ se zůstatkem a větou „Přeskočíš tuto otázku a zachováš sérii. Správná odpověď se nepřičte.“: hlavní „Přeskočit za (mince) 60“, pod ním „(video) Přeskočit za video“; × a Escape vrací do pauzy. Málo mincí a bez reklam jako u okna pomoci (§ Odměny). | žádný | žádná | okno 280 ms `--ease` |
| Čekání na spot | okno se zavře, hra zůstane pod ztmavením, uprostřed skleněný čip s točícím se kroužkem a „Načítám video…“; vstup je zablokovaný až do výsledku SDK. Zvuk se ztlumí, až spot opravdu začne. | ztlumení při začátku spotu | žádná | kroužek 1 000 ms lineárně ve smyčce |
| Spot doběhl (přeskočení) | otázka se uzavře jako přeskočená: karta „Přeskočeno“ s ikonou `clapperboard` v kroužku `--ink-soft`, věta, zvýrazněná správná volba, série beze změny, kroužek trasy bílý s čárkovaným okrajem; „Další“ | zvuk se obnoví, bez podnětu | žádná | jako výsledek |
| Reklama nedostupná (chyba, cooldown, adblock, nedokončený spot) | okno „Video není k dispozici“: „Video se teď nepodařilo pustit. Nic ti neubylo, čas stojí.“ a jediné tlačítko „Zpět“, které vrací do okna, odkud video vzešlo (pomoc, přeskočení, souhrn, denní odměna); tam zůstává možnost za mince. Žádná odměna, žádná hláška o adblocku. | zvuk se obnoví | žádná | okno 280 ms `--ease` |
| Hra pokračuje v jiné kartě | okno „Hra pozastavena“, věta „Hra pokračuje v jiné kartě.“ a „Úvod“ | žádný | žádná | okno 280 ms |
| Uložená hra po obnovení stránky | obrazovka v uloženém stavu pod oknem pauzy, čas stojí | žádný | žádná | bez animace příchodu |
| `prefers-reduced-motion` a „Bez animací“ | nic se nehýbe: stisk se projeví okamžitě (posun o hranu bez přechodu), karta, nálepka, kroužek trasy, hvězdy a okna jsou rovnou v konečném stavu do 100 ms, oslavy (§ Oslavy) se nehrají: čip mincí ukáže nový počet hned, značka trasy stojí rovnou na další zastávce, poslední sekundy nepulzují, přelet se přeskočí, skeleton nemá lesk, točící se kroužek je nahrazen statickou ikonou `timer` a textem | zvuky beze změny | beze změny | do 100 ms |

## Oslavy

Herní šťáva převzatá z návrhu kola 2 (`pt-design/kolo2/README.md`, tabulka „Načasování momentů“) v barvách a tokenech současného vzhledu, bez nových písem, 3D obrázků a motivu Soumrak. Časy jsou tokeny `--duration-*`, `--delay-*` a `--ease-*` v `src/styles/tokens.css` (§ Celebrations); zpoždění se počítá od odpovědi. Kód: `src/game/render/celebration.ts` (vrstva nad hrou) a pravidla „Celebrations“ v `play.css` a `summary.css`.

Pravidla: žádné třesení obrazovky (třese se jen zvolená dlaždice), nejvýš jeden záblesk za sekundu, vrstva oslav nebere vstup (`pointer-events: none`, `aria-hidden`), „Další“ funguje hned. Postup se ukládá při odpovědi jako dosud, animace na nic nečekají; jen čip mincí ukazuje nový počet až po doletu mincí (čtečka dostane konečný počet hned). Oslava hraje jen po odpovědi na této obrazovce, ne po obnovení stránky ani po přepnutí jazyka. Nic z oslav není v DOM před odpovědí. `prefers-reduced-motion` a „Bez animací“: nic z tabulky se nehraje, stavy jsou hned konečné.

| Moment | Prvek | Začátek | Délka | Křivka |
|---|---|---|---|---|
| Správně | dlaždice se stiskne a překmitne 0,94 → 1,05 → 1 při zezelenání | 0 ms | 420 ms | `--ease-out` |
| | značka ✓ na dlaždici naskočí (kde ji rozvržení ukazuje) | 140 ms | 420 ms | `--ease`, překmit 1,35 |
| | stuha „Správně!“ (`--correct`, bílé písmo) dopadne doprostřed scény, drží a odletí | 80 ms | 1 500 ms | ease-out |
| | 26 konfet z dlaždice (`--accent`, `--correct`, `--tile`, `--flame`, `--sheet`), pevný vějíř bez náhody | 120 ms | 1 700 ms | `--ease-confetti` |
| | 2 mince letí obloukem z dlaždice do čipu mincí na scéně (vlevo nahoře, sklo jako čip série), čip pak naskočí a ukáže nový počet | 320 ms, odstup 90 ms | 760 ms, čip 360 ms | `--ease-coin-flight` |
| | kroužek trasy s ✓ naskočí | 380 ms | 460 ms | `--ease`, překmit 1,5 |
| | značka trasy (letadlo nebo kupovaná značka) přeskočí obloukem na další zastávku a zůstane tam do „Další“ | 640 ms | 620 ms | `--ease-marker-hop` |
| Nové razítko | nálepka se plácne jako dosud, razítko na ní dopadne | 160 + 240 ms | 380 ms | `--ease-stamp-drop` |
| Nová pohlednice | nálepka se otočí jako karta, za ní se rozzáří a otočí paprsky (`--accent-halo`) a zhasnou | 120 ms | 760 ms, paprsky 2 400 ms | `--ease`, paprsky lineárně |
| Chyba (i čas vypršel) | zvolená dlaždice se zatřese ±9 px (jen u chyby) | 80 ms | 420 ms | lineárně |
| | okraj obrazovky jednou zčervená (`--miss-glow`) | 60 ms | 700 ms | lineárně |
| | správná dlaždice dvakrát pulzuje na 1,04 | 400 ms | 900 ms (2 × 450 ms, podle tabulky návrhu; prototyp měl 2 × 900 ms) | `--ease-out` |
| | kroužek trasy ✗ naskočí, značka přeskočí | jako Správně | | |
| Posledních 5 s | od čipu času odejde červený prstenec (`--wrong`) a číslo pulzuje na 1,16, při každé změně sekundy znovu | každou s | 1 000 ms | `--ease-out` |
| Souhrn | za každou získanou hvězdou paprsky ve chvíli jejího skoku; mince v kartě naskočí s paprsky, když začnou běžet čísla; pohlednice v „Nové do sbírky“ se otočí s paprsky | se skokem hvězd / s během čísel / 120 ms po příchodu | paprsky 2 400 ms, mince 360 ms, otočení 760 ms | lineárně / `--ease` |

Zvuky a vibrace zůstávají u odpovědi, kde je hraje hra už dnes: `correct` a 25 ms se stiskem a překmitem dlaždice, `wrong` s chybou, `postcard` a 35 ms s nálepkou (proto razítko dopadá s ní, ne v 900 ms jako v návrhu). Let mincí je tichý: mince za odpovědi se připíšou až na konci hry a `coin` zní jen při připsání nebo utracení činem hráče (§ Zvuky).

Odchylky od návrhu: paprsky trvají 2 400 ms místo 6 000 ms a na konci zhasnou (nic nezůstane v pohybu); scéna se při dopadu razítka nezhoupne (žádný pohyb scény); okraj obrazovky v posledních 5 s nepulzuje (jen prstenec a číslo, jak chce zadání); peněženka celkového zůstatku v kartě otázky z návrhu se nepřidala, čip na scéně ukazuje mince této hry, protože zůstatek se o ně zvýší až po dohrání (jinak by se rozcházel se zůstatkem v oknech pomoci); stuhy, 3D mince, hvězdy a velké okno pohlednice z návrhu nejsou, protože by změnily vzhled.

## Souhrn hry

| Spouštěč | Vizuální odezva | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Příchod souhrnu | obrazovka se prolne, pozadí se změní na rozostřenou mozaiku 10 scén; hudba přejde na `menu` | prolnutí hudby asi 1 s | žádná | 480 ms ease-in-out |
| Hvězdy | získané hvězdy naskočí jedna po druhé ze zmenšení a natočení, za každou se rozzáří a otočí paprsky; prázdná je hned na místě | žádný | žádná | 420 ms `--spring`, odstup 180 ms, začíná po přechodu |
| Nové kusy | nálepky jsou na místě, pootočené o −2° a 1,5° | žádný (akord zazněl u otázky) | žádná | bez animace |
| Prázdný stav: nic nového | místo nálepek skleněný řádek „Tentokrát nic nového do sbírky.“ ve stejné výšce jako nálepky | – | – | – |
| Odemčená úroveň | fakt „Odemčeno: Expert · 18 s“ ve žluté | – | – | bez animace |
| Denní výzva | stejné uspořádání: skóre z 5 bez hvězd, „Série dnů 4“ místo úrovně, 5 měst, hlavní „Hrát · úroveň“ a vedlejší jen „Sbírka“ | – | – | – |
| Tap na akci | stavy tlačítek výše; „Další hra“ vede rovnou do přeletu první otázky | žádný | žádná | 90 ms, přechod 480 ms |

## Odměny

Čísla a místa jsou v [STYLE.md](STYLE.md) § Odměny. Odměněné video vždy: obyčejná možnost za mince na hlavním místě, video jako vedlejší tlačítko s konkrétní odměnou, jedna reklama na jednu odměnu, po videu žádná vložená reklama, bez reklam se tlačítko nezobrazí.

| Spouštěč | Vizuální odezva | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Tap na žolík zdarma | jako dosud (50:50, +10 s), žolík pak dostane čip ceny | žádný | žádná | jako dosud |
| Tap na placený žolík | ztmavení a okno pomoci (snímek `help`); čas stojí, fokus na hlavní tlačítko | žádný | žádná | ztmavení 200 ms, okno 280 ms `--ease` |
| „Použít za 30“ | zůstatek v hlavičce odpočítá 53 → 23, okno se zavře a pomoc se projeví jako u žolíku zdarma; žolík dostane stav „použitý“ do další otázky; čas pokračuje | `coin` | 15 ms | odpočet 400 ms `--ease`, zavření 200 ms po něm |
| Málo mincí (snímek `help-poor`) | hlavní tlačítko je od otevření zakázané „Chybí 12 mincí“; tap nic nedělá (žádné třesení) | žádný | žádná | – |
| „50:50 za video“ (stejně „+10 s za video“, „Přeskočit za video“) | okno se zavře, hra pod ztmavením se stavem „Načítám video…“; po dokončení se pomoc projeví stejně jako po platbě, zůstatek se nemění | ztlumení po dobu spotu, pak `coin` | 15 ms | jako „Čekání na spot“ v § Stavy |
| Video přerušené, nedostupné, cooldown | okno „Video není k dispozici“ (§ Stavy), pak návrat do okna pomoci se stejnou nabídkou za mince | žádný | žádná | 280 ms |
| Bez reklam (snímek `help-noads`, Basic Launch) | v okně jen hlavní tlačítko za mince; v souhrnu chybí „Zdvojit“, v denní odměně „za video“; nikde nezůstává prázdné místo | – | – | – |
| Příchod souhrnu: karta mincí | po hvězdách mince v kartě naskočí s paprsky a naběhne „+71 mincí“ od 0 a „máš 94“, pruh do další odměny se doplní z předchozího zůstatku | žádný | žádná | čísla 600 ms `--ease` po posledním skoku hvězdy, pruh 600 ms `--ease` |
| „Zdvojit +26“ | stav načítání videa; po dokončení číslo naběhne 71 → 97 a zůstatek 94 → 120, tlačítko se vymění za „✓ Zdvojeno“ (`--correct`, poskočí), pruh se doplní na 100 % a text se změní na „je na tebe, do obchodu“ | `coin` | 15 ms | čísla 600 ms `--ease`, poskočení 260 ms `--spring` |
| Zdvojení po obnovení stránky | „✓ Zdvojeno“ bez animace, nabídka se neopakuje | – | – | – |
| Tap na řádek do další odměny | přechod do obchodu s touto položkou vybranou v náhledu | žádný | žádná | přechod obrazovky 480 ms |
| Obchod: tap na dlaždici | dlaždice dostane okraj `--accent`, náhled se hned změní (rám, značka nebo motiv), patička ukáže název a akci podle stavu | `choice` | žádná | náhled 200 ms prolnutím |
| Obchod: „Koupit za 100“ | zůstatek v liště odpočítá 120 → 20, dlaždice poskočí a změní stav na „✓ Používáš“, předchozí vzhled oddílu na „Máš“, patička „Používáš“ (zakázané) | `coin` | 15 ms | odpočet 400 ms, poskočení 260 ms `--spring` |
| Obchod: „Použít“ (vlastněný vzhled) | stav dlaždic se vymění, patička „Používáš“ | `choice` | žádná | 120 ms |
| Obchod: nedostatek mincí | dlaždice ukazuje zámek a cenu, patička zakázané „Chybí 80 mincí“; náhled funguje | žádný | žádná | – |
| Denní odměna: příchod | při prvním zobrazení úvodu v novém dni (od 2. dne hraní) ztmavení a okno; dnešní den má žlutý okraj | žádný | žádná | 280 ms `--ease` |
| „Vyzvednout 20“ (nebo ×, Escape) | dnešní den dostane ✓ (poskočí), zůstatek naběhne 120 → 140, okno se po 600 ms samo zavře na úvod; tlačítko „Obchod“ na úvodu ukáže nový zůstatek | `coin` | 15 ms | ✓ 260 ms `--spring`, čísla 600 ms, zavření 200 ms |
| „40 mincí za video“ | načítání videa; po dokončení jako „Vyzvednout“, jen +40; po přerušení návrat do okna se stejnou nabídkou | ztlumení, pak `coin` | 15 ms | jako výše |
| `prefers-reduced-motion` a „Bez animací“ | čísla mincí a pruh jsou rovnou v konečném stavu, okna bez posunu | beze změny | beze změny | do 100 ms |

## Obrazovky mimo hru

Vzhled v [STYLE.md](STYLE.md) § Obrazovky mimo hru, předloha [variants/b/screens.html](variants/b/screens.html). Obrazovky mimo hru jsou tiché (jen hudba `menu`, beze změny); zvuk `coin` zní jen v obchodě a denní odměně, `choice` jen v obchodě.

| Spouštěč | Vizuální odezva | Zvuk | Vibrace | Délka a křivka |
|---|---|---|---|---|
| Úvod: příchod | ilustrace beze změny (prolínání a pomalá kamera, `--duration-title-shot`, `--duration-title-fade`), panel se prolne; fokus jako dnes | hudba `menu` | žádná | 480 ms ease-in-out |
| Přechod mezi obrazovkami (úvod ↔ úrovně, mapa, sbírka, denní výzva) | prolnutí; lišta, pozadí ani karty se nehýbou a nemění velikost; fokus na místo z `showWindow` (např. „Hrát“ Lehké, ×) | žádný | žádná | 480 ms ease-in-out |
| Otevření okna (nastavení, potvrzení, detail města, pohlednice, otázka, Hra pozastavena) | ztmavení, list vyjede o 16 px a prolne se; fokus na první prvek podle dnešního kódu | žádný | žádná | ztmavení 200 ms, list 280 ms `--ease` |
| Druhé okno nad oknem (otázka z detailu města) | slabší ztmavení `rgba(18,50,77,.3)` nad spodním oknem, horní okno jako výše | žádný | žádná | jako výše |
| Zavření okna (×, Escape, akce) | list a ztmavení zmizí, fokus se vrátí na otevírací prvek | žádný | žádná | 200 ms `--ease` |
| Úrovně: „Hrát“ bez rozehrané hry | stisk, přechod rovnou do hry (přelet první otázky) | žádný | žádná | 90 ms + 480 ms |
| Úrovně: „Hrát“ s rozehranou hrou | stisk, okno „Nová hra“ s fokusem na „Ponechat rozehranou hru“ | žádný | žádná | 90 ms + 280 ms |
| Mapa: tap na skupinu | výřez se změní, body se prolnou na nové pozice, objeví se jména a „Oddálit“ | žádný | žádná | body 200 ms `--ease`; výřez okamžitě |
| Mapa: „Oddálit“ | stisk skla (jako ×), celý výřez, jména a „Oddálit“ zmizí, body se prolnou, fokus na skupinu, ze které hráč přišel | žádný | žádná | 90 ms + body 200 ms |
| Načítací obrazovka (`#boot`) | ilustrace a panel jsou vidět hned (bez prolnutí); letadlo jede po čárkované lince zleva doprava a znovu, dokud aplikace nenaběhne; pak se celá obrazovka prolne do úvodu. Bez animací: letadlo stojí uprostřed linky. | žádný | žádná | letadlo 1 400 ms lineárně ve smyčce; prolnutí 480 ms ease-in-out |
| Načítací obrazovka: chyba | linka a „Loading…“ zmizí, věta a „Try again“ se ukážou na stejném místě, fokus na „Try again“ | žádný | žádná | okamžitě |
| Načítací obrazovka: „Try again“ | stisk jako žluté tlačítko, stránka se načte znovu | žádný | žádná | 90 ms |
| Mapa: tap na město nebo řádek seznamu | stisk (řádek `--mist`), okno detailu města | žádný | žádná | 90 ms + 280 ms |
| Detail města: tap na odehranou dlaždici | stisk o hranu, okno otázky nad detailem se stavem načítání | žádný | žádná | 90 ms + 280 ms |
| Sbírka: tap na kartu | stisk o hranu, okno pohlednice | žádný | žádná | 90 ms + 280 ms |
| Denní výzva: „Start“ / „Pokračovat“ | stisk, přechod do hry | žádný | žádná | 90 ms + 480 ms |
| Nastavení: přepínač | jezdec přeskočí, dráha změní výplň; změna platí hned (zvuk ztichne, „Bez animací“ hned vypne pohyb) | žádný | při zapnutí vibrací jedna 15 ms | 160 ms `--ease` |
| Nastavení: jazyk | vybraný segment zbělá a dostane ✓, celé okno se přepíše do jazyka, fokus zůstane na segmentu | žádný | žádná | 120 ms `--ease` |
| Posun těla s dalším obsahem | maska dole a kroužek `chevron-down` jsou vidět, dokud obsah pokračuje; na konci zmizí | žádný | žádná | kroužek 150 ms průhlednost |
| Oznámení o úložišti: × | karta zmizí, obsah pod ní vyjede nahoru (posun rozvržení jako dnes), fokus na první prvek obrazovky | žádný | žádná | okamžitě |

| Stav | Co hráč vidí |
|---|---|
| Úrovně: zamčená úroveň | karta `--mist`, šedý obrázek se zámkem, čárkovaný rámeček s podmínkou místo tlačítka |
| Úrovně: úroveň nehraná | „zatím nehráno“ v `--ink-soft` místo nejlepší hry a hvězd |
| Mapa: nový hráč | výřez přiblížený na skupinu západ se jmény a „Oddálit“, věta `map.empty` jako první řádek legendy, všechna města „0“ s prázdnými tečkami, seznam „0/10“ |
| Detail města: bez pohlednice | čárkované místo s `mail` a „Pohlednice zatím chybí“ |
| Otázka z mapy: načítání | skeleton scény (lesk 1 400 ms, jako ve hře) a „Načítám otázku…“ |
| Otázka z mapy: chyba nebo offline | věta „Otázku se nepodařilo načíst.“ a `--mist` „Zkusit znovu“ (`rotate-ccw`); po tapu znovu načítání |
| Sbírka: karta bez pohlednice | čárkované místo s `mail`, nezískané známky `#DCE6EE` |
| Sbírka: razítko bez pohlednice | štítek „čeká na pohlednici“, v okně věta `collection.awaitingPostcard` v `--ink-soft` |
| Denní výzva: dostupná / rozehraná / hotová / nenabízí se | zastávky s pořadím, úrovní a časem / totéž, „rozehráno“ a „Pokračovat 3/5“ / zastávky ✓ ✗ s městy, skóre a další hra / jen lístek, nadpis a věta |
| Denní výzva: výsledek bez měst (starý formát) | jen věta, fakta a akce; trasa se nezobrazí |
| `prefers-reduced-motion` a „Bez animací“ | úvod ukáže jednu ilustraci bez kamery; přechody, okna a přepínače jsou rovnou v konečném stavu do 100 ms |

## Zvuky

| Podnět | Kdy | Syntéza (beze změny) | Viditelný ekvivalent |
|---|---|---|---|
| `choice` | volba | trojúhelník 660 Hz, 30 ms, zisk 0,25 | stisk tlačítka |
| `correct` | správná odpověď | sinus C5 90 ms, pak G5 140 ms, zisk 0,3 | zelená volba, ✓ na kartě a trase |
| `wrong` | chybná odpověď, timeout | trojúhelník 196 Hz, 220 ms, zisk 0,3 | červená volba nebo „Čas vypršel“, ✗ na trase |
| `postcard` | nový kus sbírky | akord C5-E5-G5, 500 ms, 3 × 0,18 | nálepka na scéně |
| `coin` (nový) | mince připsané nebo utracené činem hráče: platba za pomoc, pomoc po videu, zdvojení, denní odměna, nákup | trojúhelník E6 50 ms, pak A6 90 ms, zisk 0,2 | odpočet nebo náběh zůstatku |

Hlasitost 60 %, hudba 25 %. Přechody, okna, hvězdy, trasa, čas a náběh mincí na konci hry jsou bez zvuku. Reklama ztlumí zvuk i hudbu po dobu spotu.
