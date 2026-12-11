# Verze 3: malované scény

Zadání: celá obrazovka je jedna malovaná scéna, ne panely na obrázku. Materiály (papír, kůže, mosaz, sklo), teplé světlo, hloubka, vlastní patkové písmo. Pravidla, rozvržení a texty vychází z dnešní hry (`../approved/`).

Snímky: `<d|e>-<game|result|shop>.cs.<390x844|1440x900>.png` (telefon má dvojnásobné rozlišení, počítač 1 : 1; prohlížeč na jemném displeji zobrazí pozadí ve dvojnásobném rozlišení). Prototyp: `index.html?v=d&s=game`, spouští se přes lokální server z kořene repozitáře, scény bere z `public/scenes/`. `&long=2` ukáže nejdelší otázku (120 znaků) a nejdelší volbu. Kód prototypu se do hry nepřebírá.

## D · Psací stůl cestovatele

- **Myšlenka:** pohled shora na psací stůl v pozdním slunci. Hra je to, co na stole leží: obraz v rámu s mosaznými rohy, otázka je dopis s pečetí, volby jsou kožené desky s mosaznou lištou, žolíky visačky na zavazadla, čas kapesní hodinky, trasa kožený pásek s deseti nýty. Na souhrnu jsou města rozložená jako fotografie, obchod jsou vykládané zásuvky.
- **Silné stránky:** všechno je jedna scéna s jedním světlem, stíny a odlesky sedí. Modré a zelené scény proti hnědému stolu vystoupí. Každý předmět má svou funkci, rekvizity navíc jsou jen dole a u krajů.
- **Riziko:** pozadí je obrázek pro danou obrazovku a velikost okna. Ve hře se musí složit z dílů (stůl, rám, desky) podle skutečné šířky, viz `ASSETS.md`. Delší texty se musí vejít do pevných desek.
- **Písmo:** Alegreya 700–900 (OFL, plná čeština), přibalené.
- **Paleta:** ořech `#2b1a10`, koňaková kůže `#5a2f14`, lahvová zeleň `#15412b`, zlato `#f2b94a`, dopisní papír `#f1ddb2`, inkoust `#2a150a`, pečeť `#7a1622`, písmo na kůži `#fff3d6`.

## E · Noční pošta

- **Myšlenka:** přepážka staré pošty po zavírací hodině. Za oknem je město v modrofialovém soumraku s rozostřenými světly, na pultu svítí lucerna. Hra je to, co na poště bývá: obraz v nýtovaném měděném rámu, otázka na štítku balíku, volby jako zásuvky, žolíky jako známky, čas na poštovní váze, trasa v poličce s obálkami. Na souhrnu visí města jako fotografie na provázku před oknem, obchod jsou police.
- **Silné stránky:** studená noc proti teplé lucerně dává hloubku a záři, jakou má předloha. Petrolejové volby se od vínových prken jasně oddělí, scéna vystoupí proti tmavému okolí. Zrcadlová kompozice (obraz vpravo) ji odlišuje od D.
- **Riziko:** tmavší a bohatší na detail než D, v obchodě na telefonu je toho na jedné obrazovce nejvíc. Okno a předměty v rozích potřebují místo, u nízkých oken je musí hra zmenšit nebo vynechat. Pozadí se ve hře složí z dílů stejně jako u D.
- **Písmo:** Fraunces 600–900 (OFL, plná čeština), přibalené.
- **Paleta:** inkoustová noc `#0a1430`, petrolej `#173f48`, vínová `#5a1216`, stará měď `#b0762e`, krémový papír `#f1ddb8`, inkoust `#2a150a`, písmo na tmavém `#fff4e4`.

## Doporučení

**E.** Obě varianty drží stejnou úroveň. E je předloze blíž v tom, co z obrazovky dělá scénu: záře, rozostřené pozadí, studená proti teplé. Volby v ní jsou na první pohled čitelnější, u D je hnědá na hnědé. D je klidnější a jednodušší na složení v kódu, je to bezpečnější volba.

## Jak obrazovka vzniká

1. `render/desk.py` (D) a `render/office.py` (E) postaví scénu v Blenderu (Cycles, modul `bpy`), vyrenderuje ji jednou kamerou a jedním světlem. Druhý průchod vyrobí masku otvorů pro ilustrace.
2. `render/post.py` složí pozadí WebP: v otvorech je průhledné jen se stínem rámu a lupení, pod nimi leží živá ilustrace.
3. `proto.js` položí živé texty, stavy a tlačítka na změřená místa.

Spuštění: `python -m venv venv && venv/bin/pip install bpy numpy pillow`, stáhnout podklady podle `ASSETS.md` (`render/fetch.py`), `render/texgen.py`, pak `R4=<složka s assets> venv/bin/python render/desk.py game w --spp 40 --pct 200 --out out/d-game-w.png` a `render/post.py out/d-game-w.png img/d-game-w.webp`. Pro E stejně s `render/office.py` a u `post.py` navíc záře lucerny `glow=<x>:<y>:<poloměr>:<síla>` (podíly šířky a výšky).
