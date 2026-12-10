# Předání: vzhled B a odměny

Větev `release/style-b-rewards`, záloha `backup/style-b-rewards`. PR, merge a nasazení čekají na pokyn (Petr 10. 12., LOG).

## K potvrzení Petrem
- Otázky s dlouhými volbami mají na telefonu menší scénu (na 390 × 844 až 264 px) a volby bez čísla, aby se vešly nad žolíky.
- Na rámu 568 × 320 je písmo výsledku o 1 px větší než na schválených snímcích.

## Hotovo
WP-C, WP-D, WP-D2, WP-R1, WP-R2, WP-V1 až WP-V4b, WP-T a opravy po kontrole celku. Postup a stav balíčků: [STATUS.md](STATUS.md), rozhodnutí: [LOG.md](../decisions/LOG.md).

## Kontrola celku
- Reviewer (opus): 1. kolo 2 majory, 2. kolo 1 major, 3. kolo bez blockeru a majoru.
- Codex: 3 nálezy major; jeden opraven (`adsDisabled`), jeden zamítnut podle rozhodnutí arbitra (souběh denní odměny ve dvou kartách), jeden přeřazen mezi minory (návrat na build verze 1).
- QA (sonnet): bez blockeru a majoru, kritéria 2–9, 11, 12 a 15 ověřená v prohlížeči.
- Designér (opus): 1. kolo 2 blockery a 4 majory, po opravách bez blockeru a majoru.

## Ověřeno
Lokálně na eee0d2c: lint, typecheck, test, build, build:poki, build:crazygames, build:crazygames:full; celá e2e v Chromiu 1005 z 1005.

## Neověřeno
Skutečný telefon, Safari, gesto Zpět na Androidu, SDK Poki a CrazyGames, plynulost rozostření při přechodu na slabém telefonu. Firefox ověří CI.

## Otevřené body (minor)
Viz [STATUS.md](STATUS.md).
