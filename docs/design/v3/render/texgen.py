# Own generated artwork: imaginary skylines, postmark, stamps, dial. No real places.
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np, math, random, os
os.makedirs('assets/own',exist_ok=True); O='assets/own/'
def sky(i,seed):
    random.seed(seed); S=2; W,H=900*S,220*S; im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); base=H
    def house(x,w,h,kind):
        y=base-h; d.rectangle([x,y,x+w,base],fill=255)
        if kind=='gable': d.polygon([(x-4,y+1),(x+w/2,y-w*.62),(x+w+4,y+1)],fill=255)
        elif kind=='mansard': d.polygon([(x-3,y+1),(x+w*.16,y-w*.34),(x+w*.84,y-w*.34),(x+w+3,y+1)],fill=255); d.rectangle([x+w*.22,y-w*.55,x+w*.3,y-w*.3],fill=255)
        elif kind=='step':
            for k in range(5): d.rectangle([x+w*k*.1,y-k*w*.12,x+w-w*k*.1,y+2],fill=255)
        elif kind=='spire': d.polygon([(x-2,y+1),(x+w/2,y-w*3.1),(x+w+2,y+1)],fill=255); d.line([(x+w/2,y-w*3),(x+w/2,y-w*3.5)],fill=255,width=4)
        elif kind=='dome': d.pieslice([x-4,y-w*.62,x+w+4,y+w*.62],180,360,fill=255); d.rectangle([x+w*.4,y-w*.85,x+w*.6,y-w*.5],fill=255); d.polygon([(x+w*.36,y-w*.82),(x+w/2,y-w*1.3),(x+w*.64,y-w*.82)],fill=255)
        elif kind=='onion':
            d.ellipse([x-w*.12,y-w*.95,x+w*1.12,y+w*.2],fill=255); d.polygon([(x+w*.25,y-w*.75),(x+w/2,y-w*1.8),(x+w*.75,y-w*.75)],fill=255)
        for _ in range(int(w*h/(1100*S*S)*.8)):
            wx=x+6+random.random()*max(1,w-18); wy=y+8+random.random()*max(1,h-20); d.rectangle([wx,wy,wx+3*S,wy+5*S],fill=70)
    sets=[['gable','mansard','gable','spire','mansard','dome'],['step','gable','step','onion','step','gable'],['mansard','dome','mansard','gable','spire','mansard'],['gable','onion','gable','step','gable','spire']][i]
    x=0
    while x<W:
        k=random.choice(sets); w=random.randint(34,72)*S if k not in('spire','onion') else random.randint(20,28)*S
        h=random.randint(26,70)*S if k not in('spire','onion','dome') else random.randint(66,92)*S
        house(x,w,h,k); x+=w*random.uniform(.8,1.02)
    if i==1: # masts and boats
        for q in range(6):
            mx=random.randint(0,W); d.line([(mx,base-20*S),(mx,base-120*S)],fill=255,width=4); d.polygon([(mx+6,base-112*S),(mx+6,base-40*S),(mx+46*S,base-40*S)],fill=255)
    if i==2: # arched bridge
        y0=base-34*S; d.rectangle([0,y0,W,y0+10*S],fill=255)
        for q in range(0,W,110*S): d.pieslice([q+8,y0+6*S,q+104*S,y0+90*S],180,360,fill=0)
    a=np.asarray(im.resize((W//S,H//S),Image.LANCZOS)).astype(float)
    fade=np.clip(np.linspace(-.25,1.15,W//S),0,1)[None,:]
    Image.fromarray((a*fade).astype('uint8')).save(O+f'sky{i}.png')
for i,s in enumerate([11,23,5,42]): sky(i,s)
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
def scrib(d,x0,y,x1,amp,seed,col,w):
    rs=np.random.RandomState(seed); pts=[];x=x0;t=0
    while x<x1:
        wl=rs.randint(50,130); 
        for k in range(wl//2):
            t+=.55; xx=x+k*2+math.sin(t*1.1)*3; pts.append((xx,y+math.sin(t)*amp*(1+.9*(rs.rand()>.93))+rs.randn()*1.2))
        d.line(pts,fill=col,width=w,joint='curve'); pts=[]; x+=wl+22
def envelope(name,stamp,seed,addr=True):
    W,H=1200,800; im=Image.open(O+'airmail.png').convert('RGB'); d=ImageDraw.Draw(im)
    n=np.asarray(im).astype(float); rs=np.random.RandomState(seed); bl=Image.fromarray((rs.rand(14,20)*255).astype('uint8')).resize((W,H),Image.BICUBIC); n*=(.86+.18*np.asarray(bl)[...,None]/255); im=Image.fromarray(n.clip(0,255).astype('uint8')); d=ImageDraw.Draw(im)
    if addr:
        for i,y in enumerate((380,460,540,620)): scrib(d,470+i*24,y,[1010,930,1040,860][i],11,seed*7+i,(44,48,84),5)
        scrib(d,90,110,420,8,seed+50,(44,48,84),4); scrib(d,90,160,360,8,seed+51,(44,48,84),4)
    st=Image.open(O+stamp).convert('RGBA').resize((200,244)); im.paste(st,(930,70),st)
    pm=Image.open(O+'postmark.png').resize((520,300)); im.paste(Image.new('RGB',pm.size,(50,30,26)),(620,60),pm.point(lambda v:int(v*.75))); im.save(O+name)
envelope('env1.png','stamp_plane.png',1); envelope('env2.png','stamp_ship.png',2); envelope('env3.png','stamp_green.png',3)
def letter():
    W,H=1600,480; rs=np.random.RandomState(8); g=lambda a,b:np.asarray(Image.fromarray((rs.rand(a,b)*255).astype('uint8')).resize((W,H),Image.BICUBIC)).astype(float)/255
    y,x=np.mgrid[0:H,0:W]; e=np.minimum(np.minimum(x,W-x),np.minimum(y,H-y))/60; m=np.clip(1-e,0,1)**2*(.5+.7*g(16,50))+.35*np.clip(g(5,12)*.6+g(20,60)*.4-.55,0,1)
    for yy in (H*.5,): m+=.28*np.exp(-((y-yy)/3)**2)
    Image.fromarray((np.clip(m,0,1)*255).astype('uint8')).save(O+'stain.png')
letter()
