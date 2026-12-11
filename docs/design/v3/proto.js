// Design prototype, not production code. ?v=d|e &s=game|result|shop &long=2 (longest question and choice)
const Q_=new URLSearchParams(location.search),v=Q_.get('v')||'d',s=Q_.get('s')||'game',long=Q_.get('long'),M=innerWidth<700;
document.head.insertAdjacentHTML('beforeend',`<link rel="stylesheet" href="${v}.css">`);
const I=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`,S=id=>`../../../public/scenes/${id}.webp`,coin='<span class="coin"></span>';
// box in px: x,y,w,h + font size. Phone boxes use the same units as the 2x phone scene, halved by k.
const k=M?.5:1,B=(x,y,w,h,f,x_='')=>`style="left:${x*k}px;top:${y*k}px;width:${w*k}px;height:${h*k}px${f?`;font-size:${f*k}px`:''};${x_}"`;
const RES=[1,0,1,1,0,1,1,1,1];
const CH=long?['Historická budova Slovenského národního divadla','Nová budova Slovenského národního divadla','Reduta','Primaciální palác']:['Pont Neuf','Pont d’Alma','Most Alexandra III.','Pont des Arts'];
const Q=long?'Kterou amsterodamskou kulturní stavbu poznáš podle nízkého oválného křídla a zaobleného proskleného vstupu na Museumplein?':'Jak se jmenuje most v záběru?';
const [W,H]=M?[390,844]:[1440,900];
const stage=(pics,html)=>document.body.insertAdjacentHTML('beforeend',`<div class="stage ${v} ${s} ${M?'m':'w'}" style="width:${W}px;height:${H}px">${pics}<img class="bgi" src="img/${v}-${s}-${M?'m':'w'}.webp" alt="">${html}</div>`);
const pic=(x,y,w,h,id='PAR05',rot=0)=>`<img class="pic" src="${S(id)}" alt="" ${B(x,y,w,h,0,rot?`transform:rotate(${rot}deg)`:'')}>`;
const lift=(x,y,z=.22)=>{const c=M?[390,844,40]:[720,450,28],q=1+z/(c[2]-z);return[c[0]+(x-c[0])*q,c[1]+(y-c[1])*q]};
const btn=(cls,ic,label,x,y,d,f)=>`<button class="rb ${cls}" aria-label="${label}" ${B(lift(x,y)[0]-d/2,lift(x,y)[1]-d/2,d,d,f)}>${I(ic)}</button>`;
const stud=(x,y,d,st,ic)=>`<span class="stud ${st}" style="left:${x*k}px;top:${y*k}px;width:${d*k}px;height:${d*k}px;font-size:${d*k*(st=='cur'?.56:.54)}px">${I(ic||(st=='ok'?'check':'x'))}</span>`;
const route=(x0,x1,y,d,d2)=>RES.map((r,i)=>stud(...lift(x0+i*(x1-x0)/9,y,.2),d,r?'ok':'no')).join('')+stud(...lift(x1,y,.2),d2,'cur','plane');
const ring=(x,y,r,f)=>`<svg class="ring" ${B(x-r,y-r,2*r,2*r)} viewBox="-50 -50 100 100"><circle r="44" pathLength="100" stroke-dasharray="${f} 100"/></svg>`;
const D={};
D.gamew=()=>stage(pic(79,133,630,630),`<div class="sheen" ${B(80,134,628,628)}></div>${btn('','x','Zavřít',52,46,56,26)}${btn('','pause','Pauza',1388,46,56,24)}
<div class="foil c" ${B(150,22,170,48,38)}>Paříž</div>${route(318,1036,46,34,47)}<div class="foil c r" ${B(1072,22,226,48,26)}>Otázka 10 z 10</div>
<div class="streak" ${B(98,152,98,48,27)}>${I('flame')}4</div><div class="stake c" ${B(169,693,226,48,18)}>V sázce: <b>&nbsp;stříbrné razítko 1/2</b></div>${btn('ink','maximize-2','Zvětšit scénu',664,718,56,24)}
<div class="lvl c" ${B(820,114,160,28,22)}>Těžká</div><h1 class="q${long?" lq":""}" ${B(820,144,long?520:490,126,long?26:46)}>${Q}</h1>
${CH.map((c,i)=>`<span class="num" ${B(802,320+i*102,48,48,28)}>${i+1}</span><button class="choice" ${B(776,300+i*102,624,88,c.length>34?26:32)}>${c}</button>`).join('')}
${[['50:50',30],['+10 s',20]].map(([t,p],i)=>`<button class="joker" ${B(776+i*190,716,176,72,28)}><span>${t}</span><small>${coin}${p}</small></button>`).join('')}
${ring(1292,770,66,58)}<div class="time" role="timer" ${B(1222,700,140,140,60)}><span>14<small>sekund</small></span></div>`);
D.gamem=()=>stage(pic(76,168,628,628),`<div class="sheen" ${B(78,170,624,624)}></div>${btn('','x','Zavřít',58,60,96,42)}${btn('','pause','Pauza',722,60,96,40)}
<div class="foil c" ${B(146,20,220,56,44)}>Paříž</div><div class="foil c r" ${B(380,20,254,56,32)}>Otázka 10 z 10</div>${route(164,616,100,29,39)}
<div class="streak" ${B(92,184,98,52,34)}>${I('flame')}4</div><div class="stake c" ${B(150,736,356,52,27)}>V sázce: <b>&nbsp;stříbrné razítko 1/2</b></div>${btn('ink','maximize-2','Zvětšit scénu',648,740,88,36)}
<div class="lvl c" ${B(64,847,200,34,30)}>Těžká</div><h1 class="q${long?" lq":""}" ${B(64,long?876:880,long?682:600,122,long?32.5:50)}>${Q}</h1>
${CH.map((c,i)=>`<span class="num" ${B(50,1041+i*101,48,48,32)}>${i+1}</span><button class="choice" ${B(24,1018+i*101,732,94,c.length>34?34:38)}>${c}</button>`).join('')}
${[['50:50',30],['+10 s',20]].map(([t,p],i)=>`<button class="joker" ${B(30+i*254,1430,232,96,37)}><span>${t}</span><small>${coin}${p}</small></button>`).join('')}
${ring(660,1530,77,58)}<div class="time" role="timer" ${B(580,1450,160,160,72)}><span>14<small>sekund</small></span></div>`);
const CITIES=[['LIS06','Lisabon',1],['CPH05','Kodaň',0],['ROM07','Řím',1],['B06','Budapešť',1],['OSL06','Oslo',0],['LON06','Londýn',1],['VIE07','Vídeň',1],['AMS05','Amsterdam',1],['P06','Praha',1],['PAR05','Paříž',1]],ROT=[-2,1.2,-.8,1.6,-1.2,1.4,-1.6,.8,-1,1.8];
const T=(x,y,w,h,f,cls,t)=>`<div class="${cls}" ${B(x,y,w,h,f)}>${t}</div>`;
// photo card x,y,w,h: picture inset b, caption foot
const photos=(x0,dx,y0,dy,w,h,b,foot,rk,f)=>CITIES.map(([id,n,ok],i)=>{const x=x0+(i%5)*dx,y=y0+(i/5|0)*dy,r=-ROT[i]*rk;return[pic(x+b,y+b,w-2*b,h-b-foot,id,r),`<div class="cap c m0" ${B(x,y,w,h,0,`transform:rotate(${r}deg)`)}><b style="height:${foot*k}px;font-size:${f*k}px">${n}</b><span class="stud ${ok?'ok':'no'}" style="left:${(w-b-8)*k}px;top:${(b+6)*k}px;width:${(M?40:32)*k}px;height:${(M?40:32)*k}px;font-size:${(M?22:17)*k}px">${I(ok?'check':'x')}</span></div>`]});
const two=(a,b)=>`<span class="two"><b>${a}</b><small>${b}</small></span>`;
D.resultw=()=>{const ph=photos(36,145.5,98,180,134,168,8,42,1,19);stage(ph.map(p=>p[0]).join('')+pic(76,498,88,108,'PAR01')+pic(418,498,88,108,'B01'),`${ph.map(p=>p[1]).join('')}${btn('','x','Zavřít',52,46,56,26)}
${T(150,22,420,48,38,'foil c','Hra dokončena')}${T(1180,22,180,48,28,'foil c r','Těžká')}
${T(196,512,180,84,26,'c',two('Paříž','stříbrné razítko'))}${T(538,512,190,84,26,'c',two('Budapešť','stříbrné razítko'))}${T(60,629,670,30,20,'c near','Nejblíž:&nbsp;<b>Kodaň a Lisabon</b>&nbsp;· stříbrné razítko 1/2')}
<button class="next foil" ${B(36,682,716,98,22)}><img src="${S('PAR05')}" alt="" ${B(34,30,38,38)}><span class="two"><b>Mosazná lišta</b><small>zbývá 6 mincí</small></span><span class="prog"><i></i></span>${I('chevron-right')}</button>
${T(890,212,400,122,120,'score','8<small>/10</small>')}${T(818,336,194,44,20,'chip c',I('flame')+'Nejlepší série 5')}${T(1026,336,336,44,20,'chip c',I('lock-open')+'Odemčeno: Expert · 18 s')}
${T(924,428,220,84,27,'foil c',two('+71 mincí','máš 94'))}<button class="joker dbl c" ${B(1160,436,222,76,24)}>${I('clapperboard')}Zdvojit +26</button>${T(806,525,570,34,18.5,'foil c lite','Odpovědi a hvězdy 26 · nové kusy 20 · odemčený Expert 25')}
<button class="cta" ${B(776,584,624,88,34)}>Další hra · Těžká</button><button class="sec" ${B(776,690,308,76,25)}>Jiná úroveň</button><button class="sec" ${B(1092,690,308,76,25)}>Sbírka</button>`)};
D.resultm=()=>{const ph=photos(26,147,424,182,138,174,8,44,.6,26);stage(ph.map(p=>p[0]).join('')+pic(57,808,70,88,'PAR01')+pic(403,808,70,88,'B01'),`${ph.map(p=>p[1]).join('')}${btn('','x','Zavřít',58,62,96,42)}
${T(152,30,380,64,42,'foil c','Hra dokončena')}${T(560,30,164,64,34,'foil c r','Těžká')}
${T(190,242,400,100,112,'score','8<small>/10</small>')}${T(54,344,266,50,27,'chip c',I('flame')+'Nejlepší série 5')}${T(332,344,394,50,27,'chip c',I('lock-open')+'Odemčeno: Expert · 18 s')}
${T(152,812,236,88,31,'c',two('Paříž','stříbrné razítko'))}${T(498,812,236,88,31,'c',two('Budapešť','stříbrné razítko'))}${T(48,908,700,40,26,'c near','Nejblíž:&nbsp;<b>Kodaň a Lisabon</b>&nbsp;· stříbrné razítko 1/2')}
${T(152,988,270,94,36,'foil c',two('+71 mincí','máš 94'))}<button class="joker dbl c" ${B(438,990,298,94,32)}>${I('clapperboard')}Zdvojit +26</button>${T(50,1077,690,36,26,'foil c lite','Odpovědi a hvězdy 26 · nové kusy 20 · odemčený Expert 25')}
<button class="next foil" ${B(24,1138,732,100,30)}><img src="${S('PAR05')}" alt="" ${B(38,30,40,40)}><span class="two"><b>Mosazná lišta</b><small>zbývá 6 mincí</small></span><span class="prog"><i></i></span>${I('chevron-right')}</button>
<button class="cta" ${B(24,1252,732,104,44)}>Další hra · Těžká</button><button class="sec" ${B(24,1366,362,94,34)}>Jiná úroveň</button><button class="sec" ${B(394,1366,362,94,34)}>Sbírka</button>`)};
const st={own:'<em>Máš</em>',use:`<em class="use">${I('check')}Používáš</em>`,buy:p=>`<em class="buy">${coin}${p}</em>`,lock:p=>`<em>${I('lock')}${coin}${p}</em>`};
const G=[['Značka na trase',[['Letadlo',st.own,'plane'],['Vlak',st.use,'train-front'],['Jachta',st.lock(200),'sailboat'],['Lanovka',st.lock(400),'cable-car']]],['Rám scény',[['Bílý okraj',st.use],['Mosazná lišta',st.buy(100)],['Letecká pošta',st.lock(500)]]],['Motiv karty otázky',[['Bílá',st.use],['Letenka',st.lock(150)],['Poledníky',st.lock(300)]]]];
const shelves=(x0,gap,h,art,tb,fh,fn,rows)=>G.map(([t,its],g)=>{const [y,hy,w]=rows[g];return T(x0,hy,500,fh*1.3,fh,'foil c',t)+its.map(([n,e,ic],i)=>{const x=x0+i*(w+gap);return`<button class="item ${/lock|M18|coin"><\/span>[2-5]/.test(e)&&!e.includes('buy')?'locked':''}" ${B(x,y,w,h,fn)}><span style="top:${tb*k}px"><b>${n}</b>${e}</span></button>`}).join('')}).join('');
const mini=(y,x0,w,gap,art,r)=>[0,1,2].map(i=>pic(x0+i*(w+gap)+w/2-r,y+art-r,2*r,2*r)).join('');
D.shopw=()=>stage(pic(75,131,470,470)+mini(356,628,244,12,50,29),`<div class="sheen" ${B(76,132,468,468)}></div>${btn('','x','Zavřít',52,46,56,26)}${T(150,22,320,48,38,'foil c','Obchod')}${T(1200,22,160,48,32,'foil c r',coin+'&nbsp;120')}
${[110,210,310,410].map(x=>stud(...lift(x,688,.2),28,'ok')).join('')}${stud(...lift(510,688,.2),39,'cur','train-front')}${T(72,752,200,26,20,'lvl c','Těžká')}<h2 class="q" ${B(72,780,460,56,34)}>Jak se jmenuje most v záběru?</h2>
${shelves(628,12,150,50,99,23,19,[[138,104,180],[356,322,244],[574,540,244]])}
${T(654,760,300,82,23,'c',two('Mosazná lišta','rám scény'))}<button class="cta" ${B(990,754,414,94,32)}><span>Koupit za</span>${coin}<span>100</span></button>`);
D.shopm=()=>stage(pic(53,149,302,302)+mini(834,44,222,12,64,38),`<div class="sheen" ${B(54,150,300,300)}></div>${btn('','x','Zavřít',58,62,96,42)}${T(152,30,320,64,42,'foil c','Obchod')}${T(540,30,184,64,40,'foil c r',coin+'&nbsp;120')}
${[434,504.5,575,645.5].map(x=>stud(...lift(x,168,.2),27,'ok')).join('')}${stud(...lift(716,168,.2),37,'cur','train-front')}${T(430,246,250,40,30,'lvl c','Těžká')}<h2 class="q" ${B(430,288,300,160,40)}>Jak se jmenuje most v záběru?</h2>
${shelves(44,12,214,64,132,32,28,[[542,499,164],[834,791,222],[1126,1083,222]])}
${T(54,1382,290,92,31,'c',two('Mosazná lišta','rám scény'))}<button class="cta" ${B(366,1374,390,108,36)}><span>Koupit za</span>${coin}<span>100</span></button>`);
// ---------- E: night counter of an old post office
const E={};
const gauge=(x,y,r,f)=>`<svg class="gauge" ${B(x-r,y-r,2*r,r)} viewBox="-50 -50 100 50"><path d="M-41 0A41 41 0 0 1 41 0" pathLength="100" stroke-dasharray="${f} 100"/></svg>`;
const game=(o)=>CH.map((c,i)=>`<span class="num" ${B(o.x+26,o.y+i*o.d+o.h/2-24,48,48,M?32:28)}>${i+1}</span><button class="choice" ${B(o.x,o.y+i*o.d,o.w,o.h,c.length>34?(M?33:25):(M?37:31))}>${c}</button>`).join('');
const jok=b=>[['50:50',30],['+10 s',20]].map(([t,p],i)=>`<button class="joker" ${B(...b[i],M?32:23)}><span>${t}</span><small>${coin}${p}</small></button>`).join('');
E.gamew=()=>stage(pic(769,141,594,594),`<div class="sheen" ${B(770,142,592,592)}></div>${btn('','x','Zavřít',50,46,56,26)}${btn('','pause','Pauza',1390,46,56,24)}
${T(108,17,186,60,32,'foil c mid','Paříž')}${T(1046,17,288,60,25,'foil c mid','Otázka 10 z 10')}${RES.map((r,i)=>stud(337+i*74,46,32,r?'ok':'no')).join('')}${stud(1003,46,44,'cur','plane')}
<div class="streak" ${B(786,158,98,48,25)}>${I('flame')}4</div>${T(836,673,244,52,17,'stake c','V sázce:&nbsp;<b>stříbrné razítko 1/2</b>')}${btn('ink','maximize-2','Zvětšit scénu',1316,690,56,24)}
${T(80,130,160,26,20,'lvl c','Těžká')}<h1 class="q${long?" lq":""}" ${B(80,158,long?452:400,106,long?22:42)}>${Q}</h1>${game({x:38,y:302,d:98,w:602,h:90})}${jok([[40,702,156,70],[212,702,156,70]])}
${gauge(494,846,122,58)}<div class="time" role="timer" ${B(424,770,140,66,48)}><span>14<small>sekund</small></span></div>`);
E.gamem=()=>stage(pic(67,163,646,646),`<div class="sheen" ${B(68,164,644,644)}></div>${btn('','x','Zavřít',56,62,96,42)}${btn('','pause','Pauza',724,62,96,40)}
${T(142,20,220,52,38,'foil c','Paříž')}${T(380,20,262,52,30,'foil c r','Otázka 10 z 10')}${RES.map((r,i)=>stud(145.2+i*54.4,101,29,r?'ok':'no')).join('')}${stud(634.8,101,38,'cur','plane')}
<div class="streak" ${B(86,184,98,52,32)}>${I('flame')}4</div>${T(136,734,362,52,26,'stake c','V sázce:&nbsp;<b>stříbrné razítko 1/2</b>')}${btn('ink','maximize-2','Zvětšit scénu',650,746,88,36)}
${T(56,828,150,40,25,'lvl tag c mid','Těžká')}<h1 class="q${long?" lq":""}" ${B(60,long?870:876,long?622:560,136,long?32:50)}>${Q}</h1>${game({x:24,y:1038,d:92,w:732,h:88})}${jok([[28,1416,208,88],[256,1416,208,88]])}
${gauge(634,1560,126,58)}<div class="time" role="timer" ${B(554,1482,160,70,53)}><span>14<small>sekund</small></span></div>`);
const nextBtn=(x,y,w,h,f,ix,iy,is)=>`<button class="next foil" ${B(x,y,w,h,f)}><img src="${S('PAR05')}" alt="" ${B(ix-x,iy-y,is,is)}><span class="two"><b>Mosazná lišta</b><small>zbývá 6 mincí</small></span><span class="prog"><i></i></span>${I('chevron-right')}</button>`;
E.resultw=()=>{const ph=photos(712,141.2,117,203,118,170,8,42,.6,18);stage(ph.map(p=>p[0]).join('')+pic(737,545,70,82,'PAR01')+pic(1075,545,70,82,'B01'),`${ph.map(p=>p[1]).join('')}${btn('','x','Zavřít',50,46,56,26)}
${T(108,17,440,60,34,'foil c mid','Hra dokončena')}${T(1062,17,272,60,28,'foil c mid','Těžká')}
${T(92,222,400,104,94,'score','8<small>/10</small>')}${T(62,328,170,44,17.5,'chip c',I('flame')+'Nejlepší série 5')}${T(240,328,282,44,17.5,'chip c',I('lock-open')+'Odemčeno: Expert · 18 s')}
${T(186,438,196,80,26,'foil c',two('+71 mincí','máš 94'))}<button class="joker dbl c" ${B(386,440,208,76,21)}>${I('clapperboard')}Zdvojit +26</button>${T(60,524,540,28,17,'foil c lite','Odpovědi a hvězdy 26 · nové kusy 20 · odemčený Expert 25')}
<button class="cta" ${B(34,584,578,90,33)}>Další hra · Těžká</button><button class="sec" ${B(34,690,284,78,24)}>Jiná úroveň</button><button class="sec" ${B(328,690,284,78,24)}>Sbírka</button>
${T(834,546,200,80,24,'c',two('Paříž','stříbrné razítko'))}${T(1172,546,210,80,24,'c',two('Budapešť','stříbrné razítko'))}${T(728,642,650,30,19,'c near','Nejblíž:&nbsp;<b>Kodaň a Lisabon</b>&nbsp;· stříbrné razítko 1/2')}
${nextBtn(700,694,706,84,21,727,715,46)}`)};
E.resultm=()=>{const ph=photos(27,148,436,181,134,168,8,42,.4,22);stage(ph.map(p=>p[0]).join('')+pic(58,823,68,82,'PAR01')+pic(404,823,68,82,'B01'),`${ph.map(p=>p[1]).join('')}${btn('','x','Zavřít',56,64,96,42)}
${T(146,25,400,78,40,'foil c','Hra dokončena')}${T(540,25,188,78,32,'foil c r','Těžká')}
${T(167,244,400,94,100,'score','8<small>/10</small>')}${T(58,342,248,48,25,'chip c',I('flame')+'Nejlepší série 5')}${T(318,342,358,48,25,'chip c',I('lock-open')+'Odemčeno: Expert · 18 s')}
${T(152,822,236,84,29,'c',two('Paříž','stříbrné razítko'))}${T(498,822,236,84,29,'c',two('Budapešť','stříbrné razítko'))}${T(46,922,700,38,25,'c near','Nejblíž:&nbsp;<b>Kodaň a Lisabon</b>&nbsp;· stříbrné razítko 1/2')}
${T(150,996,290,88,33,'foil c',two('+71 mincí','máš 94'))}<button class="joker dbl c" ${B(446,1000,284,92,30)}>${I('clapperboard')}Zdvojit +26</button>${T(52,1086,680,32,23.5,'foil c lite','Odpovědi a hvězdy 26 · nové kusy 20 · odemčený Expert 25')}
${nextBtn(24,1140,732,96,28,55,1161,54)}<button class="cta" ${B(24,1250,732,104,42)}>Další hra · Těžká</button><button class="sec" ${B(24,1366,362,96,32)}>Jiná úroveň</button><button class="sec" ${B(394,1366,362,96,32)}>Sbírka</button>`)};
E.shopw=()=>stage(pic(905,137,462,462)+mini(358,52,246,13,50,29),`<div class="sheen" ${B(906,138,460,460)}></div>${btn('','x','Zavřít',50,46,56,26)}${T(108,17,440,60,34,'foil c mid','Obchod')}${T(1062,17,272,60,30,'foil c mid',coin+'&nbsp;120')}
${[0,1,2,3].map(i=>stud(920+i*108,686,29,'ok')).join('')}${stud(1352,686,38,'cur','train-front')}${T(902,754,200,24,17,'lvl c','Těžká')}<h2 class="q" ${B(902,782,322,36,20)}>Jak se jmenuje most v záběru?</h2>
${shelves(52,13,150,50,99,16,18,[[142,110,182],[358,326,246],[574,542,246]])}${T(66,752,300,80,23,'c',two('Mosazná lišta','rám scény'))}<button class="cta" ${B(392,748,444,90,31)}><span>Koupit za</span>${coin}<span>100</span></button>`);
E.shopm=()=>stage(pic(426,150,304,304)+mini(834,44,222,12,64,38),`<div class="sheen" ${B(427,151,302,302)}></div>${btn('','x','Zavřít',56,64,96,42)}${T(146,25,320,78,40,'foil c','Obchod')}${T(544,25,184,78,38,'foil c r',coin+'&nbsp;120')}
${[0,1,2,3].map(i=>stud(60+i*72,168,27,'ok')).join('')}${stud(348,168,36,'cur','train-front')}${T(60,252,250,40,28,'lvl c','Těžká')}<h2 class="q" ${B(60,300,262,140,36)}>Jak se jmenuje most v záběru?</h2>
${shelves(44,12,214,64,132,24,26,[[542,503,164],[834,795,222],[1126,1087,222]])}${T(54,1380,290,92,29,'c',two('Mosazná lišta','rám scény'))}<button class="cta" ${B(366,1372,390,108,34)}><span>Koupit za</span>${coin}<span>100</span></button>`);
(v=='d'?D:E)[s+(M?'m':'w')]?.();
