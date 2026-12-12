# Varianty vzhledu: herní obrazovka a souhrn hry

Fáze Design, 9. 12. 2026.

**Vybráno: B s úpravami** (Petr, 9. 12. 2026: na počítači normálně velké dlaždice voleb, postup nahoře jako trasa s kroužky ✓/✗ z A). Prototyp `b/index.html` už obsahuje úpravy, nízký rám a stavy; snímky v `b/screens/` ukazují B ve stavu na bráně. Závazné jsou [../STYLE.md](../STYLE.md) a [../approved/](../approved/).

Každá varianta odpovídá na Petrovu výtku „působí jako webový formulář, ne hra“ jiným směrem. Společná pravidla a závazné hodnoty jsou v [../STYLE.md](../STYLE.md), průzkum v [../RESEARCH.md](../RESEARCH.md).

Každá varianta má ve své složce klikací prototyp `index.html` (jeden soubor bez buildu, do hry se nekopíruje) a snímky ve `screens/`. Pořízené jsou na 390 × 844 a 1440 × 900 s omezeným pohybem, takže ukazují konečný stav animací.
- `?screen=game`: otázka před odpovědí (výchozí). Klik na volbu nebo klávesa 1–4 ukáže výsledek.
- `?screen=answer&pick=b`: výsledek po správné odpovědi, `pick=a|c|d` po chybné.
- `?screen=result`: souhrn hry po 10 otázkách. Vede na něj i tlačítko „Další“ (prototyp ukazuje 10. otázku), z něj „Další hra“ vrací na otázku.

Prototypy berou scény z `public/scenes/`, písmo z `public/fonts/` a varianta C mapu z `../style-variants/europe.js`. Otevírají se přímo ze souborů v repozitáři.

Herní situace: Těžká hra, 10. otázka, Paříž PAR05 „Jak se jmenuje most v záběru?“. Předtím 7 správně a 2 vedle (Kodaň, Oslo), série 4, v sázce stříbrné razítko 1/2. Souhrn: 8/10, 2 ★, nejlepší série 5, odemčený Expert, nově stříbrné razítko Paříž a Budapešť.

| Varianta | Myšlenka | Silná stránka | Riziko |
|---|---|---|---|
| [A · Přístav ve hře](a/) | Současná identita „Denní přístav“ (písek, mořská modř, zlato, galerijní rám, Postcard Serif) převedená do hry. Hmotná tlačítka s hranou, trasa s ✓ a ✗, kroužek času a série na rámu, poštovní otisk přes scénu a sázka, která se na místě změní ve výhru. Souhrn je medaile a „Tvoje cesta“ z pohlednic. | Nejmenší skok od schváleného vzhledu i od testů rozvržení. Scéna je na počítači největší (764 px). Odměny vycházejí z tématu pohlednic. | Písková plocha a papírový panel mohou pořád působit jako „hezká aplikace“. Herní dojem nesou hlavně tlačítka a odměny. Věta po odpovědi zakryje spodní čtvrtinu scény (zvětšení zůstává). |
| [B · Okno do města](b/) | Scéna je svět. Celé pozadí tvoří rozostřená scéna, nad ní plave skleněná lišta, bílá karta otázky a plné modré dlaždice voleb. Na počítači stojí scéna jako jeviště uprostřed a volby po dvou po stranách. Po odpovědi se karta otočí a na scénu se plácne nálepka s konfetami. Souhrn je galerijní stěna deseti scén. | Na první pohled nejvíc hra a nejblíž dnešním portálovým a mobilním kvízům. Každé město dá obrazovce jiné barvy, aniž by vznikl nový obrázek. | Nejdál od schválené palety, má nový akcent (žlutou). Kontrast hran modrých dlaždic proti rozostřenému pozadí závisí na scéně a musí se ověřit u všech 200. Rozmazání stojí výkon, na Chromebooku se pozadí musí rozmazat jednou, ne živě. Scéna na počítači má jen 622 px. |
| [C · Cesta po mapě](c/) | Hrací deska je malovaná mapa Evropy s trasou hry přes všech 10 měst. Scéna leží na mapě jako pohlednice, otázka je letenka a v sázce je okénko na známku. Po odpovědi se známka nalepí a otiskne, špendlík města se odškrtne. Souhrn ukáže celou trasu na mapě. | Téma je nejsilnější a nejoriginálnější: cesta, pohlednice a razítka jsou přímo herní mechanika, ne ozdoba. Odliší hru od ostatních kvízů na portálu. | Nejvíc práce (mapa a trasa na každé obrazovce, přepočet výřezu). Telefon je hustší a jména měst se v pruhu mapy můžou překrývat. Scéna na počítači má 656 px a levý sloupec s mapou je úzký. Námořnické hlavní tlačítko je méně výrazné než zlaté nebo žluté. Pořadí měst ve hře je náhodné, takže tečkovaná trasa v souhrnu se kříží přes celou Evropu a působí neuspořádaně. |

## Doporučení designéra

**Varianta B · Okno do města.** Výtka zní, že hra působí jako formulář. B na ni odpovídá nejzřetelněji a už na snímku telefonu: obrazovka nemá žádnou plochu, která by vypadala jako webová stránka. Rozostřená scéna je všude kolem, volby jsou plné dlaždice a odměna se plácne přímo do obrazu. Zároveň zůstává čistá: jedna karta, jedna řada voleb, jedno žluté tlačítko. Ukazuje tak, že čistý styl a hra jdou dohromady. Postcard Serif, scény ani pravidla obsahu se nemění. Rizika (kontrast hran, výkon rozmazání, menší scéna na počítači) se dají vyřešit při stavbě: přepočítat rozmazané pozadí jednou za otázku a dlaždicím dát bílou vnější linku 2 px.

Pokud má Petrovi zůstat dnešní „Denní přístav“, bezpečná volba je A. Vzhled zachová a herní dojem dodá tlačítky, trasou a odměnami. C doporučuji, jen pokud chce Petr hru výrazně odlišit tématem cesty a počítá s větší prací.
