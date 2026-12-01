# Stav: stavba nového formátu hry (varianta A)

Plán: [PLAN.md](PLAN.md). Integrační větev `release/mixed-runs` (worktree `.worktrees/release-mix`) z `origin/main` (PR #9 mergnutý) s mergnutou `design/mixed-difficulty-runs`. Předchozí stav mockupu: [status-mockup.md](status-mockup.md).

## Hotovo

- Integrační větev založená, návrh, mockup a plán v ní. PLAN.md schválený arbitrem s podmínkami (zapracované).
- C1 kontrakt obsahu a WP0 importér a validátor (`questionIds`, `hidesCityBeforeAnswer`) mergnuté.
- WP2 logika nového formátu mergnutá (2 kola kontroly), spec `docs/specs/logic/spec.md` §6.
- WP3 uložení `PlayerSave` mergnuté (2 kola kontroly), spec `docs/specs/storage/spec.md`.
- C2 kontrakt událostí nového formátu (0e27980, aditivně; `route_*` odstraní C2b po WP5).
- WP4 hra mergnutá (2 kola kontroly, závěrečné drobné opravy ověřené manažerem: test 537, e2e 569). Release větev pushnutá: CI job testů a e2e zelený (14 min), semgrep červený na skriptu mockupu (opravuje WP5).
- WP1 obsah mergnutý (3 kola kontroly a redakční kontroly, závěrečné drobné opravy ověřené manažerem); release větev: test 609, e2e 547 zelené.

## Běží

- WP5 atlas (`.worktrees/wp5`, `wp/wp5-atlas`, E2E_PORT 43451): mapa, detail města, sbírka a denní výzva hotové, doplňuje se uložení výsledků otázek dne a oprava semgrepu ve skriptu mockupu; pak kontrola.

## Čeká

- C2b → WP6 → C3, kontrola celku, PR do `main`, CI.
- Codex po 3. 12. 2026 (zařídí ředitel).

## Otevřené body (minor, nečekají)

- WP4: specifikace `docs/specs/logic/spec.md` a `docs/specs/storage/spec.md` popisují smazané moduly tras (aktualizuje WP6); mapa Evropy v přeletu je na východě useknutá svislou čarou (data `src/ui/europeMap.ts`, řeší WP5).

- WP2: při shodě prvního města s posledním se prohodí jen otázky 1 a 2 (kosmetický dopad na kolo při zahození).
- WP3: když se poškodí oddíl `route-migration`, migrace proběhne znovu a oznámení o novém formátu se může ukázat znovu; spec U6 zmiňuje dokončení hry nepřesně.
- C2: tabulka S7.1 v `docs/specs/platform/spec.md` nemá nové události (jsou v API.md); `GameMode` opakuje hodnoty `Difficulty`.
- WP1: DUB08 (Four Courts mají také kupoli), HEL05 (chybné volby nejsou kašny), ATH01 text otázky napovídá státní budovu, `verifiedOn` měst zůstává 26. 11.
