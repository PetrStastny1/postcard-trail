# Oslo: porovnání finálních ilustrací s texty

Zdroj obrázků: `postcard-trail-obrazky/hotove/OSL01.png` až `OSL10.png` (1254 × 1254). Porovnáno s poli Scéna a Popis scény v `docs/game/cities/oslo.md` k 29. 11. 2026. Otázky a volby se nemění.

| ID | Co obrázek ukazuje | Verdikt | Proč a co se změnilo |
| --- | --- | --- | --- |
| OSL01 | Z lávky přes kovové zábradlí šikmý pohled na kolejiště s trolejovým vedením, za ním řada štíhlých různě vysokých výškových domů s mezerami. | sedí | Beze změny. |
| OSL02 | Tmavá galerijní stěna, otevřená dvířková vitrína s malbou postavy s rukama u tváře u šikmého zábradlí pod zvlněnou oranžovou oblohou, vedle zavřené vitríny a návštěvnice. Štítek s názvem není vidět. | sedí | Beze změny. |
| OSL03 | Bílá šikmá střešní plocha vystupující od vody k prosklenému hlavnímu objemu, po rampě chodí lidé, západ slunce. | sedí | Beze změny (pohlednice). |
| OSL04 | Vysoký hranol s žebrovaným pláštěm, jehož horní část se lomí nad vodu, prosklené přízemí, nábřežní promenáda s chodci a cyklistou. | sedí | Beze změny. |
| OSL05 | Z dlážděného nábřeží s pacholaty pohled na dlouhou kamennou hradbu nad vodou, nad ní hradní budovy se zelenými věžemi a stromy. | přepsáno (únik odpovědi) | Záběr sedí, ale pole Scéna a Popis scény CS/EN obsahovaly „stavby hradu / castle buildings“; pevnost Akershus se norsky jmenuje i Akershus slott (Akershus Castle), slovo je tedy synonymum správné volby. Nahrazeno tím, co obrázek ukazuje: „cihlové a kamenné budovy se zelenými věžemi / brick and stone buildings with green spires“. „Obranný val / defensive embankment“ neseděl s obrázkem, který ukazuje kamennou hradbu přímo nad vodou: Scéna a Popis scény CS/EN přepsány na „Dlouhá kamenná hradba nad vodou, na ní cihlové a kamenné budovy se zelenými špičatými věžemi / A long stone rampart above the water, topped by brick and stone buildings with green spires“, Scéna doplněna o nábřeží s pacholaty. Ze stejného důvodu přepsána věta Po odpovědi CS/EN: „dlouhý obranný val se stavbami hradu nad přístavem / a long defensive embankment with castle buildings overlooking the harbour“ nahrazeno „dlouhá kamenná hradba pevnosti Akershus nad vodou a na ní hradní budovy se zelenými věžemi / the long stone wall of Akershus Fortress above the water, topped by castle buildings with green spires“; přístav (lodě, mola) obrázek neukazuje, jen volnou vodu. Místo „pod zelenými valy / below the green ramparts“ sedí: nad hradbou jsou travnaté zelené svahy. Místo a fotopodklad beze změny. |
| OSL06 | Z nábřeží s pacholaty pohled podél širokého mola: žlutá budova se stupňovitým štítem, nízké provozní budovy, za nimi zelený skalnatý svah s hradbami, u mola trajekt. | přepsáno | Záběr sedí, ale anglický Popis scény „green fortress ramparts“ a pole Scéna („Od Akershusstranda … val pevnosti“) jmenovaly odpověď OSL05 Akershus Fortress. Anglický popis zkrácen na „green ramparts“ (český „zelené hradby“ zůstává), Scéna přepsána podle obrázku bez názvu. Místo, Po odpovědi a fotopodklad beze změny. Otázka OSL06 „below Akershus Fortress / pod hradem Akershus“ se podle zadání nemění a z otevřených otázek je vyřazena; jmenuje odpověď dřívější zastávky OSL05, takže nic neprozrazuje. |
| OSL07 | Večerní pohled přes vodu na cihlovou budovu se dvěma masivními věžemi, hodinami a sochami na průčelí, nábřeží s pacholaty. | sedí | Beze změny. |
| OSL08 | Dlouhý kamenný blok s prosvětleným skleněným horním pásem, velká okna v přízemí, tramvajové koleje před budovou. | sedí | Beze změny. |
| OSL09 | Ze zakřivené lávky s kovovým zábradlím pohled podél mola: cihlové a prosklené domy s markýzami, plachetnice v přístavu, v pozadí dvě hranaté cihlové věže. | přepsáno | Záběr sedí, ale Popis scény i Scéna jmenovaly „radniční věže / city hall towers“, tedy odpověď OSL07. Přepsána Scéna a Popis scény CS/EN („dvě cihlové věže / two brick towers“). Otázka OSL09 „twin city hall towers“ se podle zadání nemění; jmenuje odpověď dřívější zastávky OSL07, takže nic neprozrazuje. Po odpovědi, Rozlišovací znak a fotopodklad beze změny. |
| OSL10 | Noční průhled mezi dvěma budovami s dřevěným obkladem na nízké dřevěné stavby pod velkou prohnutou skleněnou střechou u vody, promenáda se zábradlím. | sedí | Beze změny. |

## Nové fotografické podklady

Žádné. U všech zastávek zůstává fotopodklad, protože obrázek ukazuje stejný záběr.

## Druhá kontrola úniku

Pole Scéna a Popis scény CS/EN všech 10 zastávek znovu porovnána s názvy správných voleb všech zastávek města (celý název, jednoznačná část, synonymum, překlad), ručně a skriptem nad `src/content/routes/*.json` a markdownem. Přepsané zastávky jsou v tabulce výše s verdiktem „přepsáno (únik odpovědi)“. Ponechané hraniční případy:

- OSL05 „kamenná hradba / stone rampart“ a OSL06 „hradby / ramparts“: viditelné opevnění popsané tvarem, ne název pevnosti.
- OSL09 „molo / quay“: norské „brygge“ ve volbě Aker Brygge znamená molo, ale volba ho nepřekládá, molo je hlavní viditelná stopa a jmenuje ho i otázka. Ponecháno.
- OSL09 „dvě cihlové věže / two brick towers“: viditelné věže radnice (odpověď OSL07) popsané tvarem, ne jménem.

## Otevřené otázky pro Petra

- OSL02: otázka „Which work by Munch … / Které Munchovo dílo …“ obsahuje „Munch“, jednoznačnou část správné volby OSL04 Muzeum MUNCH / MUNCH Museum. Návrh: „Which famous painting is on view in the case? / Který slavný obraz je právě ve vitríně?“, volby zůstávají.
