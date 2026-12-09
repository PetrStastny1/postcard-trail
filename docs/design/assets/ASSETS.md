# Obrázky pro variantu B

Výsledek: **varianta B nepotřebuje žádný nový obrázek.** Prompty proto nejsou. Všechno, co B kreslí navíc proti dnešní hře, je CSS, SVG nebo ikona Lucide a ve stylu bible to vypadá stejně dobře jako ilustrace.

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

## Zvažované a zamítnuté

- **Ilustrované známky a razítka měst** (20 měst × pohlednice, stříbrné a zlaté): ve hře mají 28–54 px, kde by kresba splynula. Souhrn už ukazuje výřez skutečné scény města. Přínos by nebyl výrazný a znamenal by 60 nových obrázků mimo styl scén. Pokud by je Petr chtěl, patří do návrhu sbírky, ne do této obrazovky.
- **Ilustrovaná nálepka a konfety**: CSS verze je ostrá na každé velikosti a animuje se bez dalšího stahování.
- **Samostatné pozadí hry**: B ho záměrně tvoří z aktuální scény, aby každé město dalo obrazovce jiné barvy.

Blok stylu pro případné budoucí obrázky je v [../STYLE.md](../STYLE.md) (§ Obrázky) a v BRIEF §9.
