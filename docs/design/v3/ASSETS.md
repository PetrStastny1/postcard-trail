# Obrázky a licence (v3)

## Co se použilo

chno stažené je CC0 (bez uvedení autora, i pro komerční hru). Balíky v repozitáři nejsou, jen výsledné obrázky v `img/`.

| Podklad | Kde je v obraze | Zdroj | Licence |
|---|---|---|---|
| Camera_01 | fotoaparát | polyhaven.com/a/Camera_01 | CC0 |
| binder_notebook | zápisník | polyhaven.com/a/binder_notebook | CC0 |
| tea_set_01 | šálek a talířek | polyhaven.com/a/tea_set_01 | CC0 |
| potted_plant_01 | listy u kraje a jejich stín | polyhaven.com/a/potted_plant_01 | CC0 |
| smoked_walnut_veneer, dark_wood | deska stolu, rám | polyhaven.com/a/… | CC0 |
| fabric_leather_02 | kůže (přebarvená), hřbety knih (E) | polyhaven.com/a/fabric_leather_02 | CC0 |
| Paper006 | papír | ambientcg.com/a/Paper006 | CC0 |
| lythwood_room | odrazy v kovu | polyhaven.com/a/lythwood_room | CC0 |
| Lantern_01 | lucerna (E) | polyhaven.com/a/Lantern_01 | CC0 |
| razítko, známky, obálky, siluety města, ciferník, motivy karet | viz `render/texgen.py` | vlastní kresba | vlastní |
| rám, desky, hodinky, pero, pečetidlo, pečeť, mince, visačky | viz `render/desk.py` | vlastní modely | vlastní |
| Alegreya | písmo hry | fontsource.org/fonts/alegreya | OFL 1.1 (`fonts/alegreya-OFL.txt`) |
| noční město za oknem, rosa na skle (E) | viz `render/texgen.py` (`night`, `glass`), smyšlené město | vlastní |
| pošta, zásuvky, váha, zvonek, razítka, balík, obálky (E) | viz `render/office.py` | vlastní modely | vlastní |
| Fraunces | písmo varianty E | fontsource.org/fonts/fraunces | OFL 1.1 (`fonts/fraunces-OFL.txt`) |
| Herr Von Muellerhoff | rukopis na obálkách (jen v obrázku) | fontsource.org/fonts/herr-von-muellerhoff | OFL 1.1 |
| Lucide | ikony | lucide.dev | ISC |

Siluety v tlačítkách jsou smyšlená města. Střídají se podle pořadí tlačítka (1–4), u všech otázek stejně, takže nic nenapovídají. Známky mají loďku, letadlo a růžici, razítko vlaštovku. Text na obálkách je vymyšlený a nic neznamená.

## Seznam obrázků pro hru (D)

Platí po výběru varianty. Rozměry jsou dvojnásobné proti zobrazení.

| Soubor | Rozměr | Alfa | Formát | Kde |
|---|---|---|---|---|
| `desk-wood.webp` | 2048 × 2048, dlaždice | ne | WebP | stůl na všech obrazovkách |
| `props-left.webp`, `props-right.webp` | 1500 × 400 | ano | WebP | spodní kraj, počítač |
| `props-phone.webp` | 1170 × 560 | ano | WebP | spodní kraj, telefon |
| `frame-brass.webp` | 1440 × 1440 | ano (otvor) | WebP, devítidílný | rám scény |
| `letter.webp` | 1300 × 420 | ano | WebP, devítidílný | otázka, výsledek |
| `plate-green-1..4.webp` | 1260 × 190 | ano | WebP, devítidílný | volby |
| `plate-gold.webp` | 1260 × 190 | ano | WebP, devítidílný | hlavní tlačítko |
| `strap.webp` | 2480 × 150 | ano | WebP, devítidílný | horní lišta |
| `watch.webp` | 480 × 480 | ano | WebP | čas |
| `tag.webp` | 380 × 160 | ano | WebP | žolíky, video za odměnu |
| `tray.webp` | 1520 × 420 | ano | WebP, devítidílný | obchod, odměny |
| `coin-plane/train/yacht/cable.webp` | 160 × 160 | ano | WebP | značky na trase |

Díly jde vyrobit stejným skriptem (každý předmět zvlášť, stejné světlo, průhledné pozadí). Kdyby se místo renderu malovaly, platí prompty níže.

### Blok stylu (vkládá se beze změny)

> Painted game UI art, photoreal materials with a painterly finish. Straight top-down view of a traveller's walnut writing desk at golden hour. One warm low sun from the upper left, long soft shadows to the lower right, dark walnut in shade, crisp white-gold glints on polished brass edges. Materials: dark walnut, bottle-green leather, cognac leather with cream stitching, polished brass, cream letter paper, burgundy sealing wax. Razor-sharp edges, deep blacks, rich contrast, no haze, no bloom. No text, no letters, no logos, no real buildings, no maps, no compass, no passport.

### Dávka 1

1. `props-phone.webp`: *[blok stylu]* Bottom strip of the desk only: vintage rangefinder camera cut by the left edge, airmail envelope with illegible handwriting, green fountain pen lying across it, porcelain tea cup cut by the bottom edge. Transparent background above the props. 1170 × 560 px.
2. `frame-brass.webp`: *[blok stylu]* Square picture frame, walnut outer moulding, gilded beaded inner edge, brass campaign corners with three screws each. Empty transparent opening. 1440 × 1440 px, transparent background.
3. `letter.webp`: *[blok stylu]* Cream letter sheet with slightly deckled edges on top of an airmail envelope, faint round postmark with a paper plane at the upper right, burgundy wax seal with a star at the lower right corner, the left two thirds empty. 1300 × 420 px, transparent background.
4. `plate-green-1.webp`: *[blok stylu]* Long padded bottle-green leather plate with a thin polished brass rim, empty ivory disc in a brass ring at the left, a barely visible tone-on-tone skyline of an imaginary town at the right. 1260 × 190 px, transparent background.
5. `plate-gold.webp`: *[blok stylu]* Long polished brass name plate with a bevelled double edge and one small screw at each end, clear light and dark reflection bands, empty. 1260 × 190 px, transparent background.
6. `watch.webp`: *[blok stylu]* Open brass pocket watch seen straight from above, cream dial with minute marks only, no hands, no numerals, crown and bow at the right. 480 × 480 px, transparent background.

## Seznam obrázků pro hru (E)

| Soubor | Rozměr | Alfa | Formát | Kde |
|---|---|---|---|---|
| `night-window.webp` | 2880 × 1800 | ne | WebP | noc za oknem na všech obrazovkách |
| `panel-burgundy.webp` | 1200 × 1600 | ne | WebP, devítidílný | prkna za volbami |
| `counter.webp` | 2880 × 220 | ano | WebP, dlaždice na šířku | pult dole |
| `lantern.webp` | 560 × 900 | ano | WebP | lucerna v popředí |
| `bell.webp`, `letters.webp` | 520 × 360, 760 × 300 | ano | WebP | rohy v popředí |
| `frame-copper.webp` | 1440 × 1440 | ano (otvor) | WebP, devítidílný | rám scény |
| `parcel.webp` | 1300 × 400 | ano | WebP, devítidílný | otázka, výsledek |
| `drawer-1..4.webp` | 1260 × 190 | ano | WebP, devítidílný | volby |
| `plate-copper.webp` | 1260 × 190 | ano | WebP, devítidílný | hlavní tlačítko |
| `stamp-button.webp` | 440 × 190 | ano | WebP | žolíky, video za odměnu |
| `scale.webp` | 520 × 280 | ano | WebP | čas |
| `rack.webp` | 2500 × 170 | ano | WebP, devítidílný | horní lišta |

### Blok stylu E (vkládá se beze změny)

> Painted game UI art, photoreal materials with a painterly finish. Straight front view of an old post office counter at night. Warm amber lantern light from below and upper left, cool ink-blue dusk behind a window with soft out-of-focus amber city lights and a violet horizon. Materials: dark oak, burgundy lacquered planks, petrol-blue painted drawers, dark aged copper with a golden gloss, kraft paper, cream letter paper, twine. Razor-sharp edges, deep blacks, rich contrast, glow only around the lantern. No text, no letters, no logos, no real buildings, no maps, no compass, no passport.

### Dávka 1 (E)

1. `night-window.webp`: *[blok stylu E]* Only the view through the window: ink-blue sky turning violet at the horizon, an imaginary town far out of focus, small soft amber lights with smooth edges, a faint reflection and a little dew on the glass. 2880 × 1800 px.
2. `lantern.webp`: *[blok stylu E]* One large burning brass hurricane lantern seen from the front, glowing amber glass with a bright flame, no carrying wire. 560 × 900 px, transparent background.
3. `frame-copper.webp`: *[blok stylu E]* Square picture frame of dark aged copper, evenly spaced small rivets, thin oak inner step. Empty transparent opening. 1440 × 1440 px, transparent background.
4. `parcel.webp`: *[blok stylu E]* Kraft paper parcel seen from the front, cream label with a thin burgundy line and a faint round postmark with a paper plane, twine with a bow at the right edge, label empty. 1300 × 400 px, transparent background.
5. `drawer-1.webp`: *[blok stylu E]* Wide petrol-blue painted drawer front with a thin copper inlay, empty ivory disc in a copper ring at the left, a barely visible tone-on-tone skyline of an imaginary town at the right, no knob. 1260 × 190 px, transparent background.
6. `bell.webp`: *[blok stylu E]* Polished aged copper counter bell on a dark wooden base, three-quarter reflections of amber light. 520 × 360 px, transparent background.
