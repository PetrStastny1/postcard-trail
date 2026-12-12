# Plán: vzhled B a odměny

Předchozí plány: [plan-mixed-runs.md](plan-mixed-runs.md), [plan-v1.md](plan-v1.md), [plan-final-scenes.md](plan-final-scenes.md), [plan-mockup.md](plan-mockup.md).

## Zadání (Petr, 10. 12. 2026, doslova)

> Postcard Trail: schválenou verzi B s odměnami beru. Ceny a katalog potvrzuji jako výchozí (doladíme podle metrik). Zbylé obrazovky (úvod, úrovně, mapa, sbírka, denní výzva, nastavení, okna) taky ve stylu B – ano, ať designér dokreslí a manažer schválí sám, mně je neposílej.
> Spusť stavbu v navrženém pořadí (logika a uložení odměn → reklama za odměnu v adaptérech → herní obrazovka s oknem pomoci → výsledek se zdvojením → obchod a denní odměna → zbylé obrazovky → kontrola celku). Balíčky na Sonnetu, nejvýš 2 najednou, pojistka na Opus podle pravidel.
> Před PR mi pošli snímky hotového buildu (telefon 390 × 844 a desktop 1440 × 900: herní obrazovka, výsledek, obchod) a krátké video jednoho kola, ať vidím i pocit ze hry. Nepushuj na Pages ani nemerguj, dokud to neschválím. Kam hru pošleme (Poki, nebo znovu CrazyGames), rozhodnu potom.

Řešená výtka: „působí jako webový formulář, ne hra“.

## Cíl

Celá hra má vzhled schválené varianty B (`docs/design/STYLE.md`, `FEEL.md`, `approved/`) a odměny podle `STYLE.md` § Odměny: mince, pomoc v nouzi za mince nebo video, zdvojení ve výsledku, ukazatel „do další odměny“, obchod se vzhledy a denní odměna. Pravidla hry, obsah, scény a zvuky (kromě nového zvuku mince) zůstávají.

## Akceptační kritéria celku

1. Herní obrazovka, stav po odpovědi (správně, chybně, timeout, přeskočení) a souhrn odpovídají `approved/` na 390 × 844, 1440 × 900, 821 × 462, 844 × 390 a 568 × 320 (K15 platí). Interakce odpovídají FEEL.md.
2. Mince se připisují podle STYLE.md (2 za správnou, 5 za hvězdu, 10 za nový kus sbírky, 25 za odemčení) jedním zápisem se souhrnem. Obnova stránky ani druhá karta nic nepřipíše dvakrát.
3. Mince ani video nekoupí kus sbírky, hvězdu, odemčení ani správnou odpověď. Přeskočená otázka nic nedá.
4. Pomoc: první 50:50 a +10 s ve hře zdarma, pak okno pomoci za 30 a 20 mincí nebo video, 1× na otázku. Přeskočení za 60 nebo video, 1× za hru, od 3. otázky. Čas stojí, dokud je okno otevřené.
4a. Platba mincemi za pomoc a přeskočení se uloží jedním zápisem s použitím pomoci do rozehrané hry. Obnova stránky platbu nevrátí, nestrhne ji znovu ani pomoc znovu neodemkne. Koupě v obchodě a vyzvednutí denní odměny proběhnou nejvýš 1× i po obnově a ve druhé kartě. Každý případ má test (R1 unit, V1 a V3 e2e).
5. Pravidla portálů (ODMENY.md §4): možnost za mince je hlavní tlačítko, video je vedlejší s ikonou a konkrétní odměnou a nikdy není zelené. Jedna reklama dá jednu odměnu, po zrušení, chybě nebo nedostupnosti odměna není. Bez reklam (`rewardedAdsOffered() === false`, CrazyGames Basic Launch, blokování) tlačítka videa nejsou a vše jde za mince. Hra nemá a nepřidává celoobrazovkovou reklamu, takže po reklamě za odměnu se žádná nepouští. Během žádosti o video je hra zablokovaná ve stavu načítání. Po dokončení se odměna viditelně připíše. Když video denní odměny selže, okno zůstane otevřené a základní odměna jde dál vyzvednout.
6. Zdvojení za video zdvojí jen mince za odpovědi a hvězdy, nejvýš 1× za výsledek, a po obnově se znovu nenabídne.
7. Ukazatel „do další odměny“ ukazuje nejlevnější nekoupenou položku a vede do obchodu s ní v náhledu.
8. Obchod: 10 vzhledů (3 výchozí, 7 placených, celkem 1 700) ve třech slotech. Koupě jedním tapem, nedostatek mincí zablokuje. Vzhled se projeví jen na herní obrazovce a nemění rozměry, polohu ani cíle dotyku.
9. Denní odměna od 2. dne hraní: 7denní řada 10–100, vynechaný den vrací na 1. den, video dává dvojnásobek. × také vyzvedne. Hranice dne je UTC jako u denní výzvy.
10. Úvod, úrovně, mapa, sbírka, denní výzva, nastavení a okna jsou ve stylu B podle návrhu designéra v `approved/`, který schválil manažer.
11. Uložení má novou verzi s migrací ze současné. Stávající hráč nic neztratí, začne s 0 mincemi a výchozími vzhledy.
12. Měření (BRIEF §13): výdělek a útrata mincí, koupě a použití vzhledu, video podle místa, vyzvednutí denní odměny. Poki je posílá přes `measure`.
13. BRIEF, `docs/specs/*`, `docs/plan/API.md` a testy odpovídají kódu. Testy se neoslabují (STYLE.md „Dopad na stavbu“).
14. Lokálně projde lint, typecheck, test, build, build:poki, build:crazygames, build:crazygames:full a celá e2e sada. Výkonový limit úvodu (700 kB gzip) platí.
15. Text na skle a dlaždicích má kontrast AA nad všemi scénami. Nejdelší věta po odpovědi v EN a CS se vejde na 390 × 844 a 568 × 320.

## Společný základ

- Integrační větev `release/style-b-rewards` z `design/visual-direction`. Pushuje se jen záloha do `backup/*` (Petr 10. 12.); **žádný PR ani nasazení**, dokud Petr neschválí snímky a video buildu. Teprve pak push, PR do `main` a CI.
- Kontrakt `src/platform/types.ts` a `docs/plan/API.md` mění jen balíček WP-C, který manažer určil pro změnu kontraktu (AGENTS.md: kontrakt se mění jen na release větvi). Merguje se do `release/style-b-rewards` před WP-R2. Ostatní balíčky kontrakt nemění.
- Každý balíček V upraví `docs/specs/app` a oddíly BRIEF své obrazovky (V1 §8–§11 hra, V2 §7, §8, §10 souhrn, V3 §7, §8, §10 obchod a denní odměna, V4 §10 ostatní obrazovky).
- Sdílenou konfiguraci (`package.json`, `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`, `.github/`, `index.html`) nemění žádný balíček. Nové závislosti se nepřidávají.
- Tokeny B přidá WP-V1 do `src/styles/tokens.css` vedle dnešních. Dnešní tokeny odstraní WP-T po sloučení WP-V4a a WP-V4b.
- Každý worktree má vlastní `E2E_PORT` (tabulka níže). Hra nemá databázi.

## Balíčky a vlny

| Balíček | Obsah | Hranice | Závisí na | Model |
|---|---|---|---|---|
| WP-R1 | Odměny: logika a uložení. Mince, ceny pomoci, katalog a sloty, koupě a použití, denní řada, zdvojení, cíl „do další odměny“, nová verze uložení s migrací. Unit testy. BRIEF §3 (pomoc), §7 (Mince), §14 | `src/game/logic`, `src/game/storage`, `docs/specs/logic`, `docs/specs/storage`, BRIEF §3, §7, §14 | – | sonnet |
| WP-C | Kontrakt: místo odměny (`help_fifty`, `help_time`, `skip`, `double`, `daily`) v `RewardedAdRequest` a v `rewarded_ad_outcome`, nové události (výdělek a útrata mincí, koupě a použití vzhledu, vyzvednutí denní odměny). `docs/plan/API.md`. Volání v `src/app/skip.ts` doplní místo `skip`, aby šel build | `src/platform/types.ts`, `docs/plan/API.md`, jeden řádek `src/app/skip.ts` | – | sonnet |
| WP-R2 | Reklama za odměnu podle místa podle kontraktu WP-C v `RewardedAdRequest` a v `rewarded_ad_outcome`, nové události. Adaptéry local, Poki a CrazyGames, mapování `measure`, `?ad=` lokálně pro všechna místa. API.md, BRIEF §12 a §13 | `src/platform` kromě `types.ts`, `docs/specs/platform`, BRIEF §12, §13 | WP-C | sonnet |
| WP-D | Návrh zbylých obrazovek ve stylu B (úvod se vstupem do obchodu, úrovně, mapa, detail města, sbírka, denní výzva, nastavení, pauza, potvrzení, ostatní okna), snímky do `approved/`, doplnění STYLE.md a FEEL.md. Schvaluje manažer | `docs/design/` | – | visual-designer (opus) |
| WP-V1 | Herní obrazovka a stav po odpovědi ve stylu B: trasa, karta otázky, čip sázky, dlaždice, K15, 821 × 462, vzhledy na herní obrazovce, žolíky s cenou a okno pomoci (mince i video, bez reklam, málo mincí), přeskočení v okně pomoci, zvuk mince. Tokeny B. E2E podle „Dopad na stavbu“. BRIEF §8–§11 | `src/game/render`, `src/ui/dialog.ts`, `src/ui/windowBar.ts`, `src/app/play.ts`, `src/app/skip.ts`, `src/app/gameController.ts`, `src/game/feedback`, `src/styles`, `src/i18n` (klíče `play.*`, `help.*`), `e2e` dotčené testy | R1, R2 | sonnet |
| WP-V2 | Souhrn ve stylu B: hvězdy, skóre, karta mincí, zdvojení za video, ukazatel „do další odměny“, seznam měst, nové kusy, akce. Nízký rám | `src/ui/gameSummary.ts`, `src/ui/stars.ts`, `src/ui/stamps.ts`, `src/app/games.ts`, `src/i18n` (klíče `summary.*`), `e2e` souhrnu | V1 | sonnet |
| WP-V3 | Obchod (náhled, katalog, stavy, koupě) a okno denní odměny nad úvodem. Vstup do obchodu ze souhrnu (navázání na V2) a z úvodu | nové `src/ui/shop.ts`, `src/ui/dailyReward.ts`, `src/app/app.ts` (navigace), `src/ui/title.ts` jen tlačítko „Obchod“, `src/i18n` (klíče `shop.*`, `dailyReward.*`), nové e2e | V1, R1, R2; vstup z úvodu po WP-D | sonnet |
| WP-V4a | Úvod, úrovně, nastavení a okna podle WP-D | `src/ui/title*.ts`, `levels.ts`, `settings.ts`, `dialog.ts`, `storageNotice.ts`, `gameChange.ts`, `moreContent.ts`, `src/i18n`, dotčené e2e | WP-D, V1 | sonnet |
| WP-V4b | Mapa, detail města, sbírka a denní výzva podle WP-D. | `src/ui/map.ts`, `europeMap.ts`, `collection.ts`, `daily.ts`, `src/styles`, `src/i18n`, dotčené e2e | WP-D, V1 | sonnet |
| Celek | Kontrola celku podle `orchestrate` §6: reviewer (opus) nad `design/visual-direction...release/style-b-rewards`, QA toků, kontrola buildu designérem proti `approved/`, Codex. Pak snímky buildu a video jednoho kola pro Petra | – | vše | – |

**Vlny a souběh** (Petr 10. 12.: bez limitu počtu agentů; souběžně vše, co nesahá na stejné soubory a nezávisí na sobě):
1. WP-R1 a WP-C souběžně, po sloučení WP-C pak WP-R2 (vedle doběhu WP-R1). Logika a uložení jsou nezávislé na platformě.
2. WP-V1 a WP-D souběžně (kód herní obrazovky proti návrhu v `docs/design/`).
3. Po sloučení WP-V1 souběžně WP-V2, WP-V4a a WP-V4b (jiné soubory obrazovek; konflikty v `i18n` a `tokens.css` řeší manažer při merge).
4. WP-V3 po WP-V2 (oba sahají na navigaci ze souhrnu). Po sloučení V4a, V4b a V3 odstraní nepoužité tokeny Denního přístavu malý balíček WP-T (sonnet).
5. Kontrola celku, opravy ve `wp/release-*`, snímky a video, předání řediteli.

Pořadí drží Petrovo pořadí a na žádnou obrazovku se nesahá dvakrát: herní obrazovka jen ve V1, souhrn jen ve V2 a úvod jen ve V4a (V3 na úvod přidá jen vstup do obchodu podle návrhu WP-D).

Pojistka (pravidla, „Výběr modelu“): balíček, který sonnet dvakrát nedotáhne nebo ve kterém review najde blocker či major, přebírá opus. Zapíše se to do LOG.

## Prostředí

| Balíček | Worktree | Větev | `E2E_PORT` |
|---|---|---|---|
| WP-C | `.worktrees/c` | `wp/c-reward-contract` | 43491 |
| WP-T | `.worktrees/t` | `wp/t-token-cleanup` | 43481 |
| WP-R1 | `.worktrees/r1` | `wp/r1-rewards-logic` | 43411 |
| WP-R2 | `.worktrees/r2` | `wp/r2-rewarded-ads` | 43421 |
| WP-V1 | `.worktrees/v1` | `wp/v1-play-screen` | 43431 |
| WP-V2 | `.worktrees/v2` | `wp/v2-summary` | 43441 |
| WP-V3 | `.worktrees/v3` | `wp/v3-shop-daily` | 43451 |
| WP-V4a | `.worktrees/v4a` | `wp/v4a-title-levels` | 43461 |
| WP-V4b | `.worktrees/v4b` | `wp/v4b-map-collection` | 43471 |
| integrace | hlavní kopie | `release/style-b-rewards` | 43401 |

Plán schválil arbitr 10. 12. 2026 s podmínkami, které jsou zapracované (LOG).
