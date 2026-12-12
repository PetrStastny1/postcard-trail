# Plán: stavba nového formátu hry (varianta A)

Předchozí plány: [plan-v1.md](plan-v1.md), [plan-final-scenes.md](plan-final-scenes.md), [plan-mockup.md](plan-mockup.md) (klikací mockup, stav v [status-mockup.md](status-mockup.md)).

## Zadání (Petr, 30. 11. 2026, doslova)

> Postav nový formát hry podle schváleného návrhu (varianta A) ve větvi design/mixed-difficulty-runs (NAVRH-MIX.md, NAVRH-MIX-OTAZKY.md, PLAN.md, LOG.md) a mockupu ve větvi wp/mix-mockup.
>
> Opravy otázek a voleb z NAVRH-MIX-OTAZKY.md jsou součástí stavby.
> Odchylky mockupu přijímám. Text výsledku odpovědi, který na telefonu na šířku zajíždí pod hranu, musí být opravený.
> Otevřené body ze STATUS.md vyřeš při stavbě.
> PR #9 je mergnutý, stav z origin/main.
> Hotovo je, až se dá celá hra zahrát v novém formátu a CI je zelené. Nemerguj, pošli mi PR k vyzkoušení.
> Codex po 3. 12.

## Cíl

Hráč hraje hry po 10 otázkách jedné úrovně (Lehká, Těžká, Expert) z 10 různých měst podle varianty A v [NAVRH-MIX.md](../game/NAVRH-MIX.md): kola bez opakování, odemykání úrovní, pohlednice s bronzovým, stříbrným a zlatým razítkem, mapa znalostí s detailem města, sbírka, souhrn hry, nová denní výzva 5 otázek a migrace dnešního uložení. Vzhled a ovládání nových obrazovek vychází z mockupu `docs/design/mockup-mix/` (jeho odchylky Petr přijal) a ze schváleného jazyka hry v `docs/design/`. Otázky jsou opravené podle [NAVRH-MIX-OTAZKY.md](../game/NAVRH-MIX-OTAZKY.md).

## Akceptační kritéria celku

Kritéria K1–K14 přebírají „Akceptační kritéria nové verze“ z NAVRH-MIX.md a nahradí BRIEF §15 body 2–4.

- [ ] **K1 Kolo bez opakování.** Unit test pro katalogy s 20, 30, 40 a 47 městy, i s náhodně zahozenými hrami: každá otázka úrovně padne v kole právě jednou, každá hra má 10 různých měst včetně hry, která přechází do dalšího kola.
- [ ] **K2 Navázání her.** První město hry úrovně se liší od města poslední odehrané otázky v jakékoli hře, denní výzvu nevyjímaje.
- [ ] **K3 Zahozená hra.** Nezodpovězené otázky se vrátí do kola, ze kterého byly vzaté, i když hra přecházela do dalšího kola.
- [ ] **K4 Nové město.** Po rozšíření katalogu se jeho otázky objeví až v dalším kole každé úrovně; hry aktuálního kola mají dál 10 různých měst.
- [ ] **K5 Denní výzva.** Pro 20, 30, 40 a 47 měst má každý den 5 různých měst ve slotech L, L, T, T, E s časy 25, 25, 20, 20, 18 s; každá otázka padne v kole denní výzvy právě jednou; stejné datum dá na všech zařízeních stejné otázky a pořadí voleb; nová verze katalogu začne nové kolo od data účinnosti; průchod přes půlnoc zůstává. Výsledek x/5, série dnů, stav „dnes už odehráno“.
- [ ] **K6 Odemykání.** Lehká hra se 3 správnými Těžkou neodemkne, se 4 ano; Těžká hra se 6 správnými Expert neodemkne, se 7 ano. Zamčená úroveň ukazuje podmínku.
- [ ] **K7 Pohlednice a razítka.** Získají se přesně podle tabulky varianty A (2 lehké / 2 těžké / obě expertní správně, ze všech her i z denní výzvy); přeskočená otázka se nepočítá; po obnovení stránky ani při souběhu dvou karet se nic nezíská dvakrát. Razítko se otiskne i před pohlednicí (karta čeká na pohlednici).
- [ ] **K8 Pohlednice nic neprozradí.** Věta karty se ukáže až po odehrání její zastávky, jinak „Tahle zastávka tě ještě čeká.“; ověřeno na pohlednici ze scény Expertu.
- [ ] **K9 Otázky na vlajku.** U PAR02 a P01 před výsledkem neprozradí název ani polohu města žádný prvek obrazovky otázky ani pauzy: hlavička, přelet, sázka, alternativní text ani čtečka.
- [ ] **K10 Migrace.** Uložení z dnešní verze zachová pohlednice (bronz), převede součet hvězd jako položku „z předchozí verze“, odemkne úrovně podle tabulky v NAVRH-MIX.md, zachová denní výsledky a sérii a nastavení; rozehraný průchod se zahodí s jedním oznámením „Hra má nový formát. Pohlednice a hvězdy zůstávají.“; poškozené oddíly se nepoužijí, ostatní zůstanou.
- [ ] **K11 Dvě karty.** Sloučení oddílů podle tabulky „Ukládání a dvě karty“ v NAVRH-MIX.md; vlastnictví rozehrané hry mezi kartami funguje jako dnes.
- [ ] **K12 Playwright** na desktopu i v mobilním zobrazení: první Lehká hra se 4 správnými odemkne Těžkou; obnova rozehrané otázky po obnovení stránky; souhrn hry; mapa a detail města; sbírka; denní výzva; přepnutí jazyka.
- [ ] **K13 Ovládání nových obrazovek.** Každá má funkční × a cestu na úvod, ovládání klávesnicí s viditelným fokusem a cíle aspoň 44 × 44 px; lišty oken jsou jako dnes (× vlevo, název, „Úvod“ vpravo; v pauze × = Pokračovat).
- [ ] **K14 Otázky samostatně.** Úpravy textů a voleb ze všech skupin NAVRH-MIX-OTAZKY.md (A, B1, B2, C, včetně nových chybných voleb C) jsou v `docs/game/cities/*.md` i v `src/content/`; návrhy označené „ověřit“ jsou ověřené proti zdrojům a zdroj je u zastávky v `sourceUrls`; BRIEF §15 bod 7 projde v mixu bez výjimky.
- [ ] **K15 Výsledek na šířku.** Měří se ve stavu hned po odpovědi bez vstupu hráče (automatický posun panelu hrou je dovolený, otázka nemusí zůstat vidět): celý blok věty po odpovědi je uvnitř viditelné plochy a nezakrývá ho přilepený řádek, stín ani horní pruh; vidět je i verdikt, „Další“, zvolená a správná volba. Rozsah bez vzorkování: všech 200 otázek × EN/CS × 568 × 320, 640 × 360, 844 × 390 × správně, chybně, vypršení, po 50:50; projde i v CI na Linuxu s fontem DejaVu. Test smí zrychlit vložením uložené hry, ale bez testovacích háčků v produkčním kódu. Když žádné rozvržení K15 nesplní při dodržení hierarchie písma a cílů 44 px, rozhodne arbitr; kritérium se neoslabuje.
- [ ] **K16 Hra.** Hlavička „Město · n/10“, úroveň, čas, žolíky 50:50, +10 s a přeskočení za video (od 3. otázky), pauza, × uloží hru a vrátí na úvod, volby klávesami 1–4, sázka bez názvu města (pohlednice, stříbrné nebo zlaté razítko a stav x/2), přelet tečky po mapě 400 ms mezi otázkami a okamžitá změna při `prefers-reduced-motion`, režim bez časového limitu.
- [ ] **K17 Úvod, úrovně, souhrn.** Úvod: jediné plné tlačítko „Hrát“ (poslední hraná úroveň, jinak Lehká), po přerušené hře „Pokračovat · <úroveň> n/10“, cesty na Úrovně, Denní výzvu, Mapu, Sbírku, Nastavení a souhrnné údaje (pohlednice x/20, sbírka x/60, hvězdy, série dnů). Úrovně: čas, kolo a postup kola, nejlepší výsledek, počet her, zámek s podmínkou. Souhrn hry: skóre x/10, hvězdy podle prahů 0–3/4–6/7–8/9–10, nejlepší série, 10 měst ✓/✗, nově získané pohlednice a razítka, nejbližší cíle sbírky, „Další hra“ jako jediné plné tlačítko, „Jiná úroveň“, „Sbírka“, odemčení úrovně.
- [ ] **K18 Mapa, detail města, sbírka.** Mapa 20 měst s počtem otázek někdy správně (x/10) a stavem pohlednice a razítek, seznam měst pod mapou, přiblížení skupin; detail města s pohlednicí, třemi razítky a podmínkami a 10 dlaždicemi (Lehká 4, Těžká 4, Expert 2) ve stavech správně / chybně / nehrané, odehraná dlaždice ukáže scénu, otázku, správnou odpověď a větu, nehraná nic neprozradí; z mapy se nehraje. Sbírka 20 pozic s razítky, stavy nezískaná / čeká na pohlednici / hotová, detail karty.
- [ ] **K19 Otevřené body z mockupu** ([status-mockup.md](status-mockup.md)) jsou vyřešené ve hře: mapa na 568 × 320 má každé z 20 měst dosažitelné dotykem i klávesnicí cílem aspoň 44 × 44 px (přímo nebo přes přiblížení skupiny), popisky se nepřekrývají a seznam pod mapou má všech 20 měst s x/10, K15, štítek karty sbírky čitelný slovy na všech velikostech, titulek souhrnu se na 320 px nezkracuje, okno nad oknem na počítači nevykukuje neztlumené, zástupné scény bez vypáleného kódu zastávky, safe-area u zvětšené scény jako dnes, Firefox ověřený v CI smoke průchodem (celá Lehká hra, mapa, sbírka), „ověřit“ návrhy viz K14. Bod „× a Úvod vedou na stejné místo“ zůstává podle rozhodnutí arbitra beze změny.
- [ ] **K20 Vzhled a texty.** Jen tokeny z `src/styles/tokens.css`, pravidla `docs/design/README.md`, rozvržení podle mockupu; texty v `src/i18n/en.json` (výchozí) a `cs.json`; žádný název správné volby před odpovědí (validátor i18n zelený); rozvržení se nerozpadne na 320 × 568, 375 × 812, 568 × 320, 640 × 360, 844 × 390, 1440 × 900.
- [ ] **K21 Měření a portály.** Události BRIEF §13 přejmenované na hru (`game_started`, `game_completed` apod. místo `route_*`); portálové buildy Poki a CrazyGames procházejí; výkonnostní limity BRIEF §14 (payload do první otázky, velikost buildu) platí i pro hru z 10 měst.
- [ ] **K22 Dokumentace.** BRIEF (§1, §2, §3, §5, §6, §7, §10, §12, §13, §15, §18), `docs/plan/API.md` a README odpovídají nové hře.
- [ ] **K23 Celá hra.** Hráč projde nový formát od prvního spuštění: Lehká hra → souhrn → další hra → odemčení Těžké → Těžká → Expert, denní výzva, mapa, sbírka, nastavení, pauza, obnova po obnovení stránky, dvě karty. `lint`, `typecheck`, `test`, `build`, `build:poki`, `build:crazygames`, `test:e2e` prochází lokálně i v CI pull requestu.

## Společný základ

- Integrační větev `release/mixed-runs` z `origin/main` (worktree `.worktrees/release-mix`) s mergnutou `design/mixed-difficulty-runs` (návrh, mockup, plán).
- Kontrakty a sdílená konfigurace (AGENTS.md, podmínka arbitra 1): změny `src/content/types.ts`, `src/platform/types.ts`, `docs/plan/API.md`, `playwright.config.ts`, `.github/` a `package.json` vznikají přímo na `release/mixed-runs` jako samostatné kontraktní kroky (C1–C3 níže), které manažer zadá vývojáři v release worktree, zkontroluje a commitne. Pracovní balíčky je nemění; podrobná rozhraní logiky a uložení píšou do `docs/specs/<oblast>/spec.md` a manažer je při sloučení přenese do API.md.
- Release větev zůstává zelená po každém sloučení: WP2 a WP3 jsou aditivní (dnešní `run.ts`, `progress.ts`, `daily.ts` a schéma uložení zůstanou, dokud je app používá). WP4 smí mazat moduly nahrazené novým formátem i s testy chování, které zaniklo; každý smazaný test uvede s důvodem. Přepis e2e na nový formát vlastní WP4, obrazovky mapy, sbírky a denní výzvy WP5. WP1 smí s výjimkou schválenou manažerem upravit očekávaná data testů vázaná na změněné texty.
- Dřívější rozhodnutí z LOG platí dál v přenesené podobě: oddíl uložení s vyšší verzí se nepoužije ani nepřepíše; hotová hra ve fázi souhrnu se při startu sama dokončí; únik ze zaseknutého spotu po 90 s; `feedback.unlock()` při každém vstupu; hold stahování hudby během načítání scén (u hry z 10 měst); pevné pořadí voleb B09. Přeskočení za video platí od 3. otázky i v denní výzvě (3. až 5. z 5), nahrazuje záznam z 26. 11.
- Testy a dev server berou port z `E2E_PORT`; hra nemá databázi.

## Oblasti a pracovní balíčky

| Balíček | Odpovědnost | Smí měnit | Závisí na | Kritéria |
|---|---|---|---|---|
| **C1 kontrakt obsahu** (release větev) | `src/content/types.ts`: `CatalogCity` dostane seznam otázek města s úrovní (ID v pořadí souboru), `Stop` volitelný příznak skrytí města před odpovědí. Oddíl content v API.md určí zdroj příznaku: pevný seznam v importéru (P01, PAR02). Aditivní změna, build zůstane zelený. | `src/content/types.ts`, `docs/plan/API.md` | — | základ K1, K5, K9 |
| **WP0 importér** | Importér generuje nová pole do `catalog.json` a tras; validátor ověří, že příznak mají právě P01 a PAR02 (otázky na stát nebo vlajku podle BRIEF §5) a že seznam otázek v katalogu odpovídá trasám. | `src/content/catalog.json`, `src/content/routes/`, `tools/content/` | C1 | základ K1, K5, K9 |
| **WP1 obsah** | Úpravy otázek a voleb ze všech skupin NAVRH-MIX-OTAZKY.md v EN i CS, ověření návrhů „ověřit“ se zdroji, přegenerování `src/content/routes/`, validátor pro kritérium 7 v mixu, zástupné scény bez vypáleného kódu zastávky. | `docs/game/cities/`, `docs/game/NAVRH-MIX-OTAZKY.md` (stav úprav), `src/content/routes/`, `tools/content/`, `public/scenes/` (jen zástupné) | WP0 | K14, K19 (zástupné scény) |
| **WP2 logika** | Čistá pravidla: kola úrovní a výběr 10 měst, hra úrovně (reducer průchodu převzatý z dnešního `run.ts`), odemykání, hvězdy a skóre, sbírka (pohlednice a razítka), mapa znalostí, nová denní výzva, sázka, poslední odehrané město. API v `docs/plan/API.md`. | `src/game/logic/`, `docs/plan/API.md` (oddíl logic) | WP0 | K1–K7 (logika), K16 sázka |
| **WP3 uložení** | Nové verzované schéma, oddíly z tabulky NAVRH-MIX.md, migrace z dnešní verze, slučování dvou karet, vlastnictví rozehrané hry. | `src/game/storage/`, `docs/plan/API.md` (oddíl uložení) | WP2 | K7 (idempotence), K10, K11 |
| **C2 kontrakt platformy** (release větev, těsně před WP4) | `src/platform/types.ts`: události `game_*` místo `route_*`, režim podle úrovně a denní výzvy, index otázky 1–10 a 1–5; mapování v `src/platform/poki.ts`, `crazygames.ts` a jejich testy a nezbytné úpravy volání v `src/app/`, aby větev zůstala zelená. | `src/platform/`, `docs/plan/API.md`, volání událostí v `src/app/` | WP3 | K21 |
| **WP4 hra** | Aplikace a herní obrazovka: start a obnova hry úrovně i denní výzvy, hlavička s městem (skrytí u vlajky), sázka, přelet 400 ms, výsledek na šířku (K15), souhrn hry, úvod, obrazovka úrovní, oznámení o migraci, měření, hudba a načítání scén pro 10 měst, i18n, e2e. Začne rozvržením výsledku na šířku a jeho měřením nad všemi otázkami (K15). Upraví závazná pravidla v `docs/design/README.md` (na šířku, výsledek, rám s tečkami hry místo trasy). Mapa, sbírka a denní přehled zatím zůstávají funkční ve zjednodušené podobě. | `src/app/`, `src/game/render/`, `src/game/logic/` a `src/game/storage/` (jen mazání nahrazených modulů), `src/ui/` (úvod, úrovně, souhrn, okna), `src/platform/` (mapování událostí a testy), `src/styles/`, `src/i18n/`, `e2e/`, `docs/design/README.md` | WP1, WP3, C2 | K9, K12 (část), K13, K15, K16, K17, K21, K23 (část) |
| **WP5 atlas** | Mapa znalostí s detailem města a dlaždicemi, sbírka s razítky a detail karty, denní výzva (úvod, výsledek, „dnes už odehráno“), otevřené body z mockupu k těmto obrazovkám, e2e. | `src/ui/` (mapa, sbírka, denní), `src/app/` (navigace k nim), `src/styles/`, `src/i18n/`, `e2e/` | WP4 | K5 (obrazovky), K8, K12 (zbytek), K13, K18, K19, K20 |
| **C2b konec tras v kontraktu** (release větev, po WP5) | Odstranění `route_*` a `RunMode` ze `src/platform/types.ts`, zúžení `mode` na `GameMode`, mapování a testy adaptérů, API.md; ověření, že app posílá jen události nového formátu. | `src/platform/`, `docs/plan/API.md` | WP5 | K21 |
| **WP6 dokumentace a smoke** | BRIEF, README, test s lidmi §18; Firefox smoke spec v `e2e/` (celá Lehká hra od úvodu po souhrn, mapa a sbírka) a návrh diffu konfigurace; nejdřív zkusí lokální Firefox zprovoznit. | `docs/game/BRIEF.md`, `README.md`, `e2e/` (smoke) | WP5 | K19 (Firefox), K22 |
| **C3 konfigurace** (release větev) | Projekt Firefox v `playwright.config.ts` omezený `testMatch` na smoke spec a zapnutý proměnnou prostředí nastavenou v CI (lokální `npm run test:e2e` zůstane spustitelný, pokud lokální Firefox nejde), instalace `chromium firefox` v CI, případně vyšší časový limit CI pro K15; dokončení API.md. | `playwright.config.ts`, `.github/workflows/ci.yml`, `docs/plan/API.md` | WP6 | K19, K23 |

**Vlny a počet vývojářů.** C1 → WP0 → WP1 souběžně s WP2 a pak s WP3 (WP1 závisí jen na WP0; 2 vývojáři, jiné adresáře, kontrakt hotový) → C2 → WP4 (čeká na WP1 i WP3) → WP5 → C2b → WP6 → C3 (vždy 1 vývojář). Uložení stojí na typech logiky a obrazovky na obou, proto běží postupně. WP4 a WP5 sdílí `src/app/`, `src/i18n/` a styly, souběh by vedl ke konfliktům, proto také postupně. Nejvýš 2 souběžní vývojáři.

**Prostředí.** Kontraktní kroky C1–C3 v `.worktrees/release-mix` (`E2E_PORT` 43400). Worktree `.worktrees/<balíček>`, větev `wp/<balíček>` z `release/mixed-runs`, `E2E_PORT`: WP0 43401, WP1 43411, WP2 43421, WP3 43431, WP4 43441, WP5 43451, WP6 43461, opravy po kontrole celku 43471+.

## Kontrola

- Balíček: manažer ve worktree spustí lint, typecheck, test, build a relevantní e2e; `reviewer` na diff `release/mixed-runs...wp/<balíček>`; u UI `visual-reviewer` proti mockupu a `docs/design/`. Nejvýš 3 kola, nálezy minor se nečekají a jdou do otevřených bodů.
- Celek: skill `handoff` na `release/mixed-runs` (TASK z K1–K23, reviewer na `main...release/mixed-runs`, QA celé toky, vizuální kontrola). Druhý názor Codexu: limit účtu do 3. 12. 2026, spustí se po něm (zařídí ředitel), v PR jako nevyřízený.
- Pull request `release/mixed-runs` → `main`, zelené CI, nemerguje se.

## Schválení

Arbitr plán schválil 30. 11. 2026 s podmínkami (kontrakty a konfigurace na release větvi, kontrakt platformy pro K21, zelená release větev, přesné K15, měřitelná mapa v K19, Firefox smoke v CI, zdroj příznaku skrytí města, přenesená dřívější rozhodnutí, vlny). Podmínky jsou zapracované výše.
