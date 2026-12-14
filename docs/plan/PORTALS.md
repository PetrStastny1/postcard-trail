# Cílová sestavení Postcard Trail

Každý příkaz vytvoří samostatný statický adresář. Build pro GitHub Pages má základní cestu `/postcard-trail/`, portálové buildy mají relativní cesty a `index.html` v kořeni.

| Cíl | Příkaz | Výstup |
|---|---|---|
| GitHub Pages a režim bez SDK | `npm run build` | `dist/` |
| CrazyGames Basic Launch (bez reklam) | `npm run build:crazygames` | `dist/crazygames/` |
| CrazyGames Full Launch (odměněná reklama) | `npm run build:crazygames:full` | `dist/crazygames-full/` |
| Poki | `npm run build:poki` | `dist/` |

`npm run build` a `npm run build:poki` vyčistí celý `dist/`, proto se CrazyGames builduje až po nich.

## Odevzdání na CrazyGames

- **Nahrává se složka, ne ZIP** (Petrova zkušenost z Parcel Pull, 8. 12. 2026): obsah `dist/crazygames/` jako složka s `index.html` v kořeni.
- **Při nahrání zvol ve formuláři „Progress Save“.** Bez této volby SDK hlásí `dataModuleDisabled` a hra ukládá jen do prohlížeče. S volbou se nastavení, postup, pohlednice i rozehraná hra ukládají po `init()` do SDK.data (klíče `postcard-trail:<oddíl>`). [CrazyGames Progress Save](https://docs.crazygames.com/requirements/account-integration#progress-save)
- První nahrání jde do Basic Launch, kde jsou reklamy vypnuté: `build:crazygames` reklamy nenabízí a žolík „přeskočit za reklamu“ se skryje. Po přechodu do Full Launch se nahraje `build:crazygames:full`. [CrazyGames požadavky](https://docs.crazygames.com/requirements/intro/)
- SDK hlásí happytime po hře se třemi hvězdami a po denní výzvě 5/5, loading start/stop (načtení po úvodní obrazovku), gameplay start/stop (start při běžící otázce, stop při pauze, skrytí stránky, výsledku a odchodu z hry) a ztlumení zvuku portálem, které má přednost před vlastním nastavením hry.
- Limity: první stažení ≤ 50 MB (≤ 20 MB pro mobil), nejvýš 1 500 souborů, jen relativní cesty. Postcard Trail: balíček 343 souborů, 51,0 MB (s osmi cestovateli); první stažení po úvodní obrazovku 0,6–0,8 MB, po první otázku 1,0–2,5 MB (15. 12. 2026, `node tools/release/measure-crazygames.ts`; podrobnosti v [crazygames.md](../release/crazygames.md)). Scény se stahují jen pro aktuální otázku a jednu další. [CrazyGames technické požadavky](https://docs.crazygames.com/requirements/technical/)
- Jazyk: první podporovaný jazyk prohlížeče (en, cs), jinak angličtina; volba hráče má přednost.
- Nový hráč je ve hře jedním kliknutím: úvod → „Play · Easy“ → první otázka, bez dalšího okna.
- Hra neobsahuje odkazy mimo portál ani přihlášení. Zdrojové adresy (`sourceUrls`, `photoReferenceUrls`) jsou jen redakční metadata v datech tras a hra je nezobrazuje.
- Promo obrázky: 1920 × 1080, 800 × 1200, 800 × 800, bez rámečku, ikon a log, jediný text je název hry. Náhledové video 15–20 s, nejvýš 50 MB, 1920 × 1080 a 1080 × 1620, bez nápisu „Play now“. [CrazyGames obálky](https://docs.crazygames.com/requirements/game-covers/)

## Neověřeno

Přijetí hry, skutečné chování SDK na portálu (Progress Save, ztlumení, Basic Launch) a odpovědi CDN portálu na `Range` u hudby (BRIEF §12) se ověřují až v CrazyGames Preview po nahrání. Dále ověřit:

- Rozehraná hra se ukládá při akci a každou celou sekundu odpočtu. Zkontrolovat, že to SDK.data u přihlášeného hráče zvládá (SDK zápisy do cloudu dávkuje).
- Synchronizace dvou karet (událost `storage`, vlastník rozehrané hry) stojí na `localStorage`. Nad SDK.data se druhá karta o změnách nedozví, postup se sloučí až při dalším načtení.
- Postup z `localStorage` se do SDK.data nepřevádí. Kdo hrál před zapnutím Progress Save (nebo v relaci, kdy SDK nenaběhlo), začne v SDK.data znovu. Při prvním vydání se zapnutým Progress Save to hráče nepostihne.
