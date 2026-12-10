# Specifikace oblasti platform

Oblast dodává portálové adaptéry za kontraktem [`src/platform/types.ts`](../../../src/platform/types.ts) a zvukovou a vibrační odezvu a hudbu v `src/game/feedback/`. Kontrakt a [API.md](../../plan/API.md) mění jen ředitel. Rozhodnutí k oblasti jsou v [LOG.md](../../decisions/LOG.md) (záznamy „Platform: …“).

Podklady: BRIEF §3 (tabulka reklam a obnovy), §8 (pocit ze hry), §11 (zvuk), §12 (portál a monetizace), §13 (měření). SDK ověřeno 26. 11. 2026 podle [Poki SDK HTML5](https://developers.poki.com/guide/sdk-html5), [Poki SDK overview](https://developers.poki.com/guide/sdk-overview), [Poki požadavky](https://developers.poki.com/guide/requirements-quality), [Poki herní události](https://developers.poki.com/guide/game-events), [CrazyGames SDK v3](https://docs.crazygames.com/sdk/intro/), [Game module](https://docs.crazygames.com/sdk/game/), [Video ads](https://docs.crazygames.com/sdk/video-ads/) a [požadavky na reklamy](https://docs.crazygames.com/requirements/ads/).

## Veřejné rozhraní pro oblast app

Jiné soubory než níže uvedené jsou vnitřní a app je nemá importovat.

### `src/platform/index.ts`

```ts
export function createPlatform(): PlatformAdapter
```

- Vybere adaptér podle `import.meta.env.VITE_PLATFORM`: `poki`, `crazygames`, jinak `local`. Volba platí pro celý build.
- Vývojový režim je `import.meta.env.DEV` (`npm run dev`, tedy i e2e). Produkční je každý `vite build`.
- Volá se jednou při startu. Pak app zavolá `await adapter.init()` a teprve potom ostatní metody. Portálové adaptéry volání před vyřešením `init()` neposílají do SDK.
- Lokální build (`npm run build`) neobsahuje kód ani adresu SDK Poki a CrazyGames. Portálový build obsahuje jen SDK svého portálu.

### `src/game/feedback/index.ts`

```ts
export type FeedbackCue = 'choice' | 'correct' | 'wrong' | 'postcard'

/** `menu` plays on the title, map, collection, daily overview and summaries, `game` on the game screen. */
export type MusicTrack = 'menu' | 'game'

export interface FeedbackSettings {
  sound: boolean
  music: boolean
  vibration: boolean
}

export interface Feedback {
  /**
   * Call at the start of the handler of every activating player input (`click`, `keydown`), not only the first
   * and not from `pointerdown`: browsers allow audio to start only on an activating input, and a resume that was
   * refused, never finished, or was cut by an iOS interruption is retried only on the next call. Creates the audio
   * context if there is none and asks a halted one to resume; a cue played in the same listener before its first
   * `await` still sounds. Starts loading the music: the track of the current screen first, then the other one.
   */
  unlock(): void
  play(cue: FeedbackCue): void
  setSoundEnabled(enabled: boolean): void
  setMusicEnabled(enabled: boolean): void
  setVibrationEnabled(enabled: boolean): void
  /**
   * The track of the screen now shown. A different track crossfades in once it is loaded; the same track plays on
   * without a restart. Before `unlock()` it is only remembered.
   */
  setMusicTrack(track: MusicTrack): void
  /**
   * Downloads this track before any other, e.g. while the route of the game screen loads, without changing what plays.
   * Holds until the next `setMusicTrack`.
   */
  prefetchMusicTrack(track: MusicTrack): void
  /**
   * Keeps the connection for a scene the game waits for: until every hold is released, no music download starts, and
   * one running on a server that answers ranges stops at once and later asks only for the bytes it lacks. Returns the
   * release, which may be called more than once.
   */
  holdMusicDownloads(): () => void
  /** `document.visibilityState === 'hidden'`; a hidden page has no music. */
  setPageHidden(hidden: boolean): void
  /** Call from `RewardedAdRequest.onStart`. */
  muteForAd(): void
  /** Call when the attempt has a result (or is abandoned). */
  restoreAfterAd(): void
  /** Portal mute (`PlatformAdapter.portalAudioMuted()`); call after `init()` and from `onPortalAudioMutedChange`. */
  setPortalMuted(muted: boolean): void
}

export function createFeedback(settings: FeedbackSettings, musicUrls: Readonly<Record<MusicTrack, string>>): Feedback
```

- App volá `unlock()` na začátku handleru každého aktivujícího vstupu hráče (`click`, `keydown`), ne jen prvního a ne z `pointerdown`. Prohlížeče dovolí spustit zvuk jen při aktivujícím vstupu (dotykový `pointerdown` jím není). Obnova zvuku po odmítnutém nebo nedokončeném `resume()` a po přerušení na iOS (`interrupted`) spoléhá na další `unlock()`.
- Nastavení zvuku, hudby a vibrací ukládá oblast logic, feedback dostává jen jejich hodnoty.
- `musicUrls` předává `src/main.ts`: `music/menu-loop-v2.mp3` a `music/window-seat-loop-v2.mp3` pod `import.meta.env.BASE_URL` (P11).
- Viditelnost stránky předává app: `setPageHidden(document.visibilityState === 'hidden')` při připojení a při každém `visibilitychange`.
- Portálové ztlumení předává app: po `await adapter.init()` zavolá `feedback.setPortalMuted(adapter.portalAudioMuted())` a zaregistruje `adapter.onPortalAudioMutedChange(feedback.setPortalMuted)` (API.md). Feedback ho drží odděleně od nastavení zvuku (S8.5).
- Úvod nemá zvukové podněty: app na úvodní obrazovce `play` nevolá. Hudba `menu` na něm hraje po prvním vstupu (P11).
- Každý podnět má viditelný ekvivalent v UI (zajišťuje app).

## Požadavky

### P1 Výběr adaptéru při buildu

`createPlatform()` vrací adaptér `local`, `poki` nebo `crazygames` podle `VITE_PLATFORM` (výchozí `local`). SDK se načítá jen v příslušném portálovém buildu. Testy nevolají skutečné SDK ani síť.

- **S1.1** Lokální produkční build (`npm run build`) neobsahuje řetězce `poki-sdk` ani `crazygames-sdk`.
- **S1.2** Build `build:poki` obsahuje adresu SDK Poki a neobsahuje adresu SDK CrazyGames, `build:crazygames` naopak.

### P2 Lokální úložiště

`store` všech tří adaptérů je `localStorage` s prefixem klíče `postcard-trail:`. Na CrazyGames se po `init()` přepne na SDK.data se stejnými klíči, když datový modul odpoví na čtení (ve formuláři zvolené Progress Save); jinak zůstává `localStorage` (LOG 8. 12. 2026). Hra čte úložiště až po `init()`. Adaptér nedělá schéma ani validaci.

- **S2.1** `store.write('save', 'x')` zapíše hodnotu pod klíč `postcard-trail:save` a `store.read('save')` ji vrátí. Neexistující klíč vrátí `null`.
- **S2.2** Když přístup k `localStorage` nebo zápis hází (soukromý režim, plná kvóta, zablokované cookies), `read` i `write` výjimku propustí dál. Náhradu v paměti řeší `src/game/storage`.
- **S2.3** Úložiště se otevírá až při volání `read`/`write`, takže vytvoření adaptéru neháže ani bez přístupu k `localStorage`.
- **S2.4** CrazyGames: když `SDK.data.getItem` po úspěšném `init()` odpoví, `store` od té chvíle čte a zapisuje SDK.data se stejnými klíči; `localStorage` se nepoužije ani nepřevede.
- **S2.5** CrazyGames: když čtení z SDK.data vyhodí (`dataModuleDisabled` bez Progress Save, jiná chyba SDK) nebo SDK nenaběhne, `store` zůstane `localStorage`.
- **S2.6** CrazyGames Basic Launch (`launch: 'basic'`, `build:crazygames`): `rewardedAdsOffered()` je vždy `false`, `requestRewardedAd` skončí `unavailable` bez volání SDK; loading, gameplay a ztlumení portálem fungují beze změny.

### P3 Záznam událostí měření

- **S3.1** Ve vývojovém režimu každý adaptér přidá každou událost z `track` do `recordedEvents()` v pořadí volání, včetně opakovaných.
- **S3.2** V produkčním režimu je `recordedEvents()` vždy prázdné pole a lokální adaptér nic neodesílá (do vydání bez analytické služby třetí strany).
- **S3.3** `recordedEvents()` vrací kopii nebo neměnné pole, změna výsledku neovlivní záznam.
- Export pro e2e a ruční kontrolu je `JSON.stringify(adapter.recordedEvents())`. Zpřístupnění na stránce (například pro Playwright) řeší app.

### P4 Lokální adaptér: reklama za odměnu

Ve vývojovém režimu se chování čte jednou při vytvoření adaptéru z parametrů adresy (`location.search`):

| Parametr | `rewardedAdsOffered()` | Průběh `requestRewardedAd` |
|---|---|---|
| žádný `ad`, nebo neznámá hodnota | `true` | výsledek `unavailable`, bez `onStart` |
| `ad=completed` | `true` | `onStart`, po `SIMULATED_SPOT_MS` výsledek `completed` |
| `ad=cancelled` | `true` | `onStart`, po `SIMULATED_SPOT_MS` výsledek `cancelled` |
| `ad=unavailable` | `true` | výsledek `unavailable`, bez `onStart` |
| `ad=interrupted` | `true` | `onStart` a žádný výsledek (spot skončí reloadem stránky) |
| `ad=duplicate` | `true` | `onStart`, po `SIMULATED_SPOT_MS` dvakrát po sobě výsledek `completed` se stejným `attemptId` |
| `ad=late` | `true` | `onStart`, po `SIMULATED_SPOT_MS` výsledek `cancelled`, po dalších `LATE_RESULT_DELAY_MS` výsledek `completed` se stejným `attemptId` přes callback téhož požadavku |
| `ads=none` (přednost před `ad` i `ad.<místo>`) | `false` | výsledek `unavailable`, bez `onStart` |

Chování platí pro všechna místa `RewardPlacement` (`help_fifty`, `help_time`, `skip`, `double`, `daily`). Volitelný parametr `ad.<místo>` (např. `?ad.double=cancelled`) přebije `ad` jen pro dané místo; má stejné hodnoty jako `ad`, neznámá hodnota se přeskočí a platí `ad`. `rewardedAdsOffered()` na něm nezávisí.

Konstanty: `SIMULATED_SPOT_MS = 500`, `LATE_RESULT_DELAY_MS = 2000`.

V produkčním režimu se parametry adresy ignorují: `rewardedAdsOffered()` je `false` a případný požadavek skončí `unavailable` bez `onStart`.

- **S4.1** Výsledek nese `attemptId` z požadavku.
- **S4.2** Žádný callback se nevolá synchronně uvnitř `requestRewardedAd`. `onStart` přijde v následující úloze (timer 0 ms), výsledek `unavailable` také.
- **S4.3** Každý požadavek běží samostatně podle tabulky, i když předchozí ještě neskončil (u `late` tak pozdní `completed` starého ID může dorazit během nového pokusu).
- **S4.4** Adaptér nikdy sám reklamu nespustí. Bez `requestRewardedAd` se nevolá žádný callback.
- **S4.5** `name` je `'local'`, `init()` se vyřeší hned. Signály načítání a hraní nic neodesílají.

### P5 Signály načítání a hraní na portálech

Platí pro adaptéry Poki a CrazyGames.

- **S5.1** `gameplayStart()` pošle do SDK `gameplayStart` jen tehdy, když poslední odeslaný herní signál nebyl start. Stejně `gameplayStop()` pošle `gameplayStop` jen po odeslaném startu. Před prvním startem se stop neposílá.
- **S5.2** `requestRewardedAd` nejdřív pošle `gameplayStop`, pokud bylo hraní spuštěné. Po dobu požadavku (od zavolání do prvního výsledku z SDK) se volání `gameplayStart`, `gameplayStop`, signály načítání a měřicí volání SDK ignorují a neodkládají (obě SDK zakazují volání během reklamy). Po výsledku je hraní zastavené, app zavolá `gameplayStart` při návratu do aktivní otázky.
- **S5.3** Poki: `loadingStarted()` nemá v SDK v2 obdobu a nic neposílá. `loadingFinished()` pošle `PokiSDK.gameLoadingFinished()` nejvýš jednou za relaci.
- **S5.4** CrazyGames: `loadingStarted()` pošle `SDK.game.loadingStart()` a `loadingFinished()` pošle `SDK.game.loadingStop()`. Opakované volání bez opačného signálu se sloučí. App volá `loadingStarted()` před `await init()` (A1), kdy SDK ještě není připojené; adaptér si ho zapamatuje a `loadingStart()` pošle hned po připojení SDK v `init()`. Když `loadingFinished()` přijde ještě před připojením, nepošle se ani jeden signál. Při nenačteném, selhaném nebo vypnutém (`disabled`) SDK se nepošle nic.
- **S5.5** Když se SDK nenačte, inicializace selže nebo je CrazyGames v prostředí `disabled`, adaptér do SDK nic neposílá a hra běží dál. Poki po `init()` v `.catch` signály posílá dál (SDK je načtené). Skript, který nedefinuje `window.PokiSDK` nebo `window.CrazyGames.SDK`, se počítá jako nenačtené SDK.
- **S5.6** První herní signál vzniká při vstupu hráče: app volá `gameplayStart` až v aktivní otázce otevřené akcí hráče (také po obnově, která je vždy pozastavená). Adaptér to nekontroluje.
- **S5.7** Průběžné reklamy mají četnost 0: adaptéry nikdy nevolají `PokiSDK.commercialBreak` ani `requestAd('midgame')`.
- **S5.8** (k S5.5) Celé `init()` adaptéru, tedy načtení skriptu SDK i `PokiSDK.init()` / `SDK.init()` dohromady, má jeden limit `SDK_INIT_TIMEOUT_MS = 5000` ms od zavolání `init()` (rozhodnutí „Platform: časový limit inicializace SDK portálu“). Když skript nebo init SDK do limitu nedoběhne, `init()` se vyřeší po 5 000 ms, ne dřív, a adaptér zůstane do konce relace bez SDK jako v S5.5: `rewardedAdsOffered()` je `false`, požadavek skončí `unavailable` bez volání SDK a do SDK nejde žádný signál ani `measure`. Skript ani init SDK, které doběhnou po limitu, nic neaktivují: po pozdě načteném skriptu se init SDK nevolá.

### P6 Reklama za odměnu na portálech

- **S6.1** Poki: `rewardedAdsOffered()` je `true` po vyřešeném `init()` adaptéru, ve kterém se `PokiSDK.init()` vyřešilo do 5 000 ms (S5.8), jinak `false`. `requestRewardedAd` zavolá `PokiSDK.rewardedBreak(onStart)`. Výsledek `true` → `completed`; `false` po spuštění spotu → `cancelled`; `false` bez spuštění nebo zamítnutý promise → `unavailable`. Když `rewardedBreak` synchronně vyhodí výjimku, požadavek skončí `unavailable`.
- **S6.2** CrazyGames Full Launch (`launch: 'full'`): `rewardedAdsOffered()` je `true` po vyřešeném `init()` adaptéru, ve kterém `SDK.init()` uspělo do 5 000 ms (S5.8) v prostředí `crazygames` nebo `local`, jinak `false`. Po prvním `adError` s kódem `adsDisabled` je `false` až do konce relace. `requestRewardedAd` zavolá `SDK.ad.requestAd('rewarded', { adStarted, adFinished, adError })`: `adStarted` → `onStart`, `adFinished` → `completed`, `adError` po `adStarted` → `cancelled`, `adError` bez `adStarted` → `unavailable`. `adError` nikdy nevede na `completed`. Když `requestAd` synchronně vyhodí výjimku, požadavek skončí `unavailable`.
- **S6.3** Když `rewardedAdsOffered()` je `false`, požadavek skončí `unavailable` bez volání reklamy v SDK a bez `onStart`, asynchronně. Běžící hraní se i tak zastaví podle S5.2.
- **S6.4** Adaptér předá každý callback, který SDK zavolá, i opakovaně nebo pozdě, vždy s `attemptId` požadavku. Odfiltrování řeší logic.
- **S6.5** Když přijde nový požadavek, zatímco předchozí na portálu ještě nemá výsledek, nový skončí `unavailable` bez volání SDK.
- **S6.6** App čte `rewardedAdsOffered()` při každém vykreslení nabídky videa (okno pomoci, souhrn, denní odměna), ne jen při startu, a znovu po výsledku videa: když portál videa přestal nabízet (`adsDisabled`), tlačítko zmizí a nabídka bez videa zůstane.
- **S6.7** Všechna místa odměny (`help_fifty`, `help_time`, `skip`, `double`, `daily`) projdou adaptérem stejně: `placement` se jen přenáší, nemění volání SDK ani výsledky. Jedno video je jeden požadavek s jedním `attemptId` (S6.4 až S6.5).

### P7 Měření na portálech

- **S7.1** Poki posílá vybrané události přes `PokiSDK.measure(category, what, action)` (bez `/` a `^`, bez identifikátorů hráče):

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
| `coins_earned`, `coins_spent`, `cosmetic_bought`, `cosmetic_equipped`, `daily_reward_claimed` | neposílá se (`measure` má jen tři textová pole bez čísla, takže částky ani den řady neunesou; metriky jsou v `recordedEvents()`) |

Stejná tabulka je v [`docs/plan/API.md`](../../plan/API.md) (platform → app).

- **S7.2** CrazyGames SDK v3 nemá obecné vlastní události, adaptér je neposílá. Lokální adaptér ve vývoji všechny události včetně `rewarded_ad_offered`, `rewarded_ad_outcome` (s `placement`), `coins_*`, `cosmetic_*` a `daily_reward_claimed` jen zaznamená do `recordedEvents()` (S3.1), navenek nic neposílá.
- **S7.3** Události odměn (`rewarded_ad_offered`, `rewarded_ad_outcome` s `placement`, `coins_earned`, `coins_spent`, `cosmetic_bought`, `cosmetic_equipped`, `daily_reward_claimed`) adaptér jen zaznamená (S3.1); Poki pro ně nevolá `measure`. Jejich pole vyplňuje app, adaptér je nemění. Zdvojení denní odměny se hlásí jen jako `daily_reward_claimed` (`doubled: true`, `coins` = celá částka) a `coins_earned` s `reason: 'daily'` a celou částkou; `reason: 'double'` je jen pro zdvojení odměny za hru.

### P8 Zvuk

- **S8.1** Před `unlock()` se nevytváří `AudioContext` a `play` nehraje zvuk. `unlock()` vytvoří kontext s hlavní hlasitostí 0,6, nebo obnoví existující kontext, který neběží (`suspended`, na iOS Safari po přerušení `interrupted`). Uzavřený kontext (`closed`) neobnovuje. Opakované `unlock()` nový kontext nevytváří. Dokud kontext neběží, volá každé `unlock()` znovu `resume()`, i když předchozí `resume()` ještě neskončilo (Chrome ho bez aktivace uživatele nechá viset). Kontext, který po vytvoření rovnou běží, neobnovuje. Odmítnutí `resume()` nic nehází, zvuk se zkusí obnovit při dalším `unlock()`. Bez Web Audio API, nebo když vytvoření kontextu selže (např. `NotSupportedError`), hra pokračuje bez zvuku: `unlock()` nic nehází, další pokus o vytvoření kontextu už nedělá a `play` jen vibruje.
- **S8.2** Podněty (syntéza oscilátory s obálkou bez lupnutí):

| Podnět | Zvuk |
|---|---|
| `choice` | tlumené kliknutí: jeden krátký tón do 40 ms |
| `correct` | dva vzestupné tóny po sobě |
| `wrong` | jeden měkký nízký tón |
| `postcard` | krátký akord: tři tóny současně, do 600 ms |
| `coin` | mince: dva krátké vysoké tóny po sobě, dohromady do 150 ms |

Zvolené hodnoty (pojmenované konstanty v `src/game/feedback/index.ts`). Každý tón jde přes vlastní obálku: od 0 náběh 4 ms na vrchol a lineární doběh na 0 v okamžiku zastavení oscilátoru. Obálky vedou do hlavní hlasitosti.

| Podnět | Tóny |
|---|---|
| `choice` | trojúhelník 660 Hz, 30 ms, vrchol 0,25 |
| `correct` | sinus 523,25 Hz (C5) 90 ms, hned po něm sinus 783,99 Hz (G5) 140 ms, vrchol 0,3 |
| `wrong` | trojúhelník 196 Hz (G3), 220 ms, vrchol 0,3 |
| `postcard` | sinus 523,25, 659,25 a 783,99 Hz (C dur) současně, 500 ms, vrchol 0,18 na hlas |
| `coin` | trojúhelník 1318,51 Hz (E6) 50 ms, hned po něm trojúhelník 1760 Hz (A6) 90 ms, vrchol 0,2 |

Tóny se plánují do kontextu ve stavu `running`, nebo když `unlock()` požádal o obnovu v tomtéž synchronním běhu kódu (příznak se maže v microtasku, tedy po návratu z aktuálního listeneru nebo při prvním `await`). Nový i obnovovaný kontext přejde do `running` až asynchronně, takže `play` ve stejném handleru jako `unlock()` (např. první volba po obnovené otázce) zazní hned po rozběhnutí. V pozdější úloze kontext, který neběží (`suspended`, `interrupted`, `closed`, i po odmítnutém nebo nedokončeném `resume()`), oscilátor nedostane, aby podněty z doby pozastavení nezazněly po obnovení najednou. Vibrace se tím nemění. Když se `resume()` nedaří (například během hovoru na iOS), může po pozdějším obnovení zaznít nejvýš jeden podnět za každý takový pokus o odemčení. Toto riziko je přijaté.

- **S8.3** `setSoundEnabled(false)` ztlumí hlavní hlasitost ihned (v aktuálním čase kontextu, naplánované změny se zruší), i probíhající tón, a další `play` nevytvoří oscilátor. Vypnutí před `unlock()` znamená, že kontext začne potichu. `setSoundEnabled(true)` vrátí 0,6.
- **S8.4** `muteForAd()` ztlumí ihned. `restoreAfterAd()` vrátí uloženou úroveň: 0,6 při zapnutém zvuku, jinak ticho. Zapnutí zvuku během reklamy se projeví až po `restoreAfterAd()`.
- **S8.5** Portálové ztlumení (P10) je samostatný důvod ticha vedle nastavení zvuku a reklamy a nemění uložené nastavení zvuku. `setPortalMuted(true)` ztlumí hlavní hlasitost ihned (jako S8.3) a další `play` nevytvoří oscilátor. Vibrace se řídí dál jen svým nastavením (S9.1, S9.2). `setPortalMuted(false)` vrátí uloženou úroveň: 0,6 při zapnutém zvuku, jinak ticho. Během portálového ztlumení hru neozvučí `setSoundEnabled(true)` ani `restoreAfterAd()`. Zrušení portálového ztlumení během reklamy (`muteForAd()` bez `restoreAfterAd()`) se projeví až po `restoreAfterAd()`. Ztlumení nastavené před `unlock()` platí pro nově vytvořený kontext. Hlasitost je tedy 0,6 jen tehdy, když je zvuk zapnutý, neběží reklama a portál neztlumuje.

### P9 Vibrace

- **S9.1** `correct` vibruje 25 ms, `postcard` 35 ms a `coin` 15 ms přes `navigator.vibrate`, jen když je vibrace zapnutá a API existuje. `choice` a `wrong` nevibrují.
- **S9.2** Vibrace nezávisí na zvuku ani na `unlock()`. Během `muteForAd()` se nevibruje.
- **S9.3** Bez `navigator.vibrate` nebo při vypnutém nastavení se nic neděje a nic nehází.

### P10 Portálové ztlumení

`portalAudioMuted()` a `onPortalAudioMutedChange()` z kontraktu (rozhodnutí „Jak respektovat ztlumení zvuku z portálu CrazyGames“ v LOG.md). CrazyGames SDK v3 podle [Game module](https://docs.crazygames.com/sdk/game/) (ověřeno 26. 11. 2026): `SDK.game.settings` je `{ muteAudio, disableChat }` a platí po vyřešeném `SDK.init()`. `SDK.game.addSettingsChangeListener(listener)` volá listener s novým objektem při každé změně nastavení, i když se změní jen `disableChat`. V prostředí `local` lze hodnotu vynutit parametrem adresy `?muteAudio=true`, to řeší SDK samo. `disableChat` hra nepoužívá. App může zaregistrovat víc listenerů, adaptér je drží všechny. Odhlášení kontrakt nemá.

- **S10.1** CrazyGames, ztlumení při startu: po vyřešeném `init()` adaptéru, ve kterém `SDK.init()` uspělo do 5 000 ms (S5.8) v prostředí `crazygames` nebo `local`, vrací `portalAudioMuted()` hodnotu `SDK.game.settings.muteAudio`. Před vyřešením `init()` vrací `false`. Hodnota přečtená při startu se nehlásí jako změna, app ji čte sama po `await init()`.
- **S10.2** CrazyGames, změna za běhu: adaptér se k `addSettingsChangeListener` přihlásí jednou, po úspěšném `init()` podle S10.1. Když SDK ohlásí jinou hodnotu `muteAudio`, než vrací `portalAudioMuted()`, adaptér ji uloží a zavolá každý zaregistrovaný listener jednou s novou hodnotou, v pořadí registrace. Změna jen `disableChat` nebo stejná hodnota listener nevolá. Listener zaregistrovaný před vyřešením `init()` dostává změny po něm.
- **S10.3** CrazyGames bez SDK: při nenačteném skriptu, selhání `SDK.init()`, prostředí `disabled` a vypršení limitu 5 000 ms (i když skript nebo `SDK.init()` doběhnou později) je `portalAudioMuted()` do konce relace `false`, adaptér se ke změnám nastavení v SDK nepřihlásí a listener nikdy nezavolá. Totéž platí, když SDK po úspěšném `SDK.init()` nemá `game.settings` nebo když čtení nastavení či `addSettingsChangeListener` vyhodí výjimku: `init()` adaptéru se přesto vyřeší, `portalAudioMuted()` je do konce relace `false` a listener se nikdy nezavolá. Reklamy a signály `loading` a `gameplay` se v tom případě řídí dosavadními pravidly (P5, P6).
- **S10.4** CrazyGames, souběh s reklamou: změna `muteAudio` během běžícího spotu se předá listeneru i do `portalAudioMuted()` hned. Jde o volání ze SDK do hry, ne do SDK, takže se na ni S5.2 nevztahuje.
- **S10.5** Poki a lokální adaptér: `portalAudioMuted()` je vždy `false` (před `init()`, po něm i po jeho selhání) a listener z `onPortalAudioMutedChange` se nikdy nezavolá. Poki ztlumení hry nevyžaduje a lokální adaptér parametr `muteAudio` v adrese nečte.

### P11 Hudba

Dvě schválené smyčky v2 v `public/music/` (zdroj a licence v `README.md`): `menu` = `menu-loop-v2.mp3` (143 s), `game` = `window-seat-loop-v2.mp3` (109 s). Hodnoty jsou pojmenované konstanty v `src/game/feedback/index.ts`.

- **S11.1** Hudba hraje přes Web Audio ve stejném `AudioContext` jako podněty (S8.1): `fetch`, `decodeAudioData` (vždy na kopii stažených bajtů, protože dekódování předaný `ArrayBuffer` odpojí) a `AudioBufferSourceNode` s `loop = true`, `loopStart = 0` a `loopEnd` = délka bufferu, bez `<audio>`, protože MP3 má na hranici smyčky krátké ticho. Zdroj vede přes vlastní zesílení prolnutí do úrovně hudby, která jde přímo na výstup vedle hlavní hlasitosti podnětů, takže `setSoundEnabled` hudbu nemění a `setMusicEnabled` podněty.
- **S11.2** Líné načtení: před `unlock()` se nic nestahuje ani nevytváří, `setMusicTrack`, `prefetchMusicTrack`, `setMusicEnabled` a `setPageHidden` si stav jen zapamatují. `unlock()` začne stahovat až v nové úloze (`setTimeout(…, 0)`), tedy po handleru téhož vstupu, který může zvolit skladbu další obrazovky nebo ji předem stáhnout; listenery skutečného vstupu končí každý kontrolou mikroúloh, takže mikroúloha by doběhla před ním. `setMusicTrack` a `prefetchMusicTrack` po `unlock()` začnou stahovat hned, pokud neplatí hold (S11.7). Pořadí: nejdřív skladba z `prefetchMusicTrack` (platí do dalšího `setMusicTrack`), jinak skladba aktuální obrazovky (bez zvolené skladby `menu`), pak druhá až po ní. Když skladba, která má přednost, ještě není stažená a stahuje se druhá, začne se stahovat hned vedle ní; změna skladby ani vypnutí hudby rozběhnuté stahování nepřeruší. `prefetchMusicTrack` nemění, co hraje, a předem staženou skladbu nerozbaluje. Stažená skladba se drží komprimovaná (`ArrayBuffer` MP3, asi 2 MB) a znovu se nestahuje. Při vypnuté hudbě nové stahování nezačne, zapnutí (`setMusicEnabled(true)` po `unlock()`) stahování spustí. Každý soubor hudby se v relaci přijme celkově jednou (docs/game/BRIEF.md §14), přerušení podle S11.7 jen rozdělí jeho stažení na víc požadavků.
- **S11.3** Chyba stažení (stav mimo 2xx, chyba sítě, tělo kratší než velikost z `Content-Range`, odpověď 206 jiné verze souboru a chybová odpověď na dožádání podle S11.7) nebo dekódování nic nehází, nic nehlásí a nenechá nezachycené odmítnutí. Přerušení stahování holdem chybou není. Hudba nehraje, podněty a vibrace fungují dál. Bajty, které se nepodařilo dekódovat, se zahodí a hrající stará skladba se ztiší jako u nestažené nové skladby (S11.4), takže na obrazovce nové skladby nehraje stará. Další pokus až při příštím `unlock()`, znovu nejdřív skladba, která má přednost. Bajty přerušitelného stažení (S11.7) po chybě sítě zůstanou a další pokus žádá jen zbytek; stažení celého souboru (odpověď 200) začne znovu od začátku.
- **S11.4** Přechod: `setMusicTrack(track)` volí skladbu obrazovky. Stejná skladba hraje dál bez restartu. Jiná skladba se rozbalí z drženého komprimovaného souboru (není-li ještě stažená, až po stažení); hrající skladba hraje po celou dobu rozbalování beze změny. Teprve s rozbalenou novou skladbou začne prolnutí: stará se ztiší lineárně z aktuální úrovně na 0 a nová začne od začátku se zesílením 0 → 1, obojí za 1 s (`MUSIC_CROSSFADE_SECONDS`) od téhož okamžiku. Ihned (stejným ztišením za 1 s) se hrající skladba ztiší jen tam, kde ji nic brzy nenahradí: při vypnuté hudbě, když nová skladba ještě není stažená a když se ji nepodařilo rozbalit (S11.3). Najednou běží nejvýš jedno rozbalení. Když se hráč během rozbalování vrátí na hrající skladbu, ta hraje dál, rozbalená skladba se zahodí a nic dalšího se nerozbaluje; skladba, ze které hráč mezitím odešel, se znovu nerozbaluje. Zapnutí hudby skladbu znovu rozbalí z komprimovaného souboru bez stahování.
- **S11.6** Paměť: rozbalený (`AudioBuffer`) je jen buffer hrající skladby a nejvýš jeden další (doznívající skladba při prolnutí, nebo rozbalovaná skladba). Ztišovaná skladba se uvolní časovačem stránky (`setTimeout`) 1 100 ms po začátku ztišení (`MUSIC_CROSSFADE_SECONDS` + `MUSIC_RELEASE_MARGIN_MS` = 100 ms), ne podle `ended` ani audio hodin, takže i v pozastaveném kontextu (`suspended`, `interrupted`, odmítnutý `resume`). Uvolnění je synchronní: `stop()`, odpojení zdroje i zesílení prolnutí a `buffer = null`; feedback na zdroj nedrží odkaz. Skladba, která ještě dozní, když začne další rozbalení nebo další ztišení, se uvolní hned stejným synchronním krokem, dřív než se spustí nové `decodeAudioData`. Každý zdroj se ztišuje nejvýš jednou a uvolní nejvýš jednou; jeho časovač se neposouvá.
- **S11.5** Úroveň hudby je 0,25 (`MUSIC_VOLUME`, nejvýš polovina hlavní hlasitosti podnětů 0,6), když je hudba zapnutá, neběží reklama (`muteForAd` … `restoreAfterAd`), portál neztlumuje a stránka není skrytá. Jinak 0. Změna úrovně zruší naplánované změny a z aktuální hodnoty přejde lineárně na novou za 0,2 s (`MUSIC_LEVEL_FADE_SECONDS`), takže zapnutí ani vypnutí nelupne. Při reklamě, portálovém ztlumení a skryté stránce hraje skladba pod nulovou úrovní dál a po návratu úrovně pokračuje bez restartu (vypnutí hudby ji naopak zastaví, S11.4). Ztlumení nastavené před `unlock()` platí pro nově vytvořenou úroveň hudby hned. Portálové ztlumení nemění uložené nastavení hudby: po `setPortalMuted(false)` platí `musicEnabled`.
- **S11.7** Scéna před hudbou: `holdMusicDownloads()` vrací uvolnění (opakované volání nic nedělá). Dokud platí aspoň jeden hold, žádné stahování hudby nezačne; po posledním uvolnění pokračuje v pořadí S11.2. Každý soubor se poprvé žádá s `Range: bytes=0-`. Přerušitelné je jen stažení, kterému server odpověděl 206 s `Content-Range: bytes 0-<velikost − 1>/<velikost>` a s validátorem verze: silný `ETag`, jinak `Last-Modified` (slabý `ETag` v `If-Range` být nesmí). `Last-Modified` má přesnost na sekundy, takže soubor vyměněný během téže sekundy by sám nepoznal; proto se kromě validátoru kontroluje i hlavička `ETag` (i slabá). `Last-Modified` se kontroluje jen tam, kde je validátorem, protože vedle silného `ETag` ho server opakovat nemusí (RFC 9110 §15.3.7). Hold takové stažení hned ukončí (`AbortController`, i když hold začal dřív, než odpověď přišla, i během čekání na odpověď na dožádání), přijaté bajty zůstanou a po holdu se žádá `Range: bytes=<přijato>-` s `If-Range: <validátor>`. Stažení skončí posledním bajtem podle `Content-Range`, i když stream konec ještě neohlásil, takže hold po posledním bajtu skladbu dokončí z držených bajtů. Odpověď 206 na dožádání se přijme jen se stejným začátkem, stejnou velikostí, stejným validátorem a stejnou hlavičkou `ETag` (i slabou) jako první odpověď; jinak se tělo zahodí, zahodí se i přijatý začátek a skončí to chybou (S11.3), další pokus žádá celý soubor bez `Range`. Stejně dopadne jakákoli chybová odpověď na dožádání (416, 404, 5xx…), protože stejný rozsah by mohl dostat stejnou odpověď. Odpověď 200 (server rozsah ignoruje nebo se soubor podle `If-Range` změnil) je celé tělo: nahradí přijatý začátek a takové stažení se už nepřerušuje, ani další stažení téhož souboru v relaci. Stejně se nepřerušuje odpověď 206 bez validátoru. Bajty se tak nikdy neskládají ze dvou verzí, ani u souboru stejné velikosti. V běžném průběhu se ani nestahují dvakrát a ztratit se mohou jen bajty, které byly v okamžiku přerušení na cestě (BRIEF §14). Výjimkou je chybová odpověď nebo jiná verze souboru na dožádání: přijatý začátek se zahodí a soubor přijde znovu celý. Hold drží app (app A4a). Hlídá to `e2e/music-downloads.spec.ts` a unit testy M8 v `src/game/feedback/feedback.test.ts`. Rozhodnutí arbitra 30. 11. 2026.

## Otevřené body pro ředitele a app

- App volá `feedback.unlock()` na začátku handleru každého aktivujícího vstupu hráče (`click`, `keydown`), ne jen prvního a ne z `pointerdown`. `unlock()` a `play()` téhož vstupu musí být ve stejném listeneru a před prvním `await`, jinak první podnět po startu nebo po přerušení nezazní. Bez dalších volání by zvuk po odmítnutém nebo nedokončeném `resume()` či po přerušení na iOS do konce relace nezazní. Rozhodnutí je v LOG.md („Platform: kdy app volá `feedback.unlock()`“).
- Poki doporučuje `commercialBreak()` při návratu z pauzy. Zadání nastavuje průběžné reklamy na 0 (§12, K5), adaptér je proto nevolá.
- CrazyGames nechce `gameplayStop` při pouhé ztrátě fokusu. Hra se ale po skrytí stránky skutečně pozastaví a čeká na „Pokračovat“, takže `gameplayStop` při skrytí je oprávněný.
