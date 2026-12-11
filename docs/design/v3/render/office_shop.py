EXPO=.3; NIGHT=.5 if PH else .8; NCY=330 if PH else 200
exec(open(os.path.join(_d,'shopkit.py')).read())
if not PH:
    MULV=[(-30,22),(1418,1470),(430,441)]; MULH=[]
    y=wall(846,None); LAMPS=[300,1060]
    cabinet(96,8,1344,86); holes([560+k*70 for k in range(8)],16,80); [envelopes(566+k*70,624+k*70,78,4,k) for k in range(7)]
    for a,b in((108,548),(1062,1334)): slab('npl',a,17,b,77,6,.05,.40,burg,.04); rim(a+6,23,b-6,71,4,.4,.014,copper)
    button(50,46,.4,burg)
    for yy in(98,314,530): cubby(34,yy,836,yy+206,(44,yy+8,266,yy+38))
    groups([(142,4,182),(358,3,246),(574,3,246)],36,0,150,52,13,50)
    sheet('strip',40,752,372,832,.08,cream,-.4,.05,.012,9,.014,.012); nameplate(392,748,836,838)
    frame(866,98,1406,638,.9)
    cabinet(866,650,1406,722,.4); holes([866+k*108 for k in range(1,5)],658,714,.38,5)
    for k in range(5): c=P(920+k*108,686,.4); r=.2 if k<4 else .24; lathe('sock',[(r-.06,.0),(r-.045,.05),(r-.02,.065),(r,.05),(r+.02,-.02)],copper,loc=c); lathe('en',[(0,.03),(r-.05,.02),(r,-.05)],enam,loc=c); envelopes(872+k*108,968+k*108,714,3,k)
    parcel(866,734,1290,836,884,742,1226,828,(1256,786),.3)
    Z=LEDGE+.3; lamp(1378,965,245,220,160); light('POINT',(*P(150,770,1.4)[:2],1.4),(0,0,0),34,(1,.8,.55),.4).visible_glossy=False; light('POINT',(*P(1050,770,1.5)[:2],1.5),(0,0,0),22,(1,.8,.55),.4).visible_glossy=False; bell(60,gy(975,Z),.95,Z); handstamp(250,y,.46,3); handstamp(310,y,.4,2.6,burg); bundle(600,gy(930,Z),320,9,Z,2); handstamp(860,y,.44,3,burg); bundle(1080,gy(935,Z-.6),260,7,Z-.6,5)
else:
    MULV=[(-30,12),(768,810),(385,395)]; MULH=[]
    y=wall(1556,None); LAMPS=[200,620]
    cabinet(108,16,764,112); slab('npl',118,25,754,103,6,.05,.40,burg,.04); rim(124,31,748,97,4,.4,.014,copper); button(56,64,.46,burg)
    frame(400,124,756,480,.6)
    cabinet(24,128,384,208,.4); holes([24+k*72 for k in range(1,5)],136,200,.38,5)
    for k in range(5): c=P(60+k*72,168,.4); r=.18 if k<4 else .225; lathe('sock',[(r-.05,.0),(r-.04,.04),(r-.02,.05),(r,.04),(r+.015,-.02)],copper,loc=c); lathe('en',[(0,.02),(r-.04,.01),(r,-.05)],enam,loc=c); envelopes(30+k*72,92+k*72,200,2,k)
    parcel(24,222,384,478,38,238,334,462,(356,350),.3)
    for yy in(492,784,1076): cubby(24,yy,756,yy+282,(34,yy+8,310,yy+46))
    groups([(542,4,164),(834,3,222),(1126,3,222)],46,0,214,44,12,64)
    sheet('strip',28,1378,354,1474,.08,cream,-.4,.05,.012,9,.014,.012); nameplate(366,1372,756,1480)
    Z=LEDGE+.3; lamp(64,1752,260,240,170); light('POINT',(*P(560,1240,2.2)[:2],2.2),(0,0,0),70,(1,.82,.58),.6).visible_glossy=False; handstamp(205,y,.92,3); bundle(410,gy(1695,Z),310,12,Z,2); handstamp(560,y,.84,2.6,burg); bell(712,gy(1712,Z),1.08,Z)
