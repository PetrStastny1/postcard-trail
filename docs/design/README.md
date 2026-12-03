# Schválený vizuální směr: Denní přístav

Petr 2. 12. 2026 vybral variantu B „Večerní přístav“ z [návrhu tří stylů](style-variants/) (`index.html?variant=b`) v denní verzi: celoplošný úvod se scénami přes celou obrazovku, rámování ilustrace jako v galerii, rozložení obrazovek a typografie z B, tmavé noční barvy nahrazené denními (světlá obloha, pískový kámen, mořská modř, zlato jako akcent), aby celek působil jako slunečné dopoledne v přístavu. Na počítači větší písmo, tlačítka a volby. Zadání je v PR #10.

Rozvržení klíčové obrazovky (otázka a její výsledek) schválil arbitr 26. 11. 2026 ve třetím kole (záznam v [LOG.md](../decisions/LOG.md)); jeho pravidla níže platí dál, mění se vzhled.

- Schválené snímky ze hry: [approved/](approved/), název `<obrazovka>.<jazyk>.<velikost>.jpg`. Úvod, otázka a výsledek v češtině na 375 × 812, 568 × 320 a 1440 × 900, v angličtině na 375 × 812. Úvod je zachycený na první ilustraci se zastavenou smyčkou.
- Předloha vzhledu: [style-variants/](style-variants/) (varianta B, [variants.css](style-variants/variants.css), [game.css](style-variants/game.css), snímky `screens/b-*`). Ve hře se z ní liší denní barvy, vložené písmo, tlačítka bez verzálek a drobnosti z kontroly variant (viz „Odchylky od varianty B“).
- Původní prototyp rozvržení: [prototype/question.html](prototype/question.html) (parametry `?state=question|result|result-correct|result-timeout|loading|error|fifty|untimed`, `&lang=cs`, `&focus=choice|next`) a kontrola rozvržení [check-layout.mjs](check-layout.mjs). Platí jen pro rozvržení, barvy a písmo prototypu jsou nahrazené; jeho snímky v původní paletě jsou v historii gitu (před PR #10).

## Co je závazné

**Tokeny.** Jediným zdrojem barev, písma, mezer a pohybu je `src/styles/tokens.css`. Hra drží jednu světlou paletu i při tmavém schématu systému. V komponentách nesmí být barvy ani rozměry zapsané napřímo.

**Barvy** (poměr kontrastu proti podkladu `#F7F2E8`, není-li uvedeno jinak).

| Token | Hodnota | Použití | Kontrast |
|---|---|---|---|
| `--color-paper` | `#F7F2E8` | pískový kámen, podklad všech obrazovek | – |
| `--color-paper-deep` | `#ECE2CF` | hlubší písek: poznámky, prázdná místa, popis zástupné scény | text 10,3:1 |
| `--color-surface` | `#FFFDF8` | plocha voleb, karet a vedlejších tlačítek | text 13,0:1 |
| `--color-sky` | `#E4EFF6` | světlá obloha: lišty a hlavičky oken, najetí myší | text 11,3:1 |
| `--color-ink` | `#12324D` | hluboká přístavní modř: text, obrys fokusu | 11,8:1 |
| `--color-ink-soft` | `#445A6E` | tlumený text, neaktivní volby | 6,4:1 |
| `--color-sea` | `#1F5F8A` | mořská modř: obrys ovládání, vybraný stav, série, čas | 6,2:1, bílá na ní 6,9:1 |
| `--color-accent` | `#E9B04F` | zlato: jediné plné tlačítko, aktuální tečka hry | tmavý text na něm 6,8:1 |
| `--color-gold-text` | `#7A5719` | zlatý text (štítek úrovně, hvězdy, čísla voleb) a zlacená hrana tlačítka | 5,9:1 |
| `--color-gold-line` | `#B98A3E` | dekorativní zlatá linka: lišty, rámy, oddělení řádku akcí; nikdy jediná hrana ovládání | 2,8:1 (jen ozdoba) |
| `--color-correct` | `#1D6B45` | správně, s bílou | bílá 6,5:1, na podkladu 5,8:1 |
| `--color-wrong` | `#A83A32` | chybně, s bílou | bílá 6,3:1, na podkladu 5,7:1 |
| `--color-postcard` / `--color-silver` / `--color-gold-deep` | `#9A5A2C` / `#6B7788` / `#B07A1C` | výplň získané pohlednice (okrová), stříbrného razítka (chladná modrošedá ocel) a zlatého razítka (sytě teplé zlato se zlacenou hranou `#7A5719`); nezískaný kus je prázdný a čárkovaný | výplň proti ploše `#FFFDF8` 5,3:1 / 4,5:1 / 3,7:1 |
| `--color-gold` | `#E9B04F` | kosočtverec hotové karty na mapě (s tmavým obrysem a číslem) a výplň zlaté tečky na mapě, aby se na 8 px nepletla s okrovou pohlednicí (2,8:1 mezi nimi) | číslo 6,8:1; zlatou tečku od prázdné odliší zlacená hrana `#7A5719` (6,5:1) |

**Písmo.**
- Logo, titulky lišt, nadpisy oken a oddílů, názvy úrovní a karet, skóre a čísla voleb: Source Serif 4 (patkové s nízkým kontrastem tahů, aby příčky a patky nemizely na telefonu), řez 600 (SemiBold), nikdy pod 600; písmo nese i řez 700. Nahradilo Bodoni Moda, jehož vlasové tahy byly na telefonu špatně čitelné (Petr 2. 12. 2026). Logo a titulky lišt verzálkami s prostrkáním (0,14 em a 0,08 em, do 400 px šířky 0,04 em). Písmo je vložené s hrou: `public/fonts/postcard-serif.woff2`, 34 928 B, proměnná váha 600–700 s optickou velikostí pevně 20 (textová, nejnižší kontrast), podmnožina latinka + latinka rozšířená A (všechny české znaky); zdroj [google/fonts ofl/sourceserif4](https://github.com/google/fonts/tree/main/ofl/sourceserif4) (`SourceSerif4[opsz,wght].ttf`, verze 4.004, z [adobe-fonts/source-serif](https://github.com/adobe-fonts/source-serif)), licence SIL OFL 1.1 v `public/fonts/OFL.txt`. Licence vyhrazuje název „Source“ pro neupravené písmo, proto má podmnožina jméno Postcard Serif (v CSS i v tabulce názvů písma); copyright a licence v písmu zůstávají. Podmnožina vznikla nástrojem fonttools (`varLib.instancer` wght=600:700 opsz=20, `pyftsubset` na stejné rozsahy znaků jako dřív, woff2) mimo projekt, bez nové závislosti. Žádné Google Fonts ani CDN za běhu. Řádkové metriky písma jsou v `@font-face` zkrácené na jeho skutečné glyfy (`ascent-override` 93 %, `descent-override` 27 %). `e2e/harbour-style.spec.ts` ověřuje, že se písmo načte s váhou 600–700 a vykreslí všechna česká písmena, a že každý text v tomto písmu na všech obrazovkách má řez aspoň 600.
- Všechno ostatní (otázka, volby, tlačítka, text): `system-ui`.
- Tlačítka nejsou verzálkami, aby se dlouhé popisky („Pokračovat · Expertní 10/10“) nikdy nelámaly; verzálky mají jen krátké „Úvod“ v liště a štítky úrovně a série, které se nezalamují (`e2e/harbour-style.spec.ts`).

**Velikosti.**

| | Telefon a nízký rám na šířku | Počítač (šířka ≥ 1024 px a výška ≥ 720 px: 1024 × 768, 1280 × 720, 1440 × 900) |
|---|---|---|
| Otázka | 18–24 px, polotučně | 26–32 px |
| Volby, ovládání, věta o místě | 16 px | 19 px |
| Štítky, sázka, popisek scény | 14 px | 16 px |
| Titulek lišty | 17 px (do 400 px šířky 15 px s menším prostrkáním; na 320 px smí dlouhý titulek na druhý řádek) | 20 px |
| Text oznámení nad obrazovkou | 14 px | 19 px |
| Okno nad obrazovkou | šířka do 640 px; pauza a potvrzení 448 px | šířka do 768 px, sloupec karty v detailu města 272 px; pauza a potvrzení 448 px, „Pokračovat“ 64 px |
| Nadpisy obrazovek, logo | 24–40 px, logo 36–56 px | stejně |
| Výška voleb | 44 px | 64 px |
| Tlačítka, žolíky, přepínače | 44 px | 56 px |
| Hlavní tlačítko | 56 px | 64 px, popisek stejně velký jako u ostatních tlačítek (hierarchii nese barva a výška) |
| Číslo volby, ikony | 26 px, 24 px | 32 px, 28 px |

**Galerijní rám.** Každá ilustrace (hra, výsledek, zvětšení, detail otázky, detail města a karty, karty sbírky, souhrn) má zlatou linku 1 px, světlý paspart `#FFFAF0` (6 px, na kartách sbírky 4 px, v souhrnu 3 px) s jemnou vnitřní zlatou linkou a měkký stín. Rohy rámu scény 12 px.

**Úvod.** Celou obrazovku zaplňují čtyři hotové denní ilustrace (CPH06 slunný přístav jako první, LIS08, LON10, ROM01) v plné kvalitě herních scén: `public/title/` má jejich bajtově shodné kopie z `public/scenes/` (CPH06 413 374 B, LIS08 331 684 B, LON10 353 750 B, ROM01 352 236 B), aby úvod nenačítal soubory scén ze `scenes/`. V počátečním payloadu je jen CPH06; každou další ilustraci úvod začne stahovat v polovině výdrže té předchozí, tedy až po zobrazení interaktivního úvodu (`src/ui/titleScene.ts`). Na ilustraci přejde až ve chvíli, kdy je načtená a dekódovaná, jinak zůstává ta dosavadní. Každá drží 6 s pod pomalou jízdou kamery (oddálení z 1,12 na 1,02) a 1,2 s se prolíná do další, pak se smyčka vrací k přístavu. Žádná vlastní kresba. Ovládání stojí na pískové desce (94 % krytí) s přechodem do obrazu: na výšku dole, na šířku vpravo, na nízkém rámu na šířku má logo vlastní malou desku vlevo dole. Při omezení pohybu jediná nehybná ilustrace CPH06 s vlastním popisem pro čtečku, ostatní se nenačtou. Počáteční payload úvodu je 504,4 kB gzip z limitu 700 kB (HTML, CSS, JS, písmo a CPH06; `e2e/performance.spec.ts` hlídá limit i to, že z ilustrací úvodu je v něm jen první).

**Pohyb** (tokeny v `tokens.css`). Nová obrazovka se 480 ms prolne z pískové plochy (vrstva barvy podkladu nad ní mizí, nic se nehýbe ani nemění velikost). Po přeletu mapou vyjde nová scéna 500 ms ze světla (průhlednost, jas, oddálení z 1,04). Při `prefers-reduced-motion` a v nastavení „Bez animací“ nic z toho neběží.

**Mapa.** Malovaná: světlé moře s přechodem, pískové pevniny s přechodem, zlaté pobřeží s pásem mělké vody. Hotová karta (pohlednice i obě razítka) je zlatý kosočtverec, ostatní města kruh; legenda ukazuje obojí. Přelet mezi otázkami má stejnou malbu.

**Rám obrazovky.**
- Lišta ve světlé obloze se zlatou linkou přes celou šířku. Vlevo × (uloží hru a vrátí na úvod), uprostřed „Město · n/10“ (v denní výzvě n/5), vpravo pauza. U otázky s `hidesCityBeforeAnswer` (P01, PAR02) je v pruhu před výsledkem jen „n/10“; město se ukáže s výsledkem.
- Pod lištou jsou tečky hry: jedna za každou otázku (10, v denní výzvě 5) na mořsky modré čáře, odehrané plné, aktuální zlatá a větší. Vedle nich je štítek úrovně aktuální otázky a počítadlo série, které je vidět jen od 2.
- Pod otázkou je řádek sázky: kus sbírky podle úrovně (pohlednice, stříbrné nebo zlaté razítko) se stavem x/2, „už máš“ nebo „Nová …!“ po výsledku, který kus přinesl. Nikdy nenese název města; u otázky na vlajku jen druh kusu bez stavu.
- Po „Další“ přelétne tečka po malované mapě Evropy z města do města za 400 ms (stejný výřez kolem všech měst pro každý let, mapa z `src/ui/europeMap.ts`). Let k otázce na vlajku končí otazníkem uprostřed výřezu bez názvu a polohy cíle. Při `prefers-reduced-motion` nebo nastavení „Bez animací“ se otázka změní okamžitě.
- Bezpečné oblasti displeje (`env(safe-area-inset-*)`) jsou ošetřené.

**Scéna.**
- Čtverec v galerijním rámu. Velikost závisí jen na viewportu, nikdy na stavu.
- Na 375 × 812 a větších má aspoň 304 px. Na nejmenších velikostech kolem 200 px (k potvrzení Petrem).
- Tlačítko zvětšení je v otázce a na šířku v pravém dolním rohu obrazu. Ve výsledku na výšku je ve výsledkovém pásu (vedlejší ikonové tlačítko s obrysem, v řadě s verdiktem nad „Další“) a roh obrazu je prázdný, protože po posunu na konec výsledku by roh mohl zajet pod horní pruh. Zvětšení musí být vidět v otázce i ve výsledku, vždy právě jedno.
- Pod zástupnou scénou je popis (`sceneAlt`).

**Volby.**
- Mřížka 2 × 2 s číslem klávesové zkratky.
- Název se nikdy nedělí uvnitř slova. Když se nevejde, mřížka se složí do jednoho sloupce (třída `is-stacked`, rozhoduje měření popisků).
- Po 50:50 zůstanou odebrané pozice jako prázdná čárkovaná místa, mřížka se nepřeskládá.

**Řádek akcí.**
- Čas a žolíky, po odpovědi místo nich verdikt slovem i symbolem, věta o místě a jediné plné tlačítko „Další“ (na výšku nad ním vedlejší tlačítko zvětšení).
- Řádek je přilepený ke spodní hraně. Když pod ním pokračuje obsah, má nad sebou stín (`has-more`) a první skrytá volba vykukuje.
- Po odpovědi se obsah posune tak, aby výsledek nic nepřekrýval.
- Žolíky jsou vedlejší tlačítka s mořsky modrým obrysem. Použitý žolík je čárkovaný a přeškrtnutý.

**Na šířku.**
- Scéna vlevo, velikost podle výšky.
- Vpravo panel, ve kterém otázka, sázka, volby a řádek akcí tvoří jednu skupinu svisle na střed. Panel se posouvá jen při dlouhém textu.
- Na počítači (šířka ≥ 1024 px a výška ≥ 720 px) roste scéna s výškou okna, dokud panelu zbývá aspoň 30rem (panel nejvýš 46rem). Stopa zůstává pod lištou (lícuje s ní nápověda u pauzy), scéna s panelem stojí uprostřed výšky pod ní a nejvýš 32 px od ní, boční okraj bloku roste z 16 px na 1024 px šířky na 32 px od 1280 px. Panel je vysoký jako scéna, takže skupina otázky i výsledku je svisle na středu obrázku. Ověřuje `e2e/play-layout.spec.ts` na 1440 × 900, 1920 × 1080 a 2560 × 1440.
- Výsledek (K15): hned po odpovědi bez vstupu hráče je celá věta po odpovědi uvnitř viditelné plochy a nezakrývá ji přilepený řádek, stín ani horní pruh; vidět je i verdikt, „Další“, zvolená a správná volba. Na nízkém rámu na šířku (výška do 30rem: 568 × 320, 640 × 360, 844 × 390) proto výsledek ponechá jen zvolenou a správnou volbu (ostatní volby a místa po 50:50 zmizí) a panel posune na konec, otázka smí odjet nahoru. Vyšší obrazovky na šířku (tablet, 1440 × 900) ukazují ve výsledku všechny čtyři volby. Ověřuje `e2e/result-landscape.spec.ts` nad všemi 200 otázkami v EN i CS na 568 × 320, 640 × 360 a 844 × 390 po správné, chybné odpovědi, vypršení a po 50:50, i s fontem DejaVu Sans.

**Stavy.**
- Načítání: obraz se stavem, volby i žolíky zakázané a vizuálně neaktivní, čas ukazuje plný limit otázky.
- Chyba načtení: jen tečky hry, věta s číslem otázky, „Zkusit znovu“, ×, „Úvod“.
- Výsledek:
  - správně: zelený verdikt a série +1,
  - chybně: zvolená volba červeně, správná zeleně, série zmizí,
  - čas vypršel: zvýrazní se jen správná volba.
- Nečasovaný režim: bez času a bez +10 s.

**Ovládání.** Všechny cíle 44 × 44 px a víc, fokus má obrys v barvě textu s oddělovacím okrajem podkladu. Tlačítka mají poloměr 22 px (na 44 px pilulka, vyšší tlačítka zaoblený obdélník, aby obrys fokusu zůstal u každé strany). Hrany ovládání a získaných kusů mají proti podkladu aspoň 3:1; tlačítko zvětšení nad obrazem má kolem mořsky modré hrany světlý prstenec, takže je vidět nad tmavou i světlou scénou.

## Odchylky od varianty B

Odchylky v tlačítkách, prolínání, poloměru a ikonách schválil arbitr 2. 12. 2026 v kontrole WP9.

- **Denní barvy místo nočních.** Tmavé plochy (lišty, plocha hry, zvětšení, přelet, karty) jsou světlé; to je Petrovo zadání.
- **Source Serif 4 vložené s hrou** místo systémových Didot/Bodoni z varianty B: písmo vypadá stejně na Windows a Androidu a jeho nízký kontrast tahů zůstane čitelný na telefonu.
- **Tlačítka bez verzálek.** Dlouhé popisky („Pokračovat · Expertní 10/10“, „Denní výzva“ ve dvou sloupcích na 320 px) se ve verzálkách nevejdou na jeden řádek; v B se „POKRAČOVAT · TĚŽKÁ 4/10“ na 568 × 320 lámalo. Verzálky mají jen logo, titulky lišt, krátké „Úvod“ a štítky úrovně a série.
- **Prolnutí obrazovek bez oddálení.** Zvětšení obsahu během přechodu by měnilo jeho rozměry a posouvání, takže by se během 480 ms rozjelo měření rozvržení, cílů 44 px i posouvání. Prolnutí je proto vrstva barvy podkladu, která mizí; jemné oddálení nesou ilustrace (kamera úvodu a příchod scény po přeletu).
- **Poloměr tlačítek 22 px** místo plné pilulky: u tlačítek vysokých 56–64 px by obrys fokusu na bocích pilulky odbíhal od hrany a nedosáhl 3:1. Na 44 px je tlačítko stále pilulka.
- **Bez ikon v tlačítkách úvodu.** Hra drží svou jednu sadu linkových ikon a nepřidává druhou.
- **Drobnosti z kontroly variant.** Úvod na 568 × 320 dává logo na vlastní desku vlevo, aby se ovládání i statistiky vešly celé; na 375 px souhrn drží boční okraj 16 px; malé nadpisy mají řez 600; stříbrné a zlaté razítko se liší odstínem i hranou a obě se od nezískaného liší aspoň 3:1.

## Otevřené body

- Tmavý režim systému se nepodporuje, hra drží světlou paletu.
