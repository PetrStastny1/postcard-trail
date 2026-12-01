# Schválený vizuální směr

Klíčová obrazovka je otázka zastávky a její výsledek. Schválil ji arbitr 26. 11. 2026 ve třetím kole (záznam v [LOG.md](../decisions/LOG.md)). Ostatní obrazovky se z ní odvozují.

- Prototyp: [prototype/question.html](prototype/question.html) a [prototype/question.css](prototype/question.css). Parametry `?state=question|result|result-correct|result-timeout|loading|error|fifty|untimed`, `&lang=cs`, `&focus=choice|next`.
- Screenshoty: [approved/](approved/). Název je `<stav>.<jazyk>.<velikost>[.focus-<prvek>][.dark].png`. Výsledky automatické kontroly jsou v [approved/checks.txt](approved/checks.txt).
- Kontrola rozvržení: [check-layout.mjs](check-layout.mjs), spustí se `node docs/design/check-layout.mjs <url> <výstupní složka>` proti běžícímu Vite. Implementace v `src/` musí projít stejnými kontrolami.

## Co je závazné

**Tokeny.** Jediným zdrojem barev, písma, mezer a pohybu je `src/styles/tokens.css`, paleta je ze zadání §9. Hra drží světlou paletu i při tmavém schématu systému (k potvrzení Petrem). V komponentách nesmí být barvy ani rozměry zapsané napřímo.

**Hierarchie písma.**
- Písmo `system-ui`.
- Otázka 18–24 px tučně.
- Volby, ovládání a věta o místě 16 px.
- Štítky (obtížnost, série) a popisek scény 14 px.
- Nadpisy obrazovek 24–40 px.

**Rám obrazovky.**
- Námořnický pruh přes celou šířku. Vlevo × (uloží hru a vrátí na úvod), uprostřed „Město · n/10“ (v denní výzvě n/5), vpravo pauza. U otázky s `hidesCityBeforeAnswer` (P01, PAR02) je v pruhu před výsledkem jen „n/10“; město se ukáže s výsledkem.
- Pod pruhem jsou tečky hry: jedna za každou otázku (10, v denní výzvě 5) na čáře, odehrané plné, aktuální jantarová a větší. Vedle nich je štítek úrovně aktuální otázky a počítadlo série, které je vidět jen od 2.
- Pod otázkou je řádek sázky: kus sbírky podle úrovně (pohlednice, stříbrné nebo zlaté razítko) se stavem x/2, „už máš“ nebo „Nová …!“ po výsledku, který kus přinesl. Nikdy nenese název města; u otázky na vlajku jen druh kusu bez stavu.
- Po „Další“ přelétne tečka po mapě Evropy z města do města za 400 ms (stejný výřez kolem všech měst pro každý let, mapa z `src/ui/europeMap.ts`). Let k otázce na vlajku končí otazníkem uprostřed výřezu bez názvu a polohy cíle. Při `prefers-reduced-motion` nebo nastavení „Bez animací“ se otázka změní okamžitě.
- Bezpečné oblasti displeje (`env(safe-area-inset-*)`) jsou ošetřené.

**Scéna.**
- Čtverec s rámečkem. Velikost závisí jen na viewportu, nikdy na stavu.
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
- Žolíky jsou vedlejší tlačítka s obrysem. Použitý žolík je čárkovaný a přeškrtnutý.

**Na šířku.**
- Scéna vlevo, velikost podle výšky.
- Vpravo panel, ve kterém otázka, sázka, volby a řádek akcí tvoří jednu skupinu svisle na střed. Panel se posouvá jen při dlouhém textu.
- Výsledek (K15): hned po odpovědi bez vstupu hráče je celá věta po odpovědi uvnitř viditelné plochy a nezakrývá ji přilepený řádek, stín ani horní pruh; vidět je i verdikt, „Další“, zvolená a správná volba. Na nízkém rámu na šířku (výška do 30rem: 568 × 320, 640 × 360, 844 × 390) proto výsledek ponechá jen zvolenou a správnou volbu (ostatní volby a místa po 50:50 zmizí) a panel posune na konec, otázka smí odjet nahoru. Vyšší obrazovky na šířku (tablet, 1440 × 900) ukazují ve výsledku všechny čtyři volby. Ověřuje `e2e/result-landscape.spec.ts` nad všemi 200 otázkami v EN i CS na 568 × 320, 640 × 360 a 844 × 390 po správné, chybné odpovědi, vypršení a po 50:50, i s fontem DejaVu Sans.

**Stavy.**
- Načítání: obraz se stavem, volby i žolíky zakázané a vizuálně neaktivní, čas ukazuje plný limit otázky.
- Chyba načtení: jen tečky hry, věta s číslem otázky, „Zkusit znovu“, ×, „Úvod“.
- Výsledek:
  - správně: zelený verdikt a série +1,
  - chybně: zvolená volba červeně, správná zeleně, série zmizí,
  - čas vypršel: zvýrazní se jen správná volba.
- Nečasovaný režim: bez času a bez +10 s.

**Ovládání.** Všechny cíle 44 × 44 px a víc, fokus má obrys v barvě textu s oddělovacím okrajem podkladu.

## Otevřené body

- Obraz v prototypu je zástupný. Finální ilustrace mají stejný formát 1:1 a stejné umístění.
