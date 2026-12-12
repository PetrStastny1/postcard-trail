# Průzkum žánru: vědomostní a obrázkové kvízy

Fáze Design, 9. 12. 2026. Řešená výtka Petra: „působí jako webový formulář, ne hra“ (současný vzhled v [approved/](approved/)).

Zdroj: hry z portálů ověřené v [průzkumu ke hře](../game/RESEARCH.md) z 26. 11. 2026 (WorldGuessr, Flags, Geography Quiz) a známá podoba dnes hraných mobilních her. Popisy jsou z designérovy znalosti těchto her. Při tomto průzkumu je nikdo znovu nehrál ani nefotil. Bereme z nich principy, ne podobu: barvy, postavy, rozložení ani ikony se nekopírují.

| Hra | Rozvržení, zpětná vazba, animace | Co z toho plyne pro nás |
|---|---|---|
| **Trivia Crack** (mobil) | Otázka nahoře, pod ní čtyři plné barevné odpovědi přes celou šířku. Odpočet je pruh, po odpovědi se správná rozsvítí zeleně a postava zareaguje. | Odpovědi jsou velká plná tlačítka, ne obrysová pole. |
| **QuizzLand** (mobil) | Obrázková otázka a čtyři velké odpovědi. Po odpovědi vyjede karta „víš, že…“ s obrázkem, úrovně leží na cestě přes mapu. | Věta o místě je odměna. Patří do karty u obrázku, ne do řádku textu. |
| **Kahoot!** (web, mobil) | Odpovědi vyplní celou spodní půlku obrazovky, odpočítávání je velké číslo. Série odpovědí má plamen, po kole se ukazuje pořadí. | Odpovědi zaberou všechno volné místo. Série je vidět jako plamen s číslem. |
| **GeoGuessr** (web) | Obraz zabírá celou obrazovku a ovládání nad ním je jen malé. Výsledek kola je mapa s čarou k cíli a body, které se načítají. | Scéna je hrací plocha. Souhrn může ukázat cestu na mapě. |
| **WorldGuessr** (CrazyGames) | Ulice přes celou plochu a malá mapa v rohu. Souhrn kola tvoří čáry na mapě a vzdálenost. | Na portálu funguje celoplošný obraz s malým ovládáním nad ním. |
| **Flags** (Poki) | Vlajka uprostřed, pod ní tři velká tlačítka. Odpověď má okamžitou barevnou odezvu, nahoře je série a čas. | Odezva do 100 ms a nahoře jen to, o co se hraje. |
| **Geography Quiz: Flags and Capitals** (CrazyGames) | Úrovně na mapě postupu, žolík 50:50 jako ikona, za úroveň hvězdy. | Hvězdy a odemčení se mají slavit, ne vypsat. |
| **Duolingo** (mobil, příbuzná) | Tlačítka s tmavší spodní hranou, která se při stisku zamáčknou. Po odpovědi vyjede zelený nebo červený pás s „Pokračovat“. Konec lekce slaví čísla, která se načítají. | Hmotná tlačítka s hranou. Výsledek odpovědi vyplní celý spodní pás barvou a hlavní akcí. |
| **Travle** (web, příbuzná) | Denní hádanka cesty mezi zeměmi na mapě. Výsledkem je trasa s barevnými zastávkami. | Postup hry je cesta. Souhrn deseti měst ukáže trasu, ne seznam. |
| **Words of Wonders** (mobil, příbuzná) | Za každou úrovní je památka, úrovně tvoří cestu po světě a hráč sbírá místa. | Cestovní téma nese postup a sbírku, ne jen pozadí. |

## Proč současný vzhled působí jako formulář

Rozbor snímků v [approved/](approved/):
- Volby jsou tenké obrysové obdélníky o výšce 44 px na pískové ploše. Vypadají jako vstupní pole.
- Na počítači je nad panelem a pod ním velká prázdná plocha. Obsah stojí ve sloupci jako formulář na webové stránce.
- Lišta nahoře má titulek a dvě ikony jako aplikace. Postup ukazuje deset prázdných teček bez výsledků.
- Čas je tenký pruh, žolíky jsou obrysová tlačítka a sázka je řádek drobného textu.
- Po odpovědi se změní jedna barva a přibude odstavec. Nic se neotiskne, nevyskočí ani nepřibude.
- Starší návrh souhrnu má tabulku řádků (úroveň, série) a seznam měst s ikonami ✓/✗ ([mockup-mix/screens/summary.*](mockup-mix/screens/)).

## Závěry pro Postcard Trail

1. **Scéna je hrací plocha, ne obrázek nad formulářem** (výtka). Zabírá největší plochu, ovládání se k ní přikládá: čas, série a sázka stojí na ní nebo na jejím rámu.
2. **Odpovědi jsou herní kameny** (výtka). Velká plná tlačítka s hranou, která se při stisku zamáčknou. Vyplní všechno místo, které po scéně zbyde. Tenké obrysy a pevná výška 44 px odpadají.
3. **Odpověď je událost** (výtka). Razítko nebo nálepka se otiskne do scény, správná volba se celá vybarví a vyhraný kus se objeví tam, kde byla sázka. Má zvuk a do 100 ms viditelnou odezvu.
4. **Postup je cesta** (výtka). Deset zastávek s ✓ a ✗ místo prázdných teček, aktuální město s letadlem. Hráč průběžně vidí, jak si vede.
5. **Souhrn je oslava, ne tabulka** (výtka). Hvězdy naskakují postupně a skóre je velké. Deset měst jsou obrázky, nové kusy sbírky skutečné předměty (známky, nálepky) a odemčení má vlastní pás. Hlavní akce je jedna.
6. **Žádná prázdná plocha** (výtka). Na počítači se obrazovka skládá do výšky okna a panely i odpovědi rostou. Okolí je hrací plocha (rám, mapa, rozostřená scéna), ne holý podklad.
7. **Čísla a stav mají charakter.** Skóre, čas a čísla voleb píše přibalené Postcard Serif řezem 700, ikony jsou z jedné sady (Lucide) a drobného textu je méně.
8. **Přebíráme princip, ne podobu.** Žádná čtyřbarevná pole ve stylu Kahoot ani postavy. Herní pocit nesou hmota tlačítek, odměny a cesta, která k tématu pohlednic patří.
