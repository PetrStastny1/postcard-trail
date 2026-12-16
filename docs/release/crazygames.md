# Postcard Trail on CrazyGames (Basic Launch)

Návrh materiálů k odevzdání. Texty pro portál jsou anglicky, hra má výchozí angličtinu. Nahrává a odesílá Petr.

## Balíček

- Build: `npm run build:crazygames` → složka `dist/crazygames/` (nahrává se **složka**, ne ZIP; viz [PORTALS.md](../plan/PORTALS.md)).
- Ve formuláři zvolit **Progress Save** (ukládání přes SDK Data Module).
- Měření (`node tools/release/measure-crazygames.ts`, 15. 12. 2026, s osmi cestovateli, ze sdílené podsložky `/games/postcard-trail/`):

| | Hodnota | Limit CrazyGames |
|---|---|---|
| Souborů | 343 | 1 500 |
| Celkem | 51,0 MB | 250 MB |
| Stažení po úvodní obrazovku | 0,6–0,8 MB | – |
| Stažení po první otázku (první `gameplayStart`) | 1,0–2,5 MB | 50 MB (20 MB pro mobil) |
| Soubory avatara před první otázkou | jen zvolený cestovatel: plakát, klip klobouku, po první scéně předem 4 herní klipy jednoho formátu | – |
| Požadavky mimo balíček | jen skript SDK `sdk.crazygames.com` | – |
| Chybějící soubory z podsložky | 0 | – |

Rozsah stažení kolísá podle toho, kolik ilustrací úvodu a hudby se stihne stáhnout, než měření zachytí klid sítě (dvě měření po sobě). Ostatních sedm cestovatelů (~1 MB každý) se stahuje, až když je hráč v nastavení zvolí; okno nastavení načte jen jejich plakáty (~17 kB).

## Integrace SDK (stav)

| Požadavek | Stav |
|---|---|
| SDK v3, `init()` s limitem 5 s, hra běží i bez SDK (adblock) | hotovo |
| `loadingStart` / `loadingStop` | hotovo (start před `init`, odeslán po připojení) |
| `gameplayStart` / `gameplayStop` | start při běžící otázce, stop při pauze, skrytí stránky, výsledku, okně a odchodu |
| `happytime` | **nově**: hra se všemi třemi hvězdami a denní výzva 5/5, nikdy během reklamy |
| Reklamy | Basic Launch: žádné (build je nenabízí, žolík „přeskočit za video“ je skrytý). Full Launch: jen odměněné video, které si hráč sám vyžádá; žádné vynucené reklamy během hry. Během videa se ztlumí zvuk a hra stojí. Tlačítka videa nejsou nikdy zelená (e2e). |
| Ztlumení portálem (`settings.muteAudio`) | má přednost před nastavením hry |
| Ukládání | SDK Data Module (`postcard-trail:<oddíl>`), bez Progress Save zůstává `localStorage` |
| Odkazy mimo portál, vlastní přihlášení, sběr osobních údajů | žádné |
| Jazyk | angličtina výchozí; čeština podle prohlížeče nebo nastavení |
| Relativní cesty, běh v podsložce a iframe | ověřeno měřením výše; sitelock hra nepoužívá |
| Zvuk na iOS | `AudioContext.resume()` při prvním `click`/`keydown` |
| Ovládání | myš, dotyk, klávesnice (1–4, Enter, Esc) |

## Obálky a video

Složka [docs/design/covers/](../design/covers/), skripty v `tools/release/` (`covers.ts` + `cover.html`, `video.ts` + `video.sh`):

- `cover-landscape-1920x1080.jpg`, `cover-portrait-800x1200.jpg`, `cover-square-800x800.jpg`. Jediný text je název hry, bez rámečku a log; obrázky jsou ilustrace scén hry, fotografka a kompas.
- `preview-landscape-1920x1080.mp4` (19,3 s, 5,3 MB), `preview-portrait-1080x1620.mp4` (18,2 s, 2,6 MB): H.264, bez zvuku a kurzoru. Prvním snímkem je obálka (0,8 s), pak úvod, klepnutí na medailon, výběr cestovatele v nastavení (Profesor smekne klobouk), návrat na úvod s novým cestovatelem, nová Lehká hra, dvě otázky s letem a reakcemi Profesora.

## Texty (návrh)

**Title:** Postcard Trail

**Short description (≤ 160 characters):**
Fly across Europe's capitals, spot the landmark in each illustrated scene and collect postcards and stamps in a relaxing geography quiz.

**Long description:**
Postcard Trail is a relaxing geography quiz about the capitals of Europe. Each game is ten illustrated scenes from ten different cities: look closely, find the clue in the picture and pick the right landmark, river, square or flag from four choices. Between the questions your plane flies across the map to the next city.

Answer well to earn postcards and silver and gold stamps for every city, fill your collection and the knowledge map, and unlock the Hard and Expert levels. Come back every day for the daily challenge and a growing series of daily rewards. Stuck? Use 50:50 or +10 seconds, or turn the timer off in the settings.

20 capitals, 200 scenes and questions, three levels, English and Czech.

**Controls:**
- Mouse / touch: tap an answer, the help buttons and Next.
- Keyboard: 1–4 choose an answer, Enter confirms Next, Esc pauses.

**Category:** Puzzle (alternatively Trivia / Educational, if offered)

**Tags:** geography, quiz, trivia, travel, europe, capitals, landmarks, educational, relaxing, collection, map, flags

## K potvrzení Petrem

- Kategorie a tagy jsou návrh; výběr v dashboardu může nabízet jiné názvy.
- Obálky a video vycházejí z dočasných obrázků (logo a pas jsou výřezy z předlohy, pas má nápis „PAS“); po vygenerování podle [ASSETS.md](../design/assets/ASSETS.md) je stačí znovu vyrenderovat skripty výše.
- Chování SDK na portálu (Progress Save, ztlumení, happytime) se ověří až v CrazyGames Preview.
