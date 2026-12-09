# Obrázky pro variantu B

Výsledek: **varianta B nepotřebuje žádný nový obrázek, ani po doplnění odměn (10. 12. 2026).** Prompty proto nejsou. Všechno, co B kreslí navíc proti dnešní hře, je CSS, SVG nebo ikona Lucide a ve stylu bible to vypadá stejně dobře jako ilustrace.

## Co B používá a odkud to je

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

## Zvažované a zamítnuté

- **Ilustrované vzhledy** (malované rámy, kreslené dopravní prostředky): stály by 7–10 obrázků v jiném měřítku než scény (24–64 px na herní obrazovce), nesedly by na všech 200 scén a vzhled by se mohl plést se známkami sbírky. CSS a Lucide vypadají jako zbytek ovládání a nemění velikost scény. Pokud Petr bude chtít bohatší obchod, další položky (např. sezónní) jdou vytvořit stejně, bez obrázků.
- **Ilustrované známky a razítka měst** (20 měst × pohlednice, stříbrné a zlaté): ve hře mají 28–54 px, kde by kresba splynula. Souhrn už ukazuje výřez skutečné scény města. Přínos by nebyl výrazný a znamenal by 60 nových obrázků mimo styl scén. Pokud by je Petr chtěl, patří do návrhu sbírky, ne do této obrazovky.
- **Ilustrovaná nálepka a konfety**: CSS verze je ostrá na každé velikosti a animuje se bez dalšího stahování.
- **Samostatné pozadí hry**: B ho záměrně tvoří z aktuální scény, aby každé město dalo obrazovce jiné barvy.

Blok stylu pro případné budoucí obrázky je v [../STYLE.md](../STYLE.md) (§ Obrázky) a v BRIEF §9.
