# Own generated artwork: imaginary skylines, postmark, stamps, dial. No real places.
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np, math, random, os
os.makedirs('assets/own',exist_ok=True); O='assets/own/'
def sky(i,seed):
    """Layered, soft imaginary skyline; far row faint, near row stronger."""
    rnd=random.Random(seed); S=4; W,H=1100*S,220*S; out=np.zeros((H,W))
    def row(hmul,n,val):
        im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); x=-40*S; land=0
        while x<W:
            w=rnd.randint(46,92)*S; h=rnd.randint(34,62)*S*hmul; y=H-h; kind=rnd.choice(['hip','hip','gable','flat','hip'])
            land+=1
            if land%n==0: kind=rnd.choice([['tower','dome'],['tower','mast'],['dome','tower'],['spire','tower']][i])
            if kind in('hip','gable','flat'):
                d.rectangle([x,y,x+w,H],fill=255); r=w*(.28 if kind=='hip' else .42); k=.2 if kind=='hip' else .5
                if kind!='flat': d.polygon([(x-3*S,y),(x+w*k,y-r),(x+w*(1-k),y-r),(x+w+3*S,y)],fill=255); d.rectangle([x+w*.66,y-r-7*S,x+w*.72,y-r*.2],fill=255)
            elif kind=='dome':
                w=rnd.randint(52,66)*S; h=66*S*hmul; y=H-h; d.rectangle([x-14*S,H-44*S*hmul,x+w+14*S,H],fill=255); d.rectangle([x,y,x+w,H],fill=255)
                d.pieslice([x-2*S,y-w*.56,x+w+2*S,y+w*.56],180,360,fill=255); d.rectangle([x+w*.43,y-w*.74,x+w*.57,y-w*.5],fill=255); d.pieslice([x+w*.42,y-w*.84,x+w*.58,y-w*.64],180,360,fill=255); d.line([(x+w/2,y-w*.8),(x+w/2,y-w*.98)],fill=255,width=S*2)
            elif kind in('tower','spire'):
                w=rnd.randint(22,28)*S; h=96*S*hmul; y=H-h; d.rectangle([x,y,x+w,H],fill=255); t=w*(1.5 if kind=='tower' else 2.6)
                pts=[(x-2*S,y)]+[(x+w/2-w/2*(1-u)**1.5,y-t*u) for u in [q/12 for q in range(13)]]+[(x+w/2+w/2*u**1.5,y-t*(1-u)) for u in [q/12 for q in range(13)]]+[(x+w+2*S,y)]; d.polygon(pts,fill=255); d.line([(x+w/2,y-t+4*S),(x+w/2,y-t-12*S)],fill=255,width=S*2)
            elif kind=='mast':
                w=30*S; d.line([(x+w/2,H),(x+w/2,H-130*S*hmul)],fill=255,width=S*2); pts=[(x+w/2+4*S,H-124*S*hmul)]+[(x+w/2+4*S+38*S*math.sin(u*1.5),H-124*S*hmul+(84*S*hmul)*u) for u in [q/10 for q in range(11)]]+[(x+w/2+4*S,H-40*S*hmul)]; d.polygon(pts,fill=255)
            x+=w*rnd.uniform(.9,1.04)
        return np.asarray(im.filter(ImageFilter.GaussianBlur(S*.9))).astype(float)/255*val
    far=row(1.25,3,.38); near=row(.72,4,1.0); a=np.maximum(far,near); a=np.asarray(Image.fromarray((a*255).astype('uint8')).resize((W//2,H//2),Image.LANCZOS)).astype(float)
    xx=np.linspace(0,1,W//2); fx=np.clip((xx-.05)/.5,0,1)**1.2*np.clip((1-xx)/.06,.25,1); fy=.55+.45*np.linspace(1,0,H//2)[:,None]
    Image.fromarray((a*fx[None,:]*fy).clip(0,255).astype('uint8')).save(O+f'sky{i}.png')
for i,s_ in enumerate([11,23,5,42]): sky(i,s_)
def postmark():
    S=3; W,H=520*S,300*S; im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); cx,cy,R=370*S,150*S,128*S
    for r,w in((R,9),(R-16*S,4),(R-52*S,5)): d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=255,width=w)
    for k in range(48):
        a=k*math.pi/24; r0,r1=R-13*S,R-3*S; d.line([(cx+r0*math.cos(a),cy+r0*math.sin(a)),(cx+r1*math.cos(a),cy+r1*math.sin(a))],fill=255,width=4)
    for k in range(12):
        a=k*math.pi/6; x,y=cx+(R-34*S)*math.cos(a),cy+(R-34*S)*math.sin(a); r=5*S if k%3 else 9*S; d.polygon([(x,y-r),(x+r*.3,y-r*.3),(x+r,y),(x+r*.3,y+r*.3),(x,y+r),(x-r*.3,y+r*.3),(x-r,y),(x-r*.3,y-r*.3)],fill=255)
    # paper plane
    s=1.0*S; P=lambda x,y:(cx+x*s,cy+y*s); d.polygon([P(-52,4),P(54,-40),P(18,46),P(2,16)],fill=255); d.polygon([P(-6,18),P(54,-40),P(2,16),P(-4,44)],fill=120); d.line([P(2,16),P(54,-40)],fill=0,width=6)
    for k in range(5):
        pts=[(x,(84+k*32)*S+math.sin(x/(26*S))*9*S) for x in range(0,262*S,6)]; d.line(pts,fill=255,width=9)
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(float); rs=np.random.RandomState(3); n=np.asarray(Image.fromarray((rs.rand(H//9,W//9)*255).astype('uint8')).resize((W,H),Image.BICUBIC)).astype(float)/255; n2=rs.rand(H,W)
    a*=np.clip(.45+n*.9,0,1)*np.where(n2>.06,1,.35); Image.fromarray(a.astype('uint8')).resize((W//2,H//2),Image.LANCZOS).save(O+'postmark.png')
postmark()
def stamp(name,bg,fg,kind):
    W,H=360,440; im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im); d.rectangle([10,10,W-10,H-10],fill=(244,234,210,255))
    for x in range(10,W,20): 
        for y in (10,H-10): d.ellipse([x-6,y-6,x+6,y+6],fill=(0,0,0,0))
    for y in range(10,H,20):
        for x in (10,W-10): d.ellipse([x-6,y-6,x+6,y+6],fill=(0,0,0,0))
    d.rectangle([38,38,W-38,H-38],fill=bg); d.rectangle([48,48,W-48,H-48],outline=fg,width=3); cx,cy=W//2,H//2-10
    if kind=='plane':
        for k in range(14): d.line([(58,70+k*22),(W-58,70+k*22)],fill=tuple(int(a*.88+b*.12) for a,b in zip(bg,fg)),width=3)
        d.ellipse([cx-92,cy-92,cx+92,cy+92],outline=fg,width=4); d.polygon([(cx-70,cy+8),(cx+78,cy-54),(cx+26,cy+64),(cx+2,cy+24)],fill=fg); d.line([(cx+2,cy+24),(cx+78,cy-54)],fill=bg,width=5)
    if kind=='ship':
        d.polygon([(cx-86,cy+34),(cx+86,cy+34),(cx+60,cy+74),(cx-64,cy+74)],fill=fg); d.line([(cx,cy+34),(cx,cy-100)],fill=fg,width=7); d.polygon([(cx+10,cy-96),(cx+10,cy+20),(cx+80,cy+20)],fill=fg); d.polygon([(cx-10,cy-74),(cx-10,cy+20),(cx-64,cy+20)],fill=fg)
        for k in range(3): d.line([(x,cy+92+k*20+math.sin(x/12+k)*5) for x in range(62,W-60,3)],fill=fg,width=4)
    if kind=='rosette':
        for k in range(16):
            a=k*math.pi/8; d.ellipse([cx+78*math.cos(a)-20,cy+78*math.sin(a)-20,cx+78*math.cos(a)+20,cy+78*math.sin(a)+20],fill=fg)
        d.ellipse([cx-78,cy-78,cx+78,cy+78],fill=fg); d.ellipse([cx-56,cy-56,cx+56,cy+56],fill=bg)
        P=[]; 
        for k in range(10): a=-math.pi/2+k*math.pi/5; r=46 if k%2==0 else 20; P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
        d.polygon(P,fill=fg)
    d.line([(110,H-70),(W-110,H-70)],fill=fg,width=8); im.save(O+name)
stamp('stamp_plane.png',(30,78,110),(240,226,190),'plane'); stamp('stamp_ship.png',(150,52,38),(246,230,196),'ship'); stamp('stamp_silver.png',(98,108,122),(232,236,240),'rosette'); stamp('stamp_green.png',(46,92,64),(240,228,190),'ship')
def dial():
    W=800; im=Image.new('RGB',(W,W),(246,236,212)); d=ImageDraw.Draw(im); c=W/2
    for k in range(60):
        a=k*math.pi/30; r1=388; r0=340 if k%5==0 else 366; d.line([(c+r0*math.cos(a),c+r0*math.sin(a)),(c+r1*math.cos(a),c+r1*math.sin(a))],fill=(38,26,18),width=12 if k%5==0 else 5)
    d.ellipse([c-326,c-326,c+326,c+326],outline=(150,110,60),width=4); im.save(O+'dial.png')
dial()
def airmail():
    W,H=1200,800; im=Image.new('RGB',(W,H),(236,224,196)); d=ImageDraw.Draw(im)
    for x in range(-H,W+H,120):
        for k,c in((0,(168,56,44)),(60,(44,74,120))): d.polygon([(x+k,0),(x+k+34,0),(x+k+34-H,H),(x+k-H,H)],fill=c)
    d.rectangle([34,34,W-34,H-34],fill=(238,227,200)); im.save(O+'airmail.png')
airmail()
def dialA():
    im=Image.open(O+'dial.png').convert('RGBA'); m=Image.new('L',im.size,0); ImageDraw.Draw(m).ellipse([2,2,im.width-2,im.height-2],fill=255); im.putalpha(m); im.save(O+'dial.png')
dialA()
SC='nm/node_modules/@fontsource/herr-von-muellerhoff/files/herr-von-muellerhoff-latin-400-normal.woff2'
LINES=['Meravo ilun, se damirel vonte lise','aru lampe ven, solimar tu hevin','nole ciram esta felin avor quem','ti remole sanver ine postelar','Siverin A. Merlova','Ulma dei Tarilen 7','verte, anu domire']
def scrib(im,x,y,i,size,op=255):
    f=ImageFont.truetype(SC,size); m=Image.new('L',im.size,0); ImageDraw.Draw(m).text((x,y),LINES[i],font=f,fill=op); n=np.asarray(m).astype(float); rs=np.random.RandomState(i); w=np.asarray(Image.fromarray((rs.rand(im.height//20,im.width//20)*255).astype('uint8')).resize(im.size,Image.BICUBIC)).astype(float)/255
    im.paste(Image.new('RGB',im.size,(38,36,66)),(0,0),Image.fromarray((n*(.8+.4*w)).clip(0,255).astype('uint8')))
def envelope(name,stamp,seed,addr=True):
    W,H=1200,800; im=Image.open(O+'airmail.png').convert('RGB'); d=ImageDraw.Draw(im)
    n=np.asarray(im).astype(float); rs=np.random.RandomState(seed); bl=Image.fromarray((rs.rand(14,20)*255).astype('uint8')).resize((W,H),Image.BICUBIC); n*=(.95+.06*np.asarray(bl)[...,None]/255); im=Image.fromarray(n.clip(0,255).astype('uint8')); d=ImageDraw.Draw(im)
    if addr:
        if seed==2:
            for q in range(4): scrib(im,80,330+q*96,q,96,200)
        else:
            for q,(i,y) in enumerate(((4,370),(5,460),(6,550))): scrib(im,480+q*30,y,i,96)
    st=Image.open(O+stamp).convert('RGBA').resize((200,244)); im.paste(st,(930,70),st)
    pm=Image.open(O+'postmark.png').resize((520,300)); im.paste(Image.new('RGB',pm.size,(50,30,26)),(620,60),pm.point(lambda v:int(v*.75))); im.save(O+name)
envelope('env1.png','stamp_plane.png',1); envelope('env2.png','stamp_ship.png',2); envelope('env3.png','stamp_green.png',3)
def letter():
    W,H=1600,480; rs=np.random.RandomState(8); g=lambda a,b:np.asarray(Image.fromarray((rs.rand(a,b)*255).astype('uint8')).resize((W,H),Image.BICUBIC)).astype(float)/255
    y,x=np.mgrid[0:H,0:W]; e=np.minimum(np.minimum(x,W-x),np.minimum(y,H-y))/60; m=np.clip(1-e,0,1)**2*(.5+.7*g(16,50))+.35*np.clip(g(5,12)*.6+g(20,60)*.4-.55,0,1)
    for yy in (H*.5,): m+=.28*np.exp(-((y-yy)/3)**2)
    Image.fromarray((np.clip(m,0,1)*255).astype('uint8')).save(O+'stain.png')
letter()
def shopcards():
    W,H=600,360
    t=Image.new('RGBA',(W,H),(250,240,214,255)); d=ImageDraw.Draw(t); d.rectangle([0,0,W,54],fill=(176,58,40,255)); d.rectangle([0,H-26,W,H],fill=(176,58,40,255))
    for y in range(64,H-30,22): d.ellipse([438,y,450,y+12],fill=(190,168,128,255))
    for k in range(9): d.rectangle([472+k*11,90,472+k*11+(3+k%3*2),H-60],fill=(60,36,22,255))
    for y in (120,168,216): d.rounded_rectangle([40,y,360-(y%100)*1.2,y+16],8,fill=(214,192,150,255))
    for y in (H//2,): d.ellipse([-26,y-26,26,y+26],fill=(0,0,0,0)); d.ellipse([W-26,y-26,W+26,y+26],fill=(0,0,0,0))
    t.save(O+'card_ticket.png')
    t=Image.new('RGBA',(W,H),(238,232,206,255)); d=ImageDraw.Draw(t)
    for k in range(-4,5):
        pts=[(W/2+k*70*math.cos(u)*1.15,H/2-200*math.sin(u)) for u in [-.95+q*.1 for q in range(20)]]; d.line(pts,fill=(78,120,112,255),width=4)
    for y in range(-2,3): d.line([(x,H/2+y*74-((x-W/2)/W)**2*70*(y if y else .0)) for x in range(0,W+10,10)],fill=(78,120,112,255),width=4)
    d.rectangle([14,14,W-14,H-14],outline=(78,120,112,255),width=5); t.save(O+'card_grid.png')
    t=Image.new('RGBA',(W,H),(250,240,214,255)); d=ImageDraw.Draw(t)
    for y,w in ((90,300),(150,460),(210,400)): d.rounded_rectangle([60,y,60+w,y+20],10,fill=(206,184,144,255))
    t.save(O+'card_plain.png')
    W,H=360,440; im=Image.open(O+'stamp_silver.png').convert('RGBA'); d=ImageDraw.Draw(im); d.rectangle([24,24,W-24,H-24],fill=(206,212,220,255)); d.rectangle([32,32,W-32,H-32],outline=(120,130,144,255),width=4)
    f=ImageFont.truetype(FN,40) if os.path.exists(FN) else None; im.save(O+'stamp_frame.png')
FN=''
shopcards()
def frames():
    W=400; im=Image.new('RGB',(W,W),(246,238,218)); d=ImageDraw.Draw(im)
    for x in range(-W,2*W,80):
        for k,c in((0,(176,52,40)),(40,(40,78,132))): d.polygon([(x+k,0),(x+k+24,0),(x+k+24-W,W),(x+k-W,W)],fill=c)
    im.save(O+'frame_air.png')
    W,H=360,440; im=Image.open(O+'stamp_silver.png').convert('RGBA'); d=ImageDraw.Draw(im); a=im.split()[3]
    g=np.zeros((H,W,4)); y,x=np.mgrid[0:H,0:W]; v=150+46*np.sin((x+y)/90.)+16*np.sin((x*2-y)/37.); g[...,0]=v*.97; g[...,1]=v; g[...,2]=v*1.05; g[...,3]=np.asarray(a); im=Image.fromarray(g.clip(0,255).astype('uint8'),'RGBA'); d=ImageDraw.Draw(im); d.rectangle([26,26,W-26,H-26],outline=(86,92,104,255),width=5); im.save(O+'stamp_frame.png')
frames()
def dialfull():
    im=Image.open(O+'dial.png').convert('RGBA'); d=ImageDraw.Draw(im); f=ImageFont.truetype('nm/node_modules/@fontsource-variable/alegreya/files/alegreya-latin-wght-normal.woff2',96); f.set_variation_by_axes([700]) if hasattr(f,'set_variation_by_axes') else None
    for k in range(1,13):
        a=math.radians(k*30-90); d.text((400+268*math.cos(a),400+268*math.sin(a)),str(k),font=f,fill=(38,26,18,255),anchor='mm')
    im.save(O+'dial_full.png')
dialfull()
def night():
    """Out-of-focus imaginary town at dusk behind the post office window: ink sky, violet horizon, soft lamps."""
    W,H=3000,1875; rs=np.random.RandomState(12); y=np.linspace(0,1,H)[:,None,None]
    stops=[(0,(4,10,26)),(.30,(8,20,48)),(.48,(18,30,66)),(.60,(38,36,78)),(.68,(74,48,82)),(.735,(112,66,70)),(.80,(26,24,44)),(1,(8,10,22))]; g=np.zeros((H,W,3))
    for (a,ca),(b,cb) in zip(stops,stops[1:]):
        t=np.clip((y-a)/(b-a),0,1); m=(y>=a)&(y<=b); g=np.where(m,np.array(ca)*(1-t)+np.array(cb)*t,g)
    cl=sum(w*np.asarray(Image.fromarray((rs.rand(ny,nx)*255).astype('uint8')).resize((W,H),Image.BICUBIC)).astype(float)/255 for ny,nx,w in((5,4,.5),(11,7,.3),(24,12,.2)))[...,None]; g=g*(.72+.62*cl)
    im=Image.fromarray(g.clip(0,255).astype('uint8'))
    for yy,col,bl in((.72,(36,32,60),30),(.79,(18,20,42),22),(.90,(8,11,26),16)):
        m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m); x=0
        while x<W:
            w=rs.randint(80,190); h=rs.randint(0,120); top=H*yy-h; d.rectangle([x,top,x+w,H],fill=255); d.polygon([(x-6,top),(x+w/2,top-w*.45),(x+w+6,top)],fill=255)
            if rs.rand()<.16: d.rectangle([x+w*.3,top-160,x+w*.6,top],fill=255); d.polygon([(x+w*.26,top-160),(x+w*.45,top-290),(x+w*.64,top-160)],fill=255)
            x+=w
        im.paste(Image.new('RGB',(W,H),col),(0,0),m.filter(ImageFilter.GaussianBlur(bl)))
    g=(np.asarray(im).astype(float)/255)**2.2
    def spot(cx,cy,r,c,a,soft):
        q=r*(1+soft*5); x0,x1,y0,y1=int(max(0,cx-q)),int(min(W,cx+q)),int(max(0,cy-q)),int(min(H,cy+q))
        if x1<=x0 or y1<=y0: return
        Y,X=np.mgrid[y0:y1,x0:x1]; d=np.sqrt((X-cx)**2+(Y-cy)**2); g[y0:y1,x0:x1]+=(1/(1+np.exp((d-r)/(r*soft))))[...,None]*np.array(c)*a
    warm=[(1,.46,.10),(1,.56,.18),(1,.64,.28),(1,.36,.08),(1,.50,.14),(.95,.30,.12)]
    for k in range(46): spot(rs.randint(0,W),H*rs.normal(.78,.06),rs.uniform(110,240),warm[rs.randint(6)],rs.uniform(.004,.014),.34)
    for k in range(420):
        yy=np.clip(rs.normal(.775,.075),.5,.99); r=rs.choice([7,11,16,23,32],p=[.28,.3,.22,.14,.06])*rs.uniform(.8,1.2); spot(rs.randint(0,W),H*yy,r,warm[rs.randint(6)],rs.uniform(.12,.75)*(1 if r<20 else .5),rs.uniform(.16,.30))
    for k in range(26):  # street lamps: a hot core with a wide halo
        cx,cy=rs.randint(0,W),H*rs.uniform(.73,.86); spot(cx,cy,14,(1,.74,.40),1.3,.3); spot(cx,cy,60,(1,.48,.14),.06,.4)
    Image.fromarray((np.clip(g,0,1)**(1/2.2)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.5)).save(O+'night.png')
def glass(name,W,H):
    """Window pane at screen scale: soft reflections and dew on the glass."""
    rs=np.random.RandomState(4); y,x=np.mgrid[0:H,0:W].astype(np.float32); a=np.zeros((H,W)); u=(x*.82+y*.57)/900
    for c,w in((.25,.10),(.62,.035),(1.15,.16),(1.7,.05),(2.2,.12)): a+=.02*np.clip(1-np.abs(u-c)/w,0,1)**.6
    col=np.ones((H,W,3))*np.array([170,190,225])
    for k in range(int(W*H/2600)):
        r=rs.choice([1.2,1.8,2.6,4,6],p=[.4,.3,.18,.09,.03]); cx,cy=rs.uniform(r+2,W-r-2),rs.uniform(r+2,H-r-2)
        x0,x1,y0,y1=int(cx-r-2),int(cx+r+3),int(cy-r-2),int(cy+r+3); Y,X=np.mgrid[y0:y1,x0:x1]
        if Y.shape!=a[y0:y1,x0:x1].shape: continue
        d=np.sqrt((X-cx)**2+((Y-cy)*.88)**2); k1=np.clip(r-d,0,1); sh=np.clip((Y-cy)/r*.5+.5,0,1); hl=np.exp(-(((X-cx+r*.3)/(r*.28))**2+((Y-cy+r*.35)/(r*.28))**2))
        c=np.stack([30+170*sh+200*hl,30+150*sh+190*hl,52+120*sh+170*hl],-1).clip(0,255); col[y0:y1,x0:x1]=col[y0:y1,x0:x1]*(1-k1[...,None])+c*k1[...,None]; a[y0:y1,x0:x1]=np.maximum(a[y0:y1,x0:x1],k1*(.28+.6*hl))
    Image.fromarray(np.dstack([col,a*255]).clip(0,255).astype('uint8'),'RGBA').save(O+name)
night(); glass('glass_w.png',2160,1350); glass('glass_m.png',1170,2532)
