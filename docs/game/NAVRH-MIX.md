# Návrh: hra podle obtížnosti místo tras po městech

Stav: **postaveno** (1. 12. 2026) na integrační větvi `release/mixed-runs` podle [plánu stavby](../plan/PLAN.md) (balíčky WP0–WP6, kontraktní kroky C1, C2, C2b, C3); pull request `release/mixed-runs` → `main` čeká na Petra a jeho číslo doplní projektový manažer při jeho založení ([přehled pull requestů](https://github.com/PetrStastny1/postcard-trail/pulls)). Platná pravidla hry jsou teď v [BRIEF.md](BRIEF.md), odchylky od tohoto návrhu při stavbě v [LOG.md](../decisions/LOG.md) (záznamy od 30. 11. 2026). Dokument zůstává záznamem návrhu.

Původní stav: Petr 30. 11. 2026 schválil variantu A (rozhodnutí níže), dalším krokem byl klikací mockup obrazovek [docs/design/mockup-mix/index.html](../design/mockup-mix/index.html). Návrh prošel kontrolou herního kritika (game-critic) a všech osm zásadních nálezů je zapracovaných.

## Rozhodnutí Petra (30. 11. 2026)

- **Varianta A**: odemykání úrovní a pohlednice s razítky. Varianty B a C se nepoužijí a zůstávají níže jen pro záznam.
- **Čísla schválena:**
  - 10 otázek na hru, každá z jiného města,
  - pohlednice a každé razítko za 2 správně zodpovězené otázky města v dané úrovni (zlaté razítko za obě expertní),
  - Těžká se odemkne Lehkou hrou s aspoň 1 ★ (4 správné), Expert Těžkou hrou s aspoň 2 ★ (7 správných),
  - denní výzva má 5 otázek (Lehká, Lehká, Těžká, Těžká, Expert).
- **Opravy otázek a voleb** z [NAVRH-MIX-OTAZKY.md](NAVRH-MIX-OTAZKY.md) jsou součástí této změny, a to všechny skupiny (A, B1, B2, C) včetně nových chybných voleb skupiny C. Kritérium BRIEF §15 bod 7 se nezužuje.
- **Další krok:** klikací mockup obrazovek (úvod, hra s přeletem a sázkou, souhrn hry, mapa s detailem města, sbírka s razítky, denní výzva) jako stránka otevíratelná v prohlížeči. Stavba začne až po Petrově schválení mockupu.

## Zadání od Petra

> Oprava původního záměru hry, takhle jsem to myslel od začátku: nechci 10 otázek za sebou z jednoho města, je to nuda. Město se musí střídat po každé otázce. Hra je rozdělená podle obtížnosti: mix lehkých otázek ze všech měst, mix těžkých a mix expertních.
>
> Tohle je pevné zadání. Ať herní designér (skill game-design) navrhne, jak na to navázat zbytek hry, a nic se nestaví, dokud návrh neschválím. Musí vyřešit:
>
> - Délku jedné hry a to, aby se otázky neopakovaly, dokud hráč neprojde všechny v dané úrovni.
> - Jestli se Těžká a Expert odemykají, nebo jsou volné.
> - Co bude s mapou, trasami, pohlednicemi, souhrnem města a sbírkou. Pohlednice chci zachovat, navrhni, jak se budou získávat.
> - Denní výzvu, hvězdy a skóre.
> - Uložený postup dnešních hráčů.
> - Otázky, které dnes navazují na předchozí zastávku stejného města. Najdi je a navrhni úpravu, aby dávaly smysl samostatně.
>
> Chci 2–3 varianty s doporučením a mockupem obrazovek.

## Výchozí čísla

| Úroveň | Dnešní zastávky | Otázek při vydání (20 měst) | Na město | Po celém atlasu (47 měst) |
|---|---|---:|---:|---:|
| Lehká | 1–4 | 80 | 4 | 188 |
| Těžká | 5–8 | 80 | 4 | 188 |
| Expert | 9–10 | 40 | 2 | 94 |

Vídeň a Varšava měly do 2. 12. 2026 zástupné scény s popisem pod obrázkem; od té doby mají finální scény všechna města.

## Co platí ve všech variantách

Tyto části plynou ze zadání a z toho, co ve hře funguje. Varianty se liší až v odemykání a v pohlednicích.

### Jedna hra

- **Hra má 10 otázek jedné úrovně** a každá je z jiného města. Petrovo pravidlo „město se střídá po každé otázce“ tak platí v přísnější podobě: v jedné hře se žádné město neopakuje. Hra trvá asi 3–4 minuty jako dnešní trasa.
- **Hvězdy za hru** zůstávají: 0–3 správné = 0 ★, 4–6 = 1 ★, 7–8 = 2 ★, 9–10 = 3 ★.
- **Čas na otázku** je podle úrovně: Lehká 25 s, Těžká 20 s, Expert 18 s. Režim bez časového limitu zůstává.
- **Žolíky** zůstávají jednou na hru: 50:50, +10 s a přeskočení za video od třetí otázky.
- **Pořadí voleb** se dál míchá při startu hry a ukládá se.
- **Na obrazovce otázky** je nad scénou název města, například „Řím · 3/10“. Bez emoji vlajky, protože Windows ji v Chrome a Edge vykreslí jako „IT“. Otázky typu „Která budova je před tebou?“ potřebují vědět, kde hráč stojí.
- **Mezi otázkami** je místo značky na liniové trase krátký přelet na mapě: 400 ms, tečka se přesune z jednoho města do druhého. Střídání měst je tak vidět a hra působí jako cesta po Evropě. Při omezení pohybu se přelet nahradí okamžitou změnou.
- **Otázky na vlajku (PAR02 a P01)** by s názvem města byly zadarmo. Proto u nich hlavička ukáže jen „3/10“. Přelet skončí otazníkem nad Evropou, bez názvu a polohy cíle, a ani čtečka město neoznámí. Město se ukáže až s výsledkem.

### Balíček: otázky se neopakují, dokud hráč neprojde celou úroveň

Každá úroveň má vlastní **kolo**: číslo kola a množinu ID otázek, které už v něm padly. Všechny náhodné volby dělá logika ze seedu, který dostane zvenku jako dnes.

1. **Výběr měst.** Při startu hry se vybere 10 různých měst, kterým v kole zbývá aspoň jedna otázka. Přednost mají města, kterým zbývá nejvíc otázek, a remízy rozhodne seed. Kolo se tím rozloží rovnoměrně: Lehká má při 20 městech přesně 8 her po 10 různých městech a Expert 4 hry. Ověřil jsem to simulací 2 000 seedů, každé kolo vyšlo beze zbytku.
2. **Výběr otázek.** Z každého vybraného města se ze seedu vylosuje jedna jeho otázka, která v kole ještě nepadla. Ze seedu se vylosuje i pořadí deseti otázek ve hře.
3. **Navázání na předchozí hru.** První město hry úrovně se nesmí shodovat s městem poslední odehrané otázky v jakékoli hře, denní výzvu nevyjímaje. Pravidlo „město se střídá po každé otázce“ tak platí i mezi hrami. Výjimkou je denní výzva: je pro všechny pevná, takže její první město se poslední hře hráče přizpůsobit nedá.
4. **Kdy otázka padne.** Otázka se do kola započítá, jakmile hráč uvidí její výsledek: správně, špatně, vypršený čas i přeskočení. Když hráč hru zahodí, nezodpovězené otázky se vrátí do kola, ze kterého byly vzaté.
5. **Konec kola.** Když v kole zbývají otázky jen z méně než 10 měst, hra z každého z nich vezme nejvýš jednu otázku. Zbytek hry doplní z dalšího kola a vynechá v něm města, která už ve hře jsou. Rozehraná hra si u každé otázky pamatuje číslo jejího kola. Doplněné otázky se uloží do oddílu „předem odehrané v dalším kole“. Když po hře zbydou ve starém kole další otázky téhož města (vzácné, nastane jen po zahozených hrách), mají v další hře přednost. Staré kolo skončí, až je prázdné, a předem odehrané otázky se pak stanou množinou nového kola.
6. **Nové město.** Když vyjde nové město, jeho otázky se přidají až od dalšího kola každé úrovně. Všechna města tak v kole začínají se stejným počtem otázek a platí bod 5.
7. **Postup kola** je vidět na obrazovce úrovní, například „Lehká · kolo 1 · 34 z 80“.
8. **Známé drobné zneužití:** hráč si může otázku zobrazit, hru zahodit a otázka se vrátí do kola. Přijímám to, protože tím nic nezíská a jinak by zahození muselo trestat.

### Skóre a hvězdy

- Za hru se počítá skóre 0–10 správných, nejlepší série a hvězdy 0–3.
- Celkový počet hvězd je součet hvězd ze všech dohraných her. Na úvodu je vedle něj postup sbírky (viz varianty), který má na rozdíl od hvězd pevný cíl.
- U každé úrovně je nejlepší výsledek (například „Nejlepší 9/10“) a počet odehraných her.

### Mapa, trasy, souhrn a sbírka

- **Trasy po deseti zastávkách zmizí** jako způsob hraní. Data měst zůstávají a dál z nich vznikají otázky.
- **Mapa** je přehled znalostí. U každého města je, kolik jeho otázek hráč někdy zodpověděl správně (například „Řím 6/10“), a stav pohlednice. Počítá se, jestli byla otázka někdy zodpovězená správně: pozdější chyba v dalším kole tuto značku neubere.
- **Detail města** ukáže 10 dlaždic, jednu na otázku:
  - ✓: hráč odpověděl někdy správně,
  - ✗: hrál ji, ale zatím ne správně,
  - ?: ještě ji nehrál.
  Na odehrané dlaždice jde klepnout a hráč uvidí scénu, otázku, správnou odpověď a větu po odpovědi. Neodehrané jsou skryté, takže detail nic neprozradí. Z mapy se nehraje.
- **Souhrn města** nahradí **souhrn hry**:
  - skóre, série a hvězdy,
  - 10 měst s ✓ nebo ✗,
  - nově získané pohlednice a razítka,
  - nejbližší cíle sbírky.
- **Sbírka** zůstává: jedna pozice za každé vydané město a detail karty.
  - Karta ukazuje ilustraci své zastávky (`postcardQuestionId`) a jméno města.
  - **Věta po odpovědi se na kartě ukáže až poté, co hráč tuto zastávku sám odehrál.** Polovina pohlednic je ze scén Těžké nebo Expertu a věta by jinak prozradila odpověď otázky, kterou hráč ještě nehrál. Do té doby je na kartě místo věty „Tahle zastávka tě ještě čeká.“
  - Samotná ilustrace název neprozrazuje, stejně jako dnes ve hře.

### Denní výzva

- **5 otázek z 5 různých měst** ve slotech Lehká, Lehká, Těžká, Těžká, Expert, s časem 25, 25, 20, 20 a 18 s. Trvá asi 2 minuty.
- **Stejná pro všechny hráče.** Určuje ji datum v UTC a verze katalogu jako dnes (§3, `effectiveUtcDate`). Nová verze katalogu začne od data účinnosti nové kolo.
- **Kolo denní výzvy projde každou otázku právě jednou.** Při n městech má kolo 2n dní: při 20 městech 40 dní, kdy padne 80 lehkých po 2, 80 těžkých po 2 a 40 expertních po 1.
- **Algoritmus.** D je počet dní od účinnosti verze, číslo kola R = floor(D / 2n) a den v kole k = D mod 2n.
  - Pořadí měst C je Fisherova–Yatesova permutace seznamu `orderedCityIds` s generátorem mulberry32. Seed je FNV-1a 32bit textu `effectiveUtcDate:R` účinné verze katalogu.
  - Slot j (0–4) bere město C[(k + floor(j · n / 5)) mod n]. Pro n ≥ 5 je to vždy 5 různých měst.
  - Ve slotu se hraje otázka města s pořadím q v rámci úrovně: t = floor(k / n) je 0 nebo 1, sloty 0 a 1 (Lehká) a sloty 2 a 3 (Těžká) mají q = 2 · (j mod 2) + t, slot 4 (Expert) má q = t. Pořadí otázek města v úrovni je pořadí ze souboru města.
  - Každé město tak v kole dostane každou svou otázku právě jednou. Ověřil jsem to skriptem pro 5, 7, 20, 30, 40 a 47 měst.
- **Dostupná od začátku**, i když je Expert ještě zamčený. Jedna expertní otázka denně je ochutnávka, kterou vědomě přijímám.
- Výsledek je z 5 a série dnů zůstává. Denní výzva nepřidává hvězdy, ale správné odpovědi se počítají do sbírky (mapa, pohlednice a razítka).
- Kolo denní výzvy je oddělené od kol úrovní, takže stejnou otázku může hráč potkat v obou.

### Ukládání a dvě karty

Dnes se ukládá: postup měst, nejlepší hvězdy, pohlednice, denní výsledky a jeden rozehraný průchod. Nově přibude toto (každý oddíl se při souběhu dvou karet slučuje podle BRIEF §12):

| Oddíl | Obsah | Sloučení dvou karet |
|---|---|---|
| Správně zodpovězené otázky | množina ID otázek „někdy správně“ | sjednocení |
| Odehrané otázky | množina ID otázek „někdy hrané“ | sjednocení |
| Kolo úrovně | číslo kola a množina odehraných ID v něm | vyšší číslo kola, při shodě sjednocení |
| Hvězdy | mapa `ID hry → hvězdy` | sjednocení, součet se počítá z něj |
| Odemčené úrovně | množina | sjednocení |
| Pohlednice z předchozí verze | množina ID měst z migrace | sjednocení |
| Poslední odehrané město | ID města a čas odehrání | novější |

Pohlednice a razítka se počítají z množiny správných otázek, takže se nedají získat dvakrát a nic se při sloučení neztratí. Bronz platí, když je splněná podmínka nebo je město v oddílu „pohlednice z předchozí verze“.

## Varianty

### Varianta A: Odemykání a pohlednice s razítky (zvolená Petrem 30. 11. 2026)

**Odemykání (s rizikem):**
- Lehká je volná od začátku.
- Těžká se odemkne po Lehké hře s aspoň 1 ★, tedy se 4 správnými.
- Expert se odemkne až po Těžké hře s aspoň 2 ★, tedy se 7 správnými. Na Expert je potřeba Těžkou opravdu zvládnout.

**Pohlednice s razítky:** každé město má jednu pohlednici a na ní tři razítka, celkem 60 kusů při 20 městech.

| Kus | Podmínka |
|---|---|
| Pohlednice (bronzové razítko) | 2 různé lehké otázky města zodpovězené správně |
| Stříbrné razítko | 2 různé těžké otázky města zodpovězené správně |
| Zlaté razítko | obě expertní otázky města zodpovězené správně |

Počítá se jen správná odpověď bez přeskočení, a to ze všech her i z denní výzvy. Razítko se na kartu otiskne i dřív, než ji má hráč získanou. Karta pak čeká na bronz.

**Sázka na obrazovce otázky:** u otázky je vidět, o co jde, například „✉ stříbro 1/2“. Sázka nikdy neobsahuje název města. Každá odpověď tak má váhu. Expert je náročný: zlaté razítko chce obě expertní otázky města, takže chyba odloží razítko na další kolo Expertu, nejdřív za 4 hry.

**Tempo** (simulace 500 hráčů):

| Hráč | První pohlednice (medián) | Všech 20 pohlednic | Všech 60 kusů (medián / 90 % hráčů) |
|---|---:|---:|---:|
| 80 % správně, v Expertu 65 % | 3. hra | asi 8. hra z Lehké | 50. / 71. hra |
| 65 % správně, v Expertu 50 % | 3. hra | asi 13. hra z Lehké | 74. / 107. hra |

Pohlednice přijdou brzy, protože první je ve třetí hře, asi po 10 minutách. Celá sbírka razítek vydrží několik hodin hraní. Těžká a Expert mají ve sbírce vlastní roli.

Proč A:
- Splní tvé zadání: mix je ze všech měst od první hry.
- Má odemykání, sbírání, viditelnou sázku i riziko, tedy to, co tě na hrách baví.
- Pohlednice zůstávají vázané na konkrétní město.
- Čísla 2 / 2 / 2 a hranice odemčení lze po testu s lidmi změnit bez zásahu do pravidel.

### Varianta B: Odemykání a jednoduché pohlednice (nezvolená)

Je to varianta A bez razítek.
- **Odemykání** je stejné jako v A.
- **Pohlednici** hráč získá za 2 různé otázky města zodpovězené správně v jakékoli úrovni.
- Sbírka má 20 kusů a hráč s 80 % správných ji má zhruba po 8 hrách.

Výhody: jednodušší sbírka a méně práce na obrazovkách.

Nevýhody:
- Po zhruba 10 hrách nemá hráč co sbírat.
- Těžká a Expert pro sbírku nic nepřidají.

### Varianta C: Všechno volné, pohlednice za výkon (nezvolená)

- **Všechny tři úrovně jsou volné** a u Těžké a Expertu je jen štítek „doporučeno po Lehké“.
- **Za každou hru s aspoň 2 ★** hráč dostane 1 pohlednici. Je to pohlednice města, na jehož otázku v té hře odpověděl správně a pohlednici ještě nemá. Když je takových měst víc, rozhodne pořadí katalogu z §5. Když už pohlednice všech měst té hry má, nedostane nic.
- Hráč má všech 20 pohlednic nejdřív po 20 hrách se 7 a více správnými.

Výhody: nejjednodušší pravidla a hráč dopředu ví, co za hru dostane.

Nevýhody:
- Chybí odemykání, a tím i pocit postupu.
- Nový hráč může skočit rovnou do Expertu a po špatném výsledku odejít.
- Slabší hráč skoro nic nesbírá.

Variantu „mix roste po mapě“ (začít s 5 městy) jsem vyřadil, protože by od začátku nebyl mix ze všech měst.

## Uložený postup dnešních hráčů

Hra ještě není na portálech vydaná (ověření na portálech je v BRIEF §12 až krok před vydáním). Uložený postup mají zatím hlavně testeři, proto navrhuji jednoduchou migraci:

| Dnes uloženo | Po změně |
|---|---|
| Získané pohlednice | Zůstanou jako získané (bronz). Razítka se sbírají od nuly. |
| Nejlepší hvězdy měst | Jejich součet se převede do celkových hvězd jako jedna položka „z předchozí verze“. |
| Dohraná města | Aspoň jedno dohrané město odemkne Těžkou. Město dohrané s aspoň 2 ★ odemkne i Expert, protože trasa obsahovala 4 těžké otázky. Je to přibližný převod podmínek z varianty A. |
| Denní výsledky a série dnů | Zůstanou. Starý výsledek se ukáže jako „x/3“ a počítá se do série. |
| Rozehraná trasa nebo denní výzva | Zahodí se. Hráč jednou uvidí oznámení „Hra má nový formát. Pohlednice a hvězdy zůstávají.“ Nic získaného tím nepřijde. Starý formát denní výzvy se kvůli testerům neudržuje. |
| Nastavení | Beze změny. |

Které otázky hráč zodpověděl správně, dnes uložené není. Mapa a razítka proto začnou od nuly.

## Otázky navazující na předchozí zastávku

Prošel jsem všech 200 zastávek. Celý seznam s návrhy úprav v EN i CS je v [NAVRH-MIX-OTAZKY.md](NAVRH-MIX-OTAZKY.md) a platí pro všechny varianty.

- **14 zastávek navazuje na předchozí nebo další zastávku.** Obsahují například „back“, „zpátky na povrchu“ nebo „the bridge ahead“, případně ohlašují další místo. Přímo v otázce je to jen u P06 („věže na konci mostu před sebou“, přitom most hráč zná jen z P05) a HEL06 („mezi dvěma ulicemi“). Ostatní nálezy jsou ve větě po odpovědi nebo v poli Místo, které se ve hře zatím nezobrazuje.
- **45 zastávek jmenuje odpověď jiné zastávky stejného města.** V trase to nevadilo, protože hráč odpověď právě viděl. V mixu ale DUB02 („mezi Trinity College a…“) napovídá DUB01 a ATH10 („s Akropolí v pozadí“) ATH04. Přímo v otázce je to u 12 zastávek a ty jsou nejdůležitější. Ostatní mají únik ve větě po odpovědi.
- **11 zastávek je s názvem města v hlavičce zadarmo.** Otázky na vlajku P01 a PAR02 řeší skrytí města (viz výše). U šesti lehkých otázek (PAR01, BER01, ROM01, LON03, PAR03, ATH03), u BRA01 a u LIS07 (Těžká) a ATH09 (Expert) jsou chybné volby z jiných měst, například „Eiffelova věž · Pisa · CN Tower“. Hráči pak k odpovědi stačí název města v hlavičce, a to by porušilo BRIEF §5 a kritérium 7.

**Rozhodnuto Petrem 30. 11. 2026:** všechny tři skupiny se opraví v rámci této změny, včetně nových chybných voleb skupiny C. Kritérium 7 se nezužuje. Návrhy označené „ověřit“ se před použitím zkontrolují proti zdrojům.

## Mockupy obrazovek

Tyto náčrty jsou výchozí podklad. Ke schválení Petrem slouží klikací mockup [docs/design/mockup-mix/index.html](../design/mockup-mix/index.html), který z nich vychází. Poznámky o variantách B a C pod náčrty už neplatí. Vzhled (barvy, písmo, rámečky) zůstává podle `docs/design/`.

### Úvod

```
┌──────────────────────────────────────┐
│        POSTCARD                      │
│          TRAIL       ╭──────╮        │
│                      │ loď  │ smyčka │
│                      ╰──────╯        │
│  ┌────────────────────────────────┐  │
│  │            Hrát                │  │  → poslední hraná úroveň, jinak Lehká
│  └────────────────────────────────┘  │
│   Úrovně   Denní výzva   Mapa        │
│   Sbírka   Nastavení                 │
│                                      │
│   ✉ 6/20   sbírka 9/60   ★ 23   🔥 3 │
└──────────────────────────────────────┘
```

Při rozehrané hře je místo „Hrát“ tlačítko „Pokračovat · Těžká 4/10“.

### Výběr úrovně

```
┌──────────────────────────────────────┐
│ ×  Úrovně                      Úvod  │
│ ┌──────────────────────────────────┐ │
│ │ LEHKÁ               nejlepší 9/10 ★★★│
│ │ 25 s · kolo 1 · 34 z 80          │ │
│ │                     [ Hrát ]     │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ TĚŽKÁ               nejlepší 6/10 ★ │
│ │ 20 s · kolo 1 · 10 z 80          │ │
│ │                     [ Hrát ]     │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ 🔒 EXPERT                         │ │
│ │ Odemkne se za Těžkou hru se ★★    │ │
│ └──────────────────────────────────┘ │
└──────────────────────────────────────┘
```

Ve variantě C nejsou zámky a u Expertu je štítek „doporučeno po Těžké“.

### Otázka

```
┌──────────────────────────────────────┐
│ ×  Řím · 7/10        Expert    ⏱ 18  │
│ ●─●─●─●─●─●─◉─○─○─○        ⏸         │
│ ┌──────────────────────────────────┐ │
│ │                                  │ │
│ │          [ scéna 1:1 ]           │ │
│ │                              [⤢] │ │
│ └──────────────────────────────────┘ │
│ Kterou dominantu vidíš na protějším  │
│ břehu Tibery?        ✉ zlaté 0/2     │
│ [1 Andělský hrad ] [2 Palazzo Farnese]│
│ [3 Justiční palác] [4 Marcellovo div.]│
│  50:50   +10 s                       │
└──────────────────────────────────────┘
```

Tečky ukazují pořadí otázky ve hře. Křížek uloží hru a vrátí na úvod, ⏸ otevře pauzu. Ve variantě B je místo „zlaté 0/2“ údaj „✉ 1/2“, ve variantě C tam nic není.

Po „Další“ se na 400 ms ukáže přelet:

```
┌──────────────────────────────────────┐
│      Řím  ·····✈·····▶  Reykjavík    │
│        (obrys Evropy, tečka letí)    │
└──────────────────────────────────────┘
```

U otázky na vlajku přelet skončí otazníkem nad Evropou a hlavička ukáže jen „3/10“.

### Souhrn hry

```
┌──────────────────────────────────────┐
│ ×  Lehká hra dokončena         Úvod  │
│            8 / 10   ★★☆              │
│         nejlepší série 5             │
│  ✓ Paříž   ✓ Řím     ✗ Oslo          │
│  ✓ Dublin  ✓ Atény   ✓ Praha         │
│  ✓ Berlín  ✗ Kodaň   ✓ Lisabon       │
│  ✓ Reykjavík                         │
│ ┌────────────┐  Nová pohlednice!     │
│ │  pohlednice│  Řím                  │
│ │    Říma    │                       │
│ └────────────┘                       │
│  Brzy: Praha 1/2 · Atény 1/2         │
│ ┌────────────────────────────────┐   │
│ │         Další hra              │   │
│ └────────────────────────────────┘   │
│  Jiná úroveň       Sbírka            │
└──────────────────────────────────────┘
```

Ve variantě C je místo řádku „Brzy“ věta „Pohlednici dostaneš za hru se 7 a více správnými.“

### Mapa

```
┌──────────────────────────────────────┐
│ ×  Mapa                        Úvod  │
│      · Reykjavík 1/10                │
│             · Oslo  · Stockholm      │
│     · Dublin   · Kodaň               │
│   · Londýn ✉  · Amsterdam  · Varšava │
│      · Paříž ✉ · Berlín  · Praha     │
│  · Lisabon · Madrid   · Vídeň · Bud. │
│                · Řím ✉    · Atény    │
│ ──────────────────────────────────── │
│ Paříž    ✉ ●○○   8/10 správně        │
│ Londýn   ✉ ○○○   5/10                │
│ Řím      ✉ ●○○   6/10                │
│ Berlín   pohlednice 1/2   1/10       │
│ …                                    │
└──────────────────────────────────────┘
```

●○○ jsou razítka: stříbrné a zlaté. Ve variantách B a C razítka nejsou.

### Detail města

```
┌──────────────────────────────────────┐
│ ×  Řím           ← Mapa        Úvod  │
│ ✉ Pohlednice   ● stříbro  ○ zlato    │
│ 6/10 správně                         │
│ Lehká   [✓][✓][✓][✗]                 │
│ Těžká   [✓][✓][?][✗]                 │
│ Expert  [✓][?]                       │
│ ? = ještě jsi nehrál                 │
│ Klepnutím na ✓ nebo ✗ uvidíš scénu,  │
│ odpověď a větu po odpovědi.          │
└──────────────────────────────────────┘
```

### Denní výzva

```
┌──────────────────────────────────────┐
│ ×  Denní výzva · 30. 11.       Úvod  │
│   5 otázek · 5 měst                  │
│   Lehká · Lehká · Těžká · Těžká ·    │
│   Expert                             │
│   🔥 Série 3 dny                      │
│ ┌────────────────────────────────┐   │
│ │            Start               │   │
│ └────────────────────────────────┘   │
└──────────────────────────────────────┘
```

## Akceptační kritéria nové verze (nahradí BRIEF §15 body 2–4)

1. **Kolo bez opakování:** unit test pro katalogy s 20, 30, 40 a 47 městy, i s náhodně zahozenými hrami. Každá otázka úrovně padne v kole právě jednou. Každá hra má 10 různých měst včetně hry, která přechází do dalšího kola.
2. **Navázání her:** první město hry úrovně se liší od města poslední odehrané otázky v jakékoli hře, denní výzvu nevyjímaje.
3. **Zahozená hra:** nezodpovězené otázky se vrátí do kola, ze kterého byly vzaté, i když hra přecházela do dalšího kola.
4. **Nové město:** po rozšíření katalogu se jeho otázky objeví až v dalším kole každé úrovně. Hry aktuálního kola mají dál 10 různých měst.
5. **Denní výzva:**
   - pro 20, 30, 40 a 47 měst má každý den 5 různých měst ve slotech L, L, T, T, E;
   - každá otázka padne v kole denní výzvy právě jednou;
   - stejné datum dá na všech zařízeních stejné otázky;
   - nová verze katalogu začne nové kolo od data účinnosti;
   - zachová se průchod přes půlnoc.
6. **Odemykání:**
   - Lehká hra se 3 správnými Těžkou neodemkne, se 4 ano;
   - Těžká hra se 6 správnými Expert neodemkne, se 7 ano.
7. **Pohlednice a razítka:**
   - získají se přesně podle tabulky varianty A;
   - přeskočená otázka se nepočítá;
   - po obnovení stránky ani při souběhu dvou karet se nic nezíská dvakrát.
8. **Pohlednice nic neprozradí:** věta karty se ukáže až po odehrání její zastávky. Ověří se na pohlednici z Expertu.
9. **Otázky na vlajku:** u PAR02 a P01 před výsledkem neukáže název ani polohu města žádný prvek obrazovky otázky ani pauzy: hlavička, přelet, sázka, alternativní text ani čtečka.
10. **Migrace:**
    - uložení z dnešní verze zachová pohlednice, převede součet hvězd a odemkne úrovně podle tabulky výše;
    - rozehraný průchod se zahodí s jedním oznámením;
    - poškozené oddíly se nepoužijí, ostatní zůstanou.
11. **Dvě karty:** sloučení oddílů podle tabulky „Ukládání a dvě karty“.
12. **Playwright** na desktopu i v mobilním zobrazení:
    - první Lehká hra se 4 správnými odemkne Těžkou;
    - obnova rozehrané otázky;
    - souhrn hry;
    - mapa a detail města;
    - sbírka;
    - denní výzva;
    - přepnutí jazyka.
13. **Ovládání nových obrazovek:** každá má funkční ×, cestu na úvod, klávesnici a cíle 44 px.
14. **Otázky samostatně:** úpravy textů a voleb ze všech skupin NAVRH-MIX-OTAZKY.md jsou provedené a kritérium BRIEF §15 bod 7 projde v mixu bez výjimky.

## Co se tím mění v BRIEF a v kódu (po schválení)

Rozsah změny, jak byl odhadnut před stavbou:

- **BRIEF:** §1, §2, §3, §5 (obtížnost a kola), §6, §7, §10, §12 (slučování nových oddílů), §13 (události `game_started` a podobné místo `route_*`), §15 a §18.
- **Logika** (`src/game/logic`):
  - kola a výběr 10 měst,
  - nová hra a nová denní výzva,
  - sbírka,
  - migrace uložení.
  Pravidla zůstanou čistá a deterministická a náhoda půjde zvenku jako dnes.
- **Obrazovky:** úvod, výběr úrovně, otázka (město, sázka a přelet), souhrn hry, mapa a detail města, denní výzva, sbírka.
- **Obsah:** úpravy textů zastávek podle NAVRH-MIX-OTAZKY.md.
- **Kontrakty:**
  - `src/content/types.ts` dostal `CatalogCity.questionIds` a `Stop.hidesCityBeforeAnswer` (krok C1 a WP0, LOG 30. 11. 2026),
  - `src/platform/types.ts` se mění kvůli událostem měření: místo `route_*` a `RunMode` má `game_*`, `stamp_earned`, `level_unlocked` a `GameMode` (oprava podle LOG 30. 11. 2026, schválení plánu stavby, a 1. 12. 2026, kroky C2 a C2b),
  - `docs/plan/API.md` dostane nové rozhraní logiky.
- **Test s lidmi (§18)** se přepíše. Místo „dokončí Paříž a otevře Londýn“ se bude měřit:
  - dohrání první Lehké hry,
  - začátek druhé hry,
  - odemčení Těžké,
  - první pohlednice.
