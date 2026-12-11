EXPO=.3; NIGHT=.9; NCY=80 if PH else 150
ROT=[-2,1.2,-.8,1.6,-1.2,1.4,-1.6,.8,-1,1.8]
def medal(x,y,r,on,z=.48):
    if on: star(x,y,r,z+.05,z+.17,starg,.06)
    else: star(x,y,r,z+.02,z+.035,plain('off',(.50,.36,.2),.7),.01)
starg=brass('starg',(.96,.55,.22),.16)
if not PH:
    MULV=[(-30,22),(1418,1470),(1118,1129)]; MULH=[(296,307)]
    y=wall(806,(20,92,622,812)); LAMPS=[300,1060]
    cabinet(96,8,1344,86); holes([560+k*70 for k in range(8)],16,80); [envelopes(566+k*70,624+k*70,78,4,k) for k in range(7)]
    for a,b in((108,548),(1062,1334)): slab('npl',a,17,b,77,6,.05,.40,burg,.04); rim(a+6,23,b-6,71,4,.4,.014,copper)
    button(50,46,.4,burg)
    parcel(34,104,612,404,50,122,534,386,(573,250))
    for x,r,on in((180,.40,1),(292,.50,1),(404,.40,0)): medal(x,184 if r>.45 else 190,r,on)
    for a,b in((62,232),(240,522)): slab('chip',a,328,b,372,20,.48,.56,burg,.04)
    choice(34,420,612,566,0,False,False,None,8); coins([(82,470,3),(118,456,2),(112,496,4),(148,488,1)]); perfo(386,440,594,516,.32,.36)
    nameplate(34,584,612,674); choice(34,690,318,768,1,True,False,None,8); choice(328,690,612,768,2,True,False,None,8)
    slab('pan',690,516,1416,812,6,-.6,0,oakd,.04); [slab('pl',691+k*145,518,690+(k+1)*145-1,812,2,-.1,.02,burg,.03) for k in range(5)]
    for yy in(108,312): line(yy+4,690,1420,6)
    for i in range(10):
        x,yy=712+(i%5)*141.2,117+(i//5)*203; photo(x,yy,x+118,yy+170,8,42,ROT[i]*.6,.1); clip(x+59,yy-2)
    sheet('news',704,526,1402,680,.06,paper,.15,.08,.01,5,.014,.02)
    for x in(726,1064): stamp(x+46,586,92,108,'stamp_frame.png',0,.13); pic(x+12,546,x+80,626,.16,0)
    choice(700,694,1406,778,3,False,False,None,8); frame(716,704,784,772,.26)
    Z=LEDGE+.3; lamp(656,1004,318,260,170); handstamp(400,y,.66,3); handstamp(470,y,.58,2.6,burg); bundle(120,gy(915,Z),330,11,Z,9); handstamp(850,y,.66,3); handstamp(925,y,.58,2.6,burg); bundle(1150,gy(915,Z-1),300,8,Z-1,2); bell(1392,gy(945,Z),.98,Z)
else:
    MULV=[(-30,12),(768,810)]; MULH=[]
    y=wall(1548,(10,802,770,1556)); LAMPS=[200,620]
    cabinet(108,16,764,112); slab('npl',118,25,754,103,6,.05,.40,burg,.04); rim(124,31,748,97,4,.4,.014,copper); button(56,64,.46,burg)
    parcel(20,124,760,414,44,138,690,400,(726,270),.3)
    for x,r,on in((254,.42,1),(367,.53,1),(480,.42,0)): medal(x,196 if r>.5 else 202,r,on,.3)
    for a,b in((58,306),(318,676)): slab('chip',a,342,b,390,20,.32,.40,burg,.04)
    for yy in(430,611): line(yy,8,772,6)
    for i in range(10):
        x,yy=27+(i%5)*148,436+(i//5)*181; photo(x,yy,x+134,yy+168,8,42,ROT[i]*.4,.08); clip(x+67,yy-1)
    sheet('news',24,812,756,966,.06,paper,.1,.06,.01,5,.014,.02)
    for x in(46,392): stamp(x+46,864,94,114,'stamp_frame.png',0,.12); pic(x+13,824,x+79,904,.16,0)
    choice(24,980,756,1130,0,False,False,None,8); coins([(74,1034,3),(110,1018,2),(104,1056,4),(66,1066,1)]); perfo(446,1000,730,1092,.32,.36)
    choice(24,1140,756,1236,3,False,False,None,8); frame(44,1150,120,1226,.26)
    nameplate(24,1250,756,1354); choice(24,1366,386,1462,1,True,False,None,8); choice(394,1366,756,1462,2,True,False,None,8)
    Z=LEDGE+.3; lamp(66,1755,280,240,170); handstamp(205,y,1.0,3); bundle(410,gy(1695,Z),310,12,Z,2); handstamp(560,y,.9,2.6,burg); bell(712,gy(1712,Z),1.1,Z)
