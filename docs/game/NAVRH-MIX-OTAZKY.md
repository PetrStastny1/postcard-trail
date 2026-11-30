# Návrh: zastávky, které v mixu nedávají smysl samostatně

Patří k [NAVRH-MIX.md](NAVRH-MIX.md). Je to rozbor všech 200 zastávek z větve `release/final-scenes` (PR #9) z 30. 11. 2026.

**Rozhodnuto Petrem 30. 11. 2026:** úpravy všech skupin (A, B1, B2, C) včetně nových chybných voleb skupiny C jsou součástí změny na nový formát hry (varianta A). U otázek na vlajku P01 a PAR02 platí možnost 1 (název města se před výsledkem nezobrazuje). Úpravy se do obsahu použijí při stavbě, až Petr schválí klikací mockup. Návrhy označené „ověřit“ se před použitím zkontrolují proti zdrojům.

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

| ID | Pole | Současný text (EN) | Proč nedává smysl samostatně | Návrh (EN / CS) |
|---|---|---|---|---|
| AMS04 (L) | místo (latentní) | "Heading from the centre towards the west canals." | Popisuje přesun po trase. | "Above the canal ring west of the centre." / „Nad kanály západně od centra.“ |
| B02 (L) | věta po odpovědi | "The Buda Castle Hill Funicular, Sikló, takes these steep tracks down towards the Chain Bridge." | Ohlašuje další zastávku a prozrazuje odpovědi B03 a B01. Všechny tři jsou lehké. | "Sikló, the funicular, climbs this steep hillside from the riverbank." / „Lanovka Sikló šplhá po tomto strmém svahu od nábřeží.“ |
| B10 (E) | věta po odpovědi | "Back above ground in City Park, …" / „Zpátky na povrchu…“ | Navazuje na stanici metra z B09. | "In City Park, you can see Vajdahunyad Castle and its turrets over the water." / „V Městském parku vidíš hrad Vajdahunyad a jeho věžičky nad vodou.“ |
| OSL09 (E) | místo (latentní) | "From the footbridge to Tjuvholmen looking back." | „Back“ odkazuje na předchozí pozici. | "…looking towards the city centre." / „…při pohledu k centru.“ |
| STO09 (E) | místo + věta po odpovědi | "On the way back past Birger Jarls torg" / „Při návratu kolem…“ | Předpokládá zpáteční cestu po trase. | "On Birger Jarls torg, you can see…" / „Na náměstí Birger Jarls torg je dobře vidět…“ |
| P06 (T) | otázka | "Which towers stand at the end of the bridge ahead?" / „Které věže vidíš na konci mostu před sebou?“ | O mostu hráč ví jen z P05. Ve scéně je ulice s branou, most v ní není. | "Which towers flank this gateway at the end of a Prague bridge?" / „Které věže stojí u této brány na konci pražského mostu?“ |
| P06 (T) | místo (latentní) + věta po odpovědi | "…at the west end of the bridge" / "At the west end of Charles Bridge, …" | Odkazuje na předchozí most. Věta po odpovědi prozrazuje odpověď P05, obě jsou těžké. | Místo: "In Mostecká Street below the bridge towers" / „V Mostecké ulici pod mosteckými věžemi“. Věta: "At the end of Mostecká Street, the two Lesser Town Bridge Towers are joined by a gateway." / „Na konci Mostecké ulice jsou dvě Malostranské mostecké věže spojené průchodem.“ |
| LON10 (E) | místo (latentní) + věta po odpovědi | "From the promenade below the fortress" | Pevnost je Tower of London z LON09. | "From the riverside promenade on the north bank, …" / „Z nábřežní promenády na severním břehu…“ |
| HEL05 (T) | místo (latentní) + věta po odpovědi | "At the edge of the market by the park" | Odkazuje na Kauppatori (HEL04) a Esplanadi (HEL06). | "On a square by the harbour, at the end of a park" / „Na náměstí u přístavu na konci parku“ |
| HEL06 (T) | otázka | "Which park fills the long strip between the two streets?" / „…mezi dvěma ulicemi?“ | „The two streets“ odkazuje na něco, co hráč nezná. | "Which Helsinki park fills this long strip between two parallel streets?" / „Který helsinský park vyplňuje tento dlouhý pás mezi dvěma souběžnými ulicemi?“ |
| HEL02 (L) | místo + věta po odpovědi | "Looking across the square from the side" | „The square“ navazuje na HEL01. | "Looking across a large square from the side" / „Při bočním pohledu přes velké náměstí“ |
| LIS01 (L) | otázka + místo + věta po odpovědi | "…on a steep slope below the castle?" / "From the castle viewpoint" | Hrad zavádí až LIS02, takže text zároveň prozrazuje jeho odpověď. Obě jsou lehké. | Otázka: "…closely packed roofs on a steep slope down to the river?" / „…hustých střech na příkrém svahu k řece?“. Místo a věta: "From a viewpoint above the old roofs" / „Z vyhlídky nad starými střechami“ |
| STO03 (L) | místo (latentní) | "From the opposite quay." | Není jasné, proti čemu „opposite“. | "From a quay across the water." / „Z nábřeží na druhé straně vody.“ |
| WAW05 (T) | místo (latentní) | "At the foot of the steps to the lookout." | Vyhlídka nikde dřív nezazněla. | "Below the steps up to the bell tower lookout." / „Pod schody k vyhlídce na zvonici.“ |
| WAW07 (T) | místo + věta po odpovědi | "Below the tall column in the square" | „The square“ je Plac Zamkowy z WAW06. | "Below the tall column on Castle Square" / „Pod vysokým sloupem na Hradním náměstí“ |

## B1) Prozrazuje odpověď jiné zastávky stejného města ve stejné úrovni

Tyto dvojice se můžou potkat v jedné hře jen tehdy, když se město v jedné hře objeví dvakrát. Podle návrhu se v jedné hře neopakuje, takže únik nastane jen mezi různými hrami. Pořád ale napovídá.

| ID | Pole | Současný text (EN) | Prozrazuje | Návrh (EN / CS) |
|---|---|---|---|---|
| **DUB02 (L)** | **otázka** | "…runs between Trinity College and the gate to St Stephen's Green?" | DUB01, DUB03 | "Which Dublin street is this, with a busker and flower stalls?" / „Kterou dublinskou ulici s pouličním muzikantem a stánky s květinami vidíš?“ (bez slova „pěší“, které by z voleb vybralo jedinou pěší ulici; stopu nese scéna) |
| **BRU09 (E)** | **otázka** | "…corner on the slope below Place Royale?" / „pod Place Royale“ | BRU10 | "…on the slope of Rue Montagne de la Cour?" / „…na svahu ulice Montagne de la Cour?“ |
| **MAD10 (E)** | **otázka** + místo + věta po odpovědi | "Which building by the little pond in El Retiro…" | MAD09 | "…by a small pond in a large Madrid park…" / „…u malého jezírka ve velkém madridském parku…“. Místo a věta: "By a small park pond" / „U malého parkového jezírka“ |
| **VIE10 (E)** | **otázka** + místo + věta po odpovědi | "Which museum on Karlsplatz…" / „na Karlově náměstí“ | VIE09 | "Which Vienna museum has a dark projecting extension…" / „Které vídeňské muzeum má…“. Věta: "The Wien Museum has a dark extension above its older stone frontage." / „Vídeňské muzeum má tmavou nástavbu…“ |
| **OSL06 (T)** | **otázka** + věta po odpovědi | "…directly below Akershus Fortress…" / „pod hradem Akershus“ | OSL05 | "…directly below old fortress walls beside a ferry quay?" / „…přímo pod hradbami staré pevnosti vedle trajektového mola?“. Věta: "Below the fortress ramparts…" / „Pod valy pevnosti…“ |
| ATH01 (L) | místo (latentní) | "On Syntagma Square." | ATH02 | "In front of the Parliament." / „Před parlamentem.“ |
| B04 (L) | místo + věta po odpovědi | "From the north pavement of the Chain Bridge" | B03 | "From a bridge pavement, you can see the broad Danube…" / „Z chodníku mostu vidíš široký Dunaj…“ |
| BRA04 (L) | věta po odpovědi | "The SNP Bridge crosses the Danube here…" | BRA02 | "…crosses the river here…" / „…tu překračuje řeku…“ |
| BRU02 (L) | místo + věta po odpovědi | "Under the tower on the Grand-Place, …" | BRU03 | Místo: "Under the town hall tower" / „Pod radniční věží“. Věta: "On the main square, you can see two town hall wings…" / „Na hlavním náměstí je dobře vidět…“ |
| CPH02 (L) | místo (latentní) | "On Vesterbrogade near City Hall Square." | CPH01 | "On Vesterbrogade." / „Na Vesterbrogade.“ |
| HEL01 (L) | místo + věta po odpovědi | "At the foot of the steps from Senate Square" | HEL02 | "At the foot of the cathedral steps" / „Pod schody katedrály“ |
| HEL03 (L) | místo (latentní) | "On the waterfront by Market Square." / „u Kauppatori“ | HEL04 | "On the harbour waterfront." / „Na nábřeží u přístavu.“ |
| LIS08 (T) | místo + věta po odpovědi | "On the Tagus waterfront…" / "…at the edge of the Tagus" | LIS05 | Místo: "On the waterfront at the western edge of the city" / „Na nábřeží na západním okraji města“. Věta: "…at the river's edge" / „…na břehu řeky“ |
| MAD02 (L) | místo + věta po odpovědi | "Almudena Cathedral faces the Royal Palace across the square." | MAD01 | "Almudena Cathedral faces the palace across Plaza de la Armería." / „Katedrála Almudena stojí průčelím proti paláci přes Plaza de la Armería.“ |
| OSL02 (L) | místo + věta po odpovědi | "Inside the MUNCH Museum gallery…" | OSL04 | "In a Bjørvika museum, a painted version of The Scream…" / „V muzeu v Bjørvice vidíš malovanou verzi Výkřiku…“ |
| REY02 (L) | místo + věta po odpovědi | "…outside Hallgrímskirkja." | REY01 | "…outside the church." / „…před kostelem.“ |
| REY06 (T) | místo + věta po odpovědi | "On Austurvöllur square, …" | REY07 | Místo: "On a square in the centre" / „Na náměstí v centru“. Věta: "Alþingishúsið, the Parliament House, has a dark stone façade…" / „Alþingishúsið, budova parlamentu, má tmavé kamenné průčelí…“ |
| ROM02 (L) | místo + věta po odpovědi | "…beside the Colosseum." | ROM01 | Místo: "On the forecourt below the Palatine" / „Na prostranství pod Palatinem“. Věta: "The Arch of Constantine has round reliefs above its side openings." / „Konstantinův oblouk má nad bočními průchody kulaté reliéfy.“ |
| STO04 (L) | věta po odpovědi | "…rises by the entrance to Gamla stan." | STO03 | "At the end of Norrbro, the Royal Palace rises above the water." / „Na konci mostu Norrbro se nad vodou zvedá Královský palác.“ |
| VIE02 (L) | místo (latentní) | "…café near Graben." | VIE03 | "At a table in a traditional Viennese café." / „U stolku v tradiční vídeňské kavárně.“ |
| WAW03 (L) | místo + věta po odpovědi | "At the end of the Saxon Garden…" | WAW02 | "At the end of a city garden by the open plaza…" / „Na konci městské zahrady u otevřeného náměstí…“ |

B02, P06 a LIS01 jsou v tabulce A.

## B2) Prozrazuje odpověď jiné zastávky stejného města v jiné úrovni

| ID | Pole | Současný text (EN) | Prozrazuje | Návrh (EN / CS) |
|---|---|---|---|---|
| **ATH10 (E)** | **otázka** | "…and the Acropolis behind it?" / „s Akropolí v pozadí“ | ATH04 (L) | "…with the temple-topped rock behind it?" / „…se skalním vrchem s chrámy v pozadí?“ |
| **BER10 (E)** | **otázka** + místo + věta po odpovědi | "…between the Red Town Hall and the TV tower…" | BER08 (T) | "…between a red-brick town hall and the TV tower…" / „…mezi cihlovou radnicí a televizní věží…“ |
| **VIE05 (T)** | **otázka** | "…in front of the curved wing of the Hofburg?" | VIE04 (L) | "…in front of a curved palace wing?" / „…před zakřiveným palácovým křídlem?“ |
| **STO09 (E)** | **otázka** | "…on a small island beside Gamla stan?" | STO03 (L) | "…beside the old town?" / „…u starého města?“ |
| **OSL09 (E)** | **otázka** + věta po odpovědi | "…twin city hall towers in the background?" | OSL07 (T) | "…twin brick towers…" / „…dvojité cihlové věže…“ |
| **BER05 (T)** | **volba** (jen CS) + věta po odpovědi CS | „Státní opera Unter den Linden“ | BER04 (L) | „Berlínská státní opera“ (stejně jako EN "Berlin State Opera") |
| ATH04 (L) | věta po odpovědi | "…with the Parthenon at its summit." | ATH07 (T) | "…with a temple at its summit." / „…s chrámem na vrcholu.“ |
| ATH06, ATH07, ATH08 (T), ATH09 (E) | místo + věta po odpovědi | "below / at the top of the Acropolis" | ATH04 (L) | "below the ancient citadel rock" / „pod skálou s chrámy“ |
| B09 (E) | místo + věta po odpovědi | "On the Hősök tere platform" / "Under Heroes' Square…" | B07 (T) | "Under Andrássy Avenue, a yellow M1 train pulls in at a low platform." / „Pod Andrássyho třídou přijíždí k nízkému nástupišti žlutý vlak linky M1.“ |
| P04 (L) | věta po odpovědi | "…with Charles Bridge spanning the river." | P05 (T) | "…with a stone bridge lined with statues spanning the river." / „…přes kterou se klene kamenný most se sochami.“ |
| P07 (T) | věta po odpovědi | "…a side channel of the Vltava." | P04 (L) | "…of the river." / „…bočním rameni řeky.“ |
| PAR09, PAR10 (E) | věta po odpovědi (+ místo u PAR10) | "…both arms of the Seine" / "From the south bank of the Seine" | PAR03 (L) | "the river" / „řeky“ |
| REY05 (T) | místo + věta po odpovědi | "From the north shore of Tjörnin" | REY04 (L) | "From the north shore of the city-centre lake" / „Ze severního břehu jezírka v centru“ |
| ROM04 (L) | věta po odpovědi | "Beside Capitoline Hill rises…" | ROM05 (T) | "Above Piazza Venezia rises the white Vittoriano monument." / „Nad Piazza Venezia se zvedá bílý památník Vittoriano.“ |
| STO05, STO06 (T) | věta po odpovědi (+ místo u STO06) | "…merchant houses in Gamla stan" | STO03 (L) | "in the old town" / „ve Starém Městě“ |
| LIS10 (E) | místo (latentní) | "On the Belém waterfront." | LIS08 (T) | "On the western waterfront." / „Na západním nábřeží.“ |

## C) Zobrazený název města otázku zjednoduší

V trase hráč město znal také, takže jde o dosavadní stav. V mixu ale u lehkých otázek s chybnými volbami z jiných měst stačí k odpovědi název města v hlavičce. Návrh je nahradit chybné volby místními.

| ID | Volby dnes | Návrh chybných voleb |
|---|---|---|
| P01, PAR02 | vlajka a stát | viz návrh k otázkám na vlajku výše |
| BRA01 | jen správná volba obsahuje „Bratislava“ | Grassalkovichův palác · Primaciální palác (ověřit), viz výše |
| PAR01 | Pisa · CN Tower · Petřín | Tour Montparnasse · Tour Saint-Jacques · Tour Jean-sans-Peur (ověřit) |
| BER01 | Arc de Triomphe · Powder Gate · India Gate | berlínské brány a oblouky (ověřit) |
| ROM01 | Arena di Verona | Marcellovo divadlo / Theatre of Marcellus |
| LON03 | Seine · Tiber · Liffey | Lea · Fleet · Wandle / Lea · Fleet · Wandle (ověřit) |
| PAR03 | Loire · Thames · Rhine | Marne · Bièvre · Oise / Marna · Bièvre · Oisa (ověřit) |
| ATH03 | Karaiskakis · Peace and Friendship (oba Pireus) | stadiony v Aténách (ověřit) |
| ATH09 | White Tower (Soluň) · Nafplio Clock Tower | Lysikratův pomník · Filopappův pomník |
| LIS07 | Arc de Triomphe in Paris | lisabonský oblouk nebo brána (ověřit) |

Změna voleb je změna otázky. Petr 30. 11. 2026 rozhodl, že se udělá v této změně (viz NAVRH-MIX.md).
