# Plán: finální ilustrace 17 měst

Plán první verze hry je v [plan-v1.md](plan-v1.md), jeho závěrečná zpráva v [report-v1.md](report-v1.md).

## Zadání (Petr, 29. 11. 2026, doslova)

> Další zadání po PR #7: nahraď zástupné scény finálními ilustracemi u 17 měst (všechna kromě Stockholmu, Vídně a Varšavy, ty dodám později). Hotové PNG jsou v ~/Documents/Projekty/hry/postcard-trail-obrazky/hotove/ (170 souborů, název = ID zastávky). Prompty a záměr scén jsou v prompty/<město>.md vedle.
>
> U každé zastávky porovnej obrázek s polem Scéna a Popis scény. Kde obrázek ukazuje jiný záběr, uprav texty podle obrázku stejně jako u ROM09. Otázky a volby neměň, kromě těchto dvou:
> REY04: „What is the small lake in the centre of Reykjavík with swans, ducks and geese called?“ → Tjörnin
> REY07: „Which Reykjavík square has a statue of the independence leader Jón Sigurðsson in the middle of its lawn?“ → Austurvöllur
> Velikost: kvalita WebP 13 je moc nízká. Porovnej AVIF a vyšší limit na scénu a vyber řešení, u kterého jsou ilustrace ostré i ve zvětšení na desktopu. Ověř, že to sedí s limity CrazyGames a Poki. Rozhodnutí zapiš do BRIEF a LOG.
> Popis scény ani alt text nesmí prozradit odpověď.
> Stockholm, Vídeň a Varšava zůstávají zástupné.
> Hotovo je, až se dá celá hra zahrát ve všech 17 městech s novými obrázky a CI je zelené. Nemerguj, PR mi pošli k vyzkoušení.

## Cíl

Ve hře je 170 finálních ilustrací pro Paříž, Londýn, Řím, Berlín, Madrid, Amsterdam, Atény, Bratislavu, Prahu, Lisabon, Dublin, Kodaň, Brusel, Budapešť, Oslo, Helsinky a Reykjavík. Texty scén odpovídají tomu, co obrázky skutečně ukazují. Scény jsou ve formátu a velikosti, které drží ostrost i ve zvětšení na desktopu a vejdou se do limitů portálů. Výsledkem je pull request z `release/final-scenes` do `main` se zeleným CI, nesloučený.

## Akceptační kritéria celku

- [ ] **C1 Scény.** Pro 170 ID zastávek 17 měst je v `public/scenes/` finální scéna převedená z `hotove/<ID>.png` (u ROM02 a ROM09 ze zdroje, který Petr potvrdil 29. 11. 2026), 1280 × 1280, ve zvoleném formátu a pod zvoleným limitem. Tato ID nejsou v `public/scenes/placeholders.json`.
- [ ] **C2 Zástupné zůstávají.** Projekt nemění soubory scén Stockholmu, Vídně a Varšavy ani jejich položky v `placeholders.json` (proti dnešnímu `main` 30 ID; PR #8 sám odebírá STO03, STO05, STO10). Pod zástupnými scénami se dál ukazuje popis scény, pod finálními ne. Kdo slučuje později, vyřeší konflikt v `placeholders.json`, `LOG.md` a `catalog.json` se zachováním obsahu druhé strany.
- [ ] **C3 Texty podle obrázku.** U každé ze 170 zastávek je v `docs/game/scene-review/<město>.md` (jeden soubor na město, píše ho jen balíček toho města) zapsané porovnání obrázku s polem Scéna a Popis scény (sedí / přepsáno a proč). Kde obrázek ukazuje jiný záběr, jsou podle obrázku přepsaná pole Scéna a Popis scény CS/EN a podle potřeby Místo, Po odpovědi, Rozlišovací znak a fotopodklad, stejně jako u ROM09. Fotopodklad každé přepsané zastávky existuje na Wikimedia Commons (nebo jiném veřejném zdroji) a ukazuje stejný záběr.
- [ ] **C4 Otázky a volby.** Proti `origin/main` se v `src/content/routes/*.json` nezměnila žádná otázka, volba ani správná odpověď kromě REY04 a REY07.
- [ ] **C5 REY04 a REY07.** EN otázka REY04 je doslova „What is the small lake in the centre of Reykjavík with swans, ducks and geese called?“ se správnou volbou Tjörnin, EN otázka REY07 doslova „Which Reykjavík square has a statue of the independence leader Jón Sigurðsson in the middle of its lawn?“ se správnou volbou Austurvöllur. CS otázky jsou věrné překlady. Volby REY04 a REY07 jsou beze změny.
- [ ] **C6 Bez prozrazení.** Popis scény (sceneAlt) ani otázka nejmenuje správnou volbu ani její jednoznačnou část či synonymum v žádném jazyce (validátor `validate:content` a redakční kontrola game-critic bez otevřeného zásadního nálezu).
- [ ] **C7 Formát a velikost.** Existuje změřené srovnání AVIF a WebP s vyšším limitem: bajty, metrika kvality proti zdrojovému PNG převzorkovanému z 1254 na 1280 px, výřezy ve skutečné velikosti zvětšení při 1440 × 900 a 1920 × 1080 včetně DPR 2, podpora Safari a iOS. Rozhodnutí (LOG 29. 11. 2026) fixuje WebP, SSIMULACRA 2 ≥ 80 po scénách a limit 1 000 000 B; všech 170 scén ho splňuje. Validátor hlídá nový limit na scénu a rozměry ve zvoleném formátu, test velikosti buildu nový celkový rozpočet.
- [ ] **C8 Portály.** Build pro CrazyGames i Poki vejde do limitů CrazyGames (celkem ≤ 250 MB, ≤ 1500 souborů, počáteční stažení ≤ 50 MB a pro mobilní úvod ≤ 20 MB). Podle Petrova pokynu z 29. 11. 2026 (aktuální požadavky Poki) je přenesené stažení do první otázky pod 8 MB v buildech `build:poki` i `build:crazygames`; celkovou velikost Poki neomezuje a kvalita se kvůli ní nesnižuje. Startovní payload ≤ 700 kB beze změny. BRIEF §14 uvádí výpočet nejhoršího případu.
- [ ] **C9 BRIEF a LOG.** Rozhodnutí o formátu a limitu je v BRIEF §9 a §14 a v `docs/decisions/LOG.md`, stejně jako všechna rozhodnutí arbitra v tomto projektu.
- [ ] **C10 Hratelnost.** Každé ze 17 měst jde dohrát od první do desáté zastávky a každá z 170 scén se v prohlížeči načte a dekóduje (automatický test a QA).
- [ ] **C11 ROM a STO.** Rozdíly mezi `hotove/` a scénami ROM02, ROM09 v `main` a STO03, STO05, STO10 v PR #8 jsou zjištěné a vrácené řediteli, ne rozhodnuté. Dopad zvoleného formátu na tyto už finální scény rozhodl arbitr.
- [ ] **C12 Kontroly.** `lint`, `typecheck`, `test`, `build`, `build:poki`, `build:crazygames`, `test:e2e` prochází lokálně a v CI pull requestu.

## Schválení

Arbitr plán schválil 29. 11. 2026 s podmínkami (kontrakt mění release větev, dopad AVIF na import a pořadí, C2 proti PR #8, `catalog.json` v textových balíčcích, místo zápisu porovnání, výklad Poki, měřítko ostrosti a Safari). Podmínky jsou zapracované výše.

## Rozsah a hranice

Projekt je malý ve smyslu orchestrace: jedna oblast (content) a 12 kritérií. Řídí se jako série balíčků bez dělení na oblasti.

- Mění se: `docs/game/cities/<17 měst>.md`, `src/content/routes/<17 měst>.json` a záznamy vlastních měst v `src/content/catalog.json` (obojí jen přes `npm run content:import`), nový `docs/game/scene-review/<město>.md`, `public/scenes/*` 17 měst a `placeholders.json`, `tools/content/*` podle rozhodnutí o formátu, BRIEF §9 a §14, nový e2e test načtení scén. Kontrakt (`src/content/types.ts`, `docs/plan/API.md`, doménové pravidlo v AGENTS.md) mění jen projektový manažer v roli ředitele na `release/final-scenes`, a to před odvětvením `wp/scenes`.
- Nemění se: Stockholm, Vídeň, Varšava; otázky a volby mimo REY04 a REY07; logika, obrazovky, adaptéry; `package.json`, `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`, `.github/`.
- Převod PNG běží nástrojem (sharp) v dočasné složce mimo projekt jako u PR #7, bez nové závislosti projektu. Přesné parametry se zapíšou do BRIEF §9, aby šel převod zopakovat.
- Kdyby zvolené řešení vyžadovalo změnu přípony scén (AVIF), rozhodnutí určí: že změna přijde až po sloučení všech WP-text a pak se znovu spustí `content:import`; co se stane se zástupnými scénami (smíšené přípony, nebo převod); kontrolu rozměrů nového formátu ve validátoru; a zda se přidá ověření ve WebKitu (sdílená konfigurace, mění ji jen release větev), nebo Safari zůstane výslovně neověřené. V takovém případě se tyto body doplní do rozsahu WP-scenes.

## Pracovní balíčky

| Balíček | Větev | Obsah | Závisí na | Kritéria |
|---|---|---|---|---|
| WP-format | `wp/scene-format` | Měření: vzorek 12 scén v WebP (několik kvalit včetně současné 13) a AVIF, bajty, SSIM/PSNR, výřezy ve zvětšení na desktopu, podpora prohlížečů, dopad na kontrakt, placeholdery a odhad buildu proti limitům portálů. V repozitáři nic nemění. Podklad pro arbitra. | — | podklad C7, C8 |
| WP-text-1 | `wp/text-1` | Paříž, Londýn, Řím (8 nových a kontrola ROM02, ROM09), Berlín: porovnání a texty. | — | C3, C4, C6 |
| WP-text-2 | `wp/text-2` | Madrid, Amsterdam, Atény, Bratislava. | — | C3, C4, C6 |
| WP-text-3 | `wp/text-3` | Praha, Lisabon, Dublin, Kodaň. | — | C3, C4, C6 |
| WP-text-4 | `wp/text-4` | Brusel, Budapešť, Oslo, Helsinky, Reykjavík včetně REY04 a REY07. | — | C3, C4, C5, C6 |
| WP-scenes | `wp/scenes` | Převod 170 PNG podle rozhodnutí, případně ROM02 a ROM09 znovu, `placeholders.json`, limit a kontrola formátu ve validátoru, rozpočet buildu, BRIEF §9/§14, e2e test načtení všech scén. Jediný balíček, který smí měnit `tools/content/*` a `public/scenes/*`. Kontrakt předem upraví projektový manažer na release větvi. | rozhodnutí z WP-format; při změně přípony i sloučení WP-text | C1, C2, C7, C8, C9, C10 |

Textové balíčky mění jen soubory svých měst (včetně jejich záznamů v `catalog.json` přes import). Po každém sloučení textového balíčku projektový manažer na release větvi znovu spustí `content:import` a `validate:content` a ověří, že nevznikl rozdíl. `docs/decisions/LOG.md` a `docs/plan/STATUS.md` vede projektový manažer na integrační větvi; otázky a rozhodnutí vracejí vývojáři v předávací zprávě. Redakční kontrolu textů (game-critic, dvě kola) spouští projektový manažer nad diffem každého textového balíčku.

## Vlny a počet vývojářů

1. **Vlna 1, souběžně 5 vývojářů:** WP-format a WP-text-1 až 4. Jsou na sobě nezávislé: měření nemění repozitář a textové balíčky mají disjunktní soubory (každý jen svá města). Rozdělení textů do čtyř balíčků drží kontext jednoho vývojáře na 38–50 obrázcích, víc souběžných by jen přidalo režii.
2. **Rozhodnutí o formátu** arbitrem nad výsledky WP-format, zápis do LOG.
3. **Vlna 2, 1 vývojář:** WP-scenes. Převod všech scén najednou jedním postupem, aby měly stejné parametry. Když zůstane WebP, neprotíná se s textovými soubory a může běžet souběžně s opravami textů; při změně přípony až po sloučení všech WP-text.
4. **Kontrola celku** na `release/final-scenes` skillem handoff (reviewer, QA s průchodem všech 17 měst, vizuální kontrola, Codex), opravy ve `wp/release-<popis>`.
5. **Pull request a CI.**

Každý vývojář má vlastní worktree `.worktrees/<balíček>` a vlastní `E2E_PORT` (43311–43316). Databázi projekt nemá.
