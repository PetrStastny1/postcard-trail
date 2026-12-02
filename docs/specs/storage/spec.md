# Specifikace oblasti storage: uložení nového formátu

Verzované uložení hry podle obtížnosti (varianta A) nad `KeyValueStore` adaptéru ([`src/platform/types.ts`](../../../src/platform/types.ts)). Pravidla jsou v [NAVRH-MIX.md](../../game/NAVRH-MIX.md) („Ukládání a dvě karty“, „Uložený postup dnešních hráčů“, kritéria 7, 10 a 11), logika, kterou uložení používá, v [logic/spec.md](../logic/spec.md) §4. App používá jen `PlayerSave` (WP4). Uložení verze s trasami (`GameStorage`, `schema.ts`, `gameStorage.ts`) je smazané; jeho oddíly čte už jen migrace přes `routeSave.ts` (U9).

## Moduly

| Soubor | Obsah |
|---|---|
| `src/game/storage/sectionStore.ts` | kódování oddílu `{ version, data }`, paměťová náhrada a jednorázové upozornění (`SectionStore`) |
| `src/game/storage/playerSaveSchema.ts` | klíče, nastavení, validace oddílů nového formátu a rozehrané hry, `ownsActiveGame`, sdílené validátory (`isPlayState`, `isUtcDate` …) |
| `src/game/storage/playerSave.ts` | `PlayerSave`: uložení jedné karty, migrace (U9) a dokončení hotové hry (U8) |
| `src/game/storage/routeSave.ts` | jen pro migraci: klíče, typy a validace oddílů verze s trasami (`progress`, `daily-results`, `active-run`) a pravidla, kterými se před převodem započte dohraná stará trasa nebo denní výzva (`applyCompletedCityRun`, `recordDailyRun`); nic nezapisuje |

## Požadavky

- **U1 Oddíly.** Každé pole `PlayerProgress` má vlastní klíč (bez prefixu `postcard-trail:`, ten přidává adaptér): `correct-questions`, `played-questions`, `level-rounds`, `games`, `legacy-stars`, `unlocked-levels`, `legacy-postcards`, `last-played-city`, `last-played-level`. Dále `daily-scores` (výsledky x/5, u nových i s výsledky pěti otázek dne, a staré x/3), `active-game` (`{ ownerTabId, game }` nebo `null`), `route-migration` (`{ formatNoticePending }`) a beze změny `settings`. Hodnota je JSON `{ "version": 1, "data": … }`. Verze je verze formátu oddílu; všechny dnešní oddíly mají verzi 1. Staré klíče `progress`, `daily-results` a `active-run` se po migraci jen čtou, nikdy nemažou ani nepřepisují.
- **U2 Validace po oddílech.** Každý oddíl se validuje zvlášť. Poškozený nebo chybějící oddíl dostane výchozí hodnotu (`firstPlayerProgress(catalog)` po polích, prázdné výsledky, žádná hra) a ostatní zůstanou. Uvnitř oddílu se zahodí jen nevalidní záznamy: prázdné nebo neřetězcové ID, hra s neznámou úrovní nebo se správnými mimo celá čísla 0–10, datum, které není skutečné `YYYY-MM-DD`, výsledek dne se správnými mimo 0–`questionCount` nebo s `questionCount` jiným než 3 a 5, neznámá úroveň. Výsledky otázek dne (`questions`) zůstanou jen u konzistentního výsledku: `questionCount` 5, právě 5 položek s neprázdným `cityId` a `questionId` a platným `outcome` a počet `correct` mezi nimi rovný `correct`; jinak se zahodí jen ony a skóre dne zůstane bez nich. Přidání výsledků otázek je aditivní, oddíl `daily-scores` má dál verzi 1 a starší záznamy bez nich se čtou beze změny. Kolo úrovně s neplatným číslem dostane kolo 1 z katalogu jen pro tuto úroveň. Lehká je vždy odemčená. Poslední město s `questionNumber` mimo 1–10 nebo neceločíselným časem je `null`. Načtené hodnoty mají normalizovaný tvar slučovacích funkcí logiky (seřazené a bez duplicit).
- **U3 Rozehraná hra.** Uložená hra se použije, jen když má tvar `GameState` a konzistentní pole: podmínky stavu, který hraje reducer (`isPlayState`: rozsah `stopIndex`, čtyři různé volby se správnou volbou, výčtové hodnoty, počet výsledků `stopIndex` ve fázích `loading` a `question` a `stopIndex + 1` ve fázích `feedback` a `summary`, výsledek na pozici `i` patří otázce `stops[i]`, skryté volby jen z aktuální otázky a nikdy její správná, `correct` rovný počtu výsledků `correct`, souhrn jen na poslední otázce) a navíc: neprázdné `gameId`, celočíselné `startedAtMs` ≥ 0, `progressAtStart` se známými kusy a úrovněmi, každá otázka s neprázdným `cityId`, známou úrovní a booleovským `hidesCityBeforeAnswer`; hra úrovně má 10 otázek své úrovně s číslem kola ≥ 1 a `daily: null`, denní výzva 5 otázek v úrovních L, L, T, T, E s číslem kola `null`, `level: null` a platným `daily`. Jinak platí jako žádná hra.
- **U4 Novější verze.** Oddíl s celočíselnou verzí vyšší než 1 se nepoužije ani nepřepíše; relace s ním pracuje v paměti a nabídne jednorázové upozornění (rozhodnutí LOG 26. 11. přenesené do nového formátu); novější verze se zjišťuje i před zápisem oddílu, který ještě nebyl načtený. Chybějící, nečíselná nebo nevalidní verze a nečitelný JSON jsou poškozená data, smí se přepsat a upozornění nevyvolají.
- **U5 Započtení a slučování (K7, K11).** Každý zápis postupu spočítá `applyGame` nad právě uloženým postupem a každý oddíl zapíše jako sloučení uložené hodnoty s novou funkcí logiky: množiny `mergeIdSet`, kola `mergeLevelRounds` (vyšší kolo, při shodě sjednocení), hry `mergeGames`, odemčené úrovně `mergeUnlockedLevels`, poslední město `mergeLastPlayedCity`, poslední úroveň `mergeLastPlayedLevel`, hvězdy z předchozí verze `mergeLegacyStars`, denní výsledky `mergeDailyScores` (uložený výsledek data vyhrává celý, i s výsledky otázek nebo bez nich). Oddíl, jehož sloučená hodnota se nezměnila, se nezapisuje. Opakované započtení, obnovení stránky ani zápis jiné karty mezi čtením a zápisem tak nic nezíská dvakrát a nic neztratí.
- **U6 Jedna hra a vlastnictví mezi kartami.** Úložiště drží nejvýš jednu rozehranou hru (úrovně nebo denní výzvy). Hra nese ID karty, která ji naposled začala (`startGame`) nebo obnovila (`resumeGame`). Načtení stránky hru nepřebírá. Kontrolní bod, zahození a dokončení se provedou jen tehdy, když uložená hra má stejné `gameId` a vlastníkem je tato karta; jinak se nic nezapíše a metoda vrátí `notOwner`. Vlastnictví se ověří znovu těsně před zápisem nebo odstraněním hry: když jiná karta hru převzala nebo začala novou, zatímco se slučovaly oddíly, uložená hra se nezmění a metoda vrátí `notOwner`; výsledky započtené před převzetím zůstanou započtené, slučování to dovoluje. `ownsActiveGame(event.newValue, tabId)` nad klíčem `active-game` je pro app rozhodující při události `storage`, `isActiveGameOwner()` může app použít navíc při `visibilitychange`; `false` z kteréhokoli zdroje znamená hru v kartě zastavit.
- **U7 Kdy se započítává.** `startGame` započte start hry úrovně (poslední hraná úroveň), `saveGameCheckpoint` všechny výsledky, které hra zatím ukázala, `discardGame` totéž a hru odstraní (nezobrazené otázky zůstanou v kole), `completeGame` hotovou hru (záznam hry a odemčení, u denní výzvy výsledek dne k datu startu) a pak ji odstraní. Odstraní se jen tehdy, když je uložená hra pořád tatáž; hra, kterou mezitím začala jiná karta, zůstane. `completeGame` hry mimo fázi `summary` vyhodí `Error` (chyba volajícího).
- **U8 Otevření uložení.** Konstruktor `PlayerSave` nejdřív jednou migruje uložení verze s trasami (U9) a pak sám dokončí uloženou hru ve fázi `summary` bez ohledu na vlastníka (je hotová a nic se v ní už nezmění): odměny započte a hru odstraní, souhrn se nevrací. Opakované otevření nic nezdvojí. Přenáší rozhodnutí LOG 26. 11. („hotová hra ve fázi souhrnu se při startu sama dokončí“).
- **U9 Migrace (K10).** Když oddíl `route-migration` chybí nebo je poškozený, uložení převede staré oddíly: platné `progress` přes `migrateRouteProgress` na hvězdy z předchozí verze (součet nejlepších), pohlednice z předchozí verze a odemčené úrovně (dohrané město → Těžká, město s ≥ 2 ★ → Expert); platné `daily-results` přes `migrateRouteDailyResults` na výsledky x/3 (série dnů zůstává); nastavení zůstávají pod stejným klíčem beze změny. Zapisují se jen tyto tři oddíly postupu a denní výsledky, vždy sloučením s uloženou hodnotou; kola úrovní, otázky a mapa začínají od nuly a migrace na ně nesahá. Starý průchod ve fázi `summary` se před převodem započte (`applyCompletedCityRun`, `recordDailyRun`), aby nic získaného nepřišlo; nedokončený starý průchod nebo denní výzva se zahodí a `route-migration` dostane `formatNoticePending: true`. Poškozené staré oddíly se nepřevedou, ostatní ano. Nakonec se zapíše `route-migration`, jen když ho mezitím nezapsala jiná karta (její stav oznámení, třeba už potvrzený, zůstane); další otevření už staré klíče nečte. Druhá karta, která migruje současně, sloučí stejné hodnoty, takže nic nezdvojí.
- **U10 Oznámení o novém formátu.** `formatNoticePending()` vrací `true`, dokud app oznámení „Hra má nový formát. Pohlednice a hvězdy zůstávají.“ nepotvrdí přes `confirmFormatNotice()`. Text oznámení patří do i18n app (WP4).
- **U11 Nedostupné úložiště.** Výjimka z `read` nebo `write` neprojde ven, dotčený oddíl se do konce relace drží v paměti a upozornění (`takeUnavailableNotice()`) se nabídne právě jednou za relaci. Když se při dokončení nepodaří zapsat některý oddíl odměn, hra v úložišti zůstane (oddíl `active-game` od té chvíle jen v paměti, relace ji nevidí a druhé dokončení vrátí `notOwner`) a po obnovení stránky ji U8 dokončí; slučování zajistí, že se nic nezdvojí (rozhodnutí LOG 26. 11.).

## Scénáře (testy v `src/game/storage/playerSave.test.ts`)

- Prázdné úložiště → `firstPlayerProgress`, žádné výsledky, hra ani oznámení; zapíše se jen `route-migration`.
- Dohraná hra úrovně a denní výzva → každý oddíl pod vlastním klíčem s `{ version: 1, data }`.
- Nečitelný JSON v jednom oddílu a nevalidní záznamy v ostatních → jen ten oddíl výchozí, jen nevalidní záznamy zahozené, bez upozornění.
- Oddíly `games` a `daily-scores` s verzí 2 → nepoužité a nepřepsané, relace čte své hry a výsledky z paměti, upozornění jednou. Verze `0`, `"1"`, chybějící → přepsatelné bez upozornění.
- Hra úrovně i denní výzva uložené uprostřed s probíhajícím pokusem o reklamu → nová relace je načte beze změny a obnoví v pauze bez pokusu.
- Karta B obnoví hru karty A → `ownsActiveGame` A `false`, B `true`; kontrolní bod, zahození i dokončení z A vrátí `notOwner` a nic nezapíšou.
- 21 nekonzistentních her (počet otázek, druh, úroveň, `daily`, ID, čas, `progressAtStart`, pole otázky, výsledky, fáze, pořadí úrovní denní výzvy) → žádná hra, postup zůstane; konzistentní hry v různých fázích se načtou beze změny.
- Kontrolní bod po každém výsledku → postup roste průběžně; opakovaný kontrolní bod a starší stav hry nezmění žádný oddíl postupu; obnovení uprostřed a dohrání → postup se rovná `applyGame` obou her, souhrn ukáže pohlednice získané v této hře, druhé dokončení `notOwner`.
- Zahozená hra → zobrazené výsledky započtené v otázkách i kole, bez záznamu hry a odemčení.
- Hra ve fázi `summary` uložená kontrolním bodem → další otevření ji dokončí (hra úrovně: záznam a Těžká, denní: výsledek x/5), třetí otevření nic nezmění.
- K11: karta A dokončuje hru a mezi jejím čtením a zápisem karta B začne a hraje jinou hru a jiná karta posune kolo Těžké na 2 → sjednocené otázky a kola, kolo 2 zůstane, poslední město a úroveň podle pozdějšího startu, hra B zůstane uložená a vlastněná B.
- K11: dva výsledky dne ze dvou karet → zůstane první uložený i s výsledky svých otázek.
- Výsledky otázek dne: konzistentní → načtou se; 4 nebo 6 položek, neplatný výsledek, prázdné `cityId`, neřetězcové `questionId`, `null` položka, objekt místo pole, počet správných jiný než skóre, výsledky u x/3 → skóre bez nich; čtení oddíl nepřepíše. Dohraná denní výzva dne, který už má výsledek bez výsledků otázek → záznam zůstane bez nich.
- Jiná karta hru obnoví nebo začne novou během slučování kontrolního bodu nebo zahození karty A → A vrátí `notOwner`, uložená hra karty B zůstane.
- Druhá karta během migrace karty A migruje a potvrdí oznámení → A oznámení nepřepíše, zůstane potvrzené.
- K10: uložení verze s trasami → hvězdy 3, pohlednice, Těžká i Expert, výsledky x/3, nastavení beze změny, staré klíče beze změny; druhá karta i pozdější hra nic nezdvojí. Jedno město s 1 ★ → jen Těžká. Nedokončený průchod → oznámení do potvrzení, i v druhé kartě. Průchod ve fázi `summary` → započtený bez oznámení. Poškozené staré oddíly → nepřevedené, ostatní převedené. Opakovaná migrace nad hraným uložením → beze změny.
- Úložiště, které vždy vyhazuje → celá hra v paměti, upozornění jednou. Zápis `games` selže → dokončení `completed`, hra v úložišti zůstane, po obnovení se dokončí jednou.

## Rozhraní

```ts
// sectionStore.ts
export const schemaVersion = 1
export type DecodedSection = { status: 'usable'; data: unknown } | { status: 'newer' } | { status: 'damaged' }
export function encodeSection(data: unknown): string // {"version":1,"data":…}
export function decodeSection(stored: string | null): DecodedSection
export class SectionStore {
  constructor(store: KeyValueStore)
  read(key: string): unknown // data použitelného oddílu, jinak undefined
  write(key: string, data: unknown): void // nepřepíše novější oddíl
  failed(key: string): boolean // volání úložiště pro oddíl v této relaci selhalo
  detach(key: string): void // oddíl dál jen v paměti
  takeUnavailableNotice(): boolean
}

// playerSaveSchema.ts
export const playerSaveKeys = {
  settings: 'settings', correctQuestions: 'correct-questions', playedQuestions: 'played-questions',
  levelRounds: 'level-rounds', games: 'games', legacyStars: 'legacy-stars', unlockedLevels: 'unlocked-levels',
  legacyPostcards: 'legacy-postcards', lastPlayedCity: 'last-played-city', lastPlayedLevel: 'last-played-level',
  dailyScores: 'daily-scores', activeGame: 'active-game', routeMigration: 'route-migration',
} as const
export type PlayerSaveKey = (typeof playerSaveKeys)[keyof typeof playerSaveKeys]
export interface Settings { locale: Locale; soundEnabled: boolean; musicEnabled: boolean; volume: number; vibrationEnabled: boolean; reducedMotion: boolean; untimed: boolean; shownHintIds: string[] } // výchozí: en, zvuk ano, hudba ano, 0.6, vibrace ano, bez animací ne, nečasovaný ne, []; nevalidní pole výchozí, ostatní zůstanou; uložení bez musicEnabled → true
export const defaultSettings: Settings
export interface ActiveGame { ownerTabId: string; game: GameState }
export interface RouteMigration { formatNoticePending: boolean }
export function ownsActiveGame(storedActiveGame: string | null, tabId: string): boolean // čistá, nad StorageEvent.newValue klíče active-game
export function parseSettings(data: unknown): Settings
export function parseIdSet(data: unknown): string[]
export function parseLevelRounds(data: unknown, catalog: Catalog): LevelRounds
export function parseGames(data: unknown): Record<string, GameRecord>
export function parseLegacyStars(data: unknown): number
export function parseUnlockedLevels(data: unknown): Difficulty[]
export function parseLastPlayedCity(data: unknown): LastPlayedCity | null
export function parseLastPlayedLevel(data: unknown): LastPlayedLevel | null
export function parseDailyScores(data: unknown): DailyScores
export function parseActiveGame(data: unknown): ActiveGame | null
export function parseRouteMigration(data: unknown): RouteMigration | null
// isPlayState, isDailyRunInfo, isUtcDate, isCount, isNonEmptyString, isRecord: validace sdílená s routeSave.ts

// playerSave.ts
export type GameWriteResult = 'written' | 'notOwner'
export type GameCompletion = { status: 'completed'; progress: PlayerProgress; summary: GameSummary } | { status: 'notOwner' }
export class PlayerSave {
  constructor(store: KeyValueStore, tabId: string, catalog: Catalog) // migrace (U9) a dokončení hotové hry (U8)
  loadSettings(): Settings
  saveSettings(settings: Settings): void // bez slučování, poslední zápis platí
  loadProgress(): PlayerProgress
  loadDailyScores(): DailyScores
  formatNoticePending(): boolean
  confirmFormatNotice(): void
  loadActiveGame(): GameState | null // beze změny vlastníka, např. pro „Pokračovat“
  isActiveGameOwner(): boolean
  startGame(game: GameState): void // nahradí předchozí hru, započte start, karta se stane vlastníkem
  resumeGame(): GameState | null // restoreRun(uložená), karta se stane vlastníkem
  saveGameCheckpoint(game: GameState): GameWriteResult // započte zobrazené výsledky a uloží hru
  discardGame(game: GameState): GameWriteResult // započte zobrazené výsledky a hru odstraní
  completeGame(game: GameState): GameCompletion // Error mimo fázi summary
  takeUnavailableNotice(): boolean
}
```

```ts
// routeSave.ts: jen migrace, starý režim čte vlastním typem (RunMode z kontraktu platformy už není, krok C2b)
export const storageKeys = { progress: 'progress', dailyResults: 'daily-results', activeRun: 'active-run' } as const
export interface RouteRunStop extends PlayStop { routeStopNumber: number } // 1–10
export interface RouteRun extends PlayState { runId: string; mode: 'city' | 'daily'; cityId: string; daily: DailyRunInfo | null; stops: RouteRunStop[] }
export interface ActiveRun { ownerTabId: string; run: RouteRun }
export const emptyProgress: Progress // typ Progress z logic/migration.ts
export const emptyDailyResults: DailyResults
export function mergeProgress(a: Progress, b: Progress): Progress // sjednocení měst a pohlednic, maximum hvězd
export function mergeDailyResults(stored: DailyResults, incoming: DailyResults): DailyResults // uložený výsledek data vyhrává
export function applyCompletedCityRun(progress: Progress, run: RouteRun): Progress // dohraná stará trasa: město, hvězdy, pohlednice
export function recordDailyRun(results: DailyResults, run: RouteRun): DailyResults // Error mimo dohranou starou denní výzvu
export function parseProgress(data: unknown): Progress // po záznamech: hvězdy 0–3, neprázdná ID
export function parseDailyResults(data: unknown): DailyResults // po záznamech: skutečné datum, správně 0–3
export function parseActiveRun(data: unknown): ActiveRun | null // starý průchod: 10 zastávek města nebo 3 denní, konzistence přes isPlayState
```

Použití v app:

- Jedna instance `PlayerSave` na kartu, vytvořená při startu s katalogem z `src/content/catalog.json`. Po vytvoření app zkontroluje `formatNoticePending()` a `takeUnavailableNotice()`.
- Nová hra: `dealLevelGame` nad `loadProgress()`, `startLevelGame` (nebo `startDailyGame`) s `startedAtMs` neklesajícím proti poslední uložené hře (API.md), pak `startGame(game)`.
- Po každém výsledku a při pauze nebo skrytí stránky `saveGameCheckpoint(game)`; `notOwner` znamená zastavit hru v této kartě.
- Na souhrnu `completeGame(game)` a zobrazit `summary`; „Zahodit“ volá `discardGame(game)` s aktuálním stavem.
- Postup, sbírka, mapa a úvod se počítají z `loadProgress()` a `loadDailyScores()` funkcemi z `collection.ts`. Vrácené hodnoty se nemění na místě.
- `GameState` je jediný zdroj stavu hry; uložení z něj nic nepočítá samo, jen přes `applyGame` a `recordDailyGame`.

Jedna instance patří jedné kartě. Neuchovává postup v paměti, každé čtení jde do `KeyValueStore`; jen oddíl, jehož volání selhalo nebo má novější verzi, se do konce relace čte a zapisuje v paměti.
