def beads_ring(cx,cy,r,z):
    for j in range(28):
        a=j*math.pi/14; c=P(cx,cy,z-.04); o=lathe('bd',[(0,.02),(.018,.012),(.024,0)],gold,10,loc=c+v2(r*math.cos(a)*.93,r*math.sin(a)*.93))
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
