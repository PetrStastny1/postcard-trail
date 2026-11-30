# Plán: klikací mockup nového formátu hry (varianta A)

Předchozí plány: [plan-v1.md](plan-v1.md) (první verze) a [plan-final-scenes.md](plan-final-scenes.md) (finální ilustrace, PR #9, stav v [status-final-scenes.md](status-final-scenes.md)).

## Zadání (Petr, 30. 11. 2026, doslova)

> Navazuješ na předchozí session, která skončila. Stav:
>
> PR #9 (finální scény 18 měst, pořadí stahování, pohlednice B05) je hotový, CI zelené, čeká, až ho vyzkouším. Nemerguj ho.
> Návrh nového formátu hry je ve větvi design/mixed-difficulty-runs (worktree .worktrees/design-mix): docs/game/NAVRH-MIX.md a docs/game/NAVRH-MIX-OTAZKY.md.
> Moje rozhodnutí k návrhu: varianta A. Opravy otázek a voleb z NAVRH-MIX-OTAZKY.md jsou součástí této změny. Čísla schvaluji: 10 otázek na hru, 2 správné na pohlednici, odemčení za ★ / ★★, denní výzva 5 otázek.
> Další krok: klikací mockup obrazovek (úvod, hra s přeletem a sázkou, souhrn hry, mapa s detailem města, sbírka s razítky, denní výzva) jako stránka, kterou otevřu v prohlížeči. Nic se nestaví, dokud mockup neschválím.
> Codex na PR #9 po 3. 12.

## Cíl

Petr otevře jednu statickou stránku v prohlížeči a proklikne si nový formát hry podle varianty A z [NAVRH-MIX.md](../game/NAVRH-MIX.md): úvod, hru deseti otázek z deseti měst s přeletem mezi městy a viditelnou sázkou, souhrn hry, mapu s detailem města, sbírku pohlednic s razítky a denní výzvu. Podle mockupu rozhodne, jestli se formát začne stavět. Hra samotná (`src/`, `public/`, `tools/`, `e2e/`) se v tomto kroku nemění.

Petrova rozhodnutí jsou zapsaná v NAVRH-MIX.md, NAVRH-MIX-OTAZKY.md a [LOG.md](../decisions/LOG.md). Opravy otázek a voleb, které Petr zařadil do této změny, se do `docs/game/cities/` a `src/content/` promítnou až ve stavbě po schválení mockupu (NAVRH-MIX-OTAZKY.md, úvod). Proto je M12 nezahrnuje.

## Akceptační kritéria celku

- [ ] **M1 Otevření.** `docs/design/mockup-mix/index.html` se otevře poklepáním (`file://`) v Chrome, Safari i Firefoxu bez serveru, bez buildu a bez síťového požadavku mimo repozitář. Bere tokeny ze `src/styles/tokens.css` a skutečné scény z `public/scenes/`. Jen klasické `<script>`: žádné ES moduly, `fetch`, XHR ani externí písmo. Data jsou přímo ve stránce. Stav se po načtení stránky vrátí na výchozí, bez `localStorage`. Safari a Firefox se ověří Playwrightem (WebKit, Firefox) mimo `playwright.config.ts`. Co ověřit nejde, je ve zprávě výslovně.
- [ ] **M2 Proklikání.** Všechny obrazovky jdou projít klikáním jako ve hře, od úvodu a zpět. Každá obrazovka má funkční × nebo „Úvod“. Panel mockupu mimo herní rám umí skočit na každou obrazovku a stav a přepnout náhled telefon (375 × 812) a počítač (1440 × 900). Panel je zřetelně oddělený od hry a nabízí výchozí stavy aspoň „nový hráč“ a „rozehraný hráč“. Mockup má jeden společný stav: odpovědi ze hry i z denní výzvy se v téže relaci promítnou do odemčení úrovní, mapy a detailu města, sbírky a souhrnných údajů na úvodu. Co souhrn ohlásí jako nové, je vidět na mapě i ve sbírce. Nastavení se nemockuje: tlačítko na úvodu zůstává a panel u něj uvádí „beze změny proti dnešní hře“.
- [ ] **M3 Úvod a úrovně.** Úvod má jediné plné tlačítko „Hrát“ (poslední hraná úroveň, jinak Lehká), po přerušené hře místo něj „Pokračovat · <úroveň> n/10“, cesty na Úrovně, Denní výzvu, Mapu, Sbírku a Nastavení a souhrnné údaje: pohlednice x/20, sbírka x/60, hvězdy celkem, série dnů. Obrazovka úrovní ukáže u každé úrovně čas na otázku, kolo a postup kola („kolo 1 · 34 z 80“), nejlepší výsledek a zámek s podmínkou („Odemkne se za Lehkou hru s 1 ★“, „Odemkne se za Těžkou hru se 2 ★“).
- [ ] **M4 Hra.** Hra má 10 otázek jedné úrovně z 10 různých měst se skutečnými scénami a texty. Hlavička ukáže „Město · n/10“, úroveň, čas a body postupu. U otázky je sázka bez názvu města podle úrovně (pohlednice, stříbrné nebo zlaté razítko a stav x/2). Odpověď ukáže verdikt slovem i symbolem, správnou volbu, větu po odpovědi a „Další“. Po „Další“ proběhne přelet tečky po mapě Evropy z města do města trvající 400 ms. Při `prefers-reduced-motion` se přelet nahradí okamžitou změnou. Ovládání: žolíky 50:50 a +10 s, pauza, × (uloží hru a vrátí na úvod), volby klávesami 1–4.
- [ ] **M5 Otázka na vlajku.** Hra obsahuje otázku na vlajku (PAR02 nebo P01). Před výsledkem nemá hlavička název města, přelet skončí otazníkem nad Evropou bez názvu a polohy cíle a název ani polohu města neprozradí sázka, alternativní text, popisek pro čtečku ani pauza. Město se ukáže až s výsledkem.
- [ ] **M6 Souhrn hry.** Skóre x/10, hvězdy podle prahů 0–3 / 4–6 / 7–8 / 9–10 a nejlepší série odpovídají odpovědím, které Petr v mockupu skutečně dal. Dál: 10 měst se správně/chybně, nově získané pohlednice a razítka, nejbližší cíle sbírky, jediné plné tlačítko „Další hra“, „Jiná úroveň“ a „Sbírka“. První Lehká hra se 4 a více správnými ukáže odemčení Těžké, s méně ne.
- [ ] **M7 Mapa a detail města.** Mapa Evropy s 20 městy při vydání. Polohy měst a obrys Evropy jsou zkopírované ze `src/ui/europeMap.ts`, ne importované. U každého města počet otázek někdy zodpovězených správně (x/10) a stav pohlednice a razítek, na mapě i v seznamu pod ní. Detail města ukáže pohlednici, tři razítka a 10 dlaždic po úrovních (Lehká 4, Těžká 4, Expert 2) ve stavech správně, chybně a nehrané. Klepnutí na odehranou dlaždici ukáže scénu, otázku, správnou odpověď a větu po odpovědi. Nehraná dlaždice nic neprozradí a otevřít nejde. Z mapy se nehraje.
- [ ] **M8 Sbírka s razítky.** 20 pozic, karta s ilustrací zastávky pohlednice města a jménem města, tři razítka (bronz = pohlednice, stříbro, zlato) s podmínkami „2 lehké / 2 těžké / obě expertní správně“. Je vidět nezískaná karta, karta s razítkem otištěným dřív než pohlednice (čeká na bronz) a hotová karta. Detail karty ukáže větu po odpovědi jen u odehrané zastávky, jinak „Tahle zastávka tě ještě čeká.“. Ukázaný aspoň na pohlednici ze scény Expertu.
- [ ] **M9 Denní výzva.** Úvodní obrazovka s datem, „5 otázek · 5 měst“, sloty Lehká, Lehká, Těžká, Těžká, Expert s časy 25, 25, 20, 20 a 18 s, sérií dnů a „Start“. Hra pěti otázek z pěti měst na stejné herní obrazovce, výsledek x/5 se sérií a stav „dnes už odehráno“.
- [ ] **M10 Pravidla a čísla.** Mockup používá Petrem schválená čísla (10 otázek, 2 správné na kus sbírky, odemčení za 1 ★ a 2 ★, denní výzva 5 otázek, časy 25/20/18 s) a pravidla varianty A. Před odpovědí nikde nezazní název správné volby (hlavička, sázka, popis scény, přelet, alternativní text). Otázky, volby, věty po odpovědi a popisy scén jsou doslova převzaté z `docs/game/cities/*.md` této větve, nic se nevymýšlí. Kde je NAVRH-MIX-OTAZKY.md upravuje, použije se návrh, ale ne návrhy označené „ověřit“ (BRA01, PAR01, BER01, LON03, PAR03, ATH03, LIS07). Ty se buď nepoužijí, nebo je vývojář ověří proti zdrojům a zdroj uvede. U zástupné scény (Vídeň, Varšava) je pod ní popis scény, který neprozradí odpověď.
- [ ] **M11 Vzhled a ovládání.** Jen tokeny ze `src/styles/tokens.css`, pravidla z `docs/design/README.md` a vizuální jazyk existujících obrazovek hry (`src/ui/`, `src/styles/`). Texty česky a realisticky, bez lorem ipsum, bez emoji. Ikony jsou linkové SVG jedné sady. Cíle dotyku aspoň 44 × 44 px, viditelný fokus a ovládání klávesnicí. Rozvržení se na 320 × 568, 375 × 812, 568 × 320 ani 1440 × 900 nerozpadne a nepřeteče vodorovně. Mockup drží světlou paletu i při tmavém schématu systému (`docs/design/README.md`), tmavá varianta se nevytváří, jen se při kontrole ověří screenshotem.
- [ ] **M12 Rozsah.** Změny jsou jen v `docs/design/mockup-mix/`, `docs/game/NAVRH-MIX*.md`, `docs/plan/` a `docs/decisions/LOG.md`. `src/`, `public/`, `tools/`, `e2e/`, `package.json` a konfigurace jsou beze změny. Žádná nová závislost.
- [ ] **M13 Kontroly.** `lint`, `typecheck`, `test`, `build` a `test:e2e` prochází lokálně i v CI pull requestu (hlídají, že se hra nerozbila).

## Rozsah a hranice

Jedna oblast, 13 kritérií, proto bez dělení na oblasti, jako jeden pracovní balíček.

| Balíček | Odpovědnost | Smí měnit | Nesmí měnit |
|---|---|---|---|
| WP-mockup | celý klikací mockup M1–M11 | `docs/design/mockup-mix/**` | vše ostatní; zejména `src/`, `public/`, `tools/`, `e2e/`, `package.json`, konfigurace, `.github/`, `docs/design/README.md`, `docs/design/approved/`, `docs/game/` |

Zápis Petrových rozhodnutí do NAVRH-MIX*.md, LOG, PLAN a STATUS dělá projektový manažer na integrační větvi.

**Počet vývojářů: jeden.** Mockup je jedna stránka se společným rámem, daty, styly a přechody mezi obrazovkami. Souběžní vývojáři by měnili tytéž soubory a vizuální jazyk by se rozešel. Kdyby běh vývojáře skončil na limitu, naváže nový běh ve stejném worktree.

## Integrace a pull request

- Integrační větev je existující `design/mixed-difficulty-runs` (worktree `.worktrees/design-mix`). Na ni Petr návrh čeká a stojí na `release/final-scenes` (PR #9), ze kterého vychází rozbor otázek.
- Balíček: `wp/mix-mockup` ve worktree `.worktrees/mix-mockup`, merge `--no-ff` do integrační větve.
- Pull request: draft z `design/mixed-difficulty-runs` do `release/final-scenes`, aby diff obsahoval jen návrh a mockup. Nikdy se neslučuje a popis PR to i s důvodem volby base výslovně uvádí. Na `release/final-scenes` nikdo nepushuje a PR #9 se nemění. Po sloučení PR #9 do `main` se PR přesměruje na `main` a ověří se, že diff obsahuje jen cesty z M12. Kdyby byl PR #9 sloučený squashem, větev se nejdřív rebasuje na `main`. Druhý názor Codexu se v PR uvede jako nevyřízený.

## Kontrola

- Balíček: lint, typecheck, test, build, test:e2e ve worktree, `reviewer` na diff, `visual-reviewer` na screenshoty mockupu (320 × 568, 375 × 812, 568 × 320, 1440 × 900, tmavé schéma systému).
- Celek: skill `handoff` na integrační větvi, reviewer na diff `release/final-scenes...design/mixed-difficulty-runs`, QA proklikne toky napříč obrazovkami, druhý názor Codexu (do 3. 12. 2026 nedostupný kvůli limitu účtu, viz LOG).

## Schválení

Arbitr plán schválil 30. 11. 2026 s podmínkami (320 × 568, funkčnost přes `file://`, jeden společný stav a výchozí stavy, otázky bez návrhů „ověřit“, mapa z `europeMap.ts`, světlá paleta, Nastavení se nemockuje, pravidla pro draft PR, věta o promítnutí oprav otázek). Podmínky jsou zapracované výše.
