# Specifikace oblasti logic

Čistá deterministická pravidla hry Postcard Trail v novém formátu podle obtížnosti (varianta A). Zdroj pravidel je [BRIEF.md](../../game/BRIEF.md) (§3, §5, §6, §7, §12) a [NAVRH-MIX.md](../../game/NAVRH-MIX.md), rozhraní mezi oblastmi [API.md](../../plan/API.md), rozhodnutí [LOG.md](../../decisions/LOG.md). Uložení (`src/game/storage/`) popisuje [storage/spec.md](../storage/spec.md).

## Obecné zásady

- `src/game/logic/` nepoužívá DOM, `Date.now()`, `new Date()` bez argumentu, `Math.random()` ani úložiště. Čas dostává v ms, náhodu jako funkci `() => number` s hodnotou v `[0, 1)`, ID hry a pokusu o reklamu jako řetězce.
- Všechny stavy jsou neměnné hodnoty serializovatelné do JSON. Funkce vrací nový stav a vstup nemění.
- ID (hry, pokusu o reklamu, města, zastávky, volby) jsou neprázdné řetězce. Logika prázdné ID odmítne výjimkou `Error` (chyba volajícího). Validace uložené hry (storage U3) proto přijme každý stav, který vytvoří `startLevelGame` nebo `startDailyGame` nad zastávkami splňujícími kontrakt `Route` (4 různé volby se správnou volbou mezi nimi) a který z něj vznikne přes `reduceRun`.
- Datum UTC je vždy řetězec `YYYY-MM-DD`.
- Čísla otázek pro hráče a měření jsou 1-based. Indexy v polích jsou 0-based a v názvech mají slovo `index`.
- Moduly verze s trasami (`progress.ts`, trasy v `run.ts` a `daily.ts`, `schema.ts`, `gameStorage.ts`) jsou smazané (WP4). Co z nich potřebuje migrace uložení, je v `migration.ts` (typy `Progress`, `DailyResults`) a `src/game/storage/routeSave.ts`.

Tato specifikace popisuje chování. Přesné podpisy veřejných funkcí a typů jsou v sekci [Rozhraní](#rozhraní) a vývojář je drží ve shodě s kódem ve stejném commitu.

## 1. Pořadí voleb (`src/game/logic/choiceOrder.ts`)

### Požadavky

- **CO1** Hra úrovně při startu zamíchá pořadí voleb každé otázky rovnoměrným Fisherovým–Yatesovým postupem s předanou náhodou a uloží ho jako pole ID voleb.
- **CO2** Permutace číslo `k` (0–23) je `k`-tá permutace zdrojových indexů `[0, 1, 2, 3]` v lexikografickém pořadí. Permutace 0 je `[0, 1, 2, 3]`, permutace 23 je `[3, 2, 1, 0]`.
- **CO3** Zastávky s pevným pořadím (konstanta s ID `B09`, BRIEF §3, rozhodnutí v LOG.md) mají vždy zdrojové pořadí `Stop.choices` ve hře úrovně i v denní výzvě a nespotřebují žádné volání náhody.

### Scénáře

- Při dvou různých řízených zdrojích náhody dostane alespoň jedna otázka hry různé pořadí. Každé pořadí obsahuje právě čtyři ID voleb zastávky.
- Zdroj náhody vracející stále 0 a stále `0.999…` dává pořadí podle Fisherova–Yatese (test na přesné pořadí).
- B09 má pořadí `M1, M2, M3, M4` (ID voleb ve zdrojovém pořadí) při libovolné náhodě i libovolném datu denní výzvy.

## 2. Reducer hry (`src/game/logic/run.ts`)

### Stav

Reducer hraje `PlayState`: příznak nečasovaného režimu zvolený při startu, seznam otázek (ID zastávky, časový limit, zobrazené pořadí ID voleb, ID správné volby), index aktuální otázky, číslo kola akcí, fázi, zbývající čas v ms, pauzu, skryté volby po 50:50, použité žolíky, žolíky použité na aktuální otázce, mince zaplacené za pomoc ve hře, právě probíhající pokus o reklamu (přeskočení nebo pomoc), výsledky (ID zastávky, výsledek `correct | wrong | timeout | skipped`, zvolené ID volby), počet správných, aktuální a nejlepší sérii. Hra úrovně a denní výzva (`GameState`, §6) ho rozšiřují o ID hry, druh, úroveň, čas startu, stav sbírky při startu a údaje otázek (město, úroveň, číslo kola úrovně, příznak skrytí města). Reducer je generický a ostatní pole stavu zachová.

Fáze: `loading` (scéna se načítá, čas neběží; zbývající čas je limit zastávky), `question` (čas běží, pokud není pauza), `feedback` (výsledek, čas stojí), `summary` (hra dokončena). Pauza je příznak nad fází.

### Požadavky

- **R1 Časy.** Každá otázka nese svůj `timeLimitMs`; hra ho určí podle úrovně (G1, DC2): Lehká 25 000 ms, Těžká 20 000 ms, Expert 18 000 ms.
- **R2 Start odpočtu.** Odpočet začne až akcí „scéna připravena“ ve fázi `loading`. Do té doby žádná akce čas nemění.
- **R3 Uplynulý čas.** Akce v běžící otázce (`question`, bez pauzy) nesou `elapsedMs` od poslední započtené akce. `elapsedMs` je konečné nezáporné číslo naměřené monotónními hodinami app (`performance.now()`); jiná hodnota (záporná, `NaN`, `Infinity`) je chyba volajícího a logika ji nevaliduje. Reducer nejdřív odečte `elapsedMs`. Je-li `elapsedMs >= remainingMs`, otázka skončí timeoutem a vlastní akce se zahodí. Volba nebo žolík přesně na nule tedy prohrají. Odečtení platí i tehdy, když se vlastní akce potom nepoužije (skrytá nebo neznámá volba, už použitý žolík), takže app po každé takové akci měří čas od ní.
- **R4 Kola.** Každá zastávka má vlastní číslo kola, první zastávka má kolo 1 a každé „Další“ ho zvýší o 1. Akce nesou číslo kola. Akce s jiným číslem kola než aktuálním se ignorují (stav se vrátí beze změny, stejná reference).
- **R5 První akce platí.** Volba ve fázi `question` uzamkne otázku a přejde do `feedback`. Další volba, žolík nebo opakované „Další“ ve stejném kole stav nezmění.
- **R6 Skóre a série.** Správná volba: +1 správná, série +1, nejlepší série je maximum. Chybná volba a timeout: série 0. Přeskočení za video: počet správných i série beze změny.
- **R7 50:50.** Skryje dvě nesprávné volby; zůstane správná a první nesprávná v zobrazeném pořadí. Skrytou volbu nelze zvolit. První použití ve hře je zdarma a jen ve fázi `question` bez pauzy. Další použití stojí 30 mincí (R19) nebo video (R20); každé nejvýš 1× na otázku.
- **R8 +10 s.** Přičte 10 000 ms, jen v časovaném režimu (v nečasovaném je nedostupný a akce se ignoruje). První použití ve hře je zdarma a jen ve fázi `question` bez pauzy. Další použití stojí 20 mincí (R19) nebo video (R20); každé nejvýš 1× na otázku.
- **R9 Kombinace.** Na jedné otázce lze použít 50:50 i +10 s a pak správně odpovědět.
- **R10 Nečasovaný režim.** Volba se přebírá jen při startu nové hry. Odpočet neběží, timeout nenastane, `elapsedMs` se ignoruje.
- **R11 Pauza.** Pauza zmrazí čas (`elapsedMs` pauzovací akce se započte podle R3). Pokračování po pauze čas nemění. Pauza je možná i ve fázi `loading` a `feedback` a čas tam neovlivní. Pauza přesně na nule skončí timeoutem podle R3 a hra zůstane v pauze i ve fázi `feedback`, takže „Další“ čeká na pokračování. Pokračování zruší probíhající pokus o reklamu (R13).
- **R12 Přeskočit – dostupnost.** Jen v pauze ve fázi `question`, jednou za hru (za mince i za video), od 3. otázky hry (index ≥ 2): ve hře úrovně od 3. z 10, v denní výzvě 3. až 5. z 5 (LOG 30. 11. 2026, schválení plánu stavby). Žolík nemá bezplatné použití. Zda portál reklamy nabízí, rozhoduje app podle adaptéru; logika žolík jen povolí nebo zakáže podle stavu.
- **R13 Přeskočit za video – pokus.** Žádost o reklamu s prázdným ID pokusu (přeskočení i pomoc, R20) vyhodí `Error` (chyba volajícího) vždy, i ve fázi `summary` a se starým číslem kola. Žádost o reklamu uloží ID pokusu, jen když je žolík dostupný podle R12 a žádný pokus (přeskočení ani pomoci) neprobíhá. Výsledek reklamy se přijme jen s ID právě probíhajícího pokusu a jen jednou. `completed` uzavře otázku jako `skipped`, označí žolík jako použitý, zruší pauzu a přejde do `feedback`. `cancelled` a `unavailable` pokus zruší, otázka zůstane v pauze se stejným časem a žolík zůstane k dispozici. Výsledek s jiným ID, opakovaný výsledek nebo výsledek bez probíhajícího pokusu se ignoruje. Bez potvrzeného `completed` přeskočení nevznikne. Pokračování z pauzy pokus zruší, takže pozdní výsledek běžící otázku nepřeskočí.
- **R14 Další.** „Další“ je jediná akce, která ve fázi `feedback` posouvá hru, a v pauze se ignoruje. Po zastávce, která není poslední, přejde na další zastávku do `loading` s novým číslem kola. Po poslední přejde do `summary`.
- **R15 Dokončení.** Hra je dokončen ve fázi `summary` i s nulou správných.
- **R16 Obnova.** Obnova uložené hry vrátí stejnou fázi, zastávku, žolíky, žolíky použité na otázce, zaplacené mince, výsledky, čas a pořadí voleb, vždy s pauzou (kromě dokončené hry ve fázi `summary`). Probíhající pokus o reklamu (přeskočení i pomoci) se zruší (přerušená reklama je nedokončená) a žolík zůstane. Zaplacená pomoc zůstane zaplacená: obnova ji nevrátí, nestrhne znovu a pomoc na téže otázce znovu neodemkne.
- **R17 Nová hra.** Každá nová hra („Další hra“, „Hrát“) je nový stav s novým ID hry, novými otázkami a permutacemi a bez žolíků, výsledků a série předchozí hry.
- **R18 Jazyk.** Stav neobsahuje texty ani jazyk. Změna jazyka pořadí voleb nemění.
- **R19 Platba mincemi.** Akce `useFiftyFifty` a `useExtraTime` s `payment: { method: 'coins', balance }` a akce `skipWithCoins { balance }` použijí pomoc, jen když zůstatek (od volajícího, logika úložiště nečte) pokryje cenu (`helpPrices`: 30, 20, 60). Cena se přičte k `coinsSpent` stejnou změnou stavu, která pomoc použije, takže jeden zápis hry nese obojí. Placená pomoc smí i v pauze ve fázi `question`, protože okno pomoci drží čas (čas se nepočítá, hra zůstane v pauze); u přeskočení pauza platí podle R12 a otázka se po něm uzavře. Při nedostatku mincí, už použité pomoci na otázce nebo nedostupné pomoci se stav nemění (po započtení času podle R3). Platba za pomoc, která je ještě zdarma, nic nestrhne. `helpOffer(run, help, balance)` vrátí `unavailable`, `free`, nebo `paid` s cenou a chybějícími mincemi (`max(0, cena − zůstatek)`), podle kterých UI okno pomoci ukáže.
- **R20 Platba videem.** `requestHelp { help, attemptId }` (jen 50:50 a +10 s, v pauze ve fázi `question`, jen pro placenou pomoc, bez jiného pokusu) uloží pokus; `adResult` s `completed` a ID pokusu pomoc použije bez mincí a hra zůstane v pauze, `cancelled`, `unavailable` a cizí nebo opakované ID pokus zruší nebo ignorují jako u přeskočení (R13). Pokračování z pauzy pokus zruší.
- **R21 Bez nákupu výsledku.** Žádná platba nepřidá správnou odpověď, hvězdu, kus sbírky ani odemčení: pomoc jen usnadní odpověď, přeskočená otázka je `skipped` a nic nedá.

### Scénáře (tabulka BRIEF §3)

- Volba s `elapsedMs` rovným zbývajícímu času → timeout, série 0. Volba s `elapsedMs` o 1 ms menším → přijatá volba.
- Totéž pro 50:50 a +10 s na hranici: žolík se nepoužije a otázka skončí timeoutem.
- Dvě volby za sebou ve stejném kole → platí první. „Další“ se starým číslem kola po přechodu na další zastávku → ignorováno.
- Série: správně, správně, chybně, správně → série 1, nejlepší 2. Timeout vynuluje sérii.
- Přeskočení za video se sérií 3 → série 3, správných beze změny, výsledek `skipped`.
- Výsledek reklamy s cizím ID, opakovaný `completed`, `completed` po `cancelled` stejného pokusu → nic dalšího se nestane.
- Reklama na 2. otázce hry úrovně nebo denní výzvy → zakázáno. Na 3. až 5. otázce denní výzvy (přes `startDailyGame`) → povoleno, na 1. a 2. zakázáno.
- Stejné zastávky se dvěma sadami popisků (jiné texty `en` i `cs`) a stejná řízená náhoda, u denní výzvy stejné datum → shodné pořadí voleb; serializovaný stav neobsahuje žádný text ani jazyk (R18).
- Prázdné ID hry, města, zastávky nebo volby při startu a žádost o reklamu s prázdným ID pokusu (i se starým číslem kola a ve fázi `summary`) → `Error`.
- Nečasovaný režim: libovolně velké `elapsedMs` nevede k timeoutu, +10 s nejde použít.
- Pokus o reklamu, pak pokračování z pauzy a pozdní `completed` → ignorováno, otázka běží dál.
- Pauza s `elapsedMs` rovným zbývajícímu času → timeout, fáze `feedback` v pauze, „Další“ ignorováno do pokračování.
- Pauza, obnova ze serializovaného JSON a pokračování → stejný zbývající čas a pořadí voleb.
- Deset timeoutů hry úrovně → `summary`, 0 správných.
- Pomoc a platby (`helpPayments.test.ts`): první 50:50 a +10 s zdarma, další za 30 a 20 mincí jen s dostatečným zůstatkem (o minci méně nic), každá 1× na otázku; placená pomoc v pauze bez odečtu času; platba za pomoc zdarma nic nestrhne; +10 s v nečasované hře nejde; video pro pomoc: pokus jen v pauze otázky (ne při načítání scény ani ve zpětné vazbě), `completed` použije pomoc bez mincí, `cancelled`, cizí a opakované ID nic, pokračování z pauzy a obnova pokus zruší; přeskočení za 60 od 3. otázky v pauze, 1× za hru, zachová sérii a nic nepřičte; po obnově zaplacená pomoc zůstane zaplacená.

## 3. Datum, verze katalogu a série dnů (`src/game/logic/daily.ts`)

Sdílené pomůcky denní výzvy (§4, `dailyChallenge.ts`) a uložení.

- **D1 Verze katalogu.** Pro dané datum UTC se vybere poslední verze s `effectiveUtcDate <= datum`. Před první verzí se denní výzva nenabízí (`null`).
- **D2 FNV-1a.** 32bit nad UTF-8 bajty, offset basis `2166136261`, prime `16777619`, výsledek bez znaménka.
- **D7 Série dnů.** Počet po sobě jdoucích dnů s výsledkem končících dnes nebo včera (podle předaného dnešního data), jinak 0. Nezávisí na pořadí, v jakém se výsledky uložily, a počítá výsledky x/3 z verze s trasami i x/5 (`hasDailyResult` a `dailyStreak` přijímají obojí).
- **D10 Datum z času.** `utcDateOf` převede čas v ms od epochy na datum UTC (pomocí `Date` s předaným časem, bez čtení hodin). Výsledek nezávisí na místním časovém pásmu.

Scénáře: série přes hranici měsíce, roku a přestupného dne; výsledky dnes, včera, předevčírem → 3, včera a předevčírem → 2, před třemi dny → 0, obrácené pořadí uložení → stejná série; `23:59:59.999` a `00:00:00.000` UTC následujícího dne jsou dva dny; den před `effectiveUtcDate` nemá verzi (`daily.test.ts`).

Uložení (dřív §5) popisuje [storage/spec.md](../storage/spec.md) (U1–U11).

## 4. Hra podle obtížnosti (varianta A)

Pravidla jsou v [NAVRH-MIX.md](../../game/NAVRH-MIX.md) (oddíly „Co platí ve všech variantách“, „Varianta A“, „Uložený postup dnešních hráčů“, akceptační kritéria 1–9), plán v [PLAN.md](../../plan/PLAN.md) (K1–K7, K16). Přesné typy a podpisy jsou v sekci [Rozhraní](#rozhraní).

### Kola úrovní (`levelRounds.ts`)

- **L1 Stav kola.** Každá úroveň má kolo: číslo (od 1), města kola (pevná od začátku kola), ID otázek odehraných v kole a ID otázek „předem odehraných v dalším kole“. Pole jsou seřazená a bez duplicit. První kolo (`firstLevelRound`) obsahuje všechna města katalogu.
- **L2 Výběr hry.** `dealLevelGame` vybere 10 různých měst kola, kterým zbývá aspoň jedna neodehraná otázka úrovně. Přednost mají města s nejvíc zbývajícími otázkami, remízy rozhodne předaná náhoda (zamíchání a stabilní řazení). Z každého města vylosuje jednu zbývající otázku. Pořadí otázek ve hře vylosuje náhoda.
- **L3 Konec kola.** Má-li zbývající otázku méně než 10 měst kola, hra vezme z každého z nich jednu a zbytek doplní z dalšího kola (všechna města dnešního katalogu kromě měst už ve hře, otázky mimo „předem odehrané“, opět nejplnější napřed). Každá otázka nese číslo kola, ze kterého je. Otázky běžícího kola jsou ve hře před doplněnými (každá skupina v pořadí z náhody), aby opakovaně zahazovaná hra nemohla vyčerpat další kolo. Rozhodnutí vývojáře, viz zpráva WP2.
- **L4 Pojistka.** Kdyby ani další kolo nemělo dost měst (jen po mnohokrát zahozených hrách na přelomu kola; simulace s 90 % zahozených her ji nevyvolala), hra doplní otázky volných měst znovu, s číslem dalšího kola. Hra tak má vždy 10 různých měst; otázka se pak v kole může ukázat podruhé, započítá se jednou.
- **L5 Navázání.** První město hry se liší od `lastPlayedCityId` (město poslední odehrané otázky v jakékoli hře včetně denní výzvy). Když vylosované pořadí začíná tímto městem, první dvě otázky se prohodí (i když tím na přelomu kola s jedinou otázkou běžícího kola půjde doplněná otázka první).
- **L6 Započtení.** Otázka se započte, když hráč uvidí její výsledek (správně, špatně, vypršení, přeskočení): `countLevelQuestion` ji přidá do kola, ze kterého byla vzatá (běžící kolo → odehrané, další kolo → předem odehrané); otázka staršího kola se ignoruje. Opakované započtení nic nezmění. Zahozená hra se nezapisuje, takže její nezobrazené otázky zůstanou v kole, ze kterého byly vzaté.
- **L7 Přechod.** Když jsou odehrané všechny otázky měst kola, začne další kolo: číslo + 1, města = dnešní katalog, odehrané = předem odehrané, předem odehrané prázdné.
- **L8 Nové město** se do kola dostane až v dalším kole (města kola jsou pevná). V běžícím kole se jeho otázka může objevit jen jako doplněk z dalšího kola s číslem dalšího kola.
- **L9 Postup kola** `levelRoundProgress`: číslo kola, odehrané a celkový počet otázek měst kola („kolo 1 · 34 z 80“).
- **L10 Sloučení** dvou karet: vyšší číslo kola vyhraje, při shodě sjednocení měst, odehraných a předem odehraných. Komutativní a idempotentní.
- **L11** Katalog s méně než 10 městy je chyba volajícího (`Error`).

### Hra (`game.ts`, reducer z `run.ts`)

- **G1** Hra úrovně má 10 otázek z `LevelDeal` s časem podle úrovně: Lehká 25 000 ms, Těžká 20 000 ms, Expert 18 000 ms. Otázka nese ID zastávky, ID města, úroveň, číslo kola úrovně (u denní výzvy `null`), příznak `hidesCityBeforeAnswer` ze `Stop`, časový limit, zobrazené pořadí voleb a správnou volbu. Hra (úrovně i denní výzva) nese čas startu od app (`startedAtMs`) a stav při startu (`progressAtStart`: kusy sbírky získané před hrou a odemčené úrovně), aby souhrn ukázal, co přidala právě tato hra, i po obnovení stránky.
- **G2** Pořadí voleb se při startu zamíchá předanou náhodou (CO1) a uloží; B09 má zdrojové pořadí (CO3).
- **G3** Hru hraje reducer `reduceRun` (§2, R2–R18): vypršení před akcí na hranici, opakované vstupy, čísla kol a ID pokusu o reklamu, obnova s pauzou, hotová hra ve fázi `summary` akce ignoruje. Přeskočení za video od 3. otázky (index ≥ 2), jednou za hru.
- **G4** Chybějící zastávka mezi předanými `stops` a prázdné ID hry, města, zastávky nebo volby jsou chyba volajícího (`Error`).

### Denní výzva (`dailyChallenge.ts`)

- **DC1 Rozvrh.** Verze katalogu podle D1. D = dny od `effectiveUtcDate` verze, n = počet měst verze, kolo R = floor(D / 2n), den v kole k = D mod 2n. Pořadí měst C je Fisherova–Yatesova permutace `orderedCityIds` (`shuffled`) s generátorem mulberry32 se seedem FNV-1a 32bit textu `effectiveUtcDate:R`. Slot j (0–4) má úroveň Lehká, Lehká, Těžká, Těžká, Expert a město C[(k + floor(j · n / 5)) mod n]; t = floor(k / n), sloty 0–3 hrají q-tou otázku `questionIds[úroveň]` s q = 2 · (j mod 2) + t, slot 4 s q = t. Před první verzí `null`.
- **DC2 Hra.** 5 otázek s časy 25, 25, 20, 20, 18 s, pořadí voleb permutace FNV-1a(`utcDate:cityId:stopId`) mod 24 (D2, CO2, B09 podle CO3). Hra nese datum a `effectiveUtcDate` a své otázky, takže půlnoc ani nová verze katalogu ji nezmění. Přeskočení od 3. otázky (G3).
- **DC3 Výsledek** je `{ correct, questionCount: 5, questions }` k datu startu, kde `questions` jsou výsledky pěti otázek dne v pořadí slotů (`{ cityId, questionId, outcome }`, `outcome` jako ve výsledku reduceru; správně je jen `correct`). Datum s výsledkem si první uložený výsledek ponechá celý, s výsledky otázek i bez nich (i při sloučení dvou karet); výsledky otázek jiné hry téhož dne se k němu nikdy nepřidají. Zápis nedokončené hry nebo hry úrovně je chyba. Staré výsledky jsou `questionCount: 3` bez výsledků otázek; výsledky x/5 uložené před touto změnou (LOG 2. 12. 2026) jsou bez nich také.
- **DC4 Série dnů** `dailyStreak` (§3, D7) počítá dny se starými i novými výsledky.
- **DC5** Denní výzva je dostupná od začátku (bez zámku) a nepřidává hvězdy; správné odpovědi se počítají do sbírky a mapy (PM2).
- **DC6 Přehled odehraného dne** (app) bere města a ✓/✗ z `questions` dnešního výsledku. Výsledek x/5 bez nich (starší záznam) ukáže jen verdikt jistý z otázek „někdy správně“ a jinak město bez značky s poznámkou (LOG 1. 12. 2026), nikdy nepravdivý verdikt.

### Postup hráče (`playerProgress.ts`)

- **PM1 Oddíly.** `PlayerProgress` má oddíly tabulky „Ukládání a dvě karty“: otázky někdy správně, otázky někdy hrané, kola úrovní, hry (`ID hry → { úroveň, správně }`; hvězdy, nejlepší výsledek a počet her se z nich počítají), hvězdy z předchozí verze, odemčené úrovně, pohlednice z předchozí verze, poslední odehrané město a poslední hraná úroveň. Čas posledního města je čas startu jeho hry a pořadí otázky ve hře: nová hra nahrazuje předchozí, takže hry startují v pořadí, v jakém se hrají, a opětovné započtení starší hry nikdy nevypadá novější. Poslední hraná úroveň (úroveň a čas startu hry) určuje „Hrát“ na úvodu (K17). Mapa her nese místo hvězd počet správných, protože z hvězd nejde určit nejlepší výsledek „9/10“; je to nadmnožina údaje z tabulky.
- **PM2 Započtení hry.** `applyGame` započte všechny výsledky, které hra zatím ukázala: hrané, správné (jen `correct`, přeskočení ne), u hry úrovně kolo (L6) a poslední odehrané město (město poslední zobrazené otázky, čas startu hry a číslo otázky). Hra úrovně se stane poslední hranou úrovní už od startu, i bez výsledku; denní výzva ji nemění. Ve fázi `summary` hra úrovně přidá svůj záznam do her a odemkne úrovně (PM4). Denní výzva hvězdy ani záznam hry nepřidá. App ji volá při startu hry, po každém výsledku a v souhrnu s aktivní hrou. Opakované volání se stejnou hrou ani započtení starší hry po novější nic nezmění (idempotence K7, K2).
- **PM3 Hvězdy a skóre.** Hvězdy hry 0–3 správně = 0, 4–6 = 1, 7–8 = 2, 9–10 = 3 (`starsFor`). Celkem = součet hvězd her + hvězdy z předchozí verze. Po úrovních počet dohraných her a nejlepší počet správných (`null` před první hrou).
- **PM4 Odemykání.** Lehká je volná. Těžká se odemkne dohranou Lehkou hrou se ≥ 4 správnými, Expert dohranou Těžkou hrou se ≥ 7. Zahozená hra nic neodemkne. `unlockRule` vrací podmínku zamčené úrovně pro UI (úroveň, správné, hvězdy).
- **PM5 Sloučení** dvou karet po oddílech: množiny sjednocením, kola podle L10, hry sjednocením (stejné ID s jiným skóre: vyšší), hvězdy z předchozí verze maximem, poslední město s pozdějším startem hry, pak vyšším číslem otázky (při shodě větší ID města), poslední úroveň s pozdějším startem hry (při shodě vyšší úroveň). Komutativní a idempotentní.

### Sbírka, sázka, mapa a souhrn (`collection.ts`)

- **C1 Kusy.** Pohlednice (bronz) = 2 různé lehké otázky města někdy správně, nebo město v „pohlednicích z předchozí verze“; stříbro = 2 různé těžké; zlato = obě expertní. Stav „x/2“ je počet správných otázek úrovně, nejvýš 2. Protože se vše počítá z množin, nic se nezíská dvakrát.
- **C2 Karta.** „Čeká na pohlednici“, když má město stříbro nebo zlato bez bronzu. Věta karty se smí ukázat (`sentenceRevealed`), až je `postcard.stopId` v otázkách někdy hraných.
- **C3 Sázka** pro aktuální otázku: kus podle úrovně (Lehká → pohlednice, Těžká → stříbro, Expert → zlato) a stav x/2 s příznakem získání. Neobsahuje ID ani název města. U otázky s `hidesCityBeforeAnswer` je stav `null`, protože i počet by mohl město napovědět.
- **C4 Mapa znalostí.** U každého města počet otázek někdy správně z 10 a dlaždice po úrovních v pořadí `questionIds`: `correct` (někdy správně), `wrong` (hraná, nikdy správně), `unplayed`.
- **C5 Úvod.** Pohlednice x/n, sbírka x/3n, celkové hvězdy, série dnů k předanému dnešku.
- **C6 Nejbližší cíle.** Nezískané kusy se stavem 1/2, nejdřív pohlednice, pak stříbro a zlato, v každém pořadí katalogu, nejvýš 3 (jako mockup).
- **C7 Souhrn hry** (včetně rozpisu mincí `coins`, §5) z postupu po `applyGame` a `game.progressAtStart` (správně při průběžném volání `applyGame` i po obnovení stránky; kusy získané jinou kartou během hry se ukážou jako nové): druh a úroveň, skóre, počet otázek, hvězdy (u denní výzvy `null`), nejlepší série, otázky v pořadí hry s městem a výsledkem, nově získané kusy (pořadí katalogu a kusů), nově odemčená úroveň a nejbližší cíle.

### Migrace (`migration.ts`)

- **M1** `migrateRouteProgress` z validovaného `Progress` verze s trasami: pohlednice → pohlednice z předchozí verze, součet nejlepších hvězd → hvězdy z předchozí verze, aspoň jedno dohrané město → Těžká, město s ≥ 2 ★ → i Expert. Otázky, kola a mapa začínají od nuly.
- **M2** `migrateRouteDailyResults`: každý denní výsledek verze s trasami → `{ correct, questionCount: 3 }`; série zůstává.
- **M3** Zahození rozehrané trasy, oznámení a poškozené oddíly řeší uložení (storage U9, U10).

### Scénáře (testy)

- K1: katalogy 20, 30, 40, 47 měst, všechny úrovně, 0 %, 35 % a 90 % zahozených her po náhodném počtu výsledků → každá hra 10 různých měst, každé dokončené kolo započítá každou otázku úrovně právě jednou, aspoň jedna hra přechází do dalšího kola (`levelRounds.test.ts`). Při 20 městech má kolo Lehké 8 her a Expertu 4.
- K2: po denní výzvě i hře úrovně začíná další hra úrovně jiným městem (`playerProgress.test.ts`, `levelRounds.test.ts`).
- K3: hra na konci kola Expertu se 3 zbývajícími otázkami vezme 3 z kola 1 a 7 z kola 2; po zahození se zobrazené otázky započtou do svých kol a nezobrazené se v další hře vrátí; po dohrání začne kolo 2 s předem odehranými.
- K4: katalog rozšířený z 20 na 30 měst uprostřed kola → otázky nových měst jen s číslem dalšího kola, hry kola mají 10 různých měst, další kolo má 30 měst.
- K5: 20, 30, 40, 47 měst × 3 kola → každý den 5 různých měst ve slotech L, L, T, T, E, každá otázka v kole právě jednou; nová verze začne kolo 0 dne 0; pevné otázky pro vydaný katalog; průchod přes půlnoc; mulberry32 shodný s referenční implementací.
- DC3: zápis dohrané denní výzvy s výsledky otázek po slotech (i vypršení času); sloučení dvou karet ponechá uložený výsledek celý (s výsledky i bez nich); starý záznam x/5 bez výsledků a záznam x/3 z verze s trasami zůstanou beze změny; sloučení sama se sebou je stabilní (`dailyChallenge.test.ts`).
- K6: Lehká 3 vs 4, Těžká 6 vs 7, zahozená hra se 4 správnými nic neodemkne.
- K7, K8: tabulka kusů, přeskočení se nepočítá, opakované použití a sloučení dvou karet nic nepřidá, věta karty u pohlednice ze scény Expertu až po jejím odehrání.
- Souhrn při `applyGame` po každém výsledku přes reducer a s obnovou hry i postupu z JSON uprostřed hry → nové pohlednice a odemčená Těžká; opakované započtení stejné nebo starší hry nezmění poslední město; poslední hraná úroveň od startu hry úrovně, denní výzva ji nemění (K17).

## 5. Odměny: mince, pomoc, vzhledy, denní odměna (`rewards.ts`, `appearances.ts`)

Čísla jsou ze STYLE.md § Odměny (potvrdil Petr 10. 12. 2026, LOG). Logika zůstává čistá: čas (dnešní datum UTC), zůstatek ani úložiště nečte, dostává je od volajícího.

- **RW1 Mince za hru.** `earnedCoins` počítá 2 za správnou odpověď (`correct`, přeskočení, chyba a timeout nic; hra úrovně i denní výzva, i s pomocí), 5 za hvězdu (jen hra úrovně, denní výzva 0), 10 za každý nový kus sbírky a 25 za nově odemčenou úroveň. Souhrn hry (`summarizeGame`, C7) nese rozpis `coins` (`answers`, `stars`, `pieces`, `unlock`, `doubled`, `total`); nové kusy a odemčení se berou vůči `progressAtStart`.
- **RW2 Zdvojení.** `doublingBonus` je část za odpovědi a hvězdy (`answers + stars`), jen když je > 0 a výsledek není zdvojený; `doubled: true` přičte tutéž část podruhé do `total`. Kusy a odemčení se nezdvojují.
- **RW3 Peněženka.** `Wallet` jsou záznamy s pevným klíčem: `earned` (ID hry → mince hry), `helpSpent` (ID hry → útrata za pomoc), `dailyClaims` (datum → den řady, mince, video) a `purchases` (ID vzhledu → zaplacená cena). Zůstatek `walletBalance` se z nich počítá, nikdy se neukládá, a započítá útratu nedokončené uložené hry (`coinsSpent`) nad částkou, která už je v `helpSpent`; nikdy není pod 0. `mergeWallet` je sjednocení podle klíče (u shody větší položka, příznak zdvojení platí), komutativní a idempotentní, takže dvě karty nic nezdvojí.
- **RW4 Ceny pomoci** `helpPrices`: 50:50 30, +10 s 20, přeskočení 60 (R19).
- **RW5 Katalog vzhledů** (`appearanceItems`): tři sloty `marker` (letadlo zdarma, vlak 50, jachta 200, lanovka 400), `frame` (bílý okraj zdarma, mosazná lišta 100, letecká pošta 500) a `cardTheme` (bílá karta zdarma, letenka 150, poledníky 300). Výchozí tři jsou vždy vlastněné, sedm placených stojí 1 700. `buyAppearance` s dostatečným zůstatkem vrátí novou peněženku (cena v `purchases`) a vzhled použitý ve svém slotu; při nedostatku `insufficient` s chybějící částkou; vlastněný vzhled `owned` bez jakékoli změny. Neznámé ID je chyba volajícího (`Error`). `selectAppearance` změní slot jen pro vlastněný vzhled, jinak `null`.
- **RW6 Cíl „do další odměny“** `rewardGoal`: nejlevnější nekoupený vzhled (při shodě první v katalogu), `remainingCoins = max(0, cena − zůstatek)`; `null`, když je koupené všechno.
- **RW7 Denní odměna** `dailyRewardOffer(wallet, firstPlayedUtcDate, today)`: nabídne se, jen když hráč už hrál (`firstPlayedUtcDate` není `null`), `today` je jiný (pozdější) den UTC než první den hraní a dnešek nemá vyzvednutí. Den řady je následující po dni včerejšího vyzvednutí (po 7. začíná 1.), bez včerejšího vyzvednutí 1. Řada 10, 15, 20, 25, 30, 40, 100. Nabídka nese `coins`, `videoCoins` (dvojnásobek místo základu, ne navíc) a `nextDayCoins`. `claimDailyReward` zapíše vyzvednutí pod dnešní datum. Hranice dne je UTC jako u denní výzvy (`previousUtcDate` z `daily.ts`). `earliestPlayedUtcDate` určí první den hraní hráči z verze před mincemi z nejstaršího data výsledku denní výzvy, startu poslední hry nebo startu rozehrané hry; čas startu mimo rozsah `Date` přeskočí (`playedUtcDate` vrátí `null`).

Scénáře (`rewards.test.ts`): příklad STYLE.md (8/10, 2 ★, dvě razítka, Expert) = 71; zdvojení 26; peněženka a sloučení; hranice dne 23:59:59.999 a 00:00:00.000 včetně přechodu roku; vynechaný den; řada po sedmi dnech; katalog 10 položek za 1 700; cíl při shodě cen; koupě a použití.

## Rozhraní

Sekci doplňují vývojáři balíčků přesnými podpisy a typy, jak jsou v kódu. Tady je plánovaná podoba, ze které balíčky vycházejí.

### `src/game/logic/choiceOrder.ts`

```ts
export type RandomSource = () => number // [0, 1)
export function keepsSourceOrder(stopId: string): boolean // jen 'B09'
export function shuffledChoiceIds(stop: Stop, random: RandomSource): string[] // 3 volání náhody, u B09 žádné
export function permutedChoiceIds(stop: Stop, permutationNumber: number): string[] // 0–23 podle CO2
export function shuffled<Entry>(entries: readonly Entry[], random: RandomSource): Entry[] // Fisher–Yates od posledního indexu, nové pole
```

### `src/game/logic/run.ts`

```ts
export type RunPhase = 'loading' | 'question' | 'feedback' | 'summary'
export type StopOutcome = 'correct' | 'wrong' | 'timeout' | 'skipped'
export interface PlayStop { stopId: string; timeLimitMs: number; choiceIds: string[]; correctChoiceId: string } // co potřebuje reducer; choiceIds v zobrazeném pořadí
export interface StopResult { stopId: string; outcome: StopOutcome; chosenChoiceId: string | null }
export interface DailyRunInfo { utcDate: string; catalogEffectiveUtcDate: string }
/** Stav, který hraje reducer; GameState (hra úrovně, denní výzva) ho rozšiřuje. */
export interface PlayState {
  untimed: boolean
  stops: PlayStop[]
  stopIndex: number
  round: number
  phase: RunPhase
  remainingMs: number
  paused: boolean
  hiddenChoiceIds: string[]
  usedLifelines: LifelineKind[] // ze src/platform/types.ts; žolík použitý ve hře aspoň jednou (první 50:50 a +10 s jsou zdarma)
  skipAttemptId: string | null
  questionHelp: QuestionHelp[] // 'fiftyFifty' | 'extraTime' použité na aktuální otázce, další „Další“ je maže
  coinsSpent: number // mince zaplacené za pomoc v této hře
  helpAttempt: HelpAttempt | null // { attemptId, help } čekající video pro 50:50 nebo +10 s
  results: StopResult[]
  correct: number
  streak: number
  bestStreak: number
}
export type RunAction =
  | { type: 'sceneReady'; round: number }
  | { type: 'tick'; round: number; elapsedMs: number }
  | { type: 'choose'; round: number; choiceId: string; elapsedMs: number }
  | { type: 'useFiftyFifty'; round: number; elapsedMs: number; payment?: CoinPayment } // bez payment jen zdarma (R7)
  | { type: 'useExtraTime'; round: number; elapsedMs: number; payment?: CoinPayment } // bez payment jen zdarma (R8)
  | { type: 'pause'; round: number; elapsedMs: number }
  | { type: 'resume'; round: number }
  | { type: 'requestSkip'; round: number; attemptId: string } // attemptId neprázdný, jinak Error
  | { type: 'skipWithCoins'; round: number; balance: number } // R19, 60 mincí
  | { type: 'requestHelp'; round: number; help: QuestionHelp; attemptId: string } // R20, attemptId neprázdný, jinak Error
  | { type: 'adResult'; result: RewardedAdResult }
  | { type: 'next'; round: number }
// elapsedMs: konečné nezáporné číslo z monotónních hodin app; jiná hodnota je chyba volajícího (R3)
export function initialPlayState<Stop extends PlayStop>(stops: Stop[], untimed: boolean): PlayState & { stops: Stop[] } // první otázka ve fázi loading
export function reduceRun<State extends PlayState>(run: State, action: RunAction): State // ostatní pole stavu zachová; akce bez účinku vrací stejnou referenci, pokud nezapočte čas podle R3; requestSkip s prázdným attemptId vyhodí Error
export function restoreRun<State extends PlayState>(run: State): State
export function currentStop<State extends PlayState>(run: State): State['stops'][number]
export function visibleChoiceIds(run: PlayState): string[]
export function canUseSkip(run: PlayState): boolean // dostupnost podle R12, bez ohledu na probíhající pokus
export type QuestionHelp = 'fiftyFifty' | 'extraTime'
export interface HelpAttempt { attemptId: string; help: QuestionHelp }
export interface CoinPayment { method: 'coins'; balance: number } // zůstatek dodá volající
export type HelpOffer = { status: 'unavailable' } | { status: 'free' } | { status: 'paid'; price: number; missingCoins: number }
export function helpOffer(run: PlayState, help: LifelineKind, balance: number): HelpOffer // R19; 'skipVideo' je vždy placené
```

### `src/game/logic/daily.ts`

```ts
export function fnv1a32(text: string): number // D2
export function utcDateOf(epochMs: number): string // D10
export function catalogVersionFor(catalog: Catalog, utcDate: string): CatalogVersion | null // D1, null = před první verzí
export function hasDailyResult(results: Readonly<Record<string, unknown>>, utcDate: string): boolean // DailyScores i staré DailyResults
export function dailyStreak(results: Readonly<Record<string, unknown>>, todayUtcDate: string): number // D7
export function dayNumber(utcDate: string): number // celé dny od epochy
```

### `src/game/logic/levelRounds.ts`

```ts
export const levels: readonly Difficulty[] // ['easy', 'hard', 'expert']
export const gameQuestionCount = 10
export interface LevelRound {
  number: number // od 1
  cityIds: string[] // města kola, seřazená
  playedIds: string[] // odehrané v kole, seřazené
  nextRoundPlayedIds: string[] // předem odehrané v kole number + 1, seřazené
}
export type LevelRounds = Record<Difficulty, LevelRound>
export interface DealtQuestion { questionId: string; cityId: string; levelRoundNumber: number }
export interface LevelDeal { level: Difficulty; questions: DealtQuestion[] } // 10 otázek z 10 měst v pořadí hry
export interface LevelRoundProgress { number: number; played: number; total: number }
export function firstLevelRound(catalog: Catalog): LevelRound
export function firstLevelRounds(catalog: Catalog): LevelRounds
export function dealLevelGame(options: { level: Difficulty; round: LevelRound; catalog: Catalog; lastPlayedCityId: string | null; random: RandomSource }): LevelDeal // L2–L5; Error pod 10 městy
export function countLevelQuestion(round: LevelRound, question: { questionId: string; levelRoundNumber: number }, level: Difficulty, catalog: Catalog): LevelRound // L6, L7
export function levelRoundProgress(round: LevelRound, level: Difficulty, catalog: Catalog): LevelRoundProgress // L9
export function mergeLevelRound(a: LevelRound, b: LevelRound): LevelRound // L10
export function mergeLevelRounds(a: LevelRounds, b: LevelRounds): LevelRounds
```

App při startu hry úrovně: `dealLevelGame` nad `progress.levelRounds[level]` a `progress.lastPlayedCity?.cityId ?? null`, načte trasy deseti měst z `deal.questions` a zavolá `startLevelGame`. Kolo se mění jen přes `applyGame` (PM2), výběr hry nic nezapisuje.

### `src/game/logic/game.ts`

```ts
export type GameKind = 'level' | 'daily' // app z něj a z úrovně skládá GameMode kontraktu platformy
export interface GameQuestion extends PlayStop {
  cityId: string
  level: Difficulty
  levelRoundNumber: number | null // null v denní výzvě
  hidesCityBeforeAnswer: boolean // otázka na vlajku: město ani jeho polohu před výsledkem neukazovat
}
export interface ProgressAtStart { pieces: EarnedPiece[]; unlockedLevels: Difficulty[] } // kusy v pořadí earnedPieces
export interface LevelGameState extends PlayState { gameId: string; startedAtMs: number; progressAtStart: ProgressAtStart; stops: GameQuestion[]; kind: 'level'; level: Difficulty; daily: null }
export interface DailyGameState extends PlayState { gameId: string; startedAtMs: number; progressAtStart: ProgressAtStart; stops: GameQuestion[]; kind: 'daily'; level: null; daily: DailyRunInfo }
export type GameState = LevelGameState | DailyGameState // hraje se přes reduceRun, restoreRun, currentStop, canUseSkip
export function levelTimeLimitMs(level: Difficulty): number // 25 000 / 20 000 / 18 000
export function startLevelGame(options: { deal: LevelDeal; stops: Stop[]; gameId: string; startedAtMs: number; progress: PlayerProgress; catalog: Catalog; untimed: boolean; random: RandomSource }): LevelGameState // G1, G2, G4
export function progressAtStart(progress: PlayerProgress, catalog: Catalog): ProgressAtStart
export function gameQuestion(stop: Stop, cityId: string, level: Difficulty, levelRoundNumber: number | null, choiceIds: string[]): GameQuestion
export function findStop(stops: Stop[], stopId: string): Stop // Error, když chybí
export function rejectEmptyIds(gameId: string, questions: GameQuestion[]): void // Error při prázdném ID
```

`stops` jsou zastávky aspoň všech rozdaných otázek (třeba všechny zastávky deseti načtených tras), v libovolném pořadí.

### `src/game/logic/dailyChallenge.ts`

```ts
export const dailySlotLevels: readonly Difficulty[] // ['easy', 'easy', 'hard', 'hard', 'expert']
export interface DailySlot { level: Difficulty; cityId: string; questionId: string }
export interface DailyChallenge { utcDate: string; catalogEffectiveUtcDate: string; roundNumber: number; dayInRound: number; slots: DailySlot[] }
export interface DailyQuestionResult { cityId: string; questionId: string; outcome: StopOutcome } // výsledek otázky slotu
export interface DailyScore { correct: number; questionCount: 3 | 5; questions?: DailyQuestionResult[] } // 3 = výsledek z verze s trasami, 5 = nový formát; questions jen u x/5 uložených s výsledky otázek (DC3)
/** Keyed by the UTC date the game started on; keys are sorted ascending. */
export type DailyScores = Record<string, DailyScore>
export const emptyDailyScores: DailyScores
export function mulberry32(seed: number): RandomSource
export function dailyChallenge(catalog: Catalog, utcDate: string): DailyChallenge | null // DC1, null před první verzí
export function startDailyGame(options: { challenge: DailyChallenge; stops: Stop[]; gameId: string; startedAtMs: number; progress: PlayerProgress; catalog: Catalog; untimed: boolean }): DailyGameState // DC2
export function recordDailyGame(scores: DailyScores, game: GameState): DailyScores // DC3 i s výsledky otázek, Error mimo dokončenou denní hru
export function mergeDailyScores(stored: DailyScores, incoming: DailyScores): DailyScores // uložený výsledek data vyhrává celý, i s výsledky otázek
```

„Dnes už odehráno“ je `hasDailyResult(scores, today)` a série `dailyStreak(scores, today)` z `daily.ts`; města a ✓/✗ odehraného dne jsou `scores[today].questions` (DC6).

### `src/game/logic/playerProgress.ts`

```ts
export type Stars = 0 | 1 | 2 | 3
export function starsFor(correct: number): Stars // PM3
export interface GameRecord { level: Difficulty; correct: number }
export interface LastPlayedCity { cityId: string; gameStartedAtMs: number; questionNumber: number } // questionNumber od 1
export interface LastPlayedLevel { level: Difficulty; gameStartedAtMs: number }
/** ID arrays unique and sorted (`unlockedLevels` in level order), `games` keys sorted. */
export interface PlayerProgress {
  correctQuestionIds: string[] // někdy správně
  playedQuestionIds: string[] // někdy hrané
  levelRounds: LevelRounds
  games: Record<string, GameRecord> // ID hry → dohraná hra úrovně
  legacyStars: number // hvězdy z předchozí verze
  unlockedLevels: Difficulty[]
  legacyPostcardCityIds: string[] // pohlednice z předchozí verze
  lastPlayedCity: LastPlayedCity | null
  lastPlayedLevel: LastPlayedLevel | null // „Hrát“ na úvodu, jinak Lehká
}
export interface UnlockRule { fromLevel: Difficulty; minCorrect: number; minStars: number }
export interface LevelStats { games: number; bestCorrect: number | null }
export function firstPlayerProgress(catalog: Catalog): PlayerProgress
export function applyGame(progress: PlayerProgress, game: GameState, catalog: Catalog): PlayerProgress // PM2, idempotentní
export function totalStars(progress: PlayerProgress): number
export function levelStats(progress: PlayerProgress, level: Difficulty): LevelStats
export function isLevelUnlocked(progress: PlayerProgress, level: Difficulty): boolean
export function unlockRule(level: Difficulty): UnlockRule | null // null pro Lehkou
export function levelsUnlockedBy(level: Difficulty, correct: number): Difficulty[]
export function mergePlayerProgress(a: PlayerProgress, b: PlayerProgress): PlayerProgress
// slučování po oddílech (PM5), pro uložení:
export function mergeIdSet(a: string[], b: string[]): string[] // správné, hrané, pohlednice z předchozí verze
export function mergeGames(a: Record<string, GameRecord>, b: Record<string, GameRecord>): Record<string, GameRecord>
export function mergeLegacyStars(a: number, b: number): number
export function mergeUnlockedLevels(a: Difficulty[], b: Difficulty[]): Difficulty[]
export function mergeLastPlayedCity(a: LastPlayedCity | null, b: LastPlayedCity | null): LastPlayedCity | null
export function mergeLastPlayedLevel(a: LastPlayedLevel | null, b: LastPlayedLevel | null): LastPlayedLevel | null
// kola: mergeLevelRounds z levelRounds.ts
```

### `src/game/logic/collection.ts`

```ts
export type CollectionPiece = 'postcard' | 'silver' | 'gold'
export const collectionPieces: readonly CollectionPiece[]
export const pieceForLevel: Record<Difficulty, CollectionPiece>
export const correctPerPiece = 2
export interface PieceProgress { correct: number; earned: boolean } // correct 0–2
export interface CityCard { cityId: string; pieces: Record<CollectionPiece, PieceProgress>; awaitingPostcard: boolean; sentenceRevealed: boolean }
export interface Stake { piece: CollectionPiece; progress: PieceProgress | null } // null u otázky na vlajku
export type TileState = 'correct' | 'wrong' | 'unplayed'
export interface KnowledgeTile { questionId: string; state: TileState }
export interface CityKnowledge { cityId: string; correct: number; total: number; tiles: Record<Difficulty, KnowledgeTile[]> }
export interface TitleTotals { postcards: number; cities: number; pieces: number; maxPieces: number; stars: number; dailyStreak: number }
export interface CollectionGoal { cityId: string; piece: CollectionPiece }
export interface EarnedPiece { cityId: string; piece: CollectionPiece }
export interface GameSummary {
  kind: GameKind
  level: Difficulty | null
  correct: number
  questionCount: number
  stars: Stars | null
  bestStreak: number
  questions: { cityId: string; questionId: string; outcome: StopOutcome }[]
  newPieces: EarnedPiece[]
  newlyUnlockedLevel: Difficulty | null
  goals: CollectionGoal[]
}
export function cityCard(progress: PlayerProgress, city: CatalogCity): CityCard // C1, C2
export function collection(progress: PlayerProgress, catalog: Catalog): CityCard[] // pořadí katalogu
export function stakeFor(progress: PlayerProgress, question: GameQuestion, catalog: Catalog): Stake // C3
export function knowledgeMap(progress: PlayerProgress, catalog: Catalog): CityKnowledge[] // C4
export function titleTotals(progress: PlayerProgress, dailyScores: DailyScores, catalog: Catalog, todayUtcDate: string): TitleTotals // C5
export function nearestGoals(progress: PlayerProgress, catalog: Catalog): CollectionGoal[] // C6
export function earnedPieces(progress: PlayerProgress, catalog: Catalog): EarnedPiece[] // pořadí katalogu a kusů
export function summarizeGame(progress: PlayerProgress, game: GameState, catalog: Catalog): GameSummary // C7, progress po applyGame
```

### `src/game/logic/migration.ts`

```ts
/** Postup verze s trasami, jak ho validuje routeSave.ts: ID seřazená a bez duplicit. */
export interface Progress { completedCityIds: string[]; bestStars: Record<string, Stars>; postcardCityIds: string[] }
export interface DailyResult { cityId: string; correct: number } // 0–3
export type DailyResults = Record<string, DailyResult> // podle data startu, klíče seřazené
export function migrateRouteProgress(progress: Progress, catalog: Catalog): PlayerProgress // M1
export function migrateRouteDailyResults(results: DailyResults): DailyScores // M2
```

Uložení (`src/game/storage/`: `SectionStore`, `PlayerSave`, `playerSaveSchema.ts`, `routeSave.ts`) má rozhraní v [storage/spec.md](../storage/spec.md#rozhraní).

### `src/game/logic/rewards.ts`

```ts
export const coinsPerCorrectAnswer = 2, coinsPerStar = 5, coinsPerNewPiece = 10, coinsPerUnlockedLevel = 25
export const helpPrices: Record<LifelineKind, number> // { fiftyFifty: 30, extraTime: 20, skipVideo: 60 }
export const dailyRewardSeries: readonly number[] // [10, 15, 20, 25, 30, 40, 100]
export interface GameCoins { answers: number; stars: number; pieces: number; unlock: number; doubled: boolean }
export interface CoinBreakdown extends GameCoins { total: number }
export interface DailyClaim { day: number; coins: number; video: boolean }
export interface Wallet { earned: Record<string, GameCoins>; helpSpent: Record<string, number>; dailyClaims: Record<string, DailyClaim>; purchases: Record<string, number> }
export const emptyWallet: Wallet
export interface DailyRewardOffer { utcDate: string; day: number; coins: number; videoCoins: number; nextDayCoins: number }
export type RewardMethod = 'coins' | 'video'
export function earnedCoins(game: { correct: number; stars: number; newPieceCount: number; unlockedLevel: boolean }): GameCoins // RW1
export function doublingBonus(coins: GameCoins): number // RW2
export function coinBreakdown(coins: GameCoins): CoinBreakdown
export function walletBalance(wallet: Wallet, activeGame: { gameId: string; coinsSpent: number } | null): number // RW3
export function mergeGameCoins(a: GameCoins, b: GameCoins): GameCoins
export function mergeWallet(a: Wallet, b: Wallet): Wallet
export function dailyRewardOffer(wallet: Wallet, firstPlayedUtcDate: string | null, todayUtcDate: string): DailyRewardOffer | null // RW7
export function claimDailyReward(wallet: Wallet, offer: DailyRewardOffer, method: RewardMethod): Wallet
export function mergeFirstPlayed(a: string | null, b: string | null): string | null // dřívější
export function playedUtcDate(startedAtMs: number): string | null // null mimo rozsah Date (±8,64e15 ms)
export function earliestPlayedUtcDate(progress: PlayerProgress, dailyScores: DailyScores, activeGameStartedAtMs: number | null): string | null
```

### `src/game/logic/appearances.ts`

```ts
export type AppearanceSlot = 'marker' | 'frame' | 'cardTheme'
export const appearanceSlots: readonly AppearanceSlot[]
export interface AppearanceItem { id: string; slot: AppearanceSlot; price: number } // 0 = výchozí
export const appearanceItems: readonly AppearanceItem[] // RW5, pořadí katalogu
export type Appearance = Record<AppearanceSlot, string>
export const defaultAppearance: Appearance // { marker: 'plane', frame: 'white-border', cardTheme: 'plain-card' }
export type PurchaseResult = { status: 'bought'; wallet: Wallet; appearance: Appearance } | { status: 'owned' } | { status: 'insufficient'; missingCoins: number }
export interface RewardGoal { itemId: string; price: number; remainingCoins: number }
export function appearanceItem(itemId: string): AppearanceItem // Error pro neznámé ID
export function ownedAppearanceIds(purchases: Readonly<Record<string, number>>): string[]
export function buyAppearance(wallet: Wallet, appearance: Appearance, itemId: string, balance: number): PurchaseResult
export function selectAppearance(appearance: Appearance, purchases: Readonly<Record<string, number>>, itemId: string): Appearance | null
export function rewardGoal(purchases: Readonly<Record<string, number>>, balance: number): RewardGoal | null // RW6
```

`daily.ts` přibyla `previousUtcDate(utcDate: string): string`, `GameSummary` (collection.ts) pole `coins: CoinBreakdown`.
