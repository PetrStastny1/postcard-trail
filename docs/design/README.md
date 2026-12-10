# Vzhled: Postcard Trail

Závazné jsou jen tyto zdroje:

- [STYLE.md](STYLE.md): bible vzhledu (varianta B „Okno do města“, schváleno 9. 12. 2026, odměny a obrazovky mimo hru doplněny 10. 12. 2026), včetně § Odměny, § Obrazovky mimo hru, rozhodnutí o odchylkách od BRIEF a seznamu „Dopad na stavbu“.
- [approved/](approved/): schválené snímky, název `<obrazovka>.<jazyk>.<šířka>x<výška>.png`.
  - `game`: otázka před odpovědí; `answer`: výsledek po správné odpovědi; `answer-wrong`: výsledek po chybné odpovědi; `result`: souhrn hry bez reklam (Basic Launch); `result-rewards`: souhrn s nabídkou „Zdvojit“.
  - Odměny: `help`: okno pomoci (mince a video); `help-noads`: okno pomoci bez reklam; `shop`: obchod se vzhledy; `daily`: denní odměna nad úvodem.
  - Velikosti 390 × 844 a 844 × 390 (pořízené při DPR 2), 1440 × 900, 821 × 462 a 568 × 320 (při DPR 1, aby šla ověřit čitelnost na portálu). Vše s omezeným pohybem, tedy v konečném stavu animací.
  - Obrazovky mimo hru: `title` (úvod), `storage` (úvod s oznámením o úložišti), `levels`, `change` (okno „Nová hra“), `map`, `city` (detail města), `review` (otázka z mapy), `collection`, `postcard` (pohlednice), `challenge` a `challenge-done` (denní výzva dostupná a dnes odehraná), `settings`, `pause`, `elsewhere` („Hra pozastavena“), `map-new` (mapa nového hráče, přiblížená), `zoom` (zvětšení scény) a `loading.en` (načítací obrazovka v `index.html`, jen anglicky). Velikosti 390 × 844 (DPR 2) a 1440 × 900, úvod a úrovně i 821 × 462 (DPR 1).
- [FEEL.md](FEEL.md): odezva, přechody, odměny, stavy a zvuky.
- [assets/ASSETS.md](assets/ASSETS.md): obrázky (B ani odměny žádné nové nepotřebují).
- Předloha vzhledu: klikací prototyp [variants/b/index.html](variants/b/index.html). Parametry `?screen=game|answer|result|shop|daily`, `&pick=a|b|c|d|none` (b je správně, none je timeout), `&state=fifty|loading|error|pause|elsewhere|ad-error|help|help-poor|help-noads|zoom`, načítací obrazovka `?screen=loading` a její chyba `?screen=loading&state=boot-error`, `&ads=0` (bez reklam) a `&doubled` (souhrn po zdvojení). Do hry se nekopíruje, přebírá se jen vzhled.
- Předloha obrazovek mimo hru: [variants/b/screens.html](variants/b/screens.html), `?screen=title|storage|levels|change|map|map-new|city|review|collection|postcard|challenge|challenge-done|settings`.

Bible pokrývá všechny obrazovky. Dřívější směr „Denní přístav“ a jeho podklady (`style-variants/`, `mockup-mix/`, `prototype/`, `check-layout.mjs`) už nejsou předlohou. Jeho popis a snímky jsou v historii gitu.
