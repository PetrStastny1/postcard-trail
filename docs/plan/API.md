# Rozhraní mezi oblastmi

Kontrakty v kódu: [`src/content/types.ts`](../../src/content/types.ts) a [`src/platform/types.ts`](../../src/platform/types.ts). Mění je jen ředitel. Oblast, která potřebuje změnu, se zastaví a vrátí návrh.

Sdílené soubory `package.json`, `package-lock.json`, `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`, `.github/` a `index.html` (do vlny 2) vlastní ředitel. Oblast, která potřebuje závislost nebo skript, si o ně řekne.

## Skripty

| Skript | Co dělá |
|---|---|
| `npm run validate:content` | `tools/content/validate.ts`, neplatný obsah ukončí proces s chybou. Je součástí `test` i `build`. |
| `npm run content:import` | `tools/content/import.ts`, převede `docs/game/cities/*.md` do `src/content/routes/*.json` a `src/content/catalog.json`. |
| `npm run content:placeholders` | `tools/content/placeholders.ts`, vytvoří zástupné scény a `public/scenes/placeholders.json`. |
| `npm run build:poki`, `npm run build:crazygames`, `npm run build:crazygames:full` | Portálový build (`VITE_PLATFORM`), relativní `base`. CrazyGames: Basic Launch bez reklam do `dist/crazygames/`, Full Launch do `dist/crazygames-full/` (`VITE_CRAZYGAMES_LAUNCH`). |
| `npm test` | Validace obsahu a `node --test` nad `src/**/*.test.ts` a `tools/**/*.test.ts`. |
| `npm run test:e2e` | Playwright, port z `E2E_PORT`. |

## content → logic, app

- `src/content/catalog.json` a `src/content/catalog.ts`: `export const catalog: Catalog`. Malý, načítá se staticky. Datum `effectiveUtcDate` první verze je jen tady.
- `src/content/routes/<cityId>.json`: generovaná data trasy, commitují se. Importér přenáší texty z `docs/game/cities/*.md` 1:1.
- `Stop.place` je text výsledku. U 30 zastávek obsahuje název správné volby, proto se na obrazovce otázky nesmí objevit v textu ani v přístupných názvech (BRIEF §10, rozhodnutí arbitra v LOG). Validátor ho na únik nekontroluje.
- Souřadnice měst jsou v `tools/content/city-coordinates.json` (Wikidata P625). Městské soubory je nemají; každý nový balík měst doplní řádek do této tabulky.
- `src/content/index.ts`: `loadRoute(cityId: string): Promise<Route>`, každá trasa ve vlastním chunku (lazy-load).
- `public/scenes/<stopId>.webp`: scéna WebP 1024 × 1024. Finální nejvýš 350 000 B s kvalitou volenou po scénách na SSIMULACRA 2 ≥ 70 (BRIEF §9), zástupné nejvýš 150 000 B. Zástupné i finální mají stejnou cestu a formát.
- `public/scenes/placeholders.json`: `{ "stopIds": string[] }`, seznam scén, které jsou zatím zástupné. Po dodání finální scény se ID ze seznamu odebere. Aplikace podle něj zobrazí pod scénou viditelný `sceneAlt`.
- Validátor kontroluje i texty `src/i18n/*.json`, pokud existují (žádný text před odpovědí neobsahuje název správné volby). Oblast app ho musí udržet zelený.
- `CatalogCity.questionIds: Record<Difficulty, string[]>`: ID zastávek města po úrovních (`easy` 4, `hard` 4, `expert` 2), každý seznam v pořadí městského souboru. Generuje ho importér z tras a validátor ověří, že přesně odpovídá `stops` trasy (stejná ID, úrovně i pořadí). Pole je povinné. Pořadí v úrovni je pořadí, se kterým počítá denní výzva ([NAVRH-MIX.md](../game/NAVRH-MIX.md), „Denní výzva“: q-tá otázka města v úrovni).
- `Stop.hidesCityBeforeAnswer?: true`: otázka na stát nebo vlajku (BRIEF §5). Před výsledkem se na obrazovce otázky ani pauzy nesmí ukázat název ani poloha města: hlavička, přelet, sázka, alternativní text ani čtečka ([NAVRH-MIX.md](../game/NAVRH-MIX.md), „Otázky na vlajku“). Zdroj je pevný seznam ID v importéru `tools/content/import.ts` (`P01`, `PAR02`), nikoli městské soubory. U ostatních zastávek pole chybí. Validátor ověří, že příznak mají právě `P01` a `PAR02`.
- Logika z katalogu používá `orderedCityIds` verze (výběr měst, denní výzva) a `questionIds` měst: kola úrovní a výběr 10 měst a otázek ([NAVRH-MIX.md](../game/NAVRH-MIX.md), „Balíček“), denní výzvu (slot podle úrovně a pořadí q) a mapu znalostí a sbírku po úrovních. Trasu (`loadRoute`) načítá až app pro hrané otázky; logika ji dostává hotovou.

## logic → app

Logika je čistá: bez DOM, bez `Date.now()`, `Math.random()` a bez přístupu k úložišti. Čas, náhodu, ID a úložiště dostává zvenku. Přesné podpisy dokumentuje oblast logic v `docs/specs/logic/spec.md` a app je po integraci vlny 1 používá.

- **Hra** (`src/game/logic/run.ts`): stav otázek `PlayState` (`initialPlayState`, obnova `restoreRun`) a reducer `reduceRun(run, action)`. Akce v běžící otázce nesou `elapsedMs` od posledně započtené akce, takže reducer nejdřív vyhodnotí vypršení. Akce nesou ID kola a pokusu o reklamu, opakované vstupy se ignorují.
- **Datum a série dnů** (`src/game/logic/daily.ts`): datum UTC z času, volba verze katalogu, FNV-1a 32bit, číslo dne a série dnů. Permutace voleb je v `src/game/logic/choiceOrder.ts`.
- **Uložení** (`src/game/storage/`): nad `KeyValueStore` z adaptéru. Verzované schéma, validace po oddílech, migrace, slučování odměn, paměťová náhrada s jednorázovým upozorněním. Vlastnictví průchodu mezi kartami řeší čistou funkcí nad uloženými daty a ID karty. Události prohlížeče (`storage`, `visibilitychange`) obsluhuje app a volá tyto funkce.

- **Nový formát (varianta A)**: kola úrovní a výběr hry (`levelRounds.ts`), hra úrovně a denní výzvy (`game.ts`, `dailyChallenge.ts`, reducer `reduceRun` z `run.ts` generický nad `PlayState`), postup hráče, hvězdy, odemykání a slučování oddílů (`playerProgress.ts`), sbírka, sázka, mapa znalostí, údaje úvodu a souhrn hry (`collection.ts`) a migrace dnešního uložení (`migration.ts`). Pravidla a podpisy jsou v [`docs/specs/logic/spec.md`](../specs/logic/spec.md) §4. App volá `applyGame` hned po startu hry, po každém výsledku a v souhrnu; čas startu hry (`startedAtMs`) předává neklesající (nejméně o 1 ms vyšší než start poslední uložené hry), protože na něm stojí poslední město a poslední úroveň.

## platform → app

- `src/platform/index.ts`: `createPlatform(): PlatformAdapter` podle `import.meta.env.VITE_PLATFORM` (`local` výchozí, `poki`, `crazygames`).
- Lokální adaptér ve vývojovém režimu (`import.meta.env.DEV`, tedy i v e2e) čte chování reklamy z parametru adresy `?ad=completed|cancelled|unavailable|interrupted|duplicate|late` a `?ads=none` pro předem známou nedostupnost. V produkčním buildu bez SDK hlásí nedostupnost. Události měření drží v paměti a ve vývojovém režimu je vystaví pro export a testy.
- `store` lokálního adaptéru je `localStorage` pod klíčem s prefixem `postcard-trail:`. Adaptér CrazyGames po `init()` přepne na SDK.data se stejnými klíči, když je zapnuté Progress Save; hra proto čte úložiště až po `init()`.
- Měření (`AnalyticsEvent` v `src/platform/types.ts`, kroky C2 a C2b): `GameMode = 'easy' | 'hard' | 'expert' | 'daily'` (hra úrovně nebo denní výzva).
  - `game_started` (`mode`, `resumed`: nová hra, nebo obnovená),
  - `question_resolved` (`cityId`, `index` 1–10 u hry úrovně a 1–5 u denní výzvy, `mode`, `outcome`),
  - `game_completed` (`mode`, `correct`, `stars`; denní výzva posílá `stars: 0`),
  - `game_left` (`mode`, `index` jako u `question_resolved`, `reason` `abandoned` | `paused`),
  - `lifeline_used` (`lifeline`, `mode`),
  - `stamp_earned` (`cityId`, `stamp` `silver` | `gold`),
  - `level_unlocked` (`level` `hard` | `expert`).

  Dále `rewarded_ad_outcome` (`placement`, `outcome`), `daily_completed` (`utcDate`, `correct`) a `postcard_unlocked` (`cityId`). Jiné události kontrakt nemá; `question_resolved` a `lifeline_used` nesou `mode: GameMode`.

  Odměny (kontrakt WP-C, chování podle místa dělá WP-R2, logiku mincí WP-R1). Události nenesou žádný identifikátor hráče:
  - `RewardPlacement = 'help_fifty' | 'help_time' | 'skip' | 'double' | 'daily'` je místo, pro které se video nabízí. `RewardedAdRequest.placement` je povinné a adaptér ho jen přenáší; jedno video dá jednu odměnu pro své místo.
  - `rewarded_ad_offered` (`placement`): hráči se zobrazila nabídka videa pro místo (jen když `rewardedAdsOffered()` je `true`).
  - `rewarded_ad_outcome` (`placement`, `outcome`): výsledek žádosti o video pro místo.
  - `coins_earned` (`amount`, `reason`): `reason` je `answer` | `star` | `collection` (nový kus sbírky) | `level_unlock` | `daily` | `double`. `amount` je kladné; zdvojení po videu je samostatná událost s `reason: 'double'` a částkou navíc.
  - `coins_spent` (`amount`, `reason`): `reason` je `help_fifty` | `help_time` | `skip` | `cosmetic`. Koupě vzhledu posílá `coins_spent` s `cosmetic` i `cosmetic_bought`.
  - `cosmetic_bought` (`cosmeticId`, `price`): `cosmeticId` je id z katalogu vzhledů.
  - `cosmetic_equipped` (`cosmeticId`, `slot`): `slot` je `marker` (značka na trase) | `frame` (rám scény) | `card` (motiv karty otázky). Posílá se při každém použití, tedy i hned po koupi.
  - `daily_reward_claimed` (`day` 1–7, `coins` = připsaná částka včetně případného zdvojení, `doubled`). Vedle ní jde `coins_earned` s `reason: 'daily'` a stejnou částkou. Zdvojení denní odměny se hlásí jen jako `daily_reward_claimed` a `coins_earned` s `reason: 'daily'` a celou částkou; `reason: 'double'` je jen pro zdvojení odměny za hru.

  Lokální adaptér i oba portály události ve vývojovém buildu zaznamenají (`recordedEvents()`), CrazyGames vlastní události neposílá (S7.2). Poki je posílá přes `measure(category, what, action)` jako ostatní události v S7.1; signály `gameplayStart`/`gameplayStop` posílá app sama, události měření je nespouštějí:

  | Událost | `measure` |
  |---|---|
  | `game_started`, `resumed: false` / `true` | `('game', mode, 'start')` / `('game', mode, 'resume')` |
  | `game_completed` | `('game', mode, 'complete')` |
  | `question_resolved` | `(\`${mode}-stop\`, String(index), outcome)` |
  | `game_left` | `(\`${mode}-stop\`, String(index), \`left-${reason}\`)` |
  | `lifeline_used` | `('lifeline', lifeline, 'used')` |
  | `stamp_earned` | `('stamp', cityId, stamp)` |
  | `level_unlocked` | `('level', level, 'unlocked')` |
  | `postcard_unlocked` | `('postcard', cityId, 'unlocked')` |
  | `rewarded_ad_offered`, `rewarded_ad_outcome`, `daily_completed` | neposílá se (Poki měří reklamy samo, denní dokončení pokrývá `game_completed` s `mode: 'daily'`) |
  | `coins_earned`, `coins_spent`, `cosmetic_bought`, `cosmetic_equipped`, `daily_reward_claimed` | neposílá se. Důvod: `measure` má jen tři textová pole bez čísla, takže částky ani den řady neunesou; počty by šlo poslat jen jako zvláštní řetězce a Poki je v dashboardu stejně jen počítá. Metriky mincí a vzhledů se dohledají v lokálním záznamu (`recordedEvents()`) a po rozhodnutí o vlastním sběru. Jiné mapování než „neposílá se“ je změna kontraktu. |
- `src/game/feedback/`: zvuk (Web Audio syntéza) a vibrace pro podněty `choice`, `correct`, `wrong`, `postcard` a hudba (dvě smyčky z `public/music/`). Hlasitost, ztlumení po dobu reklamy a respektování nastavení. Přesné rozhraní je v `docs/specs/platform/spec.md` (P8 až P11).
- Feedback: `createFeedback(settings: { sound, music, vibration }, musicUrls: Record<MusicTrack, string>)`, kde `MusicTrack = 'menu' | 'game'`. Vedle `unlock`, `play`, `setSoundEnabled`, `setVibrationEnabled`, `muteForAd`, `restoreAfterAd` a `setPortalMuted` má `setMusicEnabled(enabled)`, `setMusicTrack(track)`, `prefetchMusicTrack(track)` (stáhne skladbu přednostně, nic nemění na tom, co hraje, platí do dalšího `setMusicTrack`), `setPageHidden(hidden)` a `holdMusicDownloads(): () => void` (dokud trvá aspoň jeden hold, hudba se nestahuje a rozběhnuté stažení s podporou `Range` se přeruší; vrácená funkce hold uvolní, opakované volání nic nedělá; app ho drží během načítání trasy, aktuální a přednačtené scény, přesná pravidla v `docs/specs/platform/spec.md` S11.7).
- Hudba: hraje přes Web Audio ve stejném `AudioContext` jako podněty (`decodeAudioData`, `AudioBufferSourceNode` s `loop = true` přes celý buffer). Stahuje se až po prvním `unlock()`, nejdřív skladba aktuální obrazovky, a nikdy během načítání trasy nebo scény (scéna má přednost, viz `holdMusicDownloads`), takže není ve startovním payloadu. První stahování po `unlock()` počká na handler téhož vstupu, takže první klik na „Hrát“ stáhne rovnou herní skladbu. Obě skladby se drží jen komprimované; rozbalená je jen ta, která hraje (během prolnutí nebo rozbalování nejvýš ještě jedna), druhá se rozbalí až při přechodu a předchozí se po doznění prolnutí uvolní podle hodin stránky, i v pozastaveném kontextu. Vypnutí hudby rozbalenou skladbu uvolní. App volí skladbu: `menu` na úvodu, mapě, sbírce, denním přehledu a souhrnech, `game` na herní obrazovce včetně jejích oken. Na začátku načítání trasy app volá `prefetchMusicTrack('game')`: menu hraje dál a herní skladba se stahuje přednostně, takže první klik na „Hrát“ stáhne nejdřív ji; začne hrát až s herní obrazovkou. Chyba načtení trasy hudbu nemění. Hrající skladba hraje beze změny, dokud není nová rozbalená, pak se prolnou za 1 s; stejná skladba hraje dál. Hlasitost hudby je 0,25, nejvýš polovina hlasitosti podnětů 0,6. Hudba mlčí, když je vypnutá v nastavení, během reklamy, při portálovém ztlumení a ve skryté stránce (app volá `setPageHidden` při `visibilitychange`). Chyba stažení nebo dekódování hru nezastaví ani nic neukáže (po chybě rozbalení stará skladba ztichne), další pokus je při dalším `unlock()`.
- Nastavení (`src/game/storage/playerSaveSchema.ts`): `Settings.musicEnabled: boolean`, výchozí `true`. Uložené nastavení bez pole se načte s `true` bez migrace a se stejnou verzí schématu, neplatná hodnota se nahradí výchozí. V Nastavení je přepínač „Music“ / „Hudba“ vedle „Sound“ / „Zvuk“.
- Portálové ztlumení: app po `await init()` přečte `portalAudioMuted()`, předá ho feedbacku a odebírá změny přes `onPortalAudioMutedChange()`. Ve feedbacku je to samostatný důvod ztlumení zvuku i hudby, který nepřepisuje uložená herní nastavení zvuku a hudby a má před nimi přednost.

## Prostředí oblastí

| Oblast | Worktree | Větev | `E2E_PORT` |
|---|---|---|---|
| content | `.worktrees/content` | `area/content` | 43311 |
| logic | `.worktrees/logic` | `area/logic` | 43321 |
| platform | `.worktrees/platform` | `area/platform` | 43331 |
| app | `.worktrees/app` | `area/app` | 43341 |

Hra nemá databázi ani backend.
