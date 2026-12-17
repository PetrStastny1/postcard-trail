# Obrázky herní obrazovky

## Prémiová herní obrazovka (14. 12. 2026)

Petr schválil vzhled herní obrazovky podle [approved-premium/reference.jpg](../approved-premium/reference.jpg). Původní dočasné prvky byly vyřezané přímo z této předlohy (941 × 1672, dohromady 135 kB) a měly nízké rozlišení.

**Stav 17. 12. 2026: vygenerováno.** Všechny soubory z tabulky jsou nahrazené novou sadou ve vyšší kvalitě (WebP, průhledné kromě `paper.webp` a `table-background.webp`, dohromady asi 1,6 MB). Ikony tlačítek jsou oříznuté na obrys siluety. Úpravy v CSS: 9-slice stuhy `60 175 30 175` (konce se svitky drží poměr podle `--ribbon-end`), 9-slice štítku série `0 160` (ozdobné konce podle `--series-height`), poměr známky 500 / 420. Nové `route-strip.webp` a `table-background.webp` se načítají až po prvním vykreslení, když je prohlížeč volný (`src/app/premiumArt.ts`), a teprve po dekódování obou je `<html data-premium-art="ready">` přepne místo kreslených náhrad (dlaždice papíru se zubatým okrajem, hnědý přechod s léty); při úsporném připojení (Save-Data) zůstávají náhrady. Stůl leží pod titulní obrazovkou, pod spodní částí hry a pod okny (souhrn má dál vlastní mozaiku), pruh mapy pod trasou drží svůj poměr (`cover` od horního okraje). Pod minimem z tabulky zůstávají `logo`, `passport`, `ribbon`, `route-strip` a `table-background`; při dalším generování je vhodné je dodat ve větším rozměru.

**Zmenšené kopie (17. 12. 2026).** Kvůli limitu startovního payloadu úvodu (700 kB, brief §14) mají ikony, které se kreslí nejvýš 44 px (dlaždice úvodu, nadpisy obrazovek a oken), a logo úvodu a načítací obrazovky zmenšené kopie v `public/premium/small/`: `wax-seal`, `gift`, `compass`, `passport`, `stamp-icon`, `chest` 96 px na delší straně (WebP q90, alfa bezztrátově), `logo` 240 px na výšku (q85). Vznikly z plných souborů zmenšením (Lanczos); po novém generování je potřeba je vyrobit znovu. `table-background` a `route-strip` se stahují až 3 s po načtení stránky (`src/app/premiumArt.ts`).

Prompty níže zůstávají pro případné další generování; nové soubory stačí uložit pod stejným názvem (rozměry v tabulce jsou minimum pro ostrý obraz na telefonu s DPR 3 a na počítači).

Společný blok stylu, který patří na konec každého promptu:

> Style: premium casual mobile game UI asset, painterly realism with crisp edges, warm golden-hour light from the upper left, rich saturated colours, aged gold and brass details, matching a travel-postcard adventure game. Isolated object on a fully transparent background, no cast shadow on the ground, no text, no letters, no numbers, no watermark, no frame around the image. Square-ish composition with a 4 % empty margin.

### Seznam

| Soubor | Co to je | Min. rozměr | Dnes (17. 12. 2026) | Prompt (anglicky) |
|---|---|---|---|---|
| `logo.webp` | logo „Postcard Trail“ s glóbem a letadlem | 1600 × 580 | vygenerováno, 1100 × 404 | Game logo lettering "Postcard Trail" on two lines, "Postcard" above, "Trail" below and slightly to the right, elegant bold italic serif letters in cream ivory with a gold bevel and a thin dark navy outline, behind the letters the upper half of a dark navy globe with gold continents and a thin gold orbit ring, a small gold airplane flying from left to right under the word "Trail" trailing a curved gold line, faint airmail postmark waves on the right. The text must read exactly "Postcard Trail". (Text is the one exception to the no-text rule.) |
| `passport.webp` | kožený pas (dekorace vlevo od odpovědí) | 520 × 1040 | vygenerováno, 520 × 885 | A worn dark-brown leather passport standing slightly turned, embossed gold globe with meridians framed by a laurel wreath on the cover, stitched edges, a few scuffs, no title text on the cover. |
| `compass.webp` | mosazný kompas (dekorace vpravo) | 560 × 720 | vygenerováno, 560 × 723 | An antique brass pocket compass seen from above at a slight angle, open lid hinge ring on top, cream dial with an engraved compass rose and degree ticks, red and dark steel needle pointing north-east, polished brass rim with warm highlights. Dial without letters. |
| `chest.webp` | truhla na konci trasy (odměna za dokončení) | 520 × 480 | vygenerováno, 520 × 468 | A small closed wooden treasure chest with dark polished wood planks, gold metal bands, corner caps and a gold lock plate, a soft golden glow escaping from the lid seam. |
| `gift.webp` | dárek 7. dne denní série | 400 × 380 | vygenerováno, 400 × 425 | A deep red gift box with a thick gold satin ribbon and a big bow on top, slightly turned, embossed paper texture. |
| `wax-seal.webp` | razítko s pečetí (levý konec štítku série) | 280 × 400 | vygenerováno, 280 × 436 | A wooden-handled brass desk stamp standing behind a round gold wax seal with an embossed laurel wreath and a small airplane in the middle. |
| `plane-stamp.webp` | poštovní známka s letadlem v rohu pohlednice | 500 × 430 | vygenerováno, 500 × 420 | A single vintage airmail postage stamp with perforated white edges, slightly tilted, cream paper with a faint map pattern, a plum-purple airplane silhouette in the centre, no value, no country name. |
| `stamp-icon.webp` | ikona počtu razítek v HUD | 240 × 220 | vygenerováno, 240 × 241 | A small square postage stamp icon with perforated cream edges and a red border, a dark-red airplane silhouette in the middle, readable at 32 px. |
| `laurel-full.webp` | den série vyzvednutý | 180 × 180 | vygenerováno, 180 × 185 | A round gold medal coin with an embossed laurel wreath, polished and bright, readable at 24 px. |
| `laurel-empty.webp` | den série nevyzvednutý | 180 × 180 | vygenerováno, 180 × 185 | The same round medal as an empty engraved outline on pale parchment, faded gold laurel wreath, flat and quiet. |
| `ribbon.webp` | papírová stuha otázky (9-slice) | 2000 × 300 | vygenerováno, 1600 × 368 | A long horizontal parchment scroll banner, curled rolled ends on the left and right, flat even middle part without stains so it can be stretched, aged cream paper with soft darker edges. Leave the middle completely empty. |
| `plaque.webp` | papírový štítek denní série (9-slice) | 1400 × 200 | vygenerováno, 1400 × 306 | A long horizontal parchment label plaque with an ornate engraved border and rounded ornamental ends, flat empty middle that can be stretched, aged cream paper. |
| `paper.webp` | textura papíru pásu trasy (dlaždice) | 1024 × 512 | vygenerováno, 1024 × 512 | Seamless tileable texture of aged cream parchment with faint old map lines and subtle fibres, even lighting, no vignette, tiles without visible seams in both directions. |
| `route-strip.webp` (nový) | roztržený pruh staré mapy pod trasou | 2400 × 640 | vygenerováno, 1800 × 479, načítá se po prvním vykreslení | A wide horizontal strip of torn old map paper lying flat, torn irregular top and bottom edges, faint coastlines and dashed routes printed in sepia, empty middle area for game UI, warm parchment colour. |
| `table-background.webp` (nový, volitelný) | dřevěný stůl pod spodní polovinou obrazovky | 1600 × 2400 | vygenerováno, 1024 × 1536, načítá se po prvním vykreslení | Top-down view of a dark walnut wooden table with visible grain, soft warm light from above, the upper third fades into a blurred blue mountain sky with out-of-focus green leaves in the corners, empty centre. No objects. |

### Co se negeneruje

- Avatar: kulatý rámeček se zlatým lemem a tužkou je CSS/SVG, postava je provizorní SVG. Sadu stylizovaných avatarů s reakcemi (`correct`, `wrong`, `lastSeconds`, `reward`, `idle`) navrhuje designér; kód pro ně má místo v `src/game/render/avatar.ts`.
- Smaltová tlačítka, HUD pilulky, voskové pečetě žolíků, mosazný ciferník času, trasa s kroužky a špendlík u otázky jsou CSS/SVG; barvy jsou v `src/styles/tokens.css` (§ Premium game screen).
- Scény otázek zůstávají `public/scenes/<stopId>.webp`.

## Varianta B (do 13. 12. 2026)

Výsledek: **varianta B nepotřebuje žádný nový obrázek, ani po doplnění odměn (10. 12. 2026).** Prompty proto nejsou. Všechno, co B kreslí navíc proti dnešní hře, je CSS, SVG nebo ikona Lucide a ve stylu bible to vypadá stejně dobře jako ilustrace.

### Co B používá a odkud to je

| Prvek | Zdroj | Proč ne nový obrázek |
|---|---|---|
| Scéna otázky | `public/scenes/<stopId>.webp`, 200 souborů, 1024 × 1024, bez alfy | existuje |
| Rozostřené pozadí hry | aktuální scéna s `blur(34px) saturate(1.35)` a závojem | stejný soubor, filtr; stavba ho předpočítá jednou za otázku (STYLE § Materiály) |
| Mozaika za souhrnem | 10 scén hry 5 × 2 s `blur(30px)` | stejné soubory |
| Galerijní stěna a kulaté obrázky měst v souhrnu | scény hry s `object-fit: cover` | stejné soubory |
| Známka (čip sázky, nálepka) | CSS maska s perforací, výplň barvou kusu, ikona Lucide `award` | barva kusu nese význam, ilustrace by v 28–52 px nebyla čitelná |
| Známka nového kusu v souhrnu | perforovaná maska nad výřezem scény `postcardQuestionId` | každé město má vlastní obraz bez nového souboru |
| Nálepka „Nové stříbrné razítko!“ a konfety | CSS (bílá karta, žlutý rám 3 px, dvě vrstvy teček s maskou) | vektor, ostrý na každém DPR |
| Trasa s kroužky ✓ a ✗ | CSS kroužky, ikony Lucide `check`, `x`, `plane` | vektor |
| Hvězdy | Lucide `star` s výplní `--accent` a obrysem `--accent-ledge` | vektor |
| Ikony ovládání | Lucide `x`, `pause`, `maximize-2`, `timer`, `flame`, `arrow-right`, `lock-open`, `rotate-ccw`, `clapperboard` | jedna sada, přibalená jako inline SVG |
| Skeleton načítání | CSS přechod `#DCE6EE` / `--mist` | – |
| Písmo čísel | `public/fonts/postcard-serif.woff2` (OFL) | existuje |
| Mince | vlastní inline SVG (kruh `--accent`, obrys a vnitřní kruh `--accent-ledge`, svislá čárka) | herní předmět jako hvězda; vektor je ostrý v 16–36 px a barvu bere z tokenů |
| Vzhledy „Značka na trase“ (Letadlo, Vlak, Jachta, Lanovka) | Lucide `plane`, `train-front`, `sailboat`, `cable-car` v žlutém kroužku aktuální zastávky | značka má na trase 24–36 px; kresba by v tom měřítku splynula a vypadla by ze sady ikon |
| Vzhledy „Rám scény“ (Bílý okraj, Mosazná lišta, Letecká pošta) | CSS prstence (`box-shadow`, vzor `--airmail` přes `::before`) kolem existující scény | rám musí sedět na každou z 200 scén a každou velikost bez nového souboru |
| Vzhledy „Motiv karty“ (Bílá, Letenka, Poledníky) | CSS pruh `--airmail` a SVG síť poledníků (data URI, `--ink` 10 %) | motiv leží pod textem otázky; vzor drží kontrast, ilustrace by ho ohrozila |
| Náhled v obchodě | výřez scény `PAR05` s rámem, trasa a malá karta | stejné soubory a CSS |
| Den 7 denní odměny, zámek, šipka | Lucide `gift`, `lock`, `chevron-right` | jedna sada ikon |

### Zvažované a zamítnuté

- **Ilustrované vzhledy** (malované rámy, kreslené dopravní prostředky): stály by 7–10 obrázků v jiném měřítku než scény (24–64 px na herní obrazovce), nesedly by na všech 200 scén a vzhled by se mohl plést se známkami sbírky. CSS a Lucide vypadají jako zbytek ovládání a nemění velikost scény. Pokud Petr bude chtít bohatší obchod, další položky (např. sezónní) jdou vytvořit stejně, bez obrázků.
- **Ilustrované známky a razítka měst** (20 měst × pohlednice, stříbrné a zlaté): ve hře mají 28–54 px, kde by kresba splynula. Souhrn už ukazuje výřez skutečné scény města. Přínos by nebyl výrazný a znamenal by 60 nových obrázků mimo styl scén. Pokud by je Petr chtěl, patří do návrhu sbírky, ne do této obrazovky.
- **Ilustrovaná nálepka a konfety**: CSS verze je ostrá na každé velikosti a animuje se bez dalšího stahování.
- **Samostatné pozadí hry**: B ho záměrně tvoří z aktuální scény, aby každé město dalo obrazovce jiné barvy.

Blok stylu pro případné budoucí obrázky je v [../STYLE.md](../STYLE.md) (§ Obrázky) a v BRIEF §9.
