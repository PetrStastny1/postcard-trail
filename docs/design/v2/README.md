# Verze 2: tři varianty vzhledu

> **Zamítnuto.** Varianty A, B a C Petr 11. 12. 2026 zamítl (panely položené na obrázku, ploché materiály). Nové varianty jsou v [`../v3/`](../v3/README.md).

Zadání Petra z 11. 12. 2026: ať hra působí jako od herního studia, ne jako web. Současné vydání se nemění. Rozvržení, pravidla a texty vychází z dnešní hry (`../approved/`).

**Doporučení: A · Noční navigátor.** Má nejsilnější vlastní svět, scéna v rámu vypadá jako obraz a kompas je zároveň časomíra i znak hry. Tmavé desky nechají vyniknout barvám všech 200 ilustrací a Petr si zlatý cestovatelský styl sám přál. B je druhá volba, pokud má být hra střízlivější a nejlehčí na stažení. C je nejosobitější, ale nejhustší a nejnáročnější na stavbu.

Snímky: `<a|b|c>-<game|result|shop>.cs.<390x844|1440x900>.png`. Prototyp: `index.html?v=a&s=game` (přes lokální server z kořene repozitáře, scény bere z `public/scenes/`). `&long=2` ukáže nejdelší otázku (120 znaků) a nejdelší volbu ve hře. Do hry se kód nepřebírá, jen vzhled.

## Porovnání

| | A · Noční navigátor | B · Odletová hala | C · Denní expres |
|---|---|---|---|
| Směr | Kapitánský stůl s mapou nad nočním velkoměstem. Luxusní a klidné, zlato jen na lištách, číslech a kompasu. | Terminál za soumraku. Otázka, čas a volby jsou jedna odletová tabule, souhrn je tabule deseti měst, obchod prosklená vitrína. | Salonní vůz. Scéna je okno vlaku, volby smaltované cedule, na počítači visí vlevo linka s deseti městy. |
| Písmo | Marcellus (nadpisy, čísla), Inter (volby, texty) | Barlow Condensed (nadpisy, čísla), Barlow (volby, texty) | Oswald (nadpisy, čísla), Inter (volby, texty) |
| Paleta | námořnická `#0a2a6a`, volby `#1f55b4`, zlato `#dcab52`, slonovina `#f8efdc` | antracit `#1a1d25`, jantar `#ffb81c`, hliník `#c9ced8`, bílá `#f5f7fb` | smalt `#123f94`, krém `#f7e9c8`, zelená `#0e3d31`, mahagon `#5f2c12`, mosaz `#cf9f4e` |
| Materiál | lak a zkosená zlatá lišta, sklo kompasu | eloxovaný hliník, matný černý plast, podsvícení | pálený smalt, leštěné dřevo, mosaz |
| Hlavní pohyb | Střelka kompasu odměřuje čas a po odpovědi se zhoupne ke správné volbě. | Překlopení číslic, řádků a skóre. | Krajina proletí oknem a vlak zastaví v dalším městě. |
| Scéna telefon / počítač (dnes 344 / 776 px) | 344 / 710 px | 354 / 734 px | 348 / 708 px |
| Obrázky v prototypu | 0,5 MB | 0,3 MB | 0,5 MB |
| Riziko | Pozadí je náhradní: ilustrace B06 (Budapešť), ve hře musí být smyšlené město. Na telefonu je číslo v kompasu 27 px. | Tmavé desky na tmavém panelu mají nejblíž k aplikaci. Překlápění českých textů se musí dělat po celém řádku, ne po písmenech. | Nejvíc materiálů najednou, na telefonu nejhustší. Krajina je náhradní výřez REY10 a BRA02. |

Společné: největší scéna z obrazovky, cíle dotyku aspoň 44 px, volby aspoň 16 px, video není zelené ani hlavní akce. Nejdelší volby přejdou na telefonu do jednoho sloupce a scéna se zmenší na 312 px (−9 %). Ikony Lucide (ISC), písma OFL (`fonts/OFL.txt`).

## Jak to je nakreslené

Rámy, desky, kompas, hodiny, mince, hvězdy a pozadí jsou vymodelované ve three.js a vypálené do `img/*.webp`. Three.js se do hry nedostane. Desky jsou devítidílné rámy (`border-image`), takže se roztáhnou na jakýkoli text a výkon nestojí nic navíc. Rozmazání v reálném čase není nikde. Stíny `drop-shadow` se při stavbě vypálí do obrázků (slabé Chromebooky).

## Co pro stavbu vygenerovat

Desky, rámy, kompas, hodiny, mince a hvězdy zůstanou z vypáleného 3D. Generovat stojí za to jen prostředí. Každý prompt = blok stylu + popis + `EXCLUDE`. Všechna pozadí jsou bez průhlednosti, WebP do 200 kB, telefon 1080 × 2340 a počítač 2560 × 1600.

`EXCLUDE` pro všechny: `text, letters, numbers, logos, flags, people in focus, real landmarks, UI, frames, borders, watermark`

**Blok stylu (všechny varianty, aby pozadí sedělo ke scénám):** `Hand-painted travel illustration with clean ink contours, rich saturated colour, crisp architectural detail, soft volumetric light, adult and elegant mood, no cartoon characters. Game background: calm, low detail in the centre where panels will sit, detail and light towards the edges.`

| Varianta | Soubor | Popis do promptu |
|---|---|---|
| A | `a-city-desktop`, `a-city-mobile` | `Night view over an invented European riverside city from a high study window: lit boulevards, slate roofs, distant hills with tiny lights, deep navy sky with warm golden haze on the horizon. Along the bottom 16 % a dark polished desk edge with a thin brass rail and an old nautical chart lit by a warm lamp from the upper left.` |
| A | `a-chart` (2048 × 1280) | `Aged nautical chart of Europe seen straight from above, warm parchment, fine sepia coastlines, rhumb lines and a compass rose, no place names.` |
| B | `b-hall-desktop`, `b-hall-mobile` | `Grand modern airport terminal at dusk seen from inside: tall glass curtain wall with slim dark mullions, white tree-shaped columns, glossy stone floor reflecting an orange and violet sunset, an unbranded airliner softly out of focus on the apron, warm bokeh runway lights. Empty hall, low horizon at 85 % of the height.` |
| C | `c-coach-desktop`, `c-coach-mobile` | `Interior wall of a restored 1930s saloon railway coach seen straight on: polished mahogany panelling, brass handrail and beading, one large rounded window opening filled with flat magenta #FF00FF, warm daylight from the upper left.` Purpurové okno se po vygenerování vyřízne do průhlednosti. |
| C | `c-landscape` (4096 × 1080, na sebe navazující okraje) | `Seamless panoramic European countryside seen from a train on a sunny morning: distant snow-capped mountains, a lake, meadows and hedges, horizon at 45 % of the height, left and right edges match.` |

Kontrola po vygenerování: rozměr, žádné písmo ani skutečná památka, klidný střed, světlo zleva shora, vedle scény `PAR05` nesmí pozadí přitahovat víc pozornosti než scéna.
