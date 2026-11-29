# Stav: finální ilustrace 17 měst

Plán: [PLAN.md](PLAN.md). Integrační větev `release/final-scenes` (worktree `.worktrees/release-scenes`), z `origin/main` 22c5257, později sloučený `origin/main` s PR #8 (dfef0e4).

## Hotovo

- Plán schválený arbitrem s podmínkami (LOG 29. 11. 2026).
- WP-format: měření WebP a AVIF (16 vzorků, všech 170 scén); arbitr zvolil WebP, SSIMULACRA 2 ≥ 80 po scénách, limit 1 MB; Petr potvrdil.
- WP-scenes: 170 scén převedeno, `placeholders.json`, oddělené limity ve validátoru, rozpočet buildu 250 MB / 1500 souborů / < 8 MB do první otázky, BRIEF §9 a §14, `e2e/scenes.spec.ts`, oprava fokusu tlačítka zvětšení a zaoblení rámečku finální scény.
- WP-text-1 až 4: porovnání 170 obrázků s texty (`docs/game/scene-review/<město>.md`), přepsané texty, REY04 a REY07, otevřené otázky pro Petra; dvě kola game-critic bez zásadních nálezů, reviewer bez blockerů a majorů.
- WP-sto-scenes a WP-sto10: STO03, STO05 a STO10 převedeny stejným postupem ze `stockholm-nove/` (Petrovy pokyny); STO10 už není zástupná, zástupných zůstává 27.
- Všechny balíčky sloučené do `release/final-scenes`, worktree balíčků odstraněné. Na 59a1c5e prošly lint, typecheck, test (485), build, build:poki, build:crazygames, test:e2e (531).

- Kontrola celku: reviewer, QA a vizuální kontrola bez blockerů a majorů; opravy wp/release-music (dvojí stažení hudby, rozhodnutí arbitra) a wp/release-docs (tabulka převodu, specs) sloučené; opakovaná QA hudby bez blockerů. Codex nedostupný (limit účtu do 3. 12. 2026).
- Na 1ad0b05 prošly lint, typecheck, test (485), build, build:poki, build:crazygames, test:e2e (533).

- PR #9 otevřený, CI zelené na 22de54e; poté přidán STO10.

## Běží

- CI PR #9 po přidání STO10.

## Čeká

- Druhý názor Codexu (po 3. 12. 2026, příkaz v popisu PR).
- Petrova potvrzení (seznam v popisu PR a v LOG, sloupec „K potvrzení“).
- `docs/plan/REPORT.md` nešlo zapsat (harness subagentům zakazuje soubory se zprávou); obsah zprávy je v popisu PR.
