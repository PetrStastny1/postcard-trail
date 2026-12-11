EXPO=-.05
cordo=tex('cordo','hide',.42,tint=(.075,.020,.012),tintmix=.95,gain=1.0,bump=.8,bdist=.05,rmul=.45,radd=.16,coat=.2,coatr=.3)
ROT=[-2,1.2,-.8,1.6,-1.2,1.4,-1.6,.8,-1,1.8]
def medal(x,y,r,on):
    if on: star(x,y,r,.14,.26,starg,.06); 
    else: star(x,y,r,.10,.125,plain('off',(.50,.36,.2),.7),.01)
if not PH:
    strap(104,12,1404,80); [rivet(x,46) for x in(124,1384)]; button(52,46)
    for i in range(10):
        x,y=36+(i%5)*145.5,98+(i//5)*180; photo(x,y,x+134,y+168,8,42,ROT[i],.03)
    sheet('news',36,470,752,664,.06,paper,.2,.1,.02,5,.014,.03)
    for x in(62,404): stamp(x+58,552,124,150,'stamp_frame.png',0,.13); pic(x+16,500,x+100,604,.16,0)
    tray(36,682,752,780,18,cordo); frame(54,694,128,768,.26,0,.5)
    letter(784,100,1396,398,pm=False,seal=False); waxseal(1362,128)
    for x,r,on in((960,.42,1),(1090,.54,1),(1220,.42,0)): medal(x,168 if r>.5 else 176,r,on)
    for a,b in((818,1012),(1026,1362)): slab('chip',a,336,b,380,20,.1,.2,green,.05)
    tray(776,414,1400,566,20,cordo); coins([(822,470,3),(858,452,2),(850,494,4),(890,486,1),(816,512,1)]); tag(1160,436,222,76)
    nameplate(776,584,1400,672); choice(776,690,1084,766,0,False,False); choice(1092,690,1400,766,1,False,False)
    camera(118,868); uvquad('e1',372,894,330,214,.02,OWN+'env1.png',-8,.8,bend=.05); uvquad('e2',600,912,320,206,.06,OWN+'env2.png',5,.8,bend=.06)
    sealstamp((668,826),(540,884)); journal(900,940); fountain((800,880),(1030,846),.44); cup(1170,884); watch(1330,858,.8,30,[(1420,800),(1450,790)],True)
    BARS=[(-7.0,.25),(7.6,.3)]; LEAFSH=[((-1.2,-5.8),80)]; LEAVES=[((-5.85,-.6,6),(80,0,200),2.6)]
else:
    strap(116,16,760,108); button(58,62,.46)
    letter(28,124,752,408,pm=False,seal=False); waxseal(712,158)
    for x,r,on in((276,.44,1),(390,.56,1),(504,.44,0)): medal(x,190 if r>.5 else 198,r,on)
    for a,b in((54,320),(332,726)): slab('chip',a,344,b,394,20,.1,.2,green,.05)
    for i in range(10):
        x,y=26+(i%5)*147,424+(i//5)*182; photo(x,y,x+138,y+174,8,44,ROT[i]*.6,.03)
    sheet('news',24,792,756,958,.06,paper,.2,.08,.02,5,.014,.03)
    for x in(46,392): stamp(x+46,852,100,120,'stamp_frame.png',0,.12); pic(x+13,810,x+79,894,.16,0)
    tray(24,972,756,1126,20,cordo); coins([(70,1030,3),(104,1012,2),(98,1052,4),(64,1064,1)]); tag(438,990,298,94,22)
    tray(24,1138,756,1238,18,cordo); frame(42,1150,118,1226,.26,0,.5)
    nameplate(24,1252,756,1356); choice(24,1366,386,1460,0,False,False); choice(394,1366,756,1460,1,False,False)
    camera(100,1628,19,10); uvquad('e1',330,1630,360,234,.02,OWN+'env1.png',-8,.8,bend=.05); fountain((220,1630),(480,1570),.1); cup(540,1650,.95); watch(678,1596,.85,-50,[(760,1686),(770,1726)],True)
    BARS=[(-7.7,.22)]; LEAFSH=[]; LEAVES=[]
