# Bible vzhledu: Postcard Trail

Bible je závazná pro vývojáře i kontrolu. Napsal ji `visual-designer` ve fázi Design (agent kit, skill `ui-direction`), schvaluje ji projektový manažer a variantu vybírá Petr na bráně vzhledu. Dokud nejsou vyplněné všechny sekce a vybraná varianta není v `approved/`, žádný balíček, který mění vzhled, nezačne.

Stav: **varianty k bráně vzhledu** (9. 12. 2026). Řeší výtku „působí jako webový formulář, ne hra“. Týká se herní obrazovky (otázka před odpovědí i po ní) a souhrnu hry po 10 otázkách. Ostatní obrazovky zatím drží [README.md](README.md) („Denní přístav“) a po výběru se dorovnají podle této bible.

Podklady: zadání [BRIEF.md](../game/BRIEF.md) (§2, §3, §7–§10), průzkum [RESEARCH.md](RESEARCH.md), požadavky portálů `~/Documents/Projekty/hry/pruzkum/PORTALY-POZADAVKY.md` a varianty [variants/](variants/).

Společné části platí pro všechny tři varianty. Co se mezi variantami liší, popisuje sekce [Rozdíly variant](#rozdíly-variant). Hodnoty v ní jsou stejně závazné, ale jen pro vybranou variantu. Po výběru se sekce rozpustí do ostatních a zbylé varianty se z bible smažou.

## Principy proti „formuláři“

Platí pro každou obrazovku hry, ne jen pro tyto dvě:
1. Scéna je největší prvek obrazovky. Ovládání se k ní přikládá, nestojí pod ní jako formulář.
2. Odpovědi a akce jsou hmotná tlačítka: plná plocha, spodní hrana (ledge) a stisk o výšku hrany. Žádná obrysová pole o výšce 44 px na holém podkladu.
3. Volné místo nezůstává prázdné: odpovědi a panely rostou do výšky okna. Okolí obsahu tvoří herní plocha (rám, rozostřená scéna, mapa), ne holý podklad.
4. Každá odpověď je událost: barva přes celou volbu, otisk nebo nálepka a vyhraný kus na místě sázky.
5. Postup ukazuje výsledky (✓ a ✗), ne jen pozici.
6. Souhrn slaví: velké skóre, hvězdy jedna po druhé, obrázky měst, nové kusy jako předměty a jedna hlavní akce.

## Paleta

Barvy, které platí ve všech variantách. Kontrast je spočítaný podle WCAG 2.x.

| Token | Hex | Role | Kontrast |
|---|---|---|---|
| `--ink` | `#12324D` | text, obrys fokusu | na `#FFFFFF` 13,2:1, na `#F7F2E8` 11,8:1 |
| `--ink-soft` | `#445A6E` | tlumený text, neaktivní volby po odpovědi | na `#F7F2E8` 6,4:1, na `#EEF4F9` 6,5:1 |
| `--correct` / `--correct-ledge` | `#1D6B45` / `#124A2F` | správná volba, ✓ v postupu, otisk „Správně“ | bílá na ní 6,5:1, na `#F7F2E8` 5,8:1 |
| `--wrong` / `--wrong-ledge` | `#A83A32` / `#7A2822` | chybná volba, ✗ v postupu | bílá na ní 6,3:1, na `#F7F2E8` 5,7:1 |
| `--silver` | `#6B7788` | stříbrné razítko (známka) | bílá ikona na něm 4,6:1 |
| `--postcard`, `--gold-deep` | `#9A5A2C`, `#B07A1C` | pohlednice a zlaté razítko (beze změny z README) | jako v README |
| `--gold` | `#E9B04F` | hvězdy | obrys hvězdy `#7A5719` 5,9:1 |

Pravidla:
- Barvu výsledku vždy doprovází symbol (✓, ✗) a slovo („Správně!“, „Vedle“).
- Hlavní akcent je na obrazovce jen jeden: plné hlavní tlačítko a nic dalšího stejné barvy, mimo drobné odznaky (číslo volby ve variantě A, úroveň ve variantě B).
- Text nikdy nestojí přímo na scéně ani na její rozostřené kopii. Vždy leží na ploše s krytím aspoň 80 %, na kterou platí uvedené kontrasty.
- Hrana každého ovládacího prvku má proti okolí aspoň 3:1. U hmotných tlačítek tuto hranu nese obrys nebo spodní hrana (ledge).

Barvy jednotlivých variant jsou v [Rozdílech variant](#rozdíly-variant).

## Typografie

- **Text**: systémové písmo `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Ubuntu, sans-serif`. Na Apple zařízeních se zobrazí systémové SF, které se nepřibaluje. Projekt nic dalšího nepřibaluje a zůstává u svého `system-ui` (README). SF Pro ani SF Symbols se nepřibalují nikdy.
- **Čísla, města a titulky**: přibalené `Postcard Serif` (podmnožina Source Serif 4, OFL 1.1, `public/fonts/postcard-serif.woff2`), řez 700, u menších nadpisů 600 a nikdy slabší. Píše se jím skóre, čas, čísla voleb, město v liště, titulky oddílů souhrnu a otisky. Verzálky s prostrkáním 0,04–0,08 em mají jen krátké nadpisy a štítky.
- **Tloušťky systémového písma**: 600–650 text a popisky, 700–800 otázka a volby, 850 verdikt (B).

| Role | Telefon | Počítač (≥ 1024 × 700) | Řádkování |
|---|---|---|---|
| Otázka | 21–22 px / 700–800 | 30–34 px | 1,22–1,25 |
| Volba | 16–17 px / 650–750 | 20–26 px | 1,2 |
| Věta po odpovědi, text | 15–16 px / 400 | 19–20 px | 1,4 |
| Štítky, popisky | 13–14 px / 650–800 | 15–17 px | 1,2 |
| Město v liště | 17–22 px Postcard Serif | 20–28 px | 1,1 |
| Čas v kroužku (A) | 22 px Postcard Serif 700 | 28 px | 1 |
| Skóre v souhrnu | 52–64 px Postcard Serif 700 (jmenovatel poloviční) | 104–140 px | 1 |

Delší anglické texty se vejdou. Volby se lámou na dva řádky, nikdy uvnitř slova. Když se popisek nevejde ani na dva řádky, mřížka přejde do jednoho sloupce (třída `is-stacked` z README).

## Mezery, rozměry, zaoblení

- Mřížka 4 px. Škála mezer je 4, 8, 12, 16, 20, 24, 32. Prototypy mají místy 10 px, stavba je zaokrouhlí na 8 nebo 12.
- Boční okraj obrazovky je 16 px na telefonu a 32 px na počítači.
- **Cíle dotyku**: ikonová tlačítka 48 × 48 px na telefonu a 56 × 56 px na počítači. Volby mají aspoň 60 px na telefonu a 72 px na počítači a rostou do volného místa. Hlavní tlačítko má 56–58 px na telefonu a 64 px na počítači. Mezi cíli je aspoň 8 px.
- **Spodní hrana (ledge)** hmotných tlačítek: 4 px (A, C) nebo 5 px (B). Při najetí myší se tlačítko zvedne o 1–2 px, při stisku klesne o výšku hrany.
- **Scéna**: čtverec, velikost závisí jen na viewportu, nikdy na stavu (BRIEF). Na 390 × 844 má obraz aspoň 304 px.

Zaoblení podle varianty: A 16 px tlačítka a 14 px rám; B plné pilulky, dlaždice 20 px (na počítači 28 px) a karty 24 px; C 12 px tlačítka, 6 px pohlednice a 14 px lístek.

## Materiály

- **Stín** smí mít jen to, co leží nad hrací plochou: rám nebo pohlednice scény a hlavní panel (lístek, list, karta). Hmotná tlačítka mají místo stínu plnou spodní hranu.
- **Průsvitnost s rozmazáním** (`backdrop-filter`) mají jen lišty a čipy nad obrazem (B: `rgba(255,255,255,.8)`, rozmazání 16 px). Nikdy ji nemají volby ani text dlouhý přes jeden řádek.
- **Papír a razítka** (A, C): známka má perforovaný okraj z masky (`radial-gradient` v kroku 6–7 px), poštovní otisk je dvojitý kruh s vlnovkami. Obojí je CSS a SVG, ne obrázky.
- Nikde nejsou fialovo-modré přechody, záře kolem tlačítek ani sklo na obsahu.

## Ikony

- Lucide (ISC), inline SVG, tah 2, zakončení a spoje zaoblené. Velikost 24 px na telefonu a 28 px na počítači, ve značkách postupu 12–18 px s tahem 3.
- Prototypy používají `x`, `pause`, `maximize-2`, `check`, `flame`, `plane`, `award`, `lock-open`, `star`, `arrow-right` a `timer`. Hra dnes má vlastní kreslené ikony podobné Lucide (`src/ui/element.ts`). Stavba je nahradí originály z Lucide, aby šlo o jednu sadu.
- Ikona stojí jen tam, kde nese význam (série, čas, sázka, odemčení), ne u každého nadpisu. Emoji se nepoužívají.

## Obrázky

Nové ilustrace varianty nepotřebují. Platí styl scén z BRIEF §9:
- **Perspektiva**: pohled z výšky očí (asi 1,6 m) jako objektiv 30–40 mm, scéna 1:1, dominanta a stopa ve středních 80 % šířky i výšky.
- **Světlo**: denní nebo podvečerní slunce s teplým jantarovým odrazem a stíny do námořnické modři a fialova. V jedné scéně má světlo jeden směr.
- **Materiál a detail**: ručně kreslená tuš s malířským světlem. Silueta popředí 4–6 px, architektonické dělení 2–3 px a vzdálený detail 1–2 px (v měřítku 1280 px).

**Blok stylu** je beze změny opakovatelný prompt z BRIEF §9 („Square 1280×1280 richly drawn travel-quiz illustration…“). Vkládá se do každého promptu v `assets/ASSETS.md`, pokud po bráně vzhledu nějaké obrázky vzniknou.

- Odměny (známky, otisky, nálepky) a mapa jsou ve všech variantách kreslené v CSS a SVG (mapa z `src/ui/europeMap.ts`). Známka pohlednice ukazuje výřez scény `postcardQuestionId` daného města. Kdyby Petr chtěl ilustrované známky, je to samostatný seznam v `assets/ASSETS.md` až po výběru.
- Rozostřená scéna jako pozadí (B) je tentýž soubor WebP s CSS filtrem, ne nový obrázek.

## Pohyb

| Událost | Délka | Křivka | Poznámka |
|---|---|---|---|
| Tap, stisk tlačítka | 90 ms, viditelná odezva do 100 ms | `cubic-bezier(.2,.8,.2,1)` | tlačítko klesne o výšku hrany |
| Uzamčení volby, barva výsledku | 120 ms + 220 ms | stejná | z BRIEF §8 |
| Správná volba „poskočí“ | 260 ms | pružina `cubic-bezier(.34,1.56,.64,1)` | zvětšení na 1,04–1,05 a zpět |
| Otisk razítka (A), nálepka (B), známka na pohlednici (C) | 420–480 ms, začíná po 150–200 ms | pružina | z velkého měřítka a natočení do klidu |
| Sázka se změní ve výhru (A) | 550 ms | pružina | z BRIEF §8 (získání kusu) |
| Věta po odpovědi: popisek (A), otočení karty (B), tisk na lístek (C) | 300–380 ms | `cubic-bezier(.2,.8,.2,1)` | jen průhlednost a posun nebo otočení |
| Hvězdy v souhrnu | 420 ms na hvězdu, odstup 180 ms | pružina | prázdná hvězda se neanimuje |
| Přechod obrazovky | 480 ms | ease-in-out | prolnutí z podkladu podle README |
| Přelet mezi otázkami | 400 ms | ease-out | podle BRIEF; v C po trase na mapě |

Animuje se jen průhlednost, posun, natočení a měřítko vrstvy nad obsahem, nikdy rozměry rozvržení.

`prefers-reduced-motion` a herní nastavení „Bez animací“: nic se nehýbe. Stav se změní hned (do 100 ms): otisk, nálepka, hvězdy i karta jsou rovnou v konečné podobě. Snímky variant jsou pořízené právě takto.

## Zvuk a vibrace

Podle BRIEF §11. Zvuk je syntéza Web Audio s výchozí hlasitostí 60 % a hudba je tišší než podněty.
- Volba: tlumené kliknutí. Správně: dva stoupající tóny. Chybně: jeden měkký tón, nikdy bzučák.
- Otisk (A, C): krátké tupé „ťuk“ (šum přes dolní propust, do 120 ms). Nálepka (B): krátké „plesk“. Zní spolu s tóny výsledku, ne místo nich.
- Získaný kus: krátký akord. Hvězdy v souhrnu: stoupající cinknutí na každou hvězdu.
- Vibrace na mobilu: 25 ms za správnou odpověď a 35 ms za získaný kus, podle nastavení. Při chybě nevibruje.
- Každý zvuk má viditelný ekvivalent.

## Rozvržení

Telefon na výšku a počítač jsou rovnocenné. Obsah se skládá do výšky okna bez prázdných ploch, volby rostou do zbylého místa. Na počítači mají tlačítka stav při najetí myší, klávesy 1–4 vybírají volbu, Enter potvrdí „Další“ a fokus má obrys v barvě `--ink` s okrajem podkladu.

- **Telefon 390 × 844**: lišta, postup, scéna, otázka, sázka, volby 2 × 2 a řádek akcí. Pořadí se ve variantách liší (viz níže). Po odpovědi se scéna ani volby nepohnou. Na místo žolíků přijde verdikt a „Další“, sázka se změní ve výhru.
- **Počítač 1440 × 900** (a 1920 × 1080): scéna podle výšky okna, panel vedle ní je stejně vysoký jako scéna a volby rostou do jeho výšky.
- **Telefon na šířku a nízký rám** (844 × 390, 568 × 320, 640 × 360) a **portálové velikosti** (821 × 462, 800 × 450): varianty je zatím nekreslí. Po výběru platí pravidlo z README: scéna vlevo podle výšky, panel vpravo, po odpovědi na nízkém rámu jen zvolená a správná volba (K15). Návrh se doplní po výběru varianty.
- **Souhrn**: telefon skládá obsah pod sebe a hlavní akci má dole. Počítač má dva sloupce: výsledek s akcemi a deset měst. Prázdné místo vyplní obrázky měst nebo mapa.

## Portály

Požadavky z `PORTALY-POZADAVKY.md`, které se týkají vzhledu:
- Grafika je kvalitní, ostrá a v jednom stylu. Scény se nemíchají s jiným stylem, odměny jsou vektorové ve stylu varianty (§7).
- Světlá pestrá paleta a klidné pozadí: pozadí je klidnější než herní prvky. Ve variantě B je scéna rozostřená a zesvětlená. Cíl a postup jsou vidět (postup s ✓ a ✗). Ovládání tvoří ikonová tlačítka (§7, pravidla z 8. 12.).
- Nic nevypadá jako vlastní tlačítko celé obrazovky, protože to dává portál (§2). Bezpečné okraje (`env(safe-area-inset-*)`) se dodržují (§2).
- Text je čitelný při `devicePixelRatio` 1 na 821 × 462 až 1920 × 1080 (§5). Nejmenší písmo má 13 px. Návrh pro 821 × 462 se doplní po výběru.
- `user-select: none` a pod rámem hry se nic neroluje (§2).
- Písmo i ikony jsou přibalené a za běhu se nic nestahuje (§2).
- Pauza má vlastní tlačítko a klávesy P, mezerník a Escape (§1). Prototypy kreslí jen tlačítko.
- Tlačítko odměny za video (pauza, mimo tyto obrazovky) nesmí být zelené. Musí mít vedle sebe stejně velké „Zpět k odpovědi“ (§4).

## Rozdíly variant

Platí jen do brány vzhledu. Po výběru se vybraná varianta rozpustí do sekcí výše a ostatní se smažou.

### A · Přístav ve hře

Navazuje na „Denní přístav“: písek, mořská modř, zlato, galerijní rám a Postcard Serif.

| Token | Hex | Role | Kontrast |
|---|---|---|---|
| `--paper` | `#F7F2E8` | podklad | – |
| `--surface` | `#FFFDF8` | líc voleb, karta sázky, panel na počítači | `--ink` 13,0:1 |
| `--mat` | `#FFFAF0` | paspart rámu, popisek s větou | `--ink` 12,7:1 |
| `--sea` / `--sea-deep` | `#1F5F8A` / `#143F5E` | obrys a spodní hrana voleb a ikonových tlačítek, kroužek času | obrys na `--paper` 6,2:1 |
| `--accent` / `--accent-ledge` | `#E9B04F` / `#B07A1C` | hlavní tlačítko, mince s číslem volby, aktuální zastávka | `--ink` na něm 6,8:1, hrana na `--paper` 3,3:1 |
| `--gold-line` | `#B98A3E` | rám, čárkovaná trasa, karta sázky (jen ozdoba) | 2,8:1, nikdy jediná hrana ovládání |
| `--gold-text` | `#7A5719` | štítek úrovně, nadpisy oddílů souhrnu, text výhry | na `--paper` 5,9:1, na `#FBE7BF` 5,4:1 |
| `--muted` | `#8B9BAA` | obrys a hrana voleb po odpovědi (neaktivní) | – |

- Lišta: ×, město (Postcard Serif 22/28 px), úroveň a „otázka 10 z 10“, pauza. Pod ní trasa: 10 zastávek na čárkované zlaté čáře, odehrané ✓ zeleně nebo ✗ červeně, aktuální zlatá s letadlem. Na počítači trasa stojí přímo v liště.
- Scéna v galerijním rámu. Na levý horní roh rámu přesahuje kroužek času (60/76 px, ubývající mořsky modrý oblouk a číslo), na pravý horní roh série (tmavý čip s plamenem). Zvětšení je v pravém dolním rohu.
- Pod scénou je otázka a pod ní karta sázky (známka, „V sázce · Stříbrné razítko 1/2“, dva body stavu). Volby jsou na telefonu 2 × 2 a na počítači v jednom sloupci, obojí roste do výšky. Dole jsou žolíky.
- Po odpovědi se do scény otiskne poštovní razítko „Paříž · Správně · datum“ (zelené, při chybě červené „Vedle“), věta se objeví jako popisek pohlednice ve spodní části rámu a zvětšení se přesune k času. Karta sázky se ve stejném místě změní ve výhru „Nové stříbrné razítko! Paříž · 2/2“ se zlatými paprsky. Místo žolíků je verdikt a „Další“.
- Souhrn: medaile se hvězdami a skóre, pás „Odemčeno: Expert“, „Tvoje cesta“ z 10 pohlednic s ✓ a ✗, „Nově ve sbírce“ jako známky, nejbližší cíl a „Další hra · Těžká“.

### B · Okno do města

Scéna je svět: celá obrazovka je rozostřená scéna, ovládání plave nad ní jako v televizní soutěži.

| Token | Hex | Role | Kontrast |
|---|---|---|---|
| pozadí | scéna, `blur(34px) saturate(1.35)`, závoj `rgba(18,50,77,.18→.5)` | celá plocha za vším | text na ní nestojí |
| `--sheet` | `#FFFFFF` | karta otázky, karta výsledku | `--ink` 13,2:1 |
| `--glass` | `rgba(255,255,255,.8)` + rozmazání 16 px | lišta, čipy na scéně, vedlejší tlačítka | `--ink` aspoň 9,0:1 i nad nejtmavším pozadím |
| `--tile` / `--tile-ledge` | `#1F5F8A` / `#123F5E` | plné volby s bílým textem | bílá 6,9:1 |
| `--accent` / `--accent-ledge` | `#FFC83D` / `#B9830C` | hlavní tlačítko, štítek úrovně, odpočet (doutnák), rám nálepky | `--ink` na něm 8,6:1 |
| `--mist` | `#EEF4F9` | podklad čísel po odpovědi, pozadí doutnáku | `--ink-soft` 6,5:1 |
| `--flame` | `#D9480F` | ikona plamene série (jen ikona) | na bílé 4,3:1 |
| štítek města | `rgba(18,50,77,.82)` | jména měst na obrázcích v souhrnu | bílá aspoň 7,5:1 |

- Lišta: skleněné ×, pauza a uprostřed pilulka „Paříž · Otázka 10 z 10“ s 10 dílky postupu (zelená, červená, aktuální žlutá).
- Na telefonu je pod lištou bílá karta otázky se štítkem úrovně a žlutým doutnákem času u spodní hrany, pod ní scéna se zaoblením 24 px a bílým okrajem. Na scéně jsou skleněné čipy série a sázky a tlačítko zvětšení. Pod scénou jsou plné modré volby 2 × 2, dole žolíky a skleněný čip času.
- Na počítači je jeviště: uprostřed sloupec široký jako scéna, v něm karta otázky (výška 120 px ve všech stavech) a pod ní scéna. Volby stojí po dvou vlevo a vpravo jako velké dlaždice s číslem nad názvem a sahají od horní hrany karty. Žolíky jsou pod levým sloupcem, čas pod pravým.
- Po odpovědi se karta otázky otočí na kartu výsledku (verdikt, série, věta). Na místo sázky se na scénu plácne nálepka „Nové stříbrné razítko!“ se žlutým rámem a konfetami. Ostatní volby zbělají, správná zezelená a „Další“ je žluté. Na počítači je pod levým sloupcem průběžné skóre „8 z 10 správně“.
- Souhrn: pozadí je rozostřená mozaika všech 10 scén. Na telefonu je nahoře karta s hvězdami a skóre, pod ní 10 kulatých obrázků měst a nálepky nových kusů. Na počítači tvoří 10 scén galerijní stěnu (5 × 2) vlevo a karta výsledku s akcemi stojí vpravo.

### C · Cesta po mapě

Hrací deska je malovaná mapa Evropy s trasou hry. Scéna je pohlednice, otázka letenka a odměna skutečná známka na pohlednici.

| Token | Hex | Role | Kontrast |
|---|---|---|---|
| `--sea` / `--sea-deep` / `--shallow` | `#CFE6F2` / `#A9CFE3` / `#E3F1F8` | moře, mělčina u pobřeží | – |
| `--land` / `--coast` | `#F6EAD0` / `#C9A66B` | pevnina, pobřeží | `--ink` na pevnině 11,1:1 |
| `--paper` / `--paper-2` | `#FFFDF8` / `#F4EEE1` | pohlednice, lístek; volby po odpovědi | `--ink-soft` na `--paper-2` 6,2:1 |
| `--navy` / `--navy-deep` | `#1F3F73` / `#132A4F` | obrys a hrana voleb, okénko s číslem, hlavní tlačítko, trasa | bílá na ní 10,4:1, na `--paper` 10,2:1 |
| `--mail-red` | `#C8423A` | letecký pruh lístku, aktuální úsek trasy, ikona plamene | ikona na `--paper` 4,8:1 |
| `--muted-num` | `#5E6E7E` | okénko čísla po odpovědi | bílá 5,2:1 |
| `#EAF1FA` | – | ústřižek „Odemčeno“ | `--ink` 11,6:1 |

- Mapa vyplňuje celé pozadí. Trasa hry je tečkovaná námořnická čára přes všech 10 měst, poslední úsek (Praha → Paříž) je červený. Odehraná města mají ✓ nebo ✗, aktuální modrý špendlík s letadlem. Mapa se vždy přizpůsobí tak, aby trasa vyšla do vyhrazeného místa: na telefonu pruh pod lištou s posledními čtyřmi městy, na počítači levý sloupec s celou trasou.
- Lišta: × a pauza jako papírová kolečka, uprostřed štítek „PAŘÍŽ · let 10 z 10“ s leteckým pruhem.
- Pohlednice: scéna s bílým okrajem 8/12 px a pootočeným druhým listem pod ní. V pravém horním rohu je čárkované okénko na známku „V sázce 1/2“, zvětšení je vlevo dole.
- Lístek: letecký pruh nahoře, úroveň, letadlo na čáře jako čas, otázka, volby s námořnickým okénkem čísla (2 × 2 na telefonu, sloupec na počítači), pod perforací žolíky a série.
- Po odpovědi se do okénka nalepí stříbrná známka „Paříž“, přes ni se otisknou vlnovky, špendlík Paříže se změní na ✓ a lístek vytiskne verdikt a větu místo otázky. Hlavní tlačítko je „Další let“.
- Souhrn: celá trasa na mapě s ✓ a ✗ a jmény měst. Lístek ukazuje skóre, hvězdy, ústřižek „Odemčeno: Expert“, nejlepší sérii, nové známky a nejbližší cíl. Na telefonu je mapa nahoře a lístek dole, na počítači mapa vlevo a lístek vpravo.

### Co varianty mění proti BRIEF a README (k potvrzení po výběru)

| Změna | A | B | C |
|---|---|---|---|
| Postup ukazuje ✓ a ✗ místo plných teček (BRIEF §9 „tečky hry“) | ano | ano | ano, na mapě |
| Volby rostou nad 44/64 px (README „Výška voleb“) | ano | ano | ano |
| Volby na počítači nejsou 2 × 2 | sloupec | 2 + 2 kolem scény | sloupec |
| Po odpovědi zmizí text otázky (BRIEF §10 ho u výsledku výslovně neuvádí) | ne | ano, karta se otočí | ano, lístek |
| Věta po odpovědi leží na spodní části scény (popisek pohlednice) | ano | ne | ne |
| Ovládání zasahuje do rohů scény (mimo středních 80 %; u konkrétních scén ověřit) | čas a série na rámu | čip sázky a série na obrazu | okénko známky |
| Jiný akcent než zlato `#E9B04F` | ne | žlutá `#FFC83D` | námořnická `#1F3F73` |
| Obraz na 1440 × 900 (README: roste s výškou) | 764 px | 622 px | 656 px |
| Popisek hlavního tlačítka | Další | Další | Další let |
