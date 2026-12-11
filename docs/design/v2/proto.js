// Design prototype, not production code. ?v=a|b|c  &s=game|result|shop  &long=1 (longest choice)
const P = new URLSearchParams(location.search), v = P.get('v') || 'a', s = P.get('s') || 'game';
document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${v}.css">`);
document.body.className = `v-${v} s-${s}`;
const I = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const S = id => `../../../public/scenes/${id}.webp`;
const coin = '<span class="coin" aria-hidden="true"></span>';
const RES = [1, 0, 1, 1, 0, 1, 1, 1, 1];
const dot = (r, cur, icon = 'plane', n = '') => cur ? `<li class="dot cur" data-n="${n}">${I(icon)}</li>` : `<li class="dot ${r ? 'ok' : 'no'}" data-n="${n}">${I(r ? 'check' : 'x')}</li>`;
const NAMES = 'Lisabon Kodaň Řím Budapešť Oslo Londýn Vídeň Amsterdam Praha Paříž'.split(' ');
const route = `<ol class="route">${RES.map((r, i) => dot(r, 0, '', NAMES[i])).join('')}${dot(0, 1, 'plane', NAMES[9])}</ol>`;
const head = (mid, right = '') => `<header class="top"><button class="rb close" aria-label="Zavřít">${I('x')}</button><div class="bar">${mid}</div>${right}</header>`;
const CH = P.get('long') ? P.get('long') === '2' ? ['Historická budova Slovenského národního divadla', 'Nová budova Slovenského národního divadla', 'Reduta', 'Primaciální palác'] : ['Katedrála sv. Michaela a Guduly', 'Notre-Dame du Sablon', 'Bazilika Nejsvětějšího Srdce', 'Kostel sv. Kateřiny'] : ['Pont Neuf', 'Pont d’Alma', 'Most Alexandra III.', 'Pont des Arts'];
const Q = P.get('long') === '2' ? 'Kterou amsterodamskou kulturní stavbu poznáš podle nízkého oválného křídla a zaobleného proskleného vstupu na Museumplein?' : 'Jak se jmenuje most v záběru?';
if (Q.length > 60) document.body.classList.add('longq');
if (Math.max(...CH.map(c => c.length)) > 34) document.body.classList.add('longc');
const CITIES = [['LIS06', 'Lisabon', 1], ['CPH05', 'Kodaň', 0], ['ROM07', 'Řím', 1], ['B06', 'Budapešť', 1], ['OSL06', 'Oslo', 0], ['LON06', 'Londýn', 1], ['VIE07', 'Vídeň', 1], ['AMS05', 'Amsterdam', 1], ['P06', 'Praha', 1], ['PAR05', 'Paříž', 1]];
const flap = (t, c = '') => `<span class="flaps ${c}" aria-label="${t}">${[...t].map(x => `<b class="flap" aria-hidden="true">${x}</b>`).join('')}</span>`;

const game = () => `
${head(`<span class="city">Paříž</span>${route}<span class="qn">Otázka <b>10</b> z 10</span>`, `<button class="rb pause" aria-label="Pauza">${I('pause')}</button>`)}
<main>
  <section class="q plate"><span class="lvl">Těžká</span><h1>${Q}</h1></section>
  <div class="timer" role="timer" aria-label="Zbývá 14 sekund"><i class="arc"></i><i class="needle"></i><span class="num">${v === 'b' ? flap('14') : '<b>14</b>'}<small>s</small></span></div>
  <section class="scene"><div class="frame"><img src="${S('PAR05')}" alt="Scéna k otázce"></div>
    <div class="streak">${I('flame')}<b>4</b></div>
    <div class="stake">${I('stamp')}<span>V sázce: <b>stříbrné razítko 1/2</b></span></div>
    <button class="rb zoom" aria-label="Zvětšit scénu">${I('maximize-2')}</button></section>
  <section class="choices">${CH.map((c, i) => `<button class="choice"><span class="key">${i + 1}</span><span class="txt">${c}</span></button>`).join('')}</section>
  <section class="help"><button class="joker"><b>50:50</b><span class="price">${coin}30</span></button><button class="joker"><b>+10 s</b><span class="price">${coin}20</span></button></section>
</main>`;

const result = () => `
${head(`<span class="city">Hra dokončena</span><span class="qn">Těžká</span>`)}
<main>
  <section class="cities">${CITIES.map(([id, n, ok], i) => `<figure class="stop ${ok ? 'good' : 'bad'}"><span class="ord">${i + 1}</span><div class="frame"><img src="${S(id)}" alt=""></div><figcaption>${n}</figcaption><span class="dot ${ok ? 'ok' : 'no'}">${I(ok ? 'check' : 'x')}</span></figure>`).join('')}</section>
  <section class="score plate"><div class="stars"><i class="star"></i><i class="star big"></i><i class="star off"></i></div><div class="sum">${v === 'b' ? flap('8') : '<b>8</b>'}<small>/10</small></div>
    <div class="chips"><span class="chip">${I('flame')}Nejlepší série 5</span><span class="chip hot">${I('lock-open')}Odemčeno: Expert · 18 s</span></div></section>
  <section class="purse plate"><div class="gain">${coin}<div><b>+71 mincí</b><small>máš 94</small></div><button class="btn2 dbl">${I('clapperboard')}Zdvojit +26</button></div>
    <p class="sub">Odpovědi a hvězdy 26 · nové kusy 20 · odemčený Expert 25</p>
    <button class="next"><span class="thumb"><img src="${S('PAR05')}" alt=""></span><span class="nt"><b>Mosazná lišta</b><small>zbývá 6 mincí</small></span><span class="prog"><i></i></span>${I('chevron-right')}</button></section>
  <section class="news"><div class="new"><span class="mark"><img src="${S('PAR01')}" alt=""></span><span><b>Paříž</b><small>stříbrné razítko</small></span></div><div class="new"><span class="mark"><img src="${S('B01')}" alt=""></span><span><b>Budapešť</b><small>stříbrné razítko</small></span></div></section>
  <p class="near">Nejblíž: <b>Kodaň a Lisabon</b> · stříbrné razítko 1/2</p>
  <section class="acts"><button class="cta">Další hra · Těžká</button><button class="btn2">Jiná úroveň</button><button class="btn2">Sbírka</button></section>
</main>`;

const st = { own: '<em class="own">Máš</em>', use: `<em class="use">${I('check')}Používáš</em>`, buy: p => `<em class="buy">${coin}${p}</em>`, lock: p => `<em class="lk">${I('lock')}${p}</em>` };
const it = (k, art, n, e, cl = '') => `<button class="item ${k} ${cl}"><span class="art">${art}</span><b>${n}</b>${e}</button>`;
const mk = i => `<span class="mk">${I(i)}</span>`, fr = c => `<span class="fr ${c}"><img src="${S('PAR05')}" alt=""></span>`, cd = c => `<span class="cd ${c}"><i></i></span>`;
const shop = () => `
${head(`<span class="city">Obchod</span><span class="bal">${coin}<b>120</b></span>`)}
<main>
  <section class="preview"><div class="frame brass"><img src="${S('PAR05')}" alt="Náhled rámu Mosazná lišta"></div><div class="pv"><ol class="route">${[1, 1, 1, 1].map(r => dot(r)).join('')}${dot(0, 1, 'train-front')}</ol><div class="q plate"><span class="lvl">Těžká</span><h1>${Q}</h1></div></div></section>
  <section class="cat plate">
    <h2>Značka na trase</h2><div class="row">${it('m', mk('plane'), 'Letadlo', st.own) + it('m', mk('train-front'), 'Vlak', st.use, 'on') + it('m', mk('sailboat'), 'Jachta', st.lock(200), 'locked') + it('m', mk('cable-car'), 'Lanovka', st.lock(400), 'locked')}</div>
    <h2>Rám scény</h2><div class="row">${it('f', fr('white'), 'Bílý okraj', st.use, 'on') + it('f', fr('brass'), 'Mosazná lišta', st.buy(100), 'sel') + it('f', fr('air'), 'Letecká pošta', st.lock(500), 'locked')}</div>
    <h2>Motiv karty otázky</h2><div class="row">${it('c', cd('plain'), 'Bílá', st.use, 'on') + it('c', cd('tick'), 'Letenka', st.lock(150), 'locked') + it('c', cd('grid'), 'Poledníky', st.lock(300), 'locked')}</div>
    <div class="buybar"><span><b>Mosazná lišta</b><small>rám scény</small></span><button class="cta">Koupit za ${coin}100</button></div>
  </section>
</main>`;
document.body.insertAdjacentHTML('beforeend', `<div class="bg"></div><div class="screen">${{ game, result, shop }[s]()}</div>`);
