def beads_ring(cx,cy,r,z):
    for j in range(28):
        a=j*math.pi/14; c=P(cx,cy,z-.04); o=lathe('bd',[(0,.02),(.018,.012),(.024,0)],gold,10,loc=c+v2(r*math.cos(a)*.93,r*math.sin(a)*.93))
EXPO=-.05
cordo=tex('cordo','hide',.42,tint=(.075,.020,.012),tintmix=.95,gain=1.0,bump=.8,bdist=.05,rmul=.45,radd=.16,coat=.2,coatr=.3)
def card(x0,y0,x1,y1,sel,art):
    slab('card',x0,y0,x1,y1,10,.11,.16,cream,.02)
    slab('cp',x0+8,y0+8,x1-8,y0+2*art-6,8,.13,.175,green,.02)
    if sel: rim(x0-1,y0-1,x1+1,y1+1,12,.16,.05,gold)
def groups(T,n,w,h,x0,gap,art):
    """T: list of (y of cards); art centre offset"""
    for g,(y,cnt,ww) in enumerate(T):
        for i in range(cnt):
            x=x0+i*(ww+gap); card(x,y,x+ww,y+h,g==1 and i==1,art); cx,cy=x+ww/2,y+art
            if g==0:
                r=n*1.02; mm=decal(plate_g,OWN+'ic_'+('plane','train-front','sailboat','cable-car')[i]+'.png',(cx-r*.72,cy-r*.72,cx+r*.72,cy+r*.72),col=(.16,.06,.006),strength=.9,bump=1)
                beads_ring(cx,cy,n*.0082,.31); lathe('md',[(0,.26),(n*.0078,.26),(n*.0085,.29),(n*.0095,.28),(n*.01,.16)],mm,64,loc=(P(cx,cy,.28).x,P(cx,cy,.28).y,0))
            if g==1:
                q=n*1.02
                if i==0: slab('wf',cx-q,cy-q,cx+q,cy+q,3,.16,.22,plain('wf',(.86,.84,.78),.5),.02); pic(cx-q+9,cy-q+9,cx+q-9,cy+q-9,.225)
                if i==1: frame(cx-q,cy-q,cx+q,cy+q,.28,30,1); slab('cp',cx-q+8,cy-q+8,cx+q-8,cy+q-8,2,.18,.2,dark,0); pic(cx-q+12,cy-q+12,cx+q-12,cy+q-12,.215)
                if i==2: uvquad('am',cx,cy,q*2,q*2,.18,OWN+'frame_air.png',0,.7,bend=0); pic(cx-q+10,cy-q+10,cx+q-10,cy+q-10,.2)
            if g==2: uvquad('qc',cx,cy,n*3.1,n*1.86,.18,OWN+['card_plain.png','card_ticket.png','card_grid.png'][i],[-1.5,2,-1][i],.7,alpha=True,bend=.04)
if not PH:
    strap(104,12,1404,80); [rivet(x,46) for x in(124,1384)]; button(52,46)
    frame(36,92,584,640,.9,80); strap(60,656,560,720); studs(110,510,688,5,4,.2,.25)
    letter(44,738,576,862,pm=False,seal=False,seed=6); waxseal(548,852)
    for y in(92,310,528): tray(608,y,1404,y+208,20,cordo)
    groups([(138,4,180),(356,3,244),(574,3,244)],36,0,150,628,12,50)
    paperstrip(628,760,972,842,.06,-.6); nameplate(990,754,1404,848)
    camera(36,926,17,20); uvquad('e2',330,930,320,150,.03,OWN+'env1.png',5,.8,bend=.06); sealstamp((700,872),(610,896)); fountain((760,886),(985,872),.1); cup(1120,936,.9); watch(1320,914,.62,24,[(1410,884),(1450,874)],True)
    BARS=[(1.1,.2,-30,-1.5),(-7.0,.25),(7.6,.3)]; LEAFSH=[((-9.4,2.4),20)]; LEAVES=[]
else:
    strap(116,16,760,108); button(58,62,.46)
    frame(28,124,380,476,.6,56,.8); strap(398,132,752,204); studs(434,716,168,5,4,.2,.25)
    letter(400,224,748,460,pm=False,seal=False,seed=6); waxseal(716,444)
    for y in(492,784,1076): tray(24,y,756,y+282,20,cordo)
    groups([(542,4,164),(834,3,222),(1126,3,222)],46,0,214,44,12,64)
    paperstrip(28,1380,354,1476,.06,-.6); nameplate(366,1374,756,1482)
    camera(96,1630,19,10); uvquad('e1',330,1630,360,234,.02,OWN+'env1.png',-8,.8,bend=.05); fountain((220,1630),(480,1570),.1); cup(540,1650,.95); watch(678,1596,.85,-50,[(760,1686),(770,1726)],True)
    BARS=[(-7.7,.22)]; LEAFSH=[]; LEAVES=[]
