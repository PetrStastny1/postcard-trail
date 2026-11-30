# Stav: stavba nového formátu hry (varianta A)

Plán: [PLAN.md](PLAN.md). Integrační větev `release/mixed-runs` (worktree `.worktrees/release-mix`) z `origin/main` (PR #9 mergnutý) s mergnutou `design/mixed-difficulty-runs`. Předchozí stav mockupu: [status-mockup.md](status-mockup.md).

## Hotovo

- Integrační větev založená, návrh, mockup a plán v ní. PLAN.md schválený arbitrem s podmínkami (zapracované).
- C1 kontrakt obsahu (0f6c688) a WP0 importér a validátor (`questionIds`, `hidesCityBeforeAnswer`) mergnuté do release větve.

## Běží

- WP1 obsah (`.worktrees/wp1`, `wp/wp1-content`): oprava po kontrole, kolo 1 (rozhodnutí arbitra o názvu města ve volbách, redakční nálezy).
- WP2 logika (`.worktrees/wp2`, `wp/wp2-logic`): oprava po kontrole, kolo 1 (souhrn hry a nové kusy, poslední hraná úroveň).

## Čeká

- WP3 → C2 → WP4 → WP5 → WP6 → C3, kontrola celku, PR do `main`, CI.
- Codex po 3. 12. 2026 (zařídí ředitel).
