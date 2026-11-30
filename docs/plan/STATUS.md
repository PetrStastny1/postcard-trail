# Stav: klikací mockup nového formátu hry (varianta A)

Plán: [PLAN.md](PLAN.md). Integrační větev `design/mixed-difficulty-runs` (worktree `.worktrees/design-mix`), stojí na `release/final-scenes` (PR #9, nesahat, nemergovat). Stav předchozího projektu: [status-final-scenes.md](status-final-scenes.md).

## Hotovo

- Petrova rozhodnutí z 30. 11. 2026 zapsaná do NAVRH-MIX.md, NAVRH-MIX-OTAZKY.md a LOG.md.
- PLAN.md napsaný a schválený arbitrem s podmínkami (zapracované).
- WP-mockup: klikací mockup ve větvi `wp/mix-mockup` (worktree `.worktrees/mix-mockup`), poslední commit `d2d5c54`. Stránka `docs/design/mockup-mix/index.html`, snímky `docs/design/mockup-mix/screens/`.
- Vizuální kontrola mockupu uzavřená na Petrův pokyn (30. 11. 2026, LOG): 7 kol vizuální kontroly a code review (d04a5bc → 32f34ab), všechny nálezy blocker a major opravené; poslední oprava zvětšené scény (d2d5c54) ověřená `check.mjs` (1980 kontrol, 0 selhání), bez dalšího nezávislého kola. Lint, typecheck, test (501), build a test:e2e (547) prošly lokálně. Firefox se na tomto stroji nespustí (Playwright „Could not find profile folder“), ověřené jsou Chromium a WebKit.

## Čeká

- Petrovo rozhodnutí o konceptu podle mockupu. Do té doby se nic nestaví.
- Po schválení: merge `wp/mix-mockup` do `design/mixed-difficulty-runs`, kontrola celku a draft PR do `release/final-scenes` podle PLAN.md (zatím se nedělá, Petr chtěl jen mockup).
- Codex: PR #9 i tento návrh po 3. 12. 2026 (zařídí ředitel).

## Otevřené body pro stavbu hry (z kontroly mockupu)

1. Mapa na 568 × 320: samostatně je vidět jen 5 z 20 měst, zbytek ve skupinách („6 měst“); všechna jsou v seznamu pod mapou a po přiblížení. Mockup mění mapu proti dnešní `src/ui/map.ts`: menší značky 24 px s počtem správných odpovědí, tečky razítek 8 px, legenda, výřez kolem měst, slovní skupiny, „Oddálit“ v `.map-tools`.
2. Výsledek odpovědi na 568 × 320: verdikt na vlastním řádku, „Další“ vpravo nahoře, věta ho obtéká (tvar L); neoznačené zakázané volby v jednom sloupci jsou nižší (28 px, menší odznak). U 191 z 890 výsledků věta pokračuje pod hranou se stínem pokračování (aspoň 2 řádky vidět). Odchylka od `approved/result.cs.568x320.png`, ve stavbě vyřešit v rozvržení hry.
3. Štítek karty sbírky „čeká na“ + ikona pohlednice (slovy se na telefonu do 3 sloupců nevejde; čtečka slyší celý text). Ve stavbě zvážit 2 sloupce nebo jiný text.
4. Titulek souhrnu „Hra dokončena“ (úroveň jako řádek souhrnu) místo „Lehká hra dokončena“ z kreseb NAVRH-MIX.md, protože „Expertní hra dokončena“ se na 320 px nevejde vedle „Úvod“.
5. Okno nad oknem na počítači: detail otázky (396 px) je nižší než detail města pod ním (458 px), spodní okno vykukuje o 31 px (ztlumené jako ve hře).
6. Podnět vizuální kontroly mimo rozsah mockupu (arbitr): × a „Úvod“ na obrazovkách první úrovně vedou na stejné místo; možná pozdější změna hry.
7. Zástupné scény mají v obraze vypálený kód zastávky („WAW08“, „VIE06“) z `public/scenes/`.
8. Artefakty jen zmenšeného náhledu v panelu mockupu (ve hře nenastanou): ve WebKitu stopa obsahu v posledním fyzickém pixelu pod přilepeným řádkem a pod spodní hranou oken na celou výšku.
9. Zvětšená scéna v mockupu nemá okraj `env(safe-area-inset-bottom)` jako hra (projeví se jen na zařízení s výřezem).
10. Firefox: mockup ani `check.mjs` v něm neběžely; ověřit ručně.
11. Návrhy otázek označené „ověřit“ (BRA01, PAR01, BER01, LON03, PAR03, ATH03, LIS07) se v mockupu nepoužily; ve stavbě se ověří proti zdrojům.
