# Postcard Trail

HTML5 zeměpisně-kulturní kvíz o evropských metropolích. Hra má 10 otázek jedné úrovně (Lehká, Těžká, Expert), každou z jiného města; otázky se neopakují do konce kola úrovně, Těžká a Expert se odemykají a za správné odpovědi hráč sbírá pohlednice se stříbrným a zlatým razítkem. K tomu mapa znalostí, sbírka a denní výzva s pěti otázkami. Zadání je v [docs/game/BRIEF.md](docs/game/BRIEF.md), návrh formátu v [docs/game/NAVRH-MIX.md](docs/game/NAVRH-MIX.md), plán stavby v [docs/plan/PLAN.md](docs/plan/PLAN.md) a rozhodnutí v [docs/decisions/LOG.md](docs/decisions/LOG.md).

## Spuštění

Potřebuješ Node.js podle `.nvmrc` (funguje i 22.18+).

```bash
npm ci
npm run dev            # http://localhost:5173
```

Ve vývojovém režimu lokální adaptér simuluje reklamu za odměnu parametrem adresy: `?ad=completed|cancelled|unavailable|interrupted|duplicate|late`, `?ads=none` (bez tlačítek videa, pomoc jen za mince). Zaznamenané události měření vrací v konzoli `window.__postcardTrail.recordedEvents()`.

## Kontroly

```bash
npm run lint
npm run typecheck
npm test               # validace obsahu + unit testy (node --test)
npm run build          # validace obsahu + build pro GitHub Pages (base /postcard-trail/)
npm run build:poki     # portálové buildy (VITE_PLATFORM, relativní base)
npm run build:crazygames        # Basic Launch bez reklam → dist/crazygames/
npm run build:crazygames:full   # Full Launch s odměněnou reklamou → dist/crazygames-full/
npx playwright install chromium
E2E_PORT=43301 npm run test:e2e
```

Ostatní skripty: `npm run validate:content` (validátor obsahu, je součástí `test` i `build`), `npm run content:import` (převede `docs/game/cities/*.md` do `src/content/`), `npm run content:placeholders` (zástupné scény). Proměnné prostředí jsou v `.env.example`.

### E2E testy

- **Port.** Playwright spouští dev server na `E2E_PORT` (výchozí 43301); `e2e/performance.spec.ts` navíc používá `E2E_PORT + 1` pro `vite preview` produkčního buildu. Každý worktree a každý souběžný běh potřebuje vlastní port. Když běží víc sad najednou a testy padají na časové limity, pusť běh s méně workery (`npx playwright test --workers=2`).
- **Výsledek na šířku (K15).** `e2e/result-landscape.spec.ts` hraje všech 200 otázek v EN i CS na 568 × 320, 640 × 360 a 844 × 390 po správné, chybné odpovědi, vypršení a po 50:50 (4 800 výsledků) a na 836 × 470 a 1031 × 580 po chybné odpovědi. Na vyšších obrazovkách na šířku 1440 × 900 a 1024 × 768 navíc ověří, že výsledek po chybné odpovědi ponechá všechny čtyři volby a celou větu ve viditelné ploše. Je to nejdelší část sady: šest hlavních testů po 800 výsledcích trvá každý několik minut, každý má limit 20 minut, který jde změnit proměnnou `K15_TIMEOUT` (ms). Samostatně: `npx playwright test e2e/result-landscape.spec.ts`.
- **Firefox smoke (K19).** `e2e/firefox-smoke.spec.ts` projde v jednom testu celou Lehkou hru od úvodu po souhrn, mapu s detailem města a sbírku a selže na každé chybě stránky. Ve výchozím projektu běží v Chromiu. Projekt `firefox` (jen tento spec) se zapíná proměnnou `E2E_FIREFOX=1`, kterou nastavuje CI: `npx playwright install firefox && E2E_FIREFOX=1 npm run test:e2e`. Na macOS 27 se Playwright Firefox 1.65.1 lokálně nespustí („Could not find profile folder“), proto se ověřuje v CI nebo v linuxovém kontejneru níže.
- **Rozvržení s fontem DejaVu Sans.** Runner CI (ubuntu-latest) kreslí systémové písmo jako DejaVu Sans, které je asi o 18 % širší než písmo macOS; testy rozvržení (K15, `play-layout`, `windows-layout`, `screens-layout`) proto mají projít i s ním. Lokálně v kontejneru z oficiálního obrazu Playwrightu (obsahuje Chromium i Firefox):

  ```bash
  docker build -t postcard-trail-ci-dejavu - <<'EOF'
  FROM mcr.microsoft.com/playwright:v1.65.1-noble
  RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
  EOF
  docker run --rm -v "$PWD":/src:ro -e CI=true -e E2E_FIREFOX=1 postcard-trail-ci-dejavu bash -c \
    'mkdir /app && cd /src && tar --exclude=node_modules --exclude=test-results -cf - . | (cd /app && tar xf -) && cd /app && npm ci && npm run test:e2e'
  ```

  Projekt se do kontejneru kopíruje bez `node_modules`, protože nativní balíčky (Vite, oxlint) jsou pro jiný systém.

## Nasazení

Push do `main` spustí workflow `Deploy to GitHub Pages` a hra je na https://petrstastny1.github.io/postcard-trail/. Do `main` se dostává jen schválený pull request. CI pull requestu (`.github/workflows/ci.yml`) spouští lint, typecheck, test, tři buildy a test:e2e na Linuxu, audit závislostí, kontrolu tajných údajů a semgrep.

## Hudba

`public/music/menu-loop-v2.mp3` (úvod, úrovně, mapa, sbírka, denní výzva, souhrn hry) a `public/music/window-seat-loop-v2.mp3` (hra) jsou smyčky skladeb „Postcard Trail - Menu“ a „Postcard Trail - Window Seat“. Zdroj: Suno, vytvořené a stažené na placeném plánu, který dovoluje komerční použití. Schválené jsou jen verze v2 (Petr, 28. 11. 2026); originály a jiné střihy do hry nepatří. Hra je stahuje až po prvním vstupu hráče a přehrává přes Web Audio, protože MP3 má na hranici smyčky přes `<audio loop>` krátké ticho.

## Kontrolní seznam před vydáním

- Ověřit `effectiveUtcDate` první verze katalogu v `src/content/catalog.json` proti skutečnému dni vydání (určuje i rozvrh denní výzvy).
- Ověřit měnící se fakta: B09 proti statickému plánu GTFS BKK, LIS03 proti trase Carris 28E a ověřit, že Carris 24E kolem Sé nevede. Při změně upravit městský soubor a znovu spustit `npm run content:import`.
- Ověřit podmínky pro kresbu Atomia (BRIEF §17) a název Postcard Trail.
- Při nahrávání na Poki a CrazyGames ověřit v jejich náhledových nástrojích, že SDK stihne inicializaci do limitu 5 s, a že CDN odpovídá na `Range` u hudby stavem 206 (BRIEF §12).
- Na CrazyGames se postup ukládá do SDK.data, když je při nahrání ve formuláři zvolené **Progress Save**; jinak do `localStorage`. Postup odevzdání je v [docs/plan/PORTALS.md](docs/plan/PORTALS.md).
