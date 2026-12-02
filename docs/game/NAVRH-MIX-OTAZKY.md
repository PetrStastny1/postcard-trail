# Návrh: zastávky, které v mixu nedávají smysl samostatně

Patří k [NAVRH-MIX.md](NAVRH-MIX.md). Je to rozbor všech 200 zastávek z větve `release/final-scenes` (PR #9) z 30. 11. 2026.

**Rozhodnuto Petrem 30. 11. 2026:** úpravy všech skupin (A, B1, B2, C) včetně nových chybných voleb skupiny C jsou součástí změny na nový formát hry (varianta A). U otázek na vlajku P01 a PAR02 platí možnost 1 (název města se před výsledkem nezobrazuje). Úpravy se do obsahu použijí při stavbě, až Petr schválí klikací mockup. Návrhy označené „ověřit“ se před použitím zkontrolují proti zdrojům.

**Provedeno 30. 11. 2026** ve větvi `wp/wp1-content`: všechny úpravy jsou v `docs/game/cities/*.md` a v datech hry. Sloupec **Stav** u každé tabulky uvádí, co se proti návrhu změnilo a proč. Návrhy „ověřit“ jsou ověřené, zdroje jsou v `sourceUrls` zastávky. Validátor nově hlásí otázku nebo popis scény, které obsahují správnou volbu jiné zastávky téhož města.

Pole **Místo** (`place`) se dnes ve hře nezobrazuje. Nálezy v něm jsou označené „(latentní)“: vadí, až se Místo začne zobrazovat. Před odpovědí hráč vidí jen otázku a popis scény, proto jsou nejdůležitější nálezy přímo v **otázce**. Popis scény ve všech 200 zastávkách nenavazuje na trasu a nic neprozrazuje.

## Souhrn

| Skupina | Lehká | Těžká | Expert | Celkem |
|---|---:|---:|---:|---:|
| A) navazuje na předchozí nebo další zastávku | 5 | 5 | 4 | 14 |
| B1) prozrazuje odpověď jiné zastávky stejného města a stejné úrovně | 17 | 4 | 3 | 24 |
| B2) prozrazuje odpověď jiné zastávky stejného města v jiné úrovni | 3 | 9 | 9 | 21 |
| C) zobrazený název města otázku zjednoduší nebo prozradí | 9 | 1 | 1 | 11 |

Některé zastávky jsou ve více skupinách (B02, P06, LIS01, OSL09, STO09). LIS01 prozrazuje i odpověď LIS02, proto je v A i v B1.

**Přímo v otázce** je problém u těchto zastávek:
- ve stejné úrovni u DUB02, BRU09, MAD10, VIE10, OSL06, LIS01, P06 a HEL06,
- napříč úrovněmi u ATH10, BER10, VIE05, STO09 a OSL09 a u české volby BER05,
- u otázek na vlajku P01 a PAR02 (skupina C).

Ostatní nálezy jsou ve větě po odpovědi nebo v Místě.

## Návrh k otázkám na vlajku (P01, PAR02)

Při zobrazeném městě (Praha, Paříž) je otázka „Ve které zemi stojíš?“ nebo „Které zemi patří vlajka?“ zadarmo. Možnosti:

1. **U těchto dvou otázek název města nezobrazovat (doporučuji).** Hlavička ukáže jen „3/10 · Lehká“. Otázky ani pravidlo o dvou otázkách na vlajku (BRIEF §5) se nemění.
2. Vyřadit je z mixu. Lehká by měla 78 otázek a Paříž i Praha by v ní měly jen 3.
3. Nahradit je otázkou na dominantu. Potřebuje to nové ilustrace PAR02 a P01.

BRA01 „Which Slovak landmark…“ (**Bratislava Castle**): správná volba jediná obsahuje název města. Navrhuji otázku přeformulovat na „Which Bratislava landmark…“ / „Která bratislavská dominanta…“ a zahraniční chybné volby (Bojnice, Spiš) nahradit bratislavskými stavbami, například Grassalkovichovým a Primaciálním palácem (ověřit). Chybné volby smějí být odpovědi jiných zastávek.

## A) Navazuje na předchozí nebo další zastávku

| ID | Pole | Současný text (EN) | Proč nedává smysl samostatně | Návrh (EN / CS) | Stav |
|---|---|---|---|---|---|
| AMS04 (L) | místo (latentní) | "Heading from the centre towards the west canals." | Popisuje přesun po trase. | "Above the canal ring west of the centre." / „Nad kanály západně od centra.“ | provedeno; z pole Scéna navíc vypuštěno „navazující na příchod pěší trasy k západní vodě“ |
| B02 (L) | věta po odpovědi | "The Buda Castle Hill Funicular, Sikló, takes these steep tracks down towards the Chain Bridge." | Ohlašuje další zastávku a prozrazuje odpovědi B03 a B01. Všechny tři jsou lehké. | "Sikló, the funicular, climbs this steep hillside from the riverbank." / „Lanovka Sikló šplhá po tomto strmém svahu od nábřeží.“ | provedeno |
| B10 (E) | věta po odpovědi | "Back above ground in City Park, …" / „Zpátky na povrchu…“ | Navazuje na stanici metra z B09. | "In City Park, you can see Vajdahunyad Castle and its turrets over the water." / „V Městském parku vidíš hrad Vajdahunyad a jeho věžičky nad vodou.“ | provedeno |
| OSL09 (E) | místo (latentní) | "From the footbridge to Tjuvholmen looking back." | „Back“ odkazuje na předchozí pozici. | "…looking towards the city centre." / „…při pohledu k centru.“ | provedeno; rozlišovací znak „Zpětný výhled…“ přepsán na „Výhled z Tjuvholmenu k centru…“ |
| STO09 (E) | místo + věta po odpovědi | "On the way back past Birger Jarls torg" / „Při návratu kolem…“ | Předpokládá zpáteční cestu po trase. | "On Birger Jarls torg, you can see…" / „Na náměstí Birger Jarls torg je dobře vidět…“ | provedeno |
| P06 (T) | otázka | "Which towers stand at the end of the bridge ahead?" / „Které věže vidíš na konci mostu před sebou?“ | O mostu hráč ví jen z P05. Ve scéně je ulice s branou, most v ní není. | "Which towers flank this gateway at the end of a Prague bridge?" / „Které věže stojí u této brány na konci pražského mostu?“ | provedeno; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| P06 (T) | místo (latentní) + věta po odpovědi | "…at the west end of the bridge" / "At the west end of Charles Bridge, …" | Odkazuje na předchozí most. Věta po odpovědi prozrazuje odpověď P05, obě jsou těžké. | Místo: "In Mostecká Street below the bridge towers" / „V Mostecké ulici pod mosteckými věžemi“. Věta: "At the end of Mostecká Street, the two Lesser Town Bridge Towers are joined by a gateway." / „Na konci Mostecké ulice jsou dvě Malostranské mostecké věže spojené průchodem.“ | provedeno |
| LON10 (E) | místo (latentní) + věta po odpovědi | "From the promenade below the fortress" | Pevnost je Tower of London z LON09. | "From the riverside promenade on the north bank, …" / „Z nábřežní promenády na severním břehu…“ | provedeno |
| HEL05 (T) | místo (latentní) + věta po odpovědi | "At the edge of the market by the park" | Odkazuje na Kauppatori (HEL04) a Esplanadi (HEL06). | "On a square by the harbour, at the end of a park" / „Na náměstí u přístavu na konci parku“ | provedeno; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| HEL06 (T) | otázka | "Which park fills the long strip between the two streets?" / „…mezi dvěma ulicemi?“ | „The two streets“ odkazuje na něco, co hráč nezná. | "Which Helsinki park fills this long strip between two parallel streets?" / „Který helsinský park vyplňuje tento dlouhý pás mezi dvěma souběžnými ulicemi?“ | provedeno |
| HEL02 (L) | místo + věta po odpovědi | "Looking across the square from the side" | „The square“ navazuje na HEL01. | "Looking across a large square from the side" / „Při bočním pohledu přes velké náměstí“ | provedeno |
| LIS01 (L) | otázka + místo + věta po odpovědi | "…on a steep slope below the castle?" / "From the castle viewpoint" | Hrad zavádí až LIS02, takže text zároveň prozrazuje jeho odpověď. Obě jsou lehké. | Otázka: "…closely packed roofs on a steep slope down to the river?" / „…hustých střech na příkrém svahu k řece?“. Místo a věta: "From a viewpoint above the old roofs" / „Z vyhlídky nad starými střechami“ | provedeno |
| STO03 (L) | místo (latentní) | "From the opposite quay." | Není jasné, proti čemu „opposite“. | "From a quay across the water." / „Z nábřeží na druhé straně vody.“ | provedeno |
| WAW05 (T) | místo (latentní) | "At the foot of the steps to the lookout." | Vyhlídka nikde dřív nezazněla. | "Below the steps up to the bell tower lookout." / „Pod schody k vyhlídce na zvonici.“ | provedeno |
| WAW07 (T) | místo + věta po odpovědi | "Below the tall column in the square" | „The square“ je Plac Zamkowy z WAW06. | "Below the tall column on Castle Square" / „Pod vysokým sloupem na Hradním náměstí“ | provedeno |

## B1) Prozrazuje odpověď jiné zastávky stejného města ve stejné úrovni

Tyto dvojice se můžou potkat v jedné hře jen tehdy, když se město v jedné hře objeví dvakrát. Podle návrhu se v jedné hře neopakuje, takže únik nastane jen mezi různými hrami. Pořád ale napovídá.

| ID | Pole | Současný text (EN) | Prozrazuje | Návrh (EN / CS) | Stav |
|---|---|---|---|---|---|
| **DUB02 (L)** | **otázka** | "…runs between Trinity College and the gate to St Stephen's Green?" | DUB01, DUB03 | "Which Dublin street is this, with a busker and flower stalls?" / „Kterou dublinskou ulici s pouličním muzikantem a stánky s květinami vidíš?“ (bez slova „pěší“, které by z voleb vybralo jedinou pěší ulici; stopu nese scéna) | provedeno; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| **BRU09 (E)** | **otázka** | "…corner on the slope below Place Royale?" / „pod Place Royale“ | BRU10 | "…on the slope of Rue Montagne de la Cour?" / „…na svahu ulice Montagne de la Cour?“ | provedeno (adresa ověřena: muzeum sídlí v Old England, Rue Montagne de la Cour 2, [Wikipedie](https://en.wikipedia.org/wiki/Musical_Instruments_Museum,_Brussels)) |
| **MAD10 (E)** | **otázka** + místo + věta po odpovědi | "Which building by the little pond in El Retiro…" | MAD09 | "…by a small pond in a large Madrid park…" / „…u malého jezírka ve velkém madridském parku…“. Místo a věta: "By a small park pond" / „U malého parkového jezírka“ | provedeno; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| **VIE10 (E)** | **otázka** + místo + věta po odpovědi | "Which museum on Karlsplatz…" / „na Karlově náměstí“ | VIE09 | "Which Vienna museum has a dark projecting extension…" / „Které vídeňské muzeum má…“. Věta: "The Wien Museum has a dark extension above its older stone frontage." / „Vídeňské muzeum má tmavou nástavbu…“ | provedeno; česká otázka zní „Které muzeum ve Vídni…“, protože „vídeňské muzeum“ je název správné volby (Vídeňské muzeum) a validátor by to odmítl. Místo „Před muzeem / Outside the museum“, v poli Scéna „Z prostranství před muzeem“; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| **OSL06 (T)** | **otázka** + věta po odpovědi | "…directly below Akershus Fortress…" / „pod hradem Akershus“ | OSL05 | "…directly below old fortress walls beside a ferry quay?" / „…přímo pod hradbami staré pevnosti vedle trajektového mola?“. Věta: "Below the fortress ramparts…" / „Pod valy pevnosti…“ | provedeno; Místo „Na Akershusstrand“ (název ulice) zůstává, je latentní a správnou volbu OSL05 nejmenuje |
| ATH01 (L) | místo (latentní) | "On Syntagma Square." | ATH02 | "In front of the Parliament." / „Před parlamentem.“ | provedeno; dál upraveno podle rozhodnutí arbitra 1. 12., viz Ostatní redakční nálezy |
| B04 (L) | místo + věta po odpovědi | "From the north pavement of the Chain Bridge" | B03 | "From a bridge pavement, you can see the broad Danube…" / „Z chodníku mostu vidíš široký Dunaj…“ | provedeno; Místo „Z chodníku mostu / From a bridge pavement“; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| BRA04 (L) | věta po odpovědi | "The SNP Bridge crosses the Danube here…" | BRA02 | "…crosses the river here…" / „…tu překračuje řeku…“ | provedeno |
| BRU02 (L) | místo + věta po odpovědi | "Under the tower on the Grand-Place, …" | BRU03 | Místo: "Under the town hall tower" / „Pod radniční věží“. Věta: "On the main square, you can see two town hall wings…" / „Na hlavním náměstí je dobře vidět…“ | provedeno |
| CPH02 (L) | místo (latentní) | "On Vesterbrogade near City Hall Square." | CPH01 | "On Vesterbrogade." / „Na Vesterbrogade.“ | provedeno |
| HEL01 (L) | místo + věta po odpovědi | "At the foot of the steps from Senate Square" | HEL02 | "At the foot of the cathedral steps" / „Pod schody katedrály“ | provedeno; Místo i věta „Pod schody katedrály / At the foot of the cathedral steps“ |
| HEL03 (L) | místo (latentní) | "On the waterfront by Market Square." / „u Kauppatori“ | HEL04 | "On the harbour waterfront." / „Na nábřeží u přístavu.“ | provedeno |
| LIS08 (T) | místo + věta po odpovědi | "On the Tagus waterfront…" / "…at the edge of the Tagus" | LIS05 | Místo: "On the waterfront at the western edge of the city" / „Na nábřeží na západním okraji města“. Věta: "…at the river's edge" / „…na břehu řeky“ | provedeno |
| MAD02 (L) | místo + věta po odpovědi | "Almudena Cathedral faces the Royal Palace across the square." | MAD01 | "Almudena Cathedral faces the palace across Plaza de la Armería." / „Katedrála Almudena stojí průčelím proti paláci přes Plaza de la Armería.“ | provedeno |
| OSL02 (L) | místo + věta po odpovědi | "Inside the MUNCH Museum gallery…" | OSL04 | "In a Bjørvika museum, a painted version of The Scream…" / „V muzeu v Bjørvice vidíš malovanou verzi Výkřiku…“ | provedeno; Místo „V galerii muzea v Bjørvice / In a museum gallery in Bjørvika“ |
| REY02 (L) | místo + věta po odpovědi | "…outside Hallgrímskirkja." | REY01 | "…outside the church." / „…před kostelem.“ | provedeno; Místo „U pomníku před kostelem / By the monument outside the church“ |
| REY06 (T) | místo + věta po odpovědi | "On Austurvöllur square, …" | REY07 | Místo: "On a square in the centre" / „Na náměstí v centru“. Věta: "Alþingishúsið, the Parliament House, has a dark stone façade…" / „Alþingishúsið, budova parlamentu, má tmavé kamenné průčelí…“ | provedeno |
| ROM02 (L) | místo + věta po odpovědi | "…beside the Colosseum." | ROM01 | Místo: "On the forecourt below the Palatine" / „Na prostranství pod Palatinem“. Věta: "The Arch of Constantine has round reliefs above its side openings." / „Konstantinův oblouk má nad bočními průchody kulaté reliéfy.“ | provedeno |
| STO04 (L) | věta po odpovědi | "…rises by the entrance to Gamla stan." | STO03 | "At the end of Norrbro, the Royal Palace rises above the water." / „Na konci mostu Norrbro se nad vodou zvedá Královský palác.“ | provedeno |
| VIE02 (L) | místo (latentní) | "…café near Graben." | VIE03 | "At a table in a traditional Viennese café." / „U stolku v tradiční vídeňské kavárně.“ | provedeno |
| WAW03 (L) | místo + věta po odpovědi | "At the end of the Saxon Garden…" | WAW02 | "At the end of a city garden by the open plaza…" / „Na konci městské zahrady u otevřeného náměstí…“ | provedeno |

B02, P06 a LIS01 jsou v tabulce A.

## B2) Prozrazuje odpověď jiné zastávky stejného města v jiné úrovni

| ID | Pole | Současný text (EN) | Prozrazuje | Návrh (EN / CS) | Stav |
|---|---|---|---|---|---|
| **ATH10 (E)** | **otázka** | "…and the Acropolis behind it?" / „s Akropolí v pozadí“ | ATH04 (L) | "…with the temple-topped rock behind it?" / „…se skalním vrchem s chrámy v pozadí?“ | provedeno; rozlišovací znak ATH10 („…a Akropolí za ní“) upraven stejně; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| **BER10 (E)** | **otázka** + místo + věta po odpovědi | "…between the Red Town Hall and the TV tower…" | BER08 (T) | "…between a red-brick town hall and the TV tower…" / „…mezi cihlovou radnicí a televizní věží…“ | provedeno; Místo „U fontány mezi cihlovou radnicí a Marienkirche“, věta „u cihlové radnice“; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| **VIE05 (T)** | **otázka** | "…in front of the curved wing of the Hofburg?" | VIE04 (L) | "…in front of a curved palace wing?" / „…před zakřiveným palácovým křídlem?“ | provedeno |
| **STO09 (E)** | **otázka** | "…on a small island beside Gamla stan?" | STO03 (L) | "…beside the old town?" / „…u starého města?“ | provedeno; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| **OSL09 (E)** | **otázka** + věta po odpovědi | "…twin city hall towers in the background?" | OSL07 (T) | "…twin brick towers…" / „…dvojité cihlové věže…“ | provedeno |
| **BER05 (T)** | **volba** (jen CS) + věta po odpovědi CS | „Státní opera Unter den Linden“ | BER04 (L) | „Berlínská státní opera“ (stejně jako EN "Berlin State Opera") | provedeno |
| ATH04 (L) | věta po odpovědi | "…with the Parthenon at its summit." | ATH07 (T) | "…with a temple at its summit." / „…s chrámem na vrcholu.“ | provedeno |
| ATH06, ATH07, ATH08 (T), ATH09 (E) | místo + věta po odpovědi | "below / at the top of the Acropolis" | ATH04 (L) | "below the ancient citadel rock" / „pod skálou s chrámy“ | provedeno; věta po odpovědi ATH08 dál jmenuje vlastní správnou volbu „Muzeum Akropole / Acropolis Museum“ |
| B09 (E) | místo + věta po odpovědi | "On the Hősök tere platform" / "Under Heroes' Square…" | B07 (T) | "Under Andrássy Avenue, a yellow M1 train pulls in at a low platform." / „Pod Andrássyho třídou přijíždí k nízkému nástupišti žlutý vlak linky M1.“ | provedeno; Místo „Na nízkém nástupišti pod Andrássyho třídou / On a low platform under Andrássy Avenue“, protože Hősök tere je maďarsky Náměstí hrdinů |
| P04 (L) | věta po odpovědi | "…with Charles Bridge spanning the river." | P05 (T) | "…with a stone bridge lined with statues spanning the river." / „…přes kterou se klene kamenný most se sochami.“ | provedeno |
| P07 (T) | věta po odpovědi | "…a side channel of the Vltava." | P04 (L) | "…of the river." / „…bočním rameni řeky.“ | provedeno |
| PAR09, PAR10 (E) | věta po odpovědi (+ místo u PAR10) | "…both arms of the Seine" / "From the south bank of the Seine" | PAR03 (L) | "the river" / „řeky“ | provedeno |
| REY05 (T) | místo + věta po odpovědi | "From the north shore of Tjörnin" | REY04 (L) | "From the north shore of the city-centre lake" / „Ze severního břehu jezírka v centru“ | provedeno |
| ROM04 (L) | věta po odpovědi | "Beside Capitoline Hill rises…" | ROM05 (T) | "Above Piazza Venezia rises the white Vittoriano monument." / „Nad Piazza Venezia se zvedá bílý památník Vittoriano.“ | provedeno |
| STO05, STO06 (T) | věta po odpovědi (+ místo u STO06) | "…merchant houses in Gamla stan" | STO03 (L) | "in the old town" / „ve Starém Městě“ | provedeno |
| LIS10 (E) | místo (latentní) | "On the Belém waterfront." | LIS08 (T) | "On the western waterfront." / „Na západním nábřeží.“ | provedeno; stejně upravena i věta po odpovědi („Na západním nábřeží…“), která jmenovala Belém |

## C) Zobrazený název města otázku zjednoduší

V trase hráč město znal také, takže jde o dosavadní stav. V mixu ale u lehkých otázek s chybnými volbami z jiných měst stačí k odpovědi název města v hlavičce. Návrh je nahradit chybné volby místními.

| ID | Volby dnes | Návrh chybných voleb | Stav |
|---|---|---|---|
| P01, PAR02 | vlajka a stát | viz návrh k otázkám na vlajku výše | beze změny textu; město se před odpovědí skrývá (příznak `hidesCityBeforeAnswer`, rozhodnutí Petra „možnost 1“) |
| BRA01 | jen správná volba obsahuje „Bratislava“ | Grassalkovichův palác · Primaciální palác (ověřit), viz výše | provedeno, ověřeno: Hrad Devín je v bratislavské městské části Devín, Grassalkovichův a Primaciální palác stojí ve Starém Městě (zdroje v `sourceUrls` BRA01). Otázka zní „…na bílé stavbě nad městem / on a white building above the city“, aby jí paláce odpovídaly; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| PAR01 | Pisa · CN Tower · Petřín | Tour Montparnasse · Tour Saint-Jacques · Tour Jean-sans-Peur (ověřit) | provedeno, ověřeno (všechny tři věže stojí v Paříži, zdroje v `sourceUrls` PAR01). CS: Tour Montparnasse · Věž Saint-Jacques · Věž Jana Nebojácného; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| BER01 | Arc de Triomphe · Powder Gate · India Gate | berlínské brány a oblouky (ověřit) | provedeno: Sloní brána / Elephant Gate (vstup do berlínské zoo) · Ištařina brána / Ishtar Gate (rekonstrukce v Pergamonském muzeu) · Frankfurter Tor (dvojice věží s kupolemi na Karl-Marx-Allee). Otázka „Kterou berlínskou bránu máš před sebou? / Which Berlin gate is in front of you?“, aby všechny volby odpovídaly otázce; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| ROM01 | Arena di Verona | Marcellovo divadlo / Theatre of Marcellus | provedeno |
| LON03 | Seine · Tiber · Liffey | Lea · Fleet · Wandle / Lea · Fleet · Wandle (ověřit) | provedeno se změnou: místo Lea je Brent, protože třípísmenná volba „Lea“ se objevuje v kódu úvodního balíčku a e2e test výkonu (`performance.spec.ts`) ji hlásí jako unikající text trasy. Ověřeno: Brent, Fleet a Wandle jsou londýnské přítoky Temže (Fleet teče skoro celý pod zemí) |
| PAR03 | Loire · Thames · Rhine | Marne · Bièvre · Oise / Marna · Bièvre · Oisa (ověřit) | provedeno, ověřeno: Bièvre teče zakrytá Paříží, Marna ústí do Seiny hned za hranicí Paříže v Charenton-le-Pont a Oisa na pařížském předměstí v Conflans-Sainte-Honorine. Jinou řeku přímo v Paříži nabídnout nejde; žádná z nich nepatří jinému městu hry |
| ATH03 | Karaiskakis · Peace and Friendship (oba Pireus) | stadiony v Aténách (ověřit) | provedeno: Stadion Apostolos Nikolaidis (Atény, Ampelokipoi) · Stadion Agia Sofia (Nea Filadelfeia, předměstí Atén). Otázka „Který aténský stadion vidíš? / Which Athens stadium can you see?“ |
| ATH09 | White Tower (Soluň) · Nafplio Clock Tower | Lysikratův pomník · Filopappův pomník | provedeno; otázka zní „Kterou aténskou antickou památku vidíš? / Which ancient Athens monument can you see?“, protože pomníky nejsou věže ani nestojí v římské agoře. Rozlišovací znak upraven; dál upraveno po kontrole, viz C2 a Ostatní redakční nálezy níže |
| LIS07 | Arc de Triomphe in Paris | lisabonský oblouk nebo brána (ověřit) | provedeno: Arco das Amoreiras / Amoreiras Arch, vítězný oblouk akvaduktu Águas Livres v Lisabonu, národní památka ([Wikipedie](https://pt.wikipedia.org/wiki/Arco_das_Amoreiras)) |

Změna voleb je změna otázky. Petr 30. 11. 2026 rozhodl, že se udělá v této změně (viz NAVRH-MIX.md).

## C2) Název města jen ve správné volbě

Rozhodnutí arbitra po kontrole WP1: v hře s městem v hlavičce nesmí název města (anglický, český, místní ani přídavné jméno) obsahovat jen správná volba, jinak hlavička vybere odpověď. Platí pro všech 200 zastávek v EN i CS. Validátor to hlídá podle tabulky tvarů `tools/content/city-name-forms.json` (složené začátky slov, doplňuje se s novými balíky jako `city-coordinates.json`). Postup od nejmenšího zásahu: (1) přeformulovat otázku, (2) správnou volbu uvést zavedeným skutečným názvem bez města, (3) teprve pak přidat chybnou volbu, která město také jmenuje. Krok 1 nestačí nikde, protože problém je v názvu volby, ne v otázce. Krok 2 jde u AMS01 a DUB08; u ostatních jedenácti zavedený název bez města neexistuje nebo by sám vybral odpověď, důvod je u každé zastávky.

| ID | Správná volba | Krok a důvod | Stav |
|---|---|---|---|
| AMS01 (L) | Centraal Station | 2: budova se běžně jmenuje Centraal Station ([Lonely Planet](https://www.lonelyplanet.com/points-of-interest/centraal-station/388029), stejně Místo „Outside Centraal station“) | provedeno; chybné volby beze změny proti původnímu stavu (Royal Palace vrácen) |
| DUB08 (T) | City Hall | 2: oficiální název budovy je City Hall ([Wikipedie](https://en.wikipedia.org/wiki/City_Hall,_Dublin)), Místo „Outside City Hall on Dame Street“ | provedeno; Leinster House vrácen místo Dublin Castle |
| B01 (L) | Buda Castle / Budínský hrad | 3: Buda/Budín je tvar názvu Budapešti (rozhodnutí manažera podle pravidla arbitra); místní název Budavári Palota obsahuje Buda a Royal Palace je podle [Wikipedie](https://en.wikipedia.org/wiki/Buda_Castle) jen dřívější název | provedeno: Hungarian Parliament → Buda Tower / Budínská věž, věž kostela Marie Magdaleny na Hradním vrchu ([Lonely Planet](https://www.lonelyplanet.com/hungary/budapest/attractions/magdalene-tower/a/poi-sig/1178255/359522), [Wikipedie](https://en.wikipedia.org/wiki/Church_of_Mary_Magdalene,_Budapest)); samostatnou věž scéna s rozlehlým palácem a zelenou kupolí odliší. Český název je překladem zavedeného anglického, ověřený český název nemám. Tvary „buda“ a „budin“ jinou zastávku nenachytaly |
| BRA01 (L) | Bratislava Castle / Bratislavský hrad | 3: místní název Bratislavský hrad město obsahuje, jiný zavedený název nemá | provedeno: Primate's Palace → Bratislava City Museum / Muzeum města Bratislavy (sídlí ve Staré radnici s věží, [Wikipedie](https://en.wikipedia.org/wiki/Bratislava_City_Museum)); otázka „Which Bratislava sight with four corner towers can you see? / Kterou bratislavskou památku se čtyřmi nárožními věžemi vidíš?“ |
| CPH01 (L) | Copenhagen City Hall / Kodaňská radnice | 3: místní název Københavns Rådhus město obsahuje | provedeno: Amalienborg → Copenhagen Opera House / Kodaňská opera ([Wikipedie](https://en.wikipedia.org/wiki/Copenhagen_Opera_House), český název podle české Wikipedie) |
| HEL01 (L) | Helsinki Cathedral / Helsinská katedrála | 3: místní název Helsingin tuomiokirkko město obsahuje, St Nicholas' Church je jen dřívější název | provedeno: Parliament House → Helsinki City Hall / Helsinská radnice ([Wikipedie](https://en.wikipedia.org/wiki/Helsinki_City_Hall)) |
| LON04 (L) | London Eye | 3: oficiální názvy obsahují London; alternativní Millennium Wheel by jako jediná volba se slovem „Wheel“ nad scénou s kolem odpověď vybral sám | provedeno: Millennium Dome → Tower of London; CS otázka „Kterou londýnskou dominantu vidíš na nábřeží?“ |
| ROM03 (L) | Roman Forum / Forum Romanum | 3: Roman Forum, Forum Romanum i Foro Romano obsahují název města | provedeno: Largo di Torre Argentina → Case Romane del Celio / Římské domy na Celiu, podzemní naleziště římských domů ([Turismo Roma](https://www.turismoroma.it/en/places/case-romane-del-celio-sotto-ss-giovanni-e-paolo)) |
| BER07 (T) | Berlin Cathedral / Berlínský dóm | 3: místní název Berliner Dom město obsahuje | provedeno: St Mary's Church → New Synagogue Berlin / Nová synagoga v Berlíně (zlatá kupole, [berlin.de](https://www.berlin.de/en/attractions-and-sights/3560461-3104052-new-synagogue.en.html)); otázka „Which domed building can you see? / Kterou stavbu s kupolemi vidíš?“, protože synagoga není kostel a kupoli mají všechny čtyři stavby. Odpovědí je dál jediná otázka na chrám v Berlíně |
| OSL07 (T) | Oslo City Hall / Radnice v Oslu | 3: místní název Oslo rådhus město obsahuje | provedeno: National Theatre → Oslo Opera House / Opera v Oslu (odpověď OSL03) |
| REY05 (T) | Reykjavík City Hall / Reykjavícká radnice | 3: místní název Ráðhús Reykjavíkur město obsahuje | provedeno: Nordic House → Reykjavík Cathedral / Reykjavícká katedrála ([Wikipedie](https://en.wikipedia.org/wiki/Reykjav%C3%ADk_Cathedral)) |
| LON09 (E) | Tower of London | 3: oficiální název (His Majesty's Royal Palace and Fortress of the Tower of London) město obsahuje | provedeno: Hampton Court Palace → London Bridge (název města má i chybná volba) a po redakční kontrole Kensington Palace → Jewel Tower ([Wikipedie](https://en.wikipedia.org/wiki/Jewel_Tower)), takže „Tower“ už nemá jen správná volba a jednu chybnou volbu vyloučí až detail scény; rozlišovací znak upraven (bez „těsně u vody“, ve scéně voda není) |
| VIE10 (E) | Wien Museum / Vídeňské muzeum | 3: dřívější název Historisches Museum der Stadt Wien město také obsahuje | provedeno: Leopold Museum → Technisches Museum Wien / Technické muzeum ve Vídni ([Wikipedie](https://en.wikipedia.org/wiki/Technisches_Museum_Wien)); po redakční kontrole Albertina (moderní přesah Soravia Wing) → Kunsthistorisches Museum / Uměleckohistorické muzeum (český název podle [wien.info](https://www.wien.info/cs/um%C4%9Bleckohistorick%C3%A9-muzeum-155948), sjednoceno i u VIE06); EN otázka „Which museum in Vienna…“; rozlišovací znak upraven |

## Ostatní redakční nálezy (kontrola WP1)

| ID | Nález | Stav |
|---|---|---|
| P06 (T) | Otázka „Které věže… na konci mostu“ vybírala množným číslem i mostem jedinou volbu | provedeno: „Which Prague structure with a gateway is in front of you? / Kterou pražskou stavbu s průjezdem máš před sebou?“ (průjezd mají všechny čtyři volby) |
| ATH09 (E) | Jen správná volba obsahovala „věž/Tower“ a scéna je věž | provedeno: otázka „Which ancient Athens monument is in front of you? / Kterou aténskou antickou památku máš před sebou?“, správná volba místním názvem **Aerides** (řecký název Věže větrů podle [Wikipedie](https://en.wikipedia.org/wiki/Tower_of_the_Winds)), věta po odpovědi uvádí oba názvy, rozlišovací znak upraven |
| MAD10 (E) | „glazed / prosklený“ v otázce vybíral Crystal Palace / Křišťálový palác | provedeno: „Which building with tall gables stands by a small pond in a large Madrid park? / Která stavba s vysokými štíty stojí u malého jezírka ve velkém madridském parku?“ |
| HEL05 (T) | Otázka na fontánu, volby nejsou fontány | provedeno: „Which Helsinki monument can you see? / Kterou helsinskou památku vidíš?“ |
| BRA01 (L) | Viz C2; scéna ukazuje tři věže, „these four“ nesedělo | provedeno, viz C2 |
| ATH01 (L) | Volby jsou stráže čtyř zemí, hlavička Atén vybere Evzones | provedeno podle rozhodnutí arbitra: otázka „Which building is the guard standing in front of? / Před kterou budovou stojí stráž?“ (vzor ATH05–ATH07), správná volba Hellenic Parliament / Řecký parlament, chybné Zappeion · Academy of Athens / Akademie v Aténách · National Library of Greece / Řecká národní knihovna (žádnou z nich Evzoni nehlídají, zdroje v `sourceUrls`). Parlament ani Syntagma nejsou před odpovědí v Místě („U strážní budky / By a sentry box“), Scéně ani Popisu scény; popis scény nově uvádí budovu se sloupovým středem a reliéf ležícího vojáka. Věta po odpovědi zmiňuje parlament a Hrob neznámého vojína. Z věty po odpovědi ATH02 vypuštěn řecký parlament |
| BER10 (E) | „red-brick town hall“ napovídá BER08 „Red City Hall“ | provedeno: „a brick town hall“ v otázce, Místě i větě (CS „cihlová radnice“ beze změny) |
| STO09 (E) | „beside the old town“ nepřesné a napovídá STO03 | provedeno: místo vypuštěno, otázka „Which Stockholm church has an openwork metal spire? / Který stockholmský kostel má prolamovanou kovovou špici?“; z rozlišovacího znaku vypuštěna věta o ostrůvku |
| ATH10 (E) | Krkolomná česká otázka | provedeno: „Které aténské náměstí poznáš podle stavby s kupolí a obloukovým ochozem, za kterou se zvedá skalní vrch s chrámy?“ |
| DUB02 (L) | Scéna má jeden stánek | provedeno: „a flower stall / stánkem s květinami“ |
| PAR01, BER01 (L) | Nejednotný překlad voleb | provedeno: PAR01 má v CS všechny tři věže francouzsky jako v EN (Tour Montparnasse, Tour Saint-Jacques, Tour Jean-sans-Peur); BER01 má v CS všechny brány česky (Frankfurtská brána místo Frankfurter Tor) |
| B04 (L) | „Z chodníku mostu“ | provedeno: „Z chodníku na mostě“ v Místě i větě |
| MAD10 (E) | Věta po odpovědi | provedeno: „U malého parkového jezírka jsou dobře vidět skleněné stěny a železná konstrukce se třemi rameny. / By a small park pond, you can see glass walls and a three-armed iron framework.“ |
| AMS01 (L) | Dvě věže má i Rijksmuseum | provedeno: popis scény „…se dvěma věžemi s ciferníky / …two towers bearing dials“ (ilustrace ciferníky v obou věžích ukazuje) |
| BER07, ROM03, VIE10 | České volby v jiném jazyce | provedeno: Nová synagoga v Berlíně (EN New Synagogue Berlin), Římské domy na Celiu, Technické muzeum ve Vídni, Uměleckohistorické muzeum |
| PAR03 (L) | Marna a Oisa leží mimo hranice Paříže | přijato beze změny jako vědomá odchylka (rozhodnutí manažera) |
| OSL06 (T) | Latentní Místo „Na Akershusstrand“ | přijato beze změny |

