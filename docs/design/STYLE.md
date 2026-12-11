# Bible vzhledu: Postcard Trail

Bible je závazná pro vývojáře i kontrolu. Napsal ji `visual-designer` ve fázi Design (agent kit, skill `ui-direction`) a schvaluje ji projektový manažer.

Stav: **schváleno 9. 12. 2026, varianta B „Okno do města“** s Petrovými úpravami: na počítači dlaždice voleb normální velikosti místo obřích bloků a postup nahoře jako trasa s kroužky ✓ a ✗ (LOG 9. 12. 2026). **10. 12. 2026 doplněny odměny** podle `~/Documents/Projekty/hry/pruzkum/ODMENY.md` (§ Odměny) a **ostatní obrazovky** (úvod, úrovně, mapa, detail města, sbírka, denní výzva, nastavení a okna, § Obrazovky mimo hru; Petr 10. 12. 2026, schvaluje manažer). Čísla ekonomiky jsou návrh.

- Předloha: prototypy [variants/b/index.html](variants/b/index.html) (hra, souhrn, odměny, pauza a okna nad hrou) a [variants/b/screens.html](variants/b/screens.html) (obrazovky mimo hru). Do hry se nekopírují, přebírá se jen vzhled.
- Schválené snímky: [approved/](approved/), pocit a stavy: [FEEL.md](FEEL.md), obrázky: [assets/ASSETS.md](assets/ASSETS.md).
- Podklady: zadání [BRIEF.md](../game/BRIEF.md), průzkum [RESEARCH.md](RESEARCH.md), požadavky portálů `~/Documents/Projekty/hry/pruzkum/PORTALY-POZADAVKY.md`.

**Rozsah.** Bible platí pro všechny obrazovky hry: herní obrazovku (otázka, výsledek, stavy, pauza a okna nad hrou včetně okna pomoci), souhrn, obchod, denní odměnu a obrazovky mimo hru (§ Obrazovky mimo hru). Žádná obrazovka nezůstává ve stylu „Denní přístav“; jeho tokeny po přestavbě odejdou (WP-T).

## Principy proti „formuláři“

1. Scéna je největší prvek obrazovky. Ovládání se k ní přikládá, nestojí pod ní jako formulář.
2. Odpovědi a akce jsou hmotná tlačítka: plná plocha, spodní hrana (ledge) a stisk o výšku hrany.
3. Okolí obsahu tvoří rozostřená scéna, nikdy holý podklad. Prázdné místo na panelu zabírá karta otázky, ne další růst voleb.
4. Každá odpověď je událost: barva přes celou volbu, otočení karty, nálepka odměny na scéně a změna kroužku na trase.
5. Postup ukazuje výsledky (✓ a ✗), ne jen pozici.
6. Souhrn slaví: velké skóre, hvězdy jedna po druhé, obrázky měst, nové kusy jako nálepky a jedna hlavní akce.

## Paleta

Kontrast podle WCAG 2.x. „Sklo“ je počítané nad nejtmavším místem rozostřeného pozadí (`#1E3A52`, výsledná plocha `#D2D8DC`) i nad světlou oblohou (`#9EC3E6`).

| Token | Hodnota | Role | Kontrast |
|---|---|---|---|
| `--ink` | `#12324D` | text, ikony, prstenec aktuální zastávky, obrys fokusu | na bílé 13,2:1, na skle 9,2–11,8:1 |
| `--ink-deep` | `#05111C` | vnější prstenec fokusu, aby měl 3:1 na skle, kartách i na každé scéně | na bílé 19,0:1 |
| `--ink-soft` | `#445A6E` | tlumený text, volby po odpovědi, použitý žolík | na skle 5,0:1, na `--mist` 6,5:1 |
| `--sheet` | `#FFFFFF` | karta otázky a výsledku, karta souhrnu, okna | `--ink` 13,2:1 |
| `--glass` | `rgba(255,255,255,.8)` + `blur(16px) saturate(1.4)` | lišta, pás trasy, čipy na scéně, čas, vedlejší tlačítka | viz `--ink` a `--ink-soft` |
| `--mist` | `#EEF4F9` | číslo volby po odpovědi, podklad doutnáku, fakta souhrnu, vedlejší tlačítka v oknech | `--ink` 11,9:1 |
| `--tile` / `--tile-ledge` | `#1F5F8A` / `#123F5E` | dlaždice voleb, bílý text | bílá 6,9:1 |
| `--tile-rim` | `rgba(255,255,255,.9)` | okraj 2 px plných dlaždic (volby, správná, chybná) | odliší dlaždici od tmavé scény; na světlé scéně ji nese výplň (3,7:1) |
| `--accent` / `--accent-ledge` | `#FFC83D` / `#B9830C` | jediné hlavní tlačítko, štítek úrovně, doutnák času, aktuální zastávka, rám nálepky, odemčení v souhrnu | `--ink` na něm 8,6:1 |
| `--correct` / `--correct-ledge` | `#1D6B45` / `#124A2F` | správná volba, ✓ na trase a v souhrnu, verdikt „Správně!“ | bílá 6,5:1, na skle 4,5:1 |
| `--wrong` / `--wrong-ledge` | `#A83A32` / `#7A2822` | chybná volba, ✗, verdikt „Vedle“ | bílá 6,3:1, na skle 4,4:1 |
| `--silver` | `#6B7788` | stříbrné razítko (známka) | bílá ikona 4,6:1 |
| `--postcard`, `--gold-deep` | `#9A5A2C`, `#B07A1C` | pohlednice a zlaté razítko ve známce | jako dosud |
| `--flame` | `#D9480F` | jen ikona plamene série | na bílé 4,3:1 (ikona, ne text) |
| `--muted-rim` | `#8B9BAA` | obrys prázdné hvězdy | dekorace |
| `--route-line` | `rgba(18,50,77,.35)` | čárkovaná čára trasy | dekorace |
| `--scrim` | `rgba(18,50,77,.55)` | ztmavení pod oknem; druhé okno nad oknem (otázka nad detailem města) má jen `rgba(18,50,77,.3)` | – |
| `--separator` | `rgba(18,50,77,.12)` | linka mezi řádky seznamů a skupin (odsazená 16 px zleva) | dekorace |
| `--sea` | `#CFE2F0` | moře na mapě; pevnina je `--sheet` s obrysem `rgba(18,50,77,.28)` 0,6 jednotky | dekorace |
| prázdná známka | `#E0E9F0` | nezískaná pohlednice nebo razítko (známka s perforací, ikona `--ink-soft`) | ikona 5,8:1 |
| mince | výplň `--accent`, obrys a vnitřní kruh `--accent-ledge` | vlastní SVG symbol mince (§ Odměny), jen u čísel mincí | dekorace, číslo vedle nese `--ink` |
| `--brass` / `--brass-deep` | `#C9973F` / `#7A5719` | jen vzhled „Mosazná lišta“ (prstenec kolem scény) | dekorace |
| `--airmail-red` / `--airmail-blue` | `#C8423A` / `#1F3F73` | jen pruhy letecké pošty (`--airmail`: šikmé pruhy 6 px červená, bílá, modrá, bílá) ve vzhledech | dekorace, nikdy plná plocha |
| štítek města | `rgba(18,50,77,.82)` | jména měst v souhrnu | bílá 13:1 |
| pozadí | aktuální scéna, `blur(34px) saturate(1.35)`, závoj `rgba(18,50,77,.18)` nahoře až `.5` dole | celá plocha za vším; v souhrnu mozaika 10 scén (`blur(30px)`) | text na něm nikdy nestojí |

Pravidla:
- Barvu výsledku vždy doprovází symbol (✓, ✗, hodiny) a slovo („Správně!“, „Vedle“, „Čas vypršel“).
- Plné žluté tlačítko je na obrazovce jen jedno. Žlutá dál smí být jen ve štítku úrovně, doutnáku, aktuální zastávce, rámu nálepky, faktu „Odemčeno“, hvězdách a minci. Jedinou výjimkou je okno před videem (§ Portály), kde BRIEF žádá dvě stejná tlačítka.
- Text nikdy nestojí přímo na scéně ani na pozadí. Leží na kartě, skle nebo štítku s krytím aspoň 80 %.
- **Rozpoznání ovládání (WCAG 1.4.11).** Pozadí je pokaždé jiná scéna, proto se hrana plochy proti pozadí neměří. Každé ovládání nese rozpoznání obsahem: text na vlastní ploše aspoň 4,5:1, ikona aspoň 3:1. Plochy ovládání jsou neprůhledné nebo sklo s krytím 80 %. Plné dlaždice mají navíc okraj `--tile-rim`.
- Hra drží jednu světlou paletu i při tmavém režimu systému.
- „Hotovo“ ve sbírce a na mapě nese `--correct` se symbolem ✓ (štítek „✓ hotová“, zelený kosočtverec na mapě), nikdy žlutou ani zlatou plochu.

## Typografie

- **Text**: systémové písmo `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", Ubuntu, Cantarell, "Liberation Sans", Arial, system-ui, sans-serif` (na Linuxu bez nastaveného písma by `system-ui` dalo širší DejaVu Sans, proto až na konci). SF Pro ani SF Symbols se nepřibalují.
- **Čísla a titulky**: přibalené `Postcard Serif` (podmnožina Source Serif 4, OFL 1.1, `public/fonts/postcard-serif.woff2`), řez 700. Píše se jím číslo volby, skóre, nadpis okna („Pauza“). Město v liště je systémovým písmem 800.
- **Tloušťky**: 700 popisky a štítky, 750 volby a tlačítka, 800 otázka, město a hlavní tlačítko, 850 verdikt, čas a série. Verzálky s prostrkáním 0,08 em má jen štítek úrovně.

| Role | Telefon na výšku | Na šířku (nízký a střední rám) | Počítač (≥ 1024 × 700) | Řádkování |
|---|---|---|---|---|
| Otázka | 22 px / 800 | `clamp(18px, 4.8dvh, 22px)` / 800 | 34 px / 800 | 1,22 |
| Volba | 17 px / 750 | 16 px / 750 (do výšky 359 px řádkování 1,15) | 24 px / 750 | 1,2 |
| Verdikt | 22 px / 850 | 20 px | 28 px | 1,2 |
| Věta po odpovědi | 16 px / 400 | 16 px | 19 px | 1,4 |
| Město v liště | 17 px / 800 | 16 px | 20 px | 1,1 |
| „Otázka 10 z 10“, popisky čipů | 14 px / 700 | 13–14 px | 16–17 px | 1,2 |
| Štítek úrovně | 13 px / 800, verzálky | 13 px | 15 px | 1,2 |
| Čas v čipu | 18 px / 850 | 16 px | 22 px | 1 |
| Hlavní tlačítko | 19 px / 800 | 17 px | 22 px | 1 |
| Skóre v souhrnu | 56 px Postcard Serif (jmenovatel 26 px) | 64 px, nízký rám 52 px, do výšky 359 px 44 px | 96 px (40 px) | 1 |
| Mince v souhrnu „+71 mincí“ | 20 px / 850, tabulkové číslice | 18 px | 24 px | 1,15 |
| Cena v obchodě a na žolíku | 13–14 px / 800–850 | 13 px | 15 px | 1 |

Nejmenší písmo je 13 px na všech velikostech včetně 568 × 320 při `devicePixelRatio` 1. Volba se láme nejvýš na tři řádky a nikdy uvnitř slova; písmo volby ani věty neklesne pod 16 px (krátký telefon do výšky 640 px má větu 14 px). Jak se dlaždice a karta přizpůsobí dlouhým otázkám a dlouhým názvům, je v § Mezery; jeden sloupec (`is-stacked`) je až poslední možnost pro slovo, které se jinak nevejde, a panel se pak smí posouvat.

## Mezery, rozměry, zaoblení

- Mřížka 4 px. Prototyp má mezery 10 px (telefon) a 8 px (na šířku); stavba je zaokrouhlí na 8 a 12 px.
- Boční okraj 16 px (telefon a na šířku), 32 px (počítač). Spodní okraj `max(12px, env(safe-area-inset-bottom))`, na šířku 10 px (do výšky 359 px 8 px), na počítači 24 px. Horní okraj přičítá `env(safe-area-inset-top)`.
- **Cíle dotyku**: ikonová tlačítka 48 px (telefon), 44 px (na šířku), 56 px (počítač). Hlavní tlačítko 58 / 48 / 64 px, „Další“ na telefonu 54 px (o 4 px méně než jeho řádek, ať má od hrany dlaždic aspoň 8 px). Žolíky 48 / 44 / 56 px. Mezi cíli aspoň 8 px.
- **Dlaždice voleb** (výška řádku):
  - telefon na výšku: 2 × 2, aspoň 60 px, rostou do zbylého místa (na 390 × 844 vychází 65 px),
  - na šířku do výšky 559 px: 2 × 2, `clamp(44px, 14dvh, 64px)`, do výšky 359 px pevně 48 px,
  - na šířku od výšky 560 px (tablet, 1077 × 606): jeden sloupec, `clamp(52px, 10.5dvh, 72px)`,
  - počítač: jeden sloupec, `clamp(72px, (100dvh − 476px) / 4, 120px)` (na 1440 × 900 106 px), u dlouhého názvu řádek vyroste. Dlaždice dál nerostou, zbytek výšky panelu bere karta otázky (na 1440 × 900 200 px).
- **Spodní hrana (ledge)** tlačítek 5 px. Při najetí myší se tlačítko zvedne o 2 px (hrana 7 px), při stisku klesne o 5 px.
- **Zaoblení**: tlačítka a čipy jsou plné pilulky; dlaždice 20 px (na šířku 16 px, počítač 22 px); karta otázky 24 px (počítač 28 px); scéna 24 px (na šířku 20 px); karta souhrnu a okna 28 px; nálepka 18 px.
- **Přizpůsobení otázce** (všechny rámy; telefon a nízký rám rozhodnutí arbitra, na šířku od výšky 480 px rozhodnutí manažera 10. 12. 2026; 1440 × 900 a 1920 × 1080 mají u všech 200 otázek krok 1): při příchodu otázky se jednou pro všechny čtyři dlaždice zvolí první krok, při kterém je bez posunu vidět celá otázka, čtyři volby i nejhorší výsledek. Během otázky se nemění, přepočítá se jen při změně velikosti okna.
  1. podoba podle tabulek výše,
  2. jen počítač: těsnější rozestupy. Mezera mezi kartou, volbami a žolíky 12 px (jinak 20), mezi dlaždicemi 10 px (jinak 16), řádek od 60 px, kroužek 40 px. Písmo zůstává,
  3. kompaktní dlaždice: 16 px, kroužek 22 px (nízký rám do 380 px 20 px), řádek od 48 px (na šířku 44 px), mezery 8 px (nízký rám do 380 px 6 px a tam i menší odsazení karty a „Další“ 44 px). Na šířku od výšky 480 px i menší odsazení karty a řádkování otázky 1,15; na počítači volba 20 px, otázka 28 px, kroužek 34 px, řádek od 52 px a mezery z kroku 2,
  4. dlaždice bez čísla v kruhu (klávesy zůstávají), nakonec s textem blízko kraje a prostrkáním −0,02 em (úzký telefon −0,03 em, mezi sloupci 6 px a „Další“ 52 px). Po odpovědi nese ✓ nebo ✗ v rohu (kroužek 20 px),
  5. menší scéna, jen o kolik je potřeba,
  6. jeden sloupec.
  Na nízkém rámu do 380 px smí dlaždice výsledku přijít o číslo, i když ho v otázce má. Na malé scéně, kde by čip sázky zajel pod zvětšení, se čip zkrátí: krátký text, bez známky, nebo jen známka.
- **Scéna**: čtverec, velikost závisí na viewportu, a když se otázka jinak nevejde, na otázce (krok 5), nikdy na stavu: před odpovědí a po ní je stejná, bez animace velikosti. Nejmenší scéna kroku 5: na výšku `max(200px, 100dvh − 580px)` (390 × 844 264 px, 360 × 740 200 px), na šířku do výšky 380 px `50dvh` (568 × 320 160 px), jinak na šířku 320 px. Na rámech na šířku od výšky 480 px ji zatím žádná otázka nepotřebuje. Scéna, která je menší už sama, se nezmenšuje.
  - telefon na výšku: `min(100%, 100dvh − 500px)`, na 390 × 844 344 px,
  - na šířku: výška okna bez lišty a okrajů, ale tak, aby panelu zbylo aspoň 260 px (do výšky 359 px 316 px, na počítači 480 px). Panel je nejvýš 720 px (počítač 736 px) a celý blok stojí na středu,
  - vychází: 568 × 320 208 px, 844 × 390 312 px, 821 × 462 384 px, 1077 × 606 528 px, 1024 × 768 448 px, 1440 × 900 776 px, 1920 × 1080 956 px.

## Materiály

- **Stín** mají jen věci nad pozadím: scéna (bílý prstenec 3 px a měkký stín `0 24px 40px -16px rgba(0,0,0,.55)`), karta otázky a souhrnu (plná spodní hrana `0 6px 0 rgba(18,50,77,.35)`), nálepka a okna. Tlačítka mají místo stínu spodní hranu.
- **Sklo** (`--glass`) mají jen lišta, pás trasy, čipy na scéně (série, sázka, zvětšení), čip času, průběžné skóre, vedlejší tlačítka souhrnu, panel úvodu, náhled obchodu a ukazatel „další obsah“. Nikdy ho nemají volby, karta otázky, karty obrazovek mimo hru ani text delší než jeden řádek (panel úvodu nese jen jednořádkové popisky na vlastních plochách).
- **Rozostřené pozadí** se počítá jednou za otázku (předrenderovaný malý obrázek nebo `filter` na jedné vrstvě), ne živým `backdrop-filter` přes celou plochu. Sklo lišty a čipů smí `backdrop-filter` mít; na zařízení bez podpory dostane krytí 92 %.
- **Známka a nálepka** jsou CSS: perforace známky je maska `radial-gradient` v kroku 6 px, konfety kolem nálepky jsou dvě vrstvy teček (žlutá `#FFC83D` a bílá) se zmizením do okraje. Žádné obrázky.
- Nikde nejsou fialovo-modré přechody, záře kolem tlačítek ani sklo na obsahu.

## Ikony

- Lucide (ISC), inline SVG, tah 2 (v kroužcích trasy 3), zaoblené konce. Velikost 24 px (telefon), 20–24 px (na šířku), 28 px (počítač).
- Použité ikony: `x`, `pause`, `maximize-2`, `check`, `flame`, `plane`, `timer`, `award`, `lock-open`, `star`, `arrow-right`, `rotate-ccw`, `clapperboard`, pro odměny `train-front`, `sailboat`, `cable-car` (značky na trase), `lock` (nedostatek mincí, zamčená úroveň), `gift` (7. den), `chevron-right` (řádek do obchodu, řádek města), pro obrazovky mimo hru `mail` (pohlednice), `chevron-down` (další obsah), `info` (oznámení o úložišti), `zoom-out` („Oddálit“ na mapě). Dnešní vlastní ikony pohlednice a pečeti (`postcard`, `seal` v `src/ui/element.ts`) nahradí `mail` a `award`.
- Mince není ikona Lucide, ale herní předmět jako hvězda: vlastní SVG (kruh `--accent` s obrysem 1,5 px a vnitřním kruhem `--accent-ledge`, svislá čárka uprostřed), 16–36 px. Hra dnes kreslí vlastní podobné ikony v `src/ui/element.ts`; stavba je nahradí originály z Lucide, aby šlo o jednu sadu.
- Ikona stojí jen tam, kde nese význam (série, čas, sázka, odemčení, video, opakování). Emoji se nepoužívají ani u videa (místo (video) `clapperboard`).

## Trasa (postup hry)

Deset kroužků na čárkované čáře `--route-line` (2 px, čárka 4 px). Kroužek odehrané otázky má výplň `--correct` s bílým ✓ nebo `--wrong` s bílým ✗ a bílý prstenec 2 px. Aktuální je větší, žlutý s ikonou letadla v `--ink`, prstenec 2 px `--ink` a světlo `rgba(255,200,61,.45)` 3 px. Po odpovědi se aktuální změní na ✓ nebo ✗ (timeout a přeskočení za video: ✗ jen při timeoutu, přeskočení ukáže prázdný kroužek s bílou výplní a čárkovaným okrajem). Budoucí zastávky jsou menší bílé kroužky (60 % velikosti) s okrajem `--route-line`. V denní výzvě je kroužků 5.

| | Telefon na výšku | Na šířku | Počítač |
|---|---|---|---|
| Kde | vlastní skleněný pás 40 px pod lištou přes celou šířku | uvnitř pilulky lišty mezi městem a „Otázka n z 10“ | uvnitř pilulky lišty (šířka do 760 px) |
| Kroužek / aktuální | 24 / 32 px | 18 / 24 px | 28 / 36 px |

U otázky na vlajku (`hidesCityBeforeAnswer`) pilulka před výsledkem ukáže jen „Otázka n z 10“ bez města a atribut `title` kroužku město nenese. Čtečka dostane jeden popis celé trasy („Postup hry: 7 správně, 2 vedle“), ne deset položek.

## Obrázky

Nové obrázky B nepotřebuje, viz [assets/ASSETS.md](assets/ASSETS.md). Platí styl scén z BRIEF §9:
- **Perspektiva**: pohled z výšky očí (asi 1,6 m) jako objektiv 30–40 mm, scéna 1:1, dominanta a stopa ve středních 80 % šířky i výšky.
- **Světlo**: denní nebo podvečerní slunce s teplým jantarovým odrazem a stíny do námořnické modři a fialova, v jedné scéně jeden směr světla.
- **Materiál a detail**: ručně kreslená tuš s malířským světlem; silueta popředí 4–6 px, architektonické dělení 2–3 px, vzdálený detail 1–2 px (v měřítku 1280 px).

**Blok stylu** je beze změny opakovatelný prompt z BRIEF §9 („Square 1280×1280 richly drawn travel-quiz illustration…“). Vkládá se do každého promptu v `assets/ASSETS.md`.

Rozostřené pozadí a mozaika souhrnu jsou tytéž soubory WebP s filtrem. Známka v souhrnu ukazuje výřez scény `postcardQuestionId` města (`object-fit: cover`); známka v čipu sázky a v nálepce na scéně nese ikonu `award` (pohlednice: okrová `--postcard`, stříbrné razítko `--silver`, zlaté `--gold-deep`), protože scéna města je hned za ní. Čipy na scéně (série vpravo nahoře, sázka vlevo dole, zvětšení vpravo dole) zabírají nejvýš 48 px od rohu; zvětšená scéna je ukazuje bez čipů, takže stopa je vždy celá vidět.

## Pohyb

| Událost | Délka | Křivka | Poznámka |
|---|---|---|---|
| Stisk tlačítka | 90 ms, odezva do 100 ms | `cubic-bezier(.2,.8,.2,1)` (`--ease`) | posun dolů o hranu |
| Najetí myší | 90 ms | `--ease` | zvednutí o 2 px |
| Uzamčení volby a barva výsledku | 120 ms + 220 ms | `--ease` | BRIEF §8 |
| Správná volba „poskočí“, kroužek trasy se změní | 260 ms | pružina `cubic-bezier(.34,1.56,.64,1)` (`--spring`) | měřítko 1 → 1,05 → 1 |
| Karta otázky se otočí na výsledek | 380 ms | `--ease` | `rotateX(-70deg)` → 0 a průhlednost |
| Nálepka odměny | 480 ms, začíná po 160 ms | `--spring` | z `rotate(-20deg) scale(1.6)` do `rotate(-4deg)` |
| Hvězdy v souhrnu | 420 ms na hvězdu, odstup 180 ms | `--spring` | prázdná se neanimuje |
| Okno nad hrou | 280 ms | `--ease` | posun o 16 px a průhlednost, ztmavení 200 ms |
| Přechod obrazovky | 480 ms | ease-in-out | prolnutí, nic se nehýbe ani nemění velikost |
| Přelet mezi otázkami | 400 ms + příchod scény 500 ms | ease-out | BRIEF §8; pozadí se prolne s novou scénou |
| Načítání scény | 1 400 ms smyčka | lineární | lesk přes skeleton |

Animuje se jen průhlednost, posun, natočení a měřítko vrstvy nad obsahem, nikdy rozměry rozvržení.

`prefers-reduced-motion` a nastavení „Bez animací“: nic se nehýbe. Stav se změní hned (do 100 ms), karta, nálepka i hvězdy jsou rovnou v konečné podobě, skeleton nemá lesk. Snímky v `approved/` jsou pořízené právě takto.

## Zvuk a vibrace

Beze změny proti hře (`src/game/feedback/`) kromě jednoho nového podnětu `coin` pro připsání mincí (§ Odměny). Syntéza Web Audio, hlasitost 60 %, hudba 25 % pod podněty.
- Volba: krátké kliknutí 660 Hz (30 ms). Správně: C5 a G5 za sebou (90 + 140 ms). Chybně a timeout: jeden měkký tón 196 Hz (220 ms), nikdy bzučák.
- Nálepka odměny (nová pohlednice nebo razítko): akord C5-E5-G5 500 ms (`postcard`), zní spolu s tóny správné odpovědi.
- Mince připsané činem hráče (zdvojení, denní odměna, nákup, platba za pomoc): `coin`, dva krátké vysoké tóny (trojúhelník E6 50 ms, pak A6 90 ms, zisk 0,2). Mince na konci hry naběhnou potichu.
- Hvězdy, okna, trasa a přechody jsou bez zvuku.
- Vibrace: 25 ms za správnou odpověď, 35 ms za nový kus, 15 ms za připsané nebo utracené mince, podle nastavení. Při chybě nevibruje.
- Každý zvuk má viditelný ekvivalent. Podrobně v [FEEL.md](FEEL.md).

## Rozvržení

Telefon na výšku a počítač jsou rovnocenné. Obsah se skládá do výšky okna, pod rámem hry se nic neroluje. Na počítači mají tlačítka stav při najetí myší, klávesy 1–4 vybírají volbu podle zobrazeného pořadí (sloupec shora dolů, mřížka po řádcích), Enter potvrdí „Další“, Escape, P a mezerník otevřou pauzu. Fokus: bílý obrys 3 px s odstupem 2 px a vnější prstenec `--ink` 6 px (je vidět na skle, bílé kartě i tmavé scéně). Po výsledku z klávesnice přejde fokus na „Další“.

- **Telefon na výšku (390 × 844)**: lišta (× · pilulka „Paříž · Otázka 10 z 10“ · pauza), pás trasy, karta otázky (aspoň 136 px, úroveň, otázka, doutnák času u spodní hrany), scéna s čipy, volby 2 × 2, řádek žolíků a času. Po odpovědi se karta otočí na verdikt, sérii a větu, ostatní volby zbělají, správná zezelená (chybná zčervená), místo žolíků a času je „Další“ přes celou šířku. Scéna ani volby se nepohnou.
- **Na šířku (všechny rámy s poměrem stran ≥ 1:1)**: lišta přes celou šířku s trasou v pilulce, pod ní scéna vlevo podle výšky a vpravo panel stejné výšky: karta otázky (bere zbytek výšky), volby, řádek žolíků a času. Po odpovědi: karta výsledku, volby, „Další“ přes šířku panelu.
- **Nízký rám (výška do 479 px: 568 × 320, 640 × 360, 844 × 390, 821 × 462, 800 × 450), K15**: výsledek ponechá jen zvolenou a správnou volbu vedle sebe (při správné nebo timeoutu jen správnou přes celou šířku), ostatní volby a prázdná místa po 50:50 zmizí. Celá věta, verdikt, „Další“, zvolená a správná volba jsou vidět bez posouvání. Do výšky 359 px má čip sázky krátký text „Razítko 1/2“ (čtečka dostane celý).
- **Počítač (≥ 1024 × 700)**: scéna vlevo podle výšky okna (1440 × 900: 776 px), panel vpravo (568 px): karta otázky, čtyři dlaždice v jednom sloupci s číslem vlevo, řádek žolíků a času. Po odpovědi je dole vlevo průběžné skóre „8 z 10 správně“ (sklo) a vpravo „Další“.
- **Souhrn** (snímky `result` bez reklam, `result-rewards` s reklamou):
  - telefon: karta s hvězdami, skóre a fakty; karta mincí (§ Odměny); města jako seznam na skle ve dvou sloupcích po pěti (miniatura 28 px, jméno 15 px, ✓/✗ na konci řádku, řádek 32 px), takže se dlouhá jména nikdy nedotknou; nálepky nových kusů; nejbližší cíl; „Další hra · Těžká“ a pod ním „Jiná úroveň“ a „Sbírka“,
  - na šířku od výšky 480 px: vlevo karta výsledku, karta mincí a akce, vpravo kulaté obrázky měst 5 × 2, nálepky a cíl,
  - nízký rám (výška do 479 px): vlevo karta výsledku (fakta krátce „Série 5“, „Expert · 18 s“, čtečka dostane celé) a pod ní nálepky; vpravo seznam měst (řádek 26 px) a cíl; pod tím přes celou šířku pruh mincí (mince · řádek do další odměny · „Zdvojit“) a řádek akcí 2 : 1 : 1. Do výšky 359 px mají nálepky jen město (druh kusu dostane čtečka) a cíl se skryje,
  - počítač: vlevo galerijní stěna 5 × 2 scén, vpravo sloupec 460 px: karta výsledku (hvězdy 68/86 px a skóre v řádku), karta mincí s rozpisem, nálepky, cíl a akce.
- **Obchod a denní odměna**: § Odměny.
- **Úvod, úrovně, mapa, sbírka, denní výzva, nastavení a okna**: § Obrazovky mimo hru.

## Portály

Požadavky z `PORTALY-POZADAVKY.md`, které se týkají vzhledu:
- Grafika je ostrá a v jednom stylu: scény se nemíchají s jiným stylem, odměny jsou vektorové (§7).
- Pozadí je klidnější než herní prvky: rozostřená scéna se závojem. Cíl a postup jsou vidět (trasa s ✓ a ✗). Ovládání tvoří ikonová tlačítka (§7).
- Žádné vlastní tlačítko celé obrazovky (§2), bezpečné okraje `env(safe-area-inset-*)` (§2).
- Text je čitelný při `devicePixelRatio` 1 na 821 × 462 až 1920 × 1080 a na 800 × 450 (§5); nejmenší písmo 13 px. Snímek `approved/*.821x462.png` je pořízený při DPR 1.
- `user-select: none`, pod rámem hry se nic neroluje, písmo i ikony jsou přibalené (§2).
- Pauza má vlastní tlačítko a klávesy P, mezerník a Escape (§1).
- Video za odměnu (pomoc, přeskočení, zdvojení, denní odměna): vždy dobrovolné, vedlejší tlačítko `--mist` pod obyčejnou možností za mince, která je na hlavním místě a stejně velká nebo větší. Na tlačítku je ikona `clapperboard` a konkrétní odměna („50:50 za video“, „Zdvojit +26“, „40 mincí za video“), nikdy „Zhlédnout reklamu“. Nikdy zelené (§4, ODMENY §4). Během žádosti o spot je hra pod ztmavením zablokovaná se stavem načítání.
- Jedna reklama na jednu odměnu; po chybě, cooldownu nebo nedokončení se neodměňuje a mince zůstávají. Po odměněném videu nenásleduje vložená reklama (hra je nemá, BRIEF §12).
- Bez reklam (CrazyGames Basic Launch, `supportsAd` je `false`, známé blokování) se tlačítka videa vůbec nezobrazí a vše jde za mince. Snímky `result.*` a `help-noads.*` ukazují tento stav.
- Jedna měna (mince), žádné nákupy v aplikaci.

## Odměny

Podle schváleného `~/Documents/Projekty/hry/pruzkum/ODMENY.md` §5 (Petr, 10. 12. 2026): jedna měna, obchod se vzhledy, pomoc v nouzi za mince nebo video, zdvojení mincí ve výsledku, ukazatel „do další odměny“, denní odměna. **Všechna čísla v této sekci jsou návrh.** V textech tlačítek níže „(mince)“ značí symbol mince a „(video)“ ikonu `clapperboard`. Ověří se po Basic Launch na metrikách CrazyGames (doba hraní, návrat druhý den).

Mince nikdy neobejdou sbírku: za mince ani za video nejde koupit pohlednici, razítko, hvězdu, odemčení úrovně ani správnou odpověď. Pomoc jen usnadní odpověď, kterou hráč dá sám (BRIEF §3: 50:50 i +10 s nechají správnou započítat). Přeskočená otázka nedá mince, hvězdu ani posun ve sbírce.

### Mince

| Za co | Kolik | Poznámka |
|---|---|---|
| správná odpověď (hra úrovně i denní výzva) | 2 | i s pomocí; přeskočení nic |
| hvězda za hru úrovně | 5 za každou (0–15) | hvězdy počítá BRIEF §7 za každou hru, ne jen nové |
| nový kus sbírky (pohlednice, stříbrné, zlaté razítko) | 10 | jednou za kus, s ním |
| odemčení úrovně (Těžká, Expert) | 25 | jednou |
| denní odměna | 10, 15, 20, 25, 30, 40, 100 | 7denní řada, viz níže |

- Mince se připíšou na konci hry jedním zápisem spolu s hvězdami a sbírkou (BRIEF §3 „Hra uložená ve fázi souhrnu“), takže obnovení stránky nic nepřipíše dvakrát. Během hry se zůstatek nemění kromě plateb za pomoc.
- Příklad ze snímku: Těžká 8/10, 2 ★, dva nová razítka, odemčený Expert = 16 + 10 + 20 + 25 = 71. Běžná hra dá 20–45 mincí za 3–4 minuty. První koupě (50) vychází po 2 hrách, celý obchod (1 700) zhruba po 45 hrách a 3 týdnech denních odměn (ODMENY §5).
- **Zdvojení** za video zdvojí jen mince za odpovědi a hvězdy („Zdvojit +26“), ne kusy ani odemčení. Nabízí se jen když je tato část větší než 0, nejvýš 1× za výsledek, jako vedlejší tlačítko. Po obnovení stránky se nenabídne znovu (zapisuje se k výsledku).

### Kde je co

| Místo | Co ukazuje | Zůstatek mincí |
|---|---|---|
| Herní obrazovka | nic nového; cena se objeví jen na žolíku, který už je placený (čip „(mince) 30“ v tlačítku) | ne, hra nesmí působit jako formulář |
| Okno pomoci (nad hrou) | žolík, věta, „Použít za (mince) 30“, „50:50 za video“ | ano, v hlavičce |
| Souhrn | karta mincí: „+71 mincí“, „máš 94“, „Zdvojit +26“, řádek do další odměny | ano |
| Obchod | náhled, katalog, koupě | ano, v pilulce lišty |
| Úvod | tlačítko **„Obchod“** se zůstatkem („Obchod · (mince) 120“) v mřížce vedle „Nastavení“ (mřížka 2 × 3, § Úvod) | ano, na tlačítku |
| Okno denní odměny (nad úvodem) | 7 dnů, „Vyzvednout“, video | ano |

**Proč obchod tady.** Hlavní vstup je řádek „do další odměny“ v souhrnu: hráč vidí cíl hned po výdělku a jedním tapem otevře obchod s tou položkou v náhledu. Druhý vstup je úvod, kde hráč přirozeně volí, co dál. Ve hře ani v pauze obchod není, aby nic neodvádělo od otázky.

### Pomoc v nouzi

| Pomoc | Zdarma | Pak za mince | Nebo video | Omezení |
|---|---|---|---|---|
| 50:50 | první použití ve hře (jako dnes, BRIEF §3) | 30 | ano | 1× na otázku |
| +10 s | první použití ve hře | 20 | ano | 1× na otázku |
| Přeskočit otázku (pauza, od 3. otázky) | ne | 60 | ano | 1× za hru (BRIEF §12); nedá mince ani posun ve sbírce, sérii zachová |

- Žolík, který má hráč zdarma, vypadá jako dnes a tapem se rovnou použije. Po prvním použití se nevypne, ale nese čip ceny (mince a číslo na `--mist`). Tap na placený žolík otevře **okno pomoci** a čas stojí, dokud je okno otevřené. Na stejné otázce už použitý žolík má stav „použitý“ (FEEL § Stavy tlačítek).
- **Okno pomoci** (úzké okno 448 px jako pauza, snímky `help`): nadpis (název žolíku, Postcard Serif), zůstatek, ×. Věta, co pomoc udělá („Odebere dvě špatné volby. Čas stojí, dokud se nerozhodneš.“). Hlavní žluté tlačítko „Použít za (mince) 30“ (obyčejná možnost na hlavním místě). Pod ním vedlejší `--mist` „(video) 50:50 za video“.
  - Málo mincí (`?state=help-poor`): hlavní tlačítko je zakázané, čárkovaný okraj `--ink-soft`, text „Chybí 12 mincí“. Video zůstává.
  - Bez reklam (`help-noads`): jen hlavní tlačítko. Bez reklam a bez mincí: zakázané hlavní tlačítko a × (hráč se dozví cenu, žádná slepá reklama).
- **Přeskočení** používá stejné okno: „Přeskočit otázku“, věta „Přeskočíš tuto otázku a zachováš sérii. Správná odpověď se nepřičte.“, „Přeskočit za (mince) 60“ a „(video) Přeskočit za video“. Nahrazuje dosavadní potvrzení se dvěma žlutými tlačítky; návrat je × a Escape („Zpět ke hře“).

### Obchod (snímky `shop`)

Samostatná obrazovka na rozostřeném pozadí úvodu. Lišta: × · pilulka „Obchod“ se zůstatkem.
- **Náhled** (sklo): výřez scény s rámem, posledních 5 zastávek trasy se značkou na aktuální zastávce a malá karta otázky s motivem. Ukazuje vybranou položku na skutečné herní situaci, ať ji hráč má, nebo ne.
- **Katalog** (bílá karta): tři oddíly s nadpisem (13 px, 800, verzálky, prostrkání 0,08 em, `--ink-soft`), dlaždice v mřížce 4 sloupců (počítač 4 sloupce, 172 px na výšku). Dlaždice: obrázek vzhledu 44 px (počítač 68 px), název, stav.
- **Stavy dlaždice**: používáš (bílá, okraj `--mist`, „✓ Používáš“ v `--correct`), máš („Máš“), dostupná (mince a cena), chybí mince (zámek `lock` a cena v `--ink-soft`), vybraná k náhledu (okraj 2 px `--accent` a prstenec `--accent-ledge`). Zámek znamená jen „málo mincí“; vzhledy se jinak neodemykají.
- **Patička** (lepivá u spodní hrany karty): název a druh vybrané položky a jedno hlavní tlačítko podle stavu: „Koupit za (mince) 100“, „Použít“, zakázané „Používáš“, zakázané čárkované „Chybí 80 mincí“. Koupě je jeden tap bez potvrzení a vzhled se rovnou použije.
- Na telefonu je náhled nahoře a katalog pod ním. Na šířku je náhled vlevo (`clamp(200px, 32vw, 340px)`, scéna, trasa a karta pod sebou) a katalog vpravo, na počítači náhled 560 px. Nic se neposouvá na 390 × 844, 1077 × 606 ani 1440 × 900; na nízkém rámu se katalog posouvá uvnitř karty a patička zůstává.

**Katalog** (ODMENY §5: výchozí zdarma, pak 50–500, celkem 1 700):

| Oddíl | Vzhled | Cena | Jak vypadá | Kde se projeví |
|---|---|---|---|---|
| Značka na trase | Letadlo | výchozí | Lucide `plane` | ikona v aktuálním (žlutém) kroužku trasy ve všech hrách |
| | Vlak | 50 | Lucide `train-front` | |
| | Jachta | 200 | Lucide `sailboat` | |
| | Lanovka | 400 | Lucide `cable-car` | |
| Rám scény | Bílý okraj | výchozí | bílý prstenec 3 px (dnešní) | kolem scény na herní obrazovce |
| | Mosazná lišta | 100 | bílá linka 2 px, `--brass` 3 px, `--brass-deep` 1 px | |
| | Letecká pošta | 500 | bílá linka 2 px a pruh `--airmail` 6 px | |
| Motiv karty otázky | Bílá | výchozí | dnešní karta | karta otázky i výsledku |
| | Letenka | 150 | pruh `--airmail` 7 px u horní hrany karty | |
| | Poledníky | 300 | síť poledníků a rovnoběžek, SVG, `--ink` 10 % | |

Pravidla pro vzhledy:
- Nikdy nemění velikost, polohu ani cíle dotyku, nezakrývají scénu (rám je vně čtverce scény, scéna má dál stejnou velikost) a nezlehčují hru.
- Nikdy nepřipomínají stav sbírky: žádný tvar známky, perforace ani razítka, žádná výplň barvami kusů (`--postcard`, `--silver`, `--gold-deep`) a název bez „zlatý“ či „stříbrný“. Mosaz je jen tenký prstenec kolem scény, nikdy plocha.
- Nepoužívají `--accent` jako rám ani barvy výsledku jako plochu; pruhy letecké pošty jsou vždy šikmý vzor, nikdy plná červená.
- Text na kartě s motivem drží kontrast z § Paleta (síť 10 % `--ink` na bílé: `--ink` dál 12:1).
- Na zvětšení scény, v souhrnu a na ostatních obrazovkách se vzhledy neprojeví.

### Ukazatel „do další odměny“

Řádek v kartě mincí v souhrnu (tlačítko, celé vede do obchodu s položkou v náhledu): miniatura vzhledu 36 px (výřez s rámem nebo značka), název, „zbývá 6 mincí“, pruh 10 px (`--mist`, výplň `--accent` se spodní hranou `--accent-ledge`) a `chevron-right`. Cíl je nejlevnější nekoupená položka (při shodě první v katalogu). Když zůstatek stačí: plný pruh a „je na tebe, do obchodu“. Když hráč má všechno, řádek se nezobrazí.

### Denní odměna (snímky `daily`)

- Okno nad úvodem (ztmavení `--scrim`), otevře se samo při prvním zobrazení úvodu v novém dni, **od druhého dne hraní** (první návštěvu nic neruší). Hranice dne je stejná jako u denní výzvy.
- Řada 7 dnů 10, 15, 20, 25, 30, 40, 100 (240 za týden). Po 7. dni začíná znovu od 1. dne, vynechaný den vrací na 1. den.
- Nadpis „Denní odměna“, zůstatek, ×. Řádek „3. den v řadě · zítra 25 mincí“. Mřížka 4 sloupců: vyzvednuté dny s ✓ (bílé), dnešek s okrajem `--accent` a slovem „Dnes“, budoucí dny `--mist`, 7. den přes dva sloupce s ikonou `gift`.
- Hlavní „Vyzvednout (mince) 20“, vedlejší „(video) 40 mincí za video“ (dvojnásobek místo základu, ne navíc). × a Escape dnešní odměnu také vyzvednou, nic se neztratí. Bez reklam jen hlavní tlačítko.
- Okno je 448 px (počítač 560 px). Na nízkém rámu je týden v jednom řádku 7 dnů (7. den bez ikony dárku) a obě tlačítka vedle sebe, hlavní vlevo.

### Prototyp

`?screen=shop|daily`, `?state=help|help-poor|help-noads`, `&ads=0` (bez reklam, Basic Launch), `&doubled` (po zdvojení). V souhrnu vede řádek do další odměny do obchodu a „Zdvojit“ předvede stav po videu.

## Obrazovky mimo hru

Odvozeno z B: stejné tokeny, tlačítka s hranou, sklo jen na liště a panelech, obsah na bílých kartách nad rozostřeným pozadím. **Texty, pořadí prvků a chování se nemění** (`src/ui/*.ts`); mění se materiál, rozvržení a velikosti. Předloha: [variants/b/screens.html](variants/b/screens.html) `?screen=title|storage|levels|change|map|city|review|collection|postcard|challenge|challenge-done|settings`, pauza a „Hra pozastavena“ v [variants/b/index.html](variants/b/index.html) `?screen=game&state=pause|elsewhere`. Snímky v `approved/` mají stejná jména. Data snímků: hráč se 7/20 pohlednicemi, 12/60 kusy, 9 ★, sérií 4 dny, 120 mincemi a rozehranou Těžkou hrou na 4. otázce.

### Společné části

- **Pozadí** všech obrazovek mimo úvod: první ilustrace úvodu (`public/title/CPH06.webp`) rozostřená a se závojem jako v § Paleta (stejné jako obchod). Text na něm nikdy nestojí.
- **Lišta obrazovky** (`windowBar` u `windowScreen`): jako lišta hry. Vlevo skleněné ikonové tlačítko × (48 / 44 / 56 px), uprostřed skleněná pilulka s názvem obrazovky (systémové písmo 800, 17 / 16 / 20 px, na šířku nejvýš 560 px, na počítači 760 px a na středu), vpravo skleněné tlačítko „Úvod“ (text 16 / 16 / 19 px, 750, výška jako ×). Výška lišty 64 / 60 / 84 px. Na telefonu pilulka vyplní místo mezi tlačítky.
- **Karta** (`--sheet`, zaoblení 24 px, počítač 28 px, spodní hrana `0 6px 0 rgba(18,50,77,.35)`): nese všechen text obrazovky. Karty jsou vedle sebe nebo pod sebou s mezerou 12 / 10 / 16 px, nikdy v sobě (uvnitř karty jsou jen skupiny `--mist` bez stínu).
- **Tlačítka na kartě**: hlavní žluté (jedno na obrazovku), vedlejší `--mist` s okrajem `--sheet-edge` (`rgba(18,50,77,.55)`) a spodní hranou `rgba(18,50,77,.3)`. Bílé tlačítko s hranou `rgba(18,50,77,.45)` je jen na skle (panel úvodu, lišta).
- **Nadpis oddílu** v kartě: 13 px (počítač 15 px), 800, verzálky, prostrkání 0,08 em, `--ink-soft` („MĚSTA“, „JAZYK“).
- **Seznam** v kartě (města, nastavení): řádky 52 px (počítač 56 px, přepínače 56 / 64 px), linka `--separator` odsazená 16 px zleva, u poslední není. Celý řádek je cíl dotyku; najetí myší a stisk podbarví řádek `--mist`.
- **Známka kusu sbírky** (pohlednice, stříbrné, zlaté razítko): CSS známka s perforací jako v souhrnu (§ Materiály). Získaná: výplň `--postcard` s ikonou `mail`, `--silver` s `award`, `--gold-deep` s `award`, ikona bílá. Nezískaná: výplň `#E0E9F0`, ikona `--ink-soft`. Velikost 20 px v řádcích a kartách (počítač 24 px), 32 px v řádcích podmínek (počítač 40 px), 16 px v textu pravidel. Stav vždy nese i text nebo čtečka.
- **Hvězdy** v řádcích: 20 px (počítač 26 px), získaná `--accent` s obrysem `--accent-ledge` 1,5, prázdná `--mist` s obrysem `--muted-rim`.
- **Další obsah** (`markMoreContent`, třída `has-more`): když obsah pokračuje pod spodní hranou posuvné plochy, plocha se dole 56 px prolne do průhledna (maska) a uprostřed 4 px nad spodní hranou stojí skleněný kroužek 36 px s ikonou `chevron-down` 20 px. Kroužek je jen ukazatel (`aria-hidden`, nepřijímá tap). Na konci posunu zmizí maska i kroužek. Vnitřní seznam v kartě (města na počítači) má jen masku, bez kroužku. Posuvník je skrytý jen na telefonu; na počítači tenký.
- **Okno** (`openDialog`): bílý list 28 px se stínem a hranou jako pauza, ztmavení `--scrim`. Hlavička: nadpis Postcard Serif 700 26 px (počítač 32 px), vpravo `--mist` tlačítko „Úvod“ a `--mist` ikonové ×, obě 44 px (počítač 56 px). Okna, která mají „Úvod“ jako tlačítko v těle (pauza, „Hra pozastavena“), ho v hlavičce nemají. Tělo s odsazením 20 px (počítač 32 px) se posouvá uvnitř okna, hlavička stojí. Šířky: úzké 448 px (potvrzení, „Hra pozastavena“, pauza), střední 560 px (nastavení), široké na počítači 900–1040 px (detail města, pohlednice, otázka); na telefonu je každé okno přes celou šířku bez 12 px okrajů a nejvýš výška okna bez 24 px. Druhé okno nad oknem dostane ztmavení jen `rgba(18,50,77,.3)`, spodní okno zůstává vidět.
- Na šířku platí velikosti „na šířku“ z § Typografie a § Mezery; obrazovky mimo hru nemají vlastní pravidla pro nízký rám kromě úvodu a úrovní (snímky `.821x462`), jinak se tělo posouvá s ukazatelem dalšího obsahu.

### Úvod (snímky `title`, `storage`, `loading`)

- Ilustrace přes celou plochu a jejich smyčka beze změny (BRIEF, `titleScene.ts`, `--duration-title-shot`, `--duration-title-fade`). Pískový závoj a deska zmizí; ovládání leží na jednom **skleněném panelu** (`--glass`, zaoblení 28 px, počítač 32 px, bez stínu).
- Obsah panelu shora: logo „POSTCARD TRAIL“ (Postcard Serif 700, verzálky, prostrkání 0,1 em, `--ink`, 40 px na dva řádky; na šířku 28 px na jeden řádek; počítač 52 px na dva řádky), pod ním čárkovaná linka `--route-line` 2 px s ikonou `plane` 18 px uprostřed (šířka 132 / 132 / 180 px, nahrazuje zlatou linku), hlavní žluté „Pokračovat · Těžká 4/10“ (nebo „Hrát · Lehká“) přes celou šířku panelu, mřížka 2 × 3 bílých tlačítek (Úrovně, Denní výzva / Mapa, Sbírka / Nastavení, „Obchod · (mince) 120“), postup ve dvou sloupcích (15 / 13 / 16 px, 700, `--ink`): „pohlednice 7/20“, „sbírka 12/60“, hvězda (výplň `--accent`) a „9“, plamen `--flame` a „série 4 dny“. Znak ★ v textu `title.stars` nahradí ikona hvězdy, čtečka dostane `title.starsSpoken`.
- **Telefon na výšku**: panel u spodní hrany, boční okraje 12 px, spodní `--bottom`, odsazení 20 / 16 / 16 px, mezery 12 px. Ilustrace je vidět nad ním (na 390 × 844 asi 370 px).
- **Na šířku**: panel vpravo, šířka 360 px, 16 px od pravé hrany, 10 px shora i zdola, obsah svisle na středu; tlačítka mřížky 44 px. Nevejde-li se, panel se posouvá (dnešní chování) s ukazatelem dalšího obsahu. Do výšky 359 px (568 × 320) je mřížka 3 × 2 (tlačítka 14 px, odsazení 8 px), čárkovaná linka se skryje a panel má 460 px.
- **Počítač**: panel 464 px, 48 px od pravé hrany, svisle na středu, výška podle obsahu (nejvýš výška okna bez 96 px), odsazení 36 / 28 / 28 px, mezery 16 px, tlačítka 64 / 56 px.
- **Oznámení o úložišti** (`storageNotice`, snímek `storage`): bílá karta 20 px se spodní hranou nad obrazovkou (v toku stránky, odsune ovládání dolů jako dnes): ikona `info` 24 px, text 15 px / 600 (počítač 17 px), `--mist` ikonové × 44 px. Okraje 12 px a `safe-area-inset-top`; na počítači 760 px na středu, 24 px od horní hrany. Na úvodu panel stojí dole, takže se oznámení s ním nepotká; na ostatních obrazovkách stojí nad lištou. Stejně vypadají `storage.gameRemoved` a `storage.newFormat`.
- **Načítací obrazovka** (`#boot` v `index.html`, před startem aplikace, snímky `loading.en`): ilustrace `CPH06` přes celou plochu bez rozostření a bez závoje (`object-fit: cover`), na ní skleněný panel ve stejné poloze, velikosti a zaoblení jako panel úvodu (telefon dole, na šířku 360 px vpravo, počítač 464 px vpravo na středu). V panelu jen logo stejně jako na úvodu, čárkovaná linka 180 px (počítač 240 px) s letadlem a „Loading…“ 15 / 17 px / 700 `--ink-soft`. Texty zůstávají anglické a statické (aplikace ještě neběží), `theme-color` beze změny. Chyba (`data-state="error"`): linka a „Loading…“ zmizí, místo nich věta „The game could not load. …“ 16 / 18 px / 600 na středu (nejvýš 30 znaků na řádek) a žluté „Try again“ s ikonou `rotate-ccw` přes celou šířku panelu. Písmo Postcard Serif se načítá s `font-display: block` jen pro logo; než dorazí, logo je neviditelné, ne v náhradním písmu.

### Úrovně (snímky `levels`; okno potvrzení `change`)

- Pod lištou karta úvodního textu `levels.intro` (15 px / 600, počítač 17 px na středu na jeden řádek), pod ní tři karty úrovní.
- **Karta úrovně**: obrázek úrovně (výřez ilustrace úvodu: Lehká `LIS08`, Těžká `LON10`, Expert `ROM01`, `object-fit: cover`, zaoblení 16 px, bílý prstenec 3 px a měkký stín), název úrovně Postcard Serif 700 (26 / 22 / 36 px), fakta `levels.facts` a počet her (14 / 13 / 16 px, 700, `--ink-soft`), nejlepší hra „nejlepší 9/10“ (15 / 14 / 18 px, 800) a hvězdy, nebo „zatím nehráno“ (`--ink-soft`), akce přes celou šířku karty.
- **Která akce je žlutá**: s rozehranou hrou úrovně jen její „Pokračovat 4/10“; ostatní „Hrát“ jsou `--mist` (otevřou potvrzení jako dnes). Bez rozehrané hry je žlutá „Hrát“ u nejvyšší odemčené úrovně a nižší jsou `--mist`. Při rozehrané denní výzvě jsou všechna „Hrát“ `--mist`.
- **Zamčená úroveň**: karta s výplní `--mist` a slabší hranou `rgba(18,50,77,.2)`, obrázek ve stupních šedi (85 %) s průhledností 75 % a skleněným kroužkem 40 px (počítač 64 px) s ikonou `lock` uprostřed; místo akce čárkovaný rámeček 2 px `--muted-rim` (zaoblení 16 px, výška aspoň 44 px) s ikonou `lock` a podmínkou `levels.locked.*` (15 / 13 / 17 px, 750, `--ink`); znak ★ je ikona hvězdy v `--ink`. Rámeček není tlačítko.
- **Telefon**: karty pod sebou, obrázek 88 × 88 px vlevo, text vpravo, akce pod nimi. Na 390 × 844 se vše vejde bez posouvání.
- **Na šířku a počítač**: tři karty vedle sebe ve stejně vysokých řádcích (podmřížka): obrázek bere zbylou výšku (aspoň 64 px, počítač 160 px), pod ním název, fakta a akce u spodní hrany. Počítač: obsah nejvýš 1 200 px na středu.
- **Okno „Nová hra“** (`gameChangeWindow`, úzké): nadpis okna „Nová hra“, otázka `change.title.*` 22 px / 800, věta 16 px (počítač 18 px), hlavní žluté „Ponechat rozehranou hru“ a pod ním `--mist` „Zahodit a začít lehkou hru“ přes celou šířku, mezera 12 px.

### Mapa a detail města (snímky `map`, `map-new`, `city`, `review`)

- **Mapa** leží v bílé kartě s odsazením 6 px (počítač 8 px); rám mapy má zaoblení 18 px (počítač 22 px), moře `--sea`, pevnina `--sheet` s obrysem. Výřez a shlukování beze změny (`europeMap.ts`).
- **Město**: bílý kroužek 30 px (počítač 36 px) s prstencem `--ink` 2 px a měkkým stínem, číslo správných odpovědí Postcard Serif 700 16 px (počítač 19 px); cíl dotyku 44 px (počítač 48 px). Pod ním tři tečky kusů 7 px (počítač 8 px) na bílé pilulce: získaná pohlednice `--postcard`, stříbro `--silver`, zlato světlé `#E9B04F` s okrajem 1 px `#7A5719` (ať se neplete s pohlednicí), nezískaná prázdná s obrysem `--muted-rim`. **Hotová karta**: kosočtverec 26 px (počítač 30 px) `--correct` s bílým číslem a bílým prstencem.
- **Skupina měst**: pilulka `--tile` s okrajem `--tile-rim` 2 px a hranou `--tile-ledge` 3 px, bílý text 14 px / 800 (počítač 16 px), výška 36 px (počítač 40 px). Stisk ji posune o hranu jako dlaždici.
- **Jméno města po přiblížení** (`map-label`): bílá pilulka 13 px / 750 `--ink` pod kroužkem. **„Oddálit“**: skleněné tlačítko s ikonou `zoom-out` 20 px a slovem „Oddálit“ 15 px / 800 v levém horním rohu rámu mapy (8 px od okrajů, výška 44 px; počítač 56 px, text 18 px). Je vidět jen v přiblíženém výřezu. Přiblížení ukáže všechna města skupiny se jmény; město, které by leželo blíž než 16 px od okraje rámu, se nekreslí.
- **Legenda**: karta, řádky se značkou ve sloupci 80 px a textem 14 px / 600 (počítač 15 px). **Nový hráč** (snímky `map-new`, výřez přiblížený na skupinu západ): první řádek legendy je věta `map.empty` 16 px / 700 (počítač 17 px) přes celou šířku karty; všechna města mají „0“ a prázdné tečky, seznam má „0/10“ a prázdné známky `#E0E9F0`. Nic dalšího se nepřidává (žádná šipka ani zvýraznění).
- **Seznam měst**: karta s nadpisem oddílu „MĚSTA“ a řádky (§ Společné části): jméno 17 / 19 px 750, „8/10“ 15 / 17 px 800 tabulkovými číslicemi, tři známky 20 / 24 px, `chevron-right` 18 px `--ink-soft`.
- **Telefon**: lišta, mapa přes celou šířku (čtverec), legenda, seznam; tělo se posouvá s ukazatelem dalšího obsahu. **Na šířku a počítač**: mapa vlevo podle výšky (jako scéna hry; 1440 × 900: 760 px), vpravo sloupec 568 px (na šířku `clamp(300px, 42vw, 568px)`): legenda a pod ní seznam, který se posouvá uvnitř karty.
- **Detail města** (okno, široké): hlavička s městem. Telefon: pohlednice 128 px vlevo a vedle skóre „5/10“ (Postcard Serif 48 px, jmenovatel 24 px `--ink-soft`) se slovem „správně“; pod tím řádky kusů (známka 32 px, název 16 px / 800, podmínka 14 px `--ink-soft`, vpravo „✓ získáno“ v `--correct` nebo „0/2“); pak otázky po úrovních: název úrovně 15 px / 800 ve sloupci 72 px a dlaždice 48 px; legenda a nápověda `city.hint` 15 px `--ink-soft`. Počítač (1 040 px): pohlednice 280 px vlevo, vpravo skóre (64 px) a řádky kusů, pod tím přes celou šířku tři úrovně vedle sebe (dlaždice 64 px, název nad řadou 18 px), legenda a nápověda 17 px.
- **Pohlednice v detailu**: čtverec se zaoblením 18 px, bílý prstenec 3 px, linka `--separator` a měkký stín. Chybějící: čárkovaný rámeček 2 px `--muted-rim` na `--mist`, ikona `mail` a „Pohlednice zatím chybí“ 14 px / 700 `--ink-soft`.
- **Dlaždice otázky**: správně `--correct` s bílým ✓ a hranou `--correct-ledge` 4 px, zatím ne `--wrong` s bílým ✗ a hranou `--wrong-ledge`; obě jsou tlačítka (najetí −2 px, stisk o hranu). Nehraná: čárkovaný okraj 2 px `--muted-rim`, „?“ 18 px / 800 `--ink-soft`, bez hrany, není tlačítko. Zaoblení 14 px (počítač 16 px). Legenda: malé vzory 20 px se slovy, 14 px / 700 `--ink-soft`.
- **Otázka z mapy** (okno nad detailem, druhé ztmavení): hlavička „Londýn · Těžká“. Telefon: scéna přes celou šířku (čtverec, zaoblení 20 px, bílý prstenec), pod ní verdikt „✓ Zodpovězeno správně“ (ikona v kroužku `--correct`, 18 px / 850 `--correct`; „Zatím ne správně“ s ✗ v `--wrong`), otázka 22 px / 800, řádek `--mist` se zelenou dlaždicí ✓ 32 px, popiskem „Správná odpověď“ 13 px `--ink-soft` a odpovědí 17 px / 800, věta 16 px. Počítač (960 px): scéna 400 px vlevo, text vpravo svisle na středu (otázka 30 px, odpověď 22 px, věta 18 px). Načítání: místo scény skeleton jako ve hře a „Načítám otázku…“ 16 px `--ink-soft`. Chyba: věta `review.error` a `--mist` „Zkusit znovu“ s ikonou `rotate-ccw`. Popisek scény u zástupné scény je pod obrázkem 14 px `--ink-soft`.

### Sbírka (snímky `collection`, `postcard`)

- Pod lištou karta hlavičky: „Pohlednice 7/20 · sbírka 12/60“ Postcard Serif 700 22 px (počítač 26 px) a pravidla 14 px / 600 `--ink-soft` se známkami 16 px. Na počítači v jednom řádku, pravidla zarovnaná doprava.
- **Karta města** (tlačítko, bílá, zaoblení 20 px, hrana 5 px; najetí −2 px, stisk o hranu): obrázek pohlednice 3 : 2 se zaoblením 14 px, nebo čárkované místo `--mist` s ikonou `mail`; jméno Postcard Serif 700 18 px (počítač 20 px) na středu; tři známky 20 / 24 px. Štítek v levém horním rohu obrázku: hotová karta „✓ hotová“ (`--correct`, bílý text 13 px / 800, bílý prstenec), karta s razítkem bez pohlednice „čeká na pohlednici“ (bílá, `--ink`, prstenec `--mist`). Ostatní stavy jen čtečka.
- **Telefon**: 2 sloupce, tělo se posouvá. **Počítač**: 7 sloupců × 3 řádky, řádky vyplní výšku (obrázek bere zbytek), nic se neposouvá. Na šířku 4 sloupce a tělo se posouvá.
- **Pohlednice** (okno, široké 900 px): telefon pohlednice přes celou šířku, pod ní věta zastávky v řádku `--mist` (16 px, počítač 18 px; „Tahle zastávka tě ještě čeká.“ a `collection.awaitingPostcard` v `--ink-soft`) a řádky kusů jako v detailu města. Počítač: pohlednice 400 px vlevo, vpravo věta a řádky, svisle na středu.

### Denní výzva (snímky `challenge`, `challenge-done`)

- Jedna karta (odsazení 16 px, počítač 32 / 40 px, zaoblení 24 / 32 px). Nahoře **kalendářní lístek** (72 px, počítač 120 px; bílý, prstenec `--mist`, hrana): pruh `--tile` s „DNES“ (13 / 15 px, 800, verzálky, bílá), den „10.“ Postcard Serif 32 / 56 px a měsíc „prosince“ 13 / 16 px `--ink-soft`. Den a měsíc jsou části téhož data z `daily.today` (`Intl.DateTimeFormat` `day` a `month` v UTC); celý text „Dnes, 10. prosince“ dostane čtečka. Vedle lístku nadpis „5 otázek · 5 měst“ Postcard Serif 28 / 48 px.
- **Pět zastávek jako trasa**: kroužky 44 px (počítač 72 px) na čárkované čáře `--route-line`. Před hraním bílý kroužek s prstencem `--ink` 2 px a pořadím (Postcard Serif 19 / 30 px), vedle úroveň 17 px / 800 a čas 15 px / 700 `--ink-soft`. Po dohrání kroužek `--correct` s ✓ nebo `--wrong` s ✗ (bílý prstenec) a jméno města 17 px / 800; neznámý výsledek čárkovaný kroužek bez symbolu a pod fakty poznámka `daily.unknownNote` 14 px `--ink-soft`. Telefon a na šířku: trasa svisle (řádky 48 px, mezera 10 px). Počítač: vodorovně přes šířku karty, popisky pod kroužky na středu (22 / 18 px).
- Pod trasou věta stavu (16 / 19 px) a fakta ve skupině `--mist` (řádky 52 / 56 px): „Dnešní skóre“ `--ink-soft` 15 / 17 px a hodnota 17 / 20 px / 850 („zatím nehráno“, „rozehráno“, „4/5“), „Série dnů“ s plamenem `--flame` a „4 dny“. Na počítači věta vlevo a fakta vpravo (420 px).
- **Akce** (`is-pinned`): telefon a na šířku žluté tlačítko přes celou šířku u spodní hrany obrazovky mimo posuvné tělo („Start“, „Pokračovat 3/5“, po dohrání `playText`). Počítač: karta (nejvýš 1 120 px) a pod ní akce 420 px vpravo, obojí svisle na středu.
- **Zatím se nenabízí**: lístek, nadpis `daily.notOfferedTitle`, věta s datem, bez trasy, faktů a akce.

### Nastavení (snímky `settings`)

- Okno střední (560 px), nad úvodem, pauzou nebo obrazovkou, ze které se otevřelo.
- „JAZYK“ (nadpis oddílu) a pod ním **přepínač segmentů**: dráha `--mist` (pilulka, vnitřní odsazení 4 px), dvě volby 44 px (počítač 52 px), 16 / 18 px 750. Vybraná volba je bílá s hranou `rgba(18,50,77,.3)` 3 px, ikonou `check` 18 px a textem `--ink`; nevybraná bez plochy, text `--ink-soft`. `aria-pressed` beze změny.
- **Přepínače** ve skupinách `--mist` (zaoblení 18 px): Zvuk a Hudba v jedné skupině (na počítači a v nízkém rámu vedle sebe se svislou linkou `--separator`, jinak pod sebou), Vibrace, Bez animací a Bez časového limitu ve druhé; poznámka `settings.untimedNote` pod posledním řádkem 14 / 16 px `--ink-soft`. Řádek: popisek 17 / 19 px 700, vpravo dráha 52 × 32 px. Zapnuto: dráha `--tile` s okrajem `--tile-ledge` a bílým jezdcem 22 px vpravo. Vypnuto: bílá dráha s okrajem `--ink-soft` 2 px a jezdcem `--ink-soft` vlevo. Stav nese poloha jezdce i výplň, nikdy zelená.

### Okna nad hrou

- **Pauza** (snímky `pause`): beze změny proti § Rozvržení a FEEL (úzké okno, „Pokračovat“, „Přeskočit otázku“, „Nastavení“ a „Úvod“ vedle sebe).
- **Hra pozastavena** (`elsewhereWindow`, snímky `elsewhere`): úzké okno, nadpis „Hra pozastavena“, ikonové × (vede na úvod jako dnes), věta „Hra pokračuje v jiné kartě.“ a jediné žluté „Úvod“ přes celou šířku.
- **Zvětšení scény** (`zoomWindow`, snímky `zoom`): okno přes celou plochu nad hrou, ztmavení `--scrim` s rozostřením 8 px. Nahoře lišta jako ve hře: skleněné ikonové ×, skleněná pilulka s nadpisem „Scéna“ a skleněné „Úvod“ (na počítači pilulka 760 px na středu). Pod ní scéna jako čtverec `min(dostupná šířka, dostupná výška)` na středu, zaoblení 24 px, bílý prstenec 3 px a stín `0 24px 40px -16px rgba(0,0,0,.55)`; bez čipů, bez rámu vzhledu a bez dalšího textu. U zástupné scény je popisek pod scénou na bílé kartě 15 px / 600 (scéna se o její výšku zmenší). Alt text scény nesmí obsahovat správnou odpověď.
- **Pomoc**, **video není k dispozici** a **čekání na spot**: § Odměny a FEEL.

## Rozhodnutí o odchylkách od BRIEF a README

Rozhodnuto podle varianty B a Petrových úprav (LOG 9. 12. 2026). „README“ je dřívější popis „Denní přístav“ (v gitu do 9. 12. 2026).

| # | Změna | Rozhodnutí |
|---|---|---|
| 1 | Postup: trasa s kroužky ✓ a ✗ místo řady teček (BRIEF §8, §9 drátěný model, §10 „řada teček hry“) | Platí, Petrova úprava. Telefon má trasu v pásu pod lištou, na šířku a na počítači v liště. |
| 2 | Výška voleb nad 44/64 px (BRIEF §9 „volby 64 px“, README) | Platí tabulka v § Mezery: telefon roste od 60 px, na šířku 44–72 px, počítač 72–120 px se stropem (Petrova úprava „normálně velké dlaždice“). |
| 3 | Volby na počítači nejsou 2 × 2 (BRIEF §9 drátěný model) | Počítač a střední rám na šířku (od výšky 560 px): jeden sloupec vedle scény. Telefon a nízký rám: 2 × 2. Jeviště z B s dlaždicemi kolem scény se nepoužije. |
| 4 | Po odpovědi zmizí text otázky, karta se otočí na výsledek | Platí. Otázka zůstává v DOM pro čtečku jako skrytý text nad výsledkem. Na nízkém rámu to splní K15 bez posouvání. |
| 5 | Ovládání na scéně (čipy série, sázky, zvětšení a nálepka v rozích) | Platí v rozích do 48 px. Zvětšení ukazuje scénu bez čipů; tím je stopa vždy celá vidět. |
| 6 | Akcent žlutá `#FFC83D` místo zlata `#E9B04F` | Platí pro všechny obrazovky včetně úvodu. |
| 7 | Scéna na počítači | Scéna vlevo podle výšky, panel vpravo 480–736 px (pravidlo README 30–46rem zůstává). 1440 × 900: 776 px místo 622 px z varianty B. |
| 8 | Lišta: skleněná pilulka „Paříž · Otázka 10 z 10“ místo „PAŘÍŽ · 10/10“ verzálkami na pruhu oblohy se zlatou linkou | Platí. Otázka na vlajku: „Otázka 3 z 10“ bez města. |
| 9 | Sázka je čip na scéně, ne řádek pod otázkou | Platí. Po výsledku čip zmizí a nálepka ohlásí nový kus; když nový kus není, nálepka se neukáže. |
| 10 | Zvětšení zůstává v pravém dolním rohu scény i po odpovědi (README ho na výšku přesouvalo do výsledkového pásu) | Platí, B výsledek neposouvá, takže roh nikdy nezajede pod lištu. Vždy právě jedno zvětšení. |
| 11 | Galerijní rám (zlatá linka, paspart) nahrazuje bílý prstenec 3 px a stín | Platí pro herní obrazovku a souhrn. |
| 12 | Tlačítka jsou plné pilulky místo poloměru 22 px; fokus bílý obrys s prstencem `--ink` místo obrysu `--ink` s pískovým okrajem | Platí. Obrys sleduje zaoblení ve všech podporovaných prohlížečích. |
| 13 | Rozpoznání ovládání obsahem místo hrany 3:1 proti podkladu (§ Paleta) | Platí pro všechny obrazovky; žádná už nestojí na pevném podkladu. Na bílé kartě mají vedlejší tlačítka plochu `--mist` a okraj `--sheet-edge` (`rgba(18,50,77,.55)`, 3,4:1); `rgba(18,50,77,.3)` platí pro jejich spodní hranu. |
| 14 | Nové zvuky „plesk“ a cinknutí hvězd z návrhu variant | Neplatí. Nálepka používá akord `postcard`, hvězdy jsou tiché. Jediný nový zvuk je `coin` pro odměny (§ Odměny). |
| 15 | Popisek hlavního tlačítka | Beze změny: „Další“. |

### Dopad na stavbu

**Změna BRIEF** (dělá ji ředitel nebo manažer, ne designér):
- §8 řádek „Další otázka“: „značka na řadě teček o krok“ → „aktuální kroužek trasy o zastávku dál“; řádek „Správně / chybně“: kroužek trasy se změní na ✓ nebo ✗.
- §9 Barvy, Velikosti a drátěný model „Hra na výšku / na šířku“: paleta B, velikosti a rozvržení podle této bible (trasa, karta otázky, sázka na scéně, volby v jednom sloupci na počítači).
- §10 Otázka a výsledek: „řada teček hry“ → „trasa s ✓ a ✗“; „otázka + sázka“ → sázka jako čip na scéně; výsledek nahradí text otázky; Chyba načtení: „jen tečky hry“ → „jen trasa“.

**Změna BRIEF kvůli odměnám** (návrh čísel z § Odměny; ředitel nebo manažer rozhodne, co jde do první verze):
- §3 Žolíky: první použití 50:50 a +10 s ve hře zdarma, další za mince (30, 20) nebo video, každý nejvýš 1× na otázku. Přeskočení za 60 mincí nebo video, dál 1× za hru a od 3. otázky. Okno pomoci zastaví čas. Potvrzení přeskočení přejde na okno pomoci (zmizí dvě žlutá tlačítka „Zpět k odpovědi“ a „Pustit video“; návrat je ×). Upozornění na přeskočení v pauze (§6) platí i bez reklam, protože přeskočení jde vždy za mince.
- §7 Skóre a odměny: nový odstavec **Mince** (tabulka výdělku, zdvojení, katalog vzhledů a ceny, ukazatel do další odměny, denní odměna). Mince nekupují sbírku ani hvězdy.
- §8 a §10: okno pomoci, karta mincí v souhrnu, obchod (nová obrazovka), okno denní odměny nad úvodem, tlačítko „Obchod“ na úvodu. Stavy bez reklam a málo mincí.
- §11 Zvuk: nový podnět `coin` (§ Zvuk a vibrace) a vibrace 15 ms.
- §12 Portál a monetizace: odměněné video nově i pro 50:50, +10 s, zdvojení a denní odměnu, vždy s alternativou za mince; bez reklam se tlačítka skryjí. Průběžné reklamy zůstávají 0, po videu žádná vložená reklama.
- §13 Měření: výdělek a útrata mincí (důvod), koupě a použití vzhledu, nabídka a výsledek videa podle místa (`help_fifty`, `help_time`, `skip`, `double`, `daily`), vyzvednutí denní odměny.
- §14 Uložení: zůstatek, vlastněné a použité vzhledy (3 sloty), řada denní odměny a den posledního vyzvednutí, u výsledku příznak zdvojení; mince se zapíšou stejným zápisem jako hvězdy a sbírka. Kontrakt adaptéru (`src/platform/types.ts`) ověří ředitel: odměněné video s místem odměny; změna jen na release větvi.

**Změna testů** (projít a upravit podle bible, neoslabovat):
- Obrazovky mimo hru: `e2e/screens-layout.spec.ts`, `e2e/windows-layout.spec.ts`, `e2e/atlas.spec.ts`, `e2e/daily.spec.ts`, `e2e/harbour-style.spec.ts` (pískový podklad, deska úvodu, zlatá linka) a `e2e/contrast.spec.ts` (hrany na pevném podkladu) podle § Obrazovky mimo hru.
- `e2e/harbour-style.spec.ts`: světlé plochy, galerijní rám hry a souhrnu, vyjasnění z rozostření nové obrazovky, velikosti panelu na počítači (volby ≥ 64 px, nově 72–120 px), pauza jako úzké okno.
- `e2e/shell.spec.ts` („a focused button shows an ink outline on a paper halo“): nový fokus na herní obrazovce.
- `e2e/contrast.spec.ts` (hrany voleb, žolíků, zvětšení a sázky na světlém podkladu): na rozostřeném pozadí měřit text a ikonu proti vlastní ploše (§ Paleta).
- `e2e/play-layout.spec.ts` a `e2e/screens-layout.spec.ts`: rozvržení telefonu, na šířku a počítače, velikost scény (tabulka v § Mezery), dlaždice v jednom sloupci na počítači.
- `e2e/result-landscape.spec.ts`: K15 nově i na 821 × 462 a 800 × 450 (výška pod 30rem); výsledek beze změny pravidla.
- Testy, které hledají tečky hry, text lišty „Město · n/10“ nebo zvětšení ve výsledkovém pásu (`e2e/game.ts`, `play.spec.ts`, `keyboard.spec.ts`, `motion.spec.ts`).

- Nové testy odměn: výdělek a zdvojení 1× za výsledek (i po obnovení), platba za pomoc a stav málo mincí, okna bez reklam (`supportsAd` `false`), nedokončené video bez odměny, koupě a použití vzhledu, denní odměna (řada, vynechaný den, × vyzvedne), vzhledy nemění rozměry herní obrazovky.

**Beze změny**: pravidla odpovídání, klávesy 1–4, K15, stávající zvuky, obsah a scény, texty a chování obrazovek mimo hru (mění se jen vzhled, § Obrazovky mimo hru).

## Otevřené body

- Čísla ekonomiky (§ Odměny) jsou návrh podle ODMENY §5. Ověřit po Basic Launch a případně upravit ceny, ne strukturu.
- Nabídka „chybí ti X mincí, zhlédni video“ v obchodě (ODMENY §4) a týdenní vzhled za video na úvodu (ODMENY §5, druhý krok) v první verzi nejsou.

- Žlutá akce na obrazovce Úrovně (§ Úrovně) určuje vzhled, ne chování: dnes kód dává plné tlačítko každé odemčené úrovni bez rozehrané hry. Stavba změní jen třídu tlačítka.
- Kontrast textu na skle se měří nad nejtmavším místem pozadí. Stavba ho ověří nad všemi 200 scénami (stačí vzorek pod lištou, čipy a dlaždicemi).
- Delší anglické věty po odpovědi: karta na telefonu má 136 px a pojme tři řádky; delší věta kartu zvětší a scéna se zmenší. Stavba ověří nejdelší větu v EN i CS na 390 × 844 a 568 × 320.
