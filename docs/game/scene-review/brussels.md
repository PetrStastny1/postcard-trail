# Brusel: porovnání finálních ilustrací s texty

Zdroj obrázků: `postcard-trail-obrazky/hotove/BRU01.png` až `BRU10.png` (1254 × 1254). Porovnáno s poli Scéna a Popis scény v `docs/game/cities/brussels.md` k 29. 11. 2026. Otázky a volby se nemění.

| ID | Co obrázek ukazuje | Verdikt | Proč a co se změnilo |
| --- | --- | --- | --- |
| BRU01 | Pohled zespodu dlážděnou cestou kamenným obloukem mezi cihlovou a kamennou zdí; v oblouku celá sestava lesklých koulí s trubkami, u paty nízký prosklený pavilon, živé ploty. Oblouk navíc proti poli Scéna, písmo není vidět. | přepsáno | Záběr sedí, ale pole Scéna jmenovalo „Esplanade de l’Atomium“, tedy správnou odpověď. Scéna přepsána bez názvu a doplněna o průhled obloukem. Věta Po odpovědi CS/EN „stojíš pod kovovou konstrukcí / you are beneath the steel spheres“ neseděla s pohledem zdálky skrz oblouk; přepsána na „vidíš kovovou konstrukci Atomia / you can see the steel spheres of the Atomium“. Popis scény, Místo a fotopodklad beze změny (popis dál odpovídá obrázku). |
| BRU02 | Z kavárenské terasy pod červenou markýzou (stolek s šálkem v popředí) pohled přes náměstí na gotickou budovu s vysokou štíhlou věží mezi dvěma křídly, levé delší. | přepsáno | Záběr sedí, ale pole Scéna obsahovalo „radnice“ (správná odpověď Bruselská radnice). Scéna přepsána bez názvu, doplněna terasa a stolek. Popis scény beze změny. |
| BRU03 | Večerní řada cechovních domů se zlacenými ornamenty a sochami na štítech, mokrá dlažba s odrazy. | sedí | Beze změny (pohlednice). |
| BRU04 | Čelní pohled na schodiště se dvěma ležícími kamennými lvy, korintské sloupy, trojúhelníkový štít s reliéfem, kupole za ním. Kupole navíc, názvy nejsou vidět. | sedí | Beze změny. |
| BRU05 | Dlouhý průhled pasáží pod půlkruhovou prosklenou klenbou, po obou stranách stejně členěné fasády s výlohami, chodci. | sedí | Beze změny. |
| BRU06 | Noční boční pohled z dlážděné ulice na gotický kostel s vysokými lomenými okny, fiálami a opěrnými oblouky, štíhlá věžička na střeše. | přepsáno (únik odpovědi) | Záběr sedí, ale pole Scéna a Popis scény CS/EN končily „nad menším náměstím / above a smaller square“, což je překlad jména Petit Sablon, správné volby BRU07, a obrázek navíc náměstí neukazuje. Nahrazeno „nad dlážděnou ulicí / above a cobbled street“, stejně i ve větě Po odpovědi CS/EN. Místo a fotopodklad beze změny. |
| BRU07 | Bronzové figurky s nástroji (kladivo, kružidlo, úl) na kamenných sloupcích kovového plotu, za plotem stříhané záhony a gotizující pomník. | přepsáno (únik odpovědi) | Záběr sedí. Pole Scéna a český Popis scény „postav s nástroji“ sdílely slovo se správnou volbou BRU09 Muzeum hudebních nástrojů; nahrazeno „s nářadím“. Anglický popis „tools“ beze změny. Místo, Po odpovědi a fotopodklad beze změny. |
| BRU08 | Z horní hrany schodů pohled dolů přes pravidelnou zahradu se stříhanými keři, v ose jezdecká socha, v dálce nad střechami štíhlá gotická věž radnice. | přepsáno | Záběr sedí, ale Popis scény i Scéna jmenovaly „radnici / city hall spire“, tedy odpověď BRU02. Přepsána Scéna a Popis scény CS/EN („štíhlá gotická věž / slender Gothic spire“) a doplněna jezdecká socha, kterou obrázek ukazuje. Věta Po odpovědi (radnice až po odpovědi) a fotopodklad beze změny. |
| BRU09 | Tmavá kovová prosklená nárožní budova se zaoblenými arkýři a věžičkou nad svažitou dlážděnou ulicí, světlé sousední domy. V osvětlených výlohách a oknech jsou hudební nástroje: v přízemí harfa, tuba a violoncello, v patře další nástroje. | sedí | Texty beze změny, Scéna ani Popis scény nástroje nejmenují. Nástroje ve výlohách ale samy prozrazují správnou volbu Muzeum hudebních nástrojů; to je vada obrázku, ne textu, viz Otevřené otázky pro Petra. |
| BRU10 | Náměstí s jezdeckou sochou s praporem vpravo na podstavci s reliéfem a řetězovým plotem, v ose sloupový portikus kostela se zvonicí, po stranách světlá symetrická průčelí. | přepsáno | Záběr sedí, ale pole Scéna začínalo „Úplný pohled na Place Royale“ (správná odpověď). Scéna přepsána bez názvu. Popis scény CS/EN „portikus v její ose / aligned with a portico“ neseděl: kostel s portikem stojí v pozadí vlevo, ne v ose sochy. Přepsán na „Jezdecká socha s praporem … v pozadí kostel se sloupovým portikem / … with a porticoed church in the background“. |

## Nové fotografické podklady

Žádné. U všech zastávek zůstává fotopodklad, protože obrázek ukazuje stejný záběr.

## Druhá kontrola úniku

Pole Scéna a Popis scény CS/EN všech 10 zastávek znovu porovnána s názvy správných voleb všech zastávek města (celý název, jednoznačná část, synonymum, překlad), ručně a skriptem nad `src/content/routes/*.json` a markdownem. Přepsané zastávky jsou v tabulce výše s verdiktem „přepsáno (únik odpovědi)“. Ponechané hraniční případy:

- BRU05 „pasáž“: obecné slovo, název správné volby (Královské galerie sv. Huberta / Royal Saint-Hubert Galleries) ho neobsahuje, v názvu ho má jen chybná volba Passage du Nord.
- BRU08 „štíhlá gotická věž / slender Gothic spire“: popisuje viditelnou věž radnice (odpověď BRU02) tvarem, ne jménem; to zadání dovoluje.
- BRU04 „z Boulevard Anspach“ v poli Scéna: název ulice, ne žádné odpovědi.

## Otevřené otázky pro Petra

- **Vyřešeno 3. 12. 2026:** Otázka už Place Royale nejmenuje („na svahu ulice Montagne de la Cour“), ověřeno. Původní bod: BRU09: otázka „… svírajícím svah pod Place Royale / … on the slope below Place Royale“ jmenuje správnou volbu BRU10 Place Royale. Návrh: „… svírajícím svah nad dolním městem / … on the slope above the lower town“. Neměněno, otázky se v tomto balíčku nemění.
- BRU09: ve výlohách a oknech budovy jsou na obrázku hudební nástroje (harfa, tuba, violoncello), které samy prozrazují správnou volbu Muzeum hudebních nástrojů. Možnosti: nástroje ve výlohách retušovat (nahradit neutrálním osvětleným interiérem), nebo obrázek přijmout s tím, že expertní otázka bude snazší.
- BRU02 → BRU03: věta Po odpovědi BRU02 „Pod věží na Grand-Place … / Under the tower on the Grand-Place …“ prozrazuje odpověď BRU03 Grand-Place. Návrh: „Bruselská radnice má dvě křídla rozdílné délky a mezi nimi vysokou štíhlou věž.“ / „Brussels Town Hall has two wings of unequal length with a tall slender tower between them.“
- **Vyřešeno 3. 12. 2026:** Věta po odpovědi CS má „s nářadím“. Původní bod: BRU07 → BRU09: česká věta Po odpovědi BRU07 „… bronzových postav s nástroji …“ sdílí slovo se správnou volbou BRU09 Muzeum hudebních nástrojů (Popis scény už má „s nářadím“). Návrh: „Při pohledu přes plot Petit Sablon je dobře vidět série drobných bronzových postav s nářadím na jednotlivých sloupcích.“; anglická věta („tools“) beze změny.
