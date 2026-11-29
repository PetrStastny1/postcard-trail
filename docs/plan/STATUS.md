# Stav: finální ilustrace 17 měst

Plán: [PLAN.md](PLAN.md). Integrační větev `release/final-scenes` (worktree `.worktrees/release-scenes`), z `origin/main` 22c5257.

## Hotovo

- Plán schválený arbitrem s podmínkami (LOG 29. 11. 2026), podmínky zapracované.
- Limity portálů zjištěné z oficiální dokumentace (CrazyGames 250 MB / 1500 souborů / počáteční ≤ 50 MB, mobilní úvod ≤ 20 MB; Poki bez tvrdého limitu, doporučení 5 MB počátečně a „8MB in total“).
- ROM01–ROM10 v `hotove/` mají stejné SHA-1 jako `Atlas-Rome-v2.zip`; ROM02 a ROM09 v `main` jsou z týchž souborů (SSIM 0,83 a 0,80 při kvalitě 13). `hotove/` neobsahuje žádné STO, takže STO03, STO05, STO10 z PR #8 nejde porovnat.

## Běží

- Vlna 1: WP-format, WP-text-1 až WP-text-4.

## Čeká

- Rozhodnutí o formátu (arbitr) na výsledky WP-format.
- WP-scenes na rozhodnutí o formátu.
- Redakční kontrola textů (game-critic, dvě kola) na textové balíčky.
- Kontrola celku, PR, CI.
