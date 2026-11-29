# Stockholm: porovnání finálních ilustrací s texty

Zdroj obrázku: `postcard-trail-obrazky/stockholm-nove/STO10.png` (1254 × 1254). Porovnáno s poli Místo, Scéna, Popis scény CS/EN, Po odpovědi CS/EN, Rozlišovací znak a fotopodkladem v `docs/game/cities/stockholm.md` k 29. 11. 2026. Otázky a volby se nemění. STO03 a STO05 byly s obrázky sladěné v PR #8 a tady se znovu neporovnávají. Ostatní scény Stockholmu jsou zástupné.

| ID | Co obrázek ukazuje | Verdikt | Proč a co se změnilo |
| --- | --- | --- | --- |
| STO10 | Úzká štěrková pěšina podél skalní stěny porostlé keři, vpravo tmavé dřevěné zábradlí s pletivem, pod ním keřovitý svah k vodě. Pohled podél široké vodní plochy s vyhlídkovými loděmi k dlouhému vysokému obloukovému mostu v dálce, vlevo pod mostem zelený ostrov, vpravo protější břeh s domy. Nahoře na svahu vlevo několik starších domů a dřevěný plot. Radnice, Gamla stan, výtah ani ulice v záběru nejsou. | sedí, přepsán jen fotopodklad | Místo, Scéna, Popis scény CS/EN, Po odpovědi CS/EN i Rozlišovací znak odpovídají obrázku: pěšina se zábradlím na skalním svahu vysoko nad zátokou, výhled na západ po Riddarfjärdenu k Långholmenu a mostu Västerbron. Popis scény nejmenuje Monteliusvägen ani odpověď jiné zastávky Stockholmu (pěšina, zábradlí, zátoka a most jsou popsané tvarem). Fotopodklad `visitstockholm.com/o/monteliusvagen/` ukazuje z vyhlídky pohled na severovýchod na Riddarholmen s kostelem, tedy jiný záběr a navíc odpověď STO09; nahrazen fotografií z Wikimedia Commons [File:Monteliusvägen.jpg](https://commons.wikimedia.org/wiki/File:Monteliusv%C3%A4gen.jpg) (Holger Ellgaard, 2009, CC BY-SA 3.0, kategorie „Views from Monteliusvägen“ a „Remote views of Västerbron“), která ukazuje z Monteliusvägen pohled na západ po Riddarfjärdenu k Västerbron s Långholmenem vlevo. Místní zdroj (visitstockholm) zůstává. Ve větě „Ověřeno“ v záhlaví souboru odstraněno „STO10 čeká na novou ilustraci“. Texty v `src/content/routes/stockholm.json` přegenerované importem. |

## Nové fotografické podklady

- STO10: [File:Monteliusvägen.jpg](https://commons.wikimedia.org/wiki/File:Monteliusv%C3%A4gen.jpg) místo `https://www.visitstockholm.com/o/monteliusvagen/`.

## Kontrola úniku

Popis scény CS/EN a Scéna STO10 porovnány s názvy správných voleb všech zastávek Stockholmu (Stortorget, Královská opera, Gamla stan, Královský palác, Skeppsbron, Mariatorget, Västerlånggatan, Stockholmská radnice, Kostel na Riddarholmenu, Monteliusvägen) a jejich synonymy. Žádný název ani synonymum v nich není; Scéna radnici a Gamla stan jmenuje jen jako to, co se nemá zabírat, a v UI se nezobrazuje.
