# Stav: fáze Design, vizuální směr (větev `design/visual-direction`)

Zadání: Petrův pilot fáze Design, výtka „působí jako webový formulář, ne hra“. Kritéria v `.handoff/TASK.md` (lokálně), rozhodnutí v LOG 9. 12. 2026.

- Hotovo: průzkum, bible a 3 varianty (A, B, C), kontrola manažera ve 2 kolech bez blockerů a majorů. Čeká: brána vzhledu u Petra (doporučení B, alternativa A). Žádný kód do výběru varianty.
- Po výběru doplnit: FEEL.md, ASSETS.md, approved/, nízký rám na šířku a portálovou velikost 821 × 462; odchylky od BRIEF/README podle tabulky ve STYLE.md.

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
