// Design prototype, not production code. ?v=d|e &s=game|result|shop &long=2 (longest question and choice)
const Q_=new URLSearchParams(location.search),v=Q_.get('v')||'d',s=Q_.get('s')||'game',long=Q_.get('long'),M=innerWidth<700;
document.head.insertAdjacentHTML('beforeend',`<link rel="stylesheet" href="${v}.css">`);
const I=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`,S=id=>`../../../public/scenes/${id}.webp`,coin='<span class="coin"></span>';
// box in stage px: x,y,w,h + font size
const B=(x,y,w,h,f)=>`style="left:${x}px;top:${y}px;width:${w}px;height:${h}px${f?`;font-size:${f}px`:''}"`;
const RES=[1,0,1,1,0,1,1,1,1];
const CH=long?['Historická budova Slovenského národního divadla','Nová budova Slovenského národního divadla','Reduta','Primaciální palác']:['Pont Neuf','Pont d’Alma','Most Alexandra III.','Pont des Arts'];
const Q=long?'Kterou amsterodamskou kulturní stavbu poznáš podle nízkého oválného křídla a zaobleného proskleného vstupu na Museumplein?':'Jak se jmenuje most v záběru?';
const stage=(w,h,html)=>document.body.insertAdjacentHTML('beforeend',`<div class="stage ${v} ${s} ${M?'m':'w'}" style="width:${w}px;height:${h}px">${html}</div>`);
const pic=(x,y,w,h)=>`<img class="pic" src="${S('PAR05')}" alt="Scéna k otázce" ${B(x,y,w,h)}>`;
const bg=`<img class="bgi" src="img/${v}-${s}-${M?'m':'w'}.webp" alt="">`;
const V={};
V.dgamew=()=>stage(1440,900,`${pic(79,133,630,630)}${bg}<div class="sheen" ${B(80,134,628,628)}></div>
<button class="rb" aria-label="Zavřít" ${B(24,18,56,56)}>${I('x')}</button><button class="rb" aria-label="Pauza" ${B(1360,18,56,56)}>${I('pause')}</button>
<div class="foil" ${B(150,22,150,48,36)} data-c>Paříž</div>
${RES.map((r,i)=>`<span class="stud ${r?'ok':'no'}" style="left:${318+i*718/9}px;top:46px;width:34px;height:34px">${I(r?'check':'x')}</span>`).join('')}<span class="stud cur" style="left:1036px;top:46px;width:47px;height:47px">${I('plane')}</span>
<div class="foil" ${B(1092,22,200,48,25)} data-c data-r>Otázka 10 z 10</div>
<div class="streak" ${B(98,150,90,40,30)}>${I('flame')}4</div>
<div class="stake" ${B(140,706,226,46,19)} data-c>V sázce: <b>&nbsp;stříbrné razítko 1/2</b></div>
<button class="rb zoom" aria-label="Zvětšit scénu" ${B(642,696,52,52)}>${I('maximize-2')}</button>
<div class="lvl" ${B(818,116,160,28,22)}>Těžká</div><h1 class="q" ${B(818,146,long?540:470,124,long?27:44)}>${Q}</h1>
${CH.map((c,i)=>`<span class="num" ${B(802,320+i*102,48,48,27)}>${i+1}</span><button class="choice" ${B(776,300+i*102,624,88,c.length>34?26:30)}>${c}</button>`).join('')}
<button class="joker" ${B(776,716,176,72,27)}><span>50:50</span><small>${coin}30</small></button><button class="joker" ${B(966,716,176,72,27)}><span>+10 s</span><small>${coin}20</small></button>
<div class="time" role="timer" ${B(1222,700,140,140,62)}><span>14<small>sekund</small></span></div>`);
(V[v+s+(M?'m':'w')]||(()=>0))();
