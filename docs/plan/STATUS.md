# Stav: stavba vzhledu B a odměn (větev `release/style-b-rewards`, záloha v `backup/*`)

Plán: [PLAN.md](PLAN.md) (schválený arbitrem s podmínkami). Petr 10. 12. (LOG): po snímcích, když je neschválí do 23:00, a s čistou kontrolou celku a zelenou e2e PR do `main`, zelené CI, merge, Pages. Začíná se až na pokyn ředitele.

## Hotovo
- Fáze Design: B s Petrovými úpravami a odměnami v `docs/design/approved/`, ceny a katalog potvrzené Petrem (LOG 10. 12.).
- WP-C kontrakt místa odměny (merge e56c38c), WP-R2 reklama podle místa (merge 1847165), WP-D návrh zbylých obrazovek schválený manažerem (merge a5cd1b2), WP-D2 zvětšení scény, načítání a mapa nového hráče (merge, LOG 10. 12.).
- WP-R1 logika a uložení odměn (merge 95496b9): 3 kola kontroly (sonnet reviewer, 2× Codex), převzal opus, všechny majory opravené (880922d), spor o denní odměnu rozhodl arbitr (LOG).

- WP-V1 herní obrazovka a okno pomoci (`wp/v1-play-screen` d368ab2): 3 kola kontroly, opravy opus, reviewer opus a visual-reviewer bez blockeru a majoru, 2× celá e2e 710/710.

- WP-V1 opravy (merge 0dbc79e): volby vidět 200/200 i na 1280 × 720 a 1024 × 768, rám scény, časový pruh, ikona značky, známka sázky. Opus, reviewer bez blockeru a majoru, dotčené e2e 322/322.

- WP-V4a společné části, úvod, úrovně, nastavení (sonnet, opravy opus; reviewer sonnet 2 kola bez blockeru a majoru): sloučeno.
- WP-V2 souhrn se zdvojením (sonnet, opravy opus; reviewer opus 2 kola + 2× Codex, majory opravené): merge 12955ff, lint, typecheck, test, build na release zelené. Celá e2e se pustí po sloučení V4b.

- WP-V4b mapa, sbírka, denní výzva (sonnet, opravy opus; reviewer sonnet 2 kola): sloučeno. Celá e2e na release: 792 prošlo, 4 padly (2× `scenes`, `skip`, `performance`; zastaralá očekávání a klíč i18n, opravuje WP-T).
- WP-T opravy po první vlně a úklid tokenů (sonnet, oprava blockeru opus; reviewer sonnet): sloučeno, kontroly zelené, dotčené e2e prošly.
- WP-V3 obchod a denní odměna (sonnet, opravy opus; reviewer opus 2 kola, Codex, visual-reviewer sonnet; majory opravené): sloučeno. Celá e2e nad balíčkem 879 prošlo, 21 padlo (6 opravených, 15 příprava testů).
- Kontrola celku a opravy (`wp/release-logic`, `-summary`, `-motion`, `-video`, vše opus): reviewer 3 kola, Codex, QA, designér 2 kola; bez otevřeného blockeru a majoru. Sloučeno eee0d2c, záloha aktuální.

## Běží
- PR #17 (https://github.com/PetrStastny1/postcard-trail/pull/17), schválený Petrem. 11. 12.: workery v CI na všech jádrech (ed3d79c), písmo na Linuxu (123210e). Běh `pull_request` zelený (1006 testů včetně Firefoxu, 21,2 min), běh `push` přerušil limit 25 min (pomalejší runner, 1 test přes časový limit), opakování (48746746241) dopadlo stejně. PR proto čeká do pondělí na sharding od Petra. Pozor: test nad limitem (nejspíš `play-layout`, 90 s) může na pomalém runneru spadnout i po rozdělení.
- Varianty vzhledu v2 podle předlohy: D (psací stůl cestovatele) a E (noční pošta) hotové, prošly kontrolou manažera, `docs/design/v3` ve větvi `design/v2-variants` (záloha `backup/design-v2-variants`). Čeká na Petrův výběr. Známé: scéna D na telefonu 314 px (dnes 344), E 323 px; složka má asi 35 MB, po výběru zmenšit.

## Čeká
- V pondělí sharding od Petra v `ci.yml`, pak zelené CI, `gh pr merge 17 --merge`, ověření Pages na github.io. Pak úklid `.worktrees/ci` a kontejneru `pt-ci`.
- Worktree `.worktrees/preview` (port 5180) je náhled pro Petra od ředitele, neměnit.

## Záloha
- Po každém sloučeném balíčku `git push origin <větev>:refs/heads/backup/<název>` (Petr 10. 12.; nasazení Pages se na `backup/*` nespouští). Bez force. Stav: `backup/style-b-rewards` 35e153a, `backup/wp-v1-play-screen` 4150571. Nic jiného se nepushuje, PR se neotevírá.

## Otevřené body (minor)
- Souhrn: 360 × 640 se 3–4 kusy se posouvá o 15 px, se 2 kusy přeteče řádek „Nejblíž“; od 5 kusů na telefonu prosvítají známky pod tlačítky; 1280 × 720 s 8 kusy kryje šipka známku.
- Testy po „Zpět“ ze zaseknutého videa neověřují další pokus (souhrn, denní odměna).
- Denní odměna po vyzvednutí v jiné kartě ukáže důvod a zůstatek, ne částku.
- Návrat na build verze 1 uprostřed rozehrané hry může vrátit mince za použitou pomoc.
- Klávesy P a mezerník neotevírají pauzu (STYLE.md a FEEL.md je uvádějí, hra zná Escape a tlačítko).
- Po zrušeném videu hlásí okno „Video není dostupné“ stejně jako při výpadku.
- Poki Inspector před nahráním: čekání na video je modální `<dialog>`, ověřit přehrávač SDK.
- WP-V1: na 568 × 320 u 3 otázek EN a 9 CS sahá volba až 26 px pod řádek žolíků (mez arbitra); text těsných dlaždic stojí u levé hrany.
- AC 12 (Poki přes `measure`): kontrakt WP-C mince a vzhledy do `measure` neposílá (API.md), protože částky neunese.
- WP-C/R2: `?ad.<místo>` je popsané jen ve `docs/specs/platform/spec.md`, ne v API.md; S7.3 ve spec duplikuje API.md.
- WP-R1: dvě karty platící pomoc ze stejného zůstatku ho mohou přečerpat (zůstatek se ukáže 0); +10 s z verze 1 nejde poznat, když čas klesl pod limit (U15).

---

# Stav: stavba nového formátu hry (varianta A)

Plán: [plan-mixed-runs.md](plan-mixed-runs.md). Integrační větev `release/mixed-runs` (worktree `.worktrees/release-mix`) z `origin/main` (PR #9 mergnutý) s mergnutou `design/mixed-difficulty-runs`. Předchozí stav mockupu: [status-mockup.md](status-mockup.md).

## Hotovo

- Plán (PLAN.md) schválený arbitrem s podmínkami; integrační větev `release/mixed-runs`.
- C1 + WP0 kontrakt a importér obsahu; WP1 opravy otázek (3 kola kontroly a redakční kontroly); WP2 logika (2 kola); WP3 uložení (2 kola); C2 a C2b kontrakt událostí (`game_*`, bez `route_*`); WP4 hra (2 kola + závěrečné opravy, K15); WP5 mapa, detail města, sbírka, denní výzva (2 kola + závěrečné opravy); WP6 BRIEF, README, specifikace, Firefox smoke; C3 Firefox v CI a API.md.
- Kontrola celku (`.handoff/TASK.md` z K1–K23): reviewer bez blockeru a majoru, QA 36 scénářů prošlo (2 neověřené v UI, jen unit testy), vizuální kontrola bez blockeru a majoru. Opravy po kontrole celku (`wp/release-fixes`: stabilní contrast a flows testy, K2 při dvou kartách, obrys mapy, vizuální drobnosti) mergnuté (dad45b0).
- WP7 (2. 12. 2026, Petrův pokyn): finální scény Vídně a Varšavy převedené podle BRIEF §9, `placeholders.json` prázdný, texty podle obrázků a redakční kontrola (LOG 2. 12.), mergnuté do PR #10.
- WP8 (2. 12. 2026, Petrovo povolení): denní skóre ukládá výsledky otázek dne, „dnes už odehráno“ ukazuje přesné ✓/✗; starší záznamy přes pojistky z WP5. Mergnuté do PR #10.
- Nový vizuální styl (2. 12. 2026): tři varianty v `docs/design/style-variants/`, Petr zvolil B v denní verzi; WP9 „denní přístav“ (celoplošný denní úvod z ilustrací, galerijní rámy, Bodoni Moda, denní paleta, větší ovládání na počítači, kontrast AA) mergnuté do PR #10 po 2 kolech kontroly.
- WP10 (2. 12. 2026, Petrův pokyn): písmo nadpisů Source Serif 4 SemiBold (vložené jako Postcard Serif) místo Bodoni Moda, ověřeno na 390 px.
- Lokálně na release větvi: lint, typecheck, test 540, build, build:poki, build:crazygames, e2e 591 (před opravami) a 607 ve větvi oprav.

## Běží

- CI PR #10 po WP10, pak nasazení na GitHub Pages z `release/mixed-runs` (Petr povolil pro tento PR). Nasazení na GitHub Pages z `release/mixed-runs` provedl Petr 2. 12. 2026 (spuštění z této session zablokoval systém oprávnění). Petr přijal všechny body k potvrzení (LOG 2. 12.).

## Čeká

- Petr vyzkouší PR #10 a potvrdí body „k potvrzení“ (popis PR, LOG). Nemergovat.
- Druhý názor Codexu: skript selhal na velikosti diffu (2 MB nad limit 1 MB vstupu) a účet má limit do 3. 12. 2026; spustí se po 3. 12. po částech (zařídí ředitel).

## Otevřené body (minor, nečekají)

Vyřešené během stavby: specifikace logiky a uložení (WP6), obrys mapy na východě (release-fixes), tabulka S7.1 (C2b), otevřené body z mockupu (WP4, WP5, WP1).

- Oznámení o novém formátu se po ručně poškozeném oddílu `route-migration` ukáže znovu (nic se nezdvojí).
- Pohlednice převedené z verze s trasami: karta ukáže větu až po odehrání zastávky v novém formátu.
- Při shodě prvního města s posledním se prohodí jen otázky 1 a 2 (kosmetický dopad na kolo při zahození hry).
- Na nízkém rámu na šířku se po posunu výsledku může rozříznout řádek sázky (otázka je ošetřená).
- Kaspické moře je z obrysu mapy vypuštěné (potvrdil Petr 2. 12.).
- Test kontrastu souhrnu denní výzvy (`e2e/contrast.spec.ts`) jednou lokálně naměřil nižší kontrast během animace; při opakování 115/115 prošel.
- Vzhled: tlačítka bez verzálek a bez ikon proti variantě B (k potvrzení Petrem, LOG 2. 12.); přechod obrazovek bez oddálení; na 320 px se titulek „Denní výzva hotová“ zalomí na dva řádky; úvod na skutečných zařízeních neověřený.
- Obsah: DUB08 (Four Courts mají také kupoli), HEL05 (chybné volby nejsou kašny), ATH01 text otázky napovídá státní budovu, `verifiedOn` měst zůstává 26. 11., PAR03 (Marne a Oise mimo vlastní Paříž, potvrdil Petr 2. 12.).
- `GameMode` v kontraktu platformy opakuje hodnoty `Difficulty`.
- Firefox je ověřený jen v CI (lokální Playwright Firefox na macOS 27 se nespustí).
- Job CI testů a e2e trvá 14–21 min z limitu 25 min; při růstu sady zvážit vyšší limit nebo rozdělení jobu.
