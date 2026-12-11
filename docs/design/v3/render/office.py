"""Look E: the night counter of an old post office. office.py <game|result|shop> <w|m> --out f.png [--spp n] [--pct n]
Front view: the wall is the z=0 plane, z grows towards the viewer, the counter runs along the bottom."""
import os
_d=os.path.dirname(os.path.abspath(__file__)); _s=open(_d+'/desk.py').read(); exec(_s[:_s.index("exec(open(os.path.join")])
bpy.data.objects.remove(bpy.data.objects['desk'])
# --- materials: burgundy lacquer, petrol enamel paint, copper, kraft paper
copper=brass('copper',(.80,.44,.16),.14); copperh=brass('copperh',(.56,.26,.10),.17,.10,3,.04); gold=copper; goldd=brass('copperd',(.52,.25,.09),.26); hammer=copperh; plate_g=brass('plateg',(.98,.67,.30),.26,.5,.55,.35)
burg=tex('burg','dark_wood',.22,tint=(.15,.010,.018),tintmix=.97,gain=1.0,bump=.22,rmul=.35,radd=.14,coat=.5,coatr=.16)
petrol=tex('petrol','dark_wood',.3,tint=(.010,.095,.135),tintmix=.97,gain=1.2,bump=.16,rmul=.3,radd=.18,coat=.45,coatr=.18)
oak=tex('oak','smoked_walnut_veneer',.2,tint=(.16,.085,.042),tintmix=1,gain=1.0,bump=.25,rmul=.45,radd=.16,coat=.4,coatr=.2,contrast=.1); oakd=tex('oakd','smoked_walnut_veneer',.2,tint=(.055,.028,.014),tintmix=1,gain=1.0,bump=.25,rmul=.5,radd=.2)
kraft=tex('kraft','Paper006',.35,tint=(.46,.27,.12),tintmix=.8,gain=1.1,bump=.5,rmul=.3,radd=.5)
twine=plain('twine',(.55,.36,.17),.85); green=petrol; tan=oakd
CY=1
burgd=tex('burgd','dark_wood',.22,tint=(.050,.004,.007),tintmix=.97,gain=1.0,bump=.2,rmul=.35,radd=.3)
def wall(counter,panel):
    """night window behind everything, oak cabinet panel (px box) on one side, counter in front"""
    z=-3; kx=(lib.CAM-z)/lib.CAM; w,h=W_*kx*1.12,H_*kx*1.12
    hq=h*1.3; uvquad('night',W_/2,NCY,hq*1.6,hq,z,OWN+'night.png',0,1,bend=0); m=bpy.data.materials['night']; t=m.node_tree; b=t.nodes['Principled BSDF']; i=next(n for n in t.nodes if n.type=='TEX_IMAGE'); t.links.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=NIGHT; b.inputs['Specular IOR Level'].default_value=0; [t.links.remove(l) for l in list(b.inputs['Base Color'].links)]; b.inputs['Base Color'].default_value=(0,0,0,1)
    gl=uvquad('pane',W_/2,H_/2,W_*(lib.CAM+.95)/lib.CAM,H_*(lib.CAM+.95)/lib.CAM,-.95,OWN+('glass_m.png' if PH else 'glass_w.png'),0,.5,alpha=True,bend=0); gl.visible_shadow=False; bpy.data.materials['pane'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
    for x0,x1 in MULV: slab('mull',x0,-100,x1,H_+100,3,-.9,-.5,oak,.06)
    for y0,y1 in MULH: slab('mull',-100,y0,W_+100,y1,3,-.9,-.55,oak,.06)
    if panel:
        x0,y0,x1,y1=panel; slab('pan',x0,y0,x1,y1,6,-.6,0,oakd,.04)
        n=max(1,round((x1-x0)/150)); st=(x1-x0)/n
        for k in range(n): slab('pl',x0+k*st+1,y0+2,x0+(k+1)*st-1,y1,2,-.1,.02,burg,.03)
    # counter: a deep ledge towards the viewer
    global LEDGE
    y=-(counter-H_/2)/100; hx=W_/200+3; LEDGE=lib.CAM*(1-(counter-H_/2)/(H_/2+10))  # the ledge runs out of the picture at the bottom
    for n,y0,y1,z0,z1,m in(('top',y-.22,y,-.8,LEDGE,oak),('front',y-6,y-.2,-.1,LEDGE-.2,oakd)):
        prism(n,[v2(-hx,y0),v2(hx,y0),v2(hx,y1),v2(-hx,y1)],z0,z1,m,.05)
    return y
def line(y,x0,x1,sag=8):
    """twine stretched across the window"""
    tube('ln',[P(x0+(x1-x0)*i/12,y+sag*4*(i/12)*(1-i/12),.1) for i in range(13)],.022,twine,False)
def clip(x,y,z=.14): slab('cl',x-5,y-13,x+5,y+13,2,z,z+.10,copper,.02)
def cubby(x0,y0,x1,y1,tag):
    """open shelf in front of the window with a small name plate for the heading"""
    t=10
    for a in((x0,y0,x1,y0+t),(x0,y1-t,x1,y1),(x0,y0,x0+t,y1),(x1-t,y0,x1,y1)): slab('cw',*a,2,-.3,.34,oak,.03)
    slab('tg',*tag,6,.0,.2,burgd,.03); rim(tag[0]+4,tag[1]+4,tag[2]-4,tag[3]-4,4,.2,.011,copper)
coing=brass('coing',(.96,.66,.22),.16); coinh=brass('coinh',(.90,.58,.18),.2)
def coins(spots,r=.19,z=.29):
    for x,y,n in spots:
        for k in range(n): lathe('coin',[(0,.04),(r*.55,.035),(r*.60,.055),(r*.66,.035),(r*.84,.035),(r*.9,.06),(r,.05),(r,0)],coinh if k<n-1 else coing,48,loc=P(x+random.uniform(-2,2),y+random.uniform(-2,2),z+k*.06))
def stand(x,z=1.6): 
    """world x for a prop that should appear at screen x when it stands z in front of the wall"""
    return (x-W_/2)/100*(lib.CAM-z)/lib.CAM
def cabinet(x0,y0,x1,y1,z=.5,m=None):
    """open box on the wall: oak carcass with a dark inside"""
    t=9
    slab('cb',x0,y0,x1,y1,4,.0,.04,oakd,0)
    for a in((x0,y0,x1,y0+t),(x0,y1-t,x1,y1),(x0,y0,x0+t,y1),(x1-t,y0,x1,y1)): slab('cw',*a,2,0,z,m or oak,.025)
def holes(xs,y0,y1,z=.48,t=6):
    for x in xs: slab('dv',x-t/2,y0,x+t/2,y1,1,0,z,oak,.02)
def envelopes(x0,x1,yb,n=3,seed=0):
    r=random.Random(seed)
    for k in range(n):
        h=r.uniform(20,42); w=(x1-x0)*r.uniform(.6,.85); x=x0+r.uniform(0,(x1-x0)-w); slab('ev',x,yb-h,x+w,yb,1,.06+k*.07,.10+k*.07,r.choice([cream,paper,kraft]),.004,math.radians(r.uniform(-3,3)))
def coppernail(x,y,z,r=.055): lathe('nail',[(0,r*.75),(r*.5,r*.62),(r*.85,r*.3),(r,0)],copper,20,loc=P(x,y,z))
def frame(x0,y0,x1,y1,k=1,corner=0,zk=1):
    """riveted copper hatch"""
    w=44*k; R=max(8,26*k)
    for a in((x0,y0,x1,y0+w),(x0,y1-w,x1,y1),(x0,y0,x0+w,y1),(x1-w,y0,x1,y1)): pass
    moulding(x0,y0,x1,y1,[(d*k,z*zk,m) for d,z,m in((0,0,copperh),(0,.18,copperh),(2,.22,copperh),(5,.24,copperh),(27,.24,copperh),(29,.20,oakd),(32,.20,copper),(33.5,.28,copper),(36.5,.28,copper),(38,.20,goldd),(41,.10,goldd),(44,.06,goldd),(44,0,goldd))]); slab('fb',x0+1,y0+1,x1-1,y1-1,2,0,.02,dark,0)
    st=max(40*k,16); i=15*k
    if k>.4:
        nx=round((x1-x0-2*i)/st); ny=round((y1-y0-2*i)/st)
        for j in range(nx+1):
            for y in(y0+i,y1-i): coppernail(x0+i+(x1-x0-2*i)*j/nx,y,.24*zk,.062*max(k,.7))
        for j in range(1,ny):
            for x in(x0+i,x1-i): coppernail(x,y0+i+(y1-y0-2*i)*j/ny,.24*zk,.062*max(k,.7))
    pic(x0+w,y0+w,x1-w,y1-w)
def parcel(x0,y0,x1,y1,lx0,ly0,lx1,ly1,knot,z=.46):
    """kraft parcel tied with twine, with a cream label"""
    slab('pc',x0,y0,x1,y1,5,.0,z,kraft,.06)
    m=decal(paper,OWN+'postmark.png',(lx1-206,ly0+4,lx1-4,ly0+121),col=(.28,.05,.03),strength=.7); sheet('lb',lx0,ly0,lx1,ly1,z+.02,m,.25,.04,.006,4,.012,.01)
    b=8; tube('lbr',[P(lx0+b,ly0+b,z+.05),P(lx1-b,ly0+b,z+.05),P(lx1-b,ly1-b,z+.05),P(lx0+b,ly1-b,z+.05)],.012,plain('burgl',(.22,.012,.016),.6))
    kx,ky=knot
    for a,b2 in(((kx-3,y0-2),(kx+2,y1+2)),((kx+7,y0-2),(kx+10,y1+2))): tube('tw',[P(*a,z*.4),P(a[0],a[1]+6,z+.03),P(b2[0],b2[1]-6,z+.03),P(*b2,z*.4)],.026,twine,False)
    tube('tw',[P(x0-2,ky,z*.4),P(x0+6,ky,z+.02),P(lx0-2,ky,z+.02)],.026,twine,False); tube('tw',[P(lx1+2,ky,z+.02),P(x1-6,ky+2,z+.03),P(x1+2,ky+2,z*.4)],.026,twine,False)
    for sg in(-1,1): tube('bow',[P(kx+2,ky,z+.06),P(kx+sg*16,ky-20,z+.16),P(kx+sg*34,ky-14,z+.12),P(kx+sg*32,ky+4,z+.08),P(kx+sg*12,ky+4,z+.12),P(kx+2,ky,z+.1)],.026,twine,False,4,True); tube('end',[P(kx+2,ky,z+.08),P(kx+sg*10,ky+18,z+.1),P(kx+sg*20,ky+34,z+.05)],.024,twine,False,4,True)
    lathe('kn',[(0,.1),(.06,.08),(.075,.03),(.06,0)],twine,20,loc=P(kx+2,ky,z+.04))
def choice(x0,y0,x1,y1,k=0,sil=True,num=True,face=None,r=8,knob=False):
    """drawer front: painted, bevelled, copper knob and number holder"""
    m=face or petrol
    slab('gap',x0-3,y0-3,x1+3,y1+3,4,0,.05,dark,0); slab('dw',x0,y0,x1,y1,r,.0,.26,m,.06)
    mi=m
    if sil: mi=decal(m,OWN+f'sky{k}.png',(max(x0+120,x1-380),y0+12,x1-14,y1-13),col=(.022,.17,.21),strength=.95,bump=.1)
    slab('dp',x0+12,y0+11,x1-12,y1-11,r-3,.2,.30,mi,.04); rim(x0+9,y0+8,x1-9,y1-8,r,.262,.016,copper)
    if num:
        c=P(x0+50,(y0+y1)/2,.30); lathe('num',[(0,.05),(.2,.05),(.23,.04),(.245,0)],ivory,loc=c); lathe('numr',[(.235,.03),(.25,.07),(.275,.08),(.295,.055),(.31,0)],copper,loc=c)
    if knob:
        lathe('knob',[(0,.34),(.09,.335),(.15,.30),(.17,.25),(.15,.20),(.09,.16),(.08,.06),(.14,.035),(.17,.015),(.175,0)],copper,40,loc=P(x1-42,(y0+y1)/2,.30))
def nameplate(x0,y0,x1,y1,r=14):
    slab('np0',x0,y0,x1,y1,r,0,.16,copperh,.05); slab('np',x0+8,y0+8,x1-8,y1-8,r-5,.1,.26,plate_g,.05); rim(x0+15,y0+15,x1-15,y1-15,max(5,r-9),.265,.013,copperh)
    for x in(x0+32,x1-32): coppernail(x,(y0+y1)/2,.26,.06)
def perfo(x0,y0,x1,y1,z=.05,zt=.09,m=None,step=13,ins=15):
    """perforated postage stamp"""
    pts=[]; nx=round((x1-x0)/step); ny=round((y1-y0)/step)
    def edge(a,b,n,nrm):
        for i in range(n):
            for q in range(6):
                u=(i+q/6)/n; t=q/6; d=-.5*step*.62*math.sin(math.pi*t) if 0<t<1 else 0; pts.append(P(a[0]+(b[0]-a[0])*u+nrm[0]*d,a[1]+(b[1]-a[1])*u+nrm[1]*d,zt))
    edge((x0,y1),(x1,y1),nx,(0,1)); edge((x1,y1),(x1,y0),ny,(1,0)); edge((x1,y0),(x0,y0),nx,(0,-1)); edge((x0,y0),(x0,y1),ny,(-1,0))
    prism('pf',pts,z,zt,m or cream,0); bl=plain('burgl',(.24,.014,.018),.6)
    for i,rd in() if not ins else((ins,.018),(ins+ins//3+1,.007)): tube('pl',[P(x0+i,y0+i,zt+.004),P(x1-i,y0+i,zt+.004),P(x1-i,y1-i,zt+.004),P(x0+i,y1-i,zt+.004)],rd,bl)
def halfdial(cx,cy,r=1.0,z=.5):
    """letter scale: half-round dial"""
    n=40; arc=lambda q:[v2(q*math.cos(math.pi*i/n),q*math.sin(math.pi*i/n)) for i in range(n+1)]; c=P(cx,cy,z)
    prism('hd0',[v2(c.x+p.x,c.y+p.y) for p in arc(r)]+[v2(c.x-r,c.y-.16),v2(c.x+r,c.y-.16)],.0,z-.06,copperh,.05); f=prism('hd',[v2(c.x+p.x,c.y+p.y) for p in arc(r*.88)],z-.1,z-.02,ivory,.01)
    tube('hr',[v2(c.x+p.x,c.y+p.y,z-.02) for p in arc(r*.95)],.055,copper,False); tube('hb',[v2(c.x-r*.99,c.y-.03,z-.02),v2(c.x+r*.99,c.y-.03,z-.02)],.06,copper,False)
    for i in range(21):
        a=math.pi*i/20; r1=r*.76; r0=r*(.67 if i%5==0 else .71); tube('tk',[v2(c.x+q*math.cos(a),c.y+q*math.sin(a),z-.015) for q in(r0,r1)],.014 if i%5==0 else .007,dark,False)
def gy(py,z): return -(py-H_/2)/100*(lib.CAM-z)/lib.CAM
def lamp(x,foot,h,power=200,wall=260):
    """big burning lantern in the foreground: centre x, foot and height in screen px; the carrying wire is left out"""
    import bmesh
    z=LEDGE+.3; wx=stand(x,z); y=gy(foot,z); q=(lib.CAM-z)/lib.CAM/100; ms=model('Lantern_01',loc=(0,0,0),scale=1)
    for o in ms:
        if 'glass' in o.name.lower(): continue
        bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); seen=set()
        for v0 in bm.verts[:]:
            if v0 in seen: continue
            isl=[]; st=[v0]; seen.add(v0)
            while st:
                w=st.pop(); isl.append(w)
                for e in w.link_edges:
                    u=e.other_vert(w)
                    if u not in seen: seen.add(u); st.append(u)
            zs=[(o.matrix_world@w.co).z for w in isl]
            if max(zs)>(.246 if PH else .262): bmesh.ops.delete(bm,geom=isl,context='VERTS')
        bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.update(); pts=[(o.matrix_world@v.co).z for o in ms for v in o.data.vertices]; lo,top=min(pts),max(pts); s=h*q/(top-lo); U=Matrix.Rotation(math.radians(-90),4,'X')
    for o in ms:
        o.matrix_world=Matrix.Translation(v2(wx,y,z))@U@Matrix.Rotation(math.radians(24),4,'Z')@Matrix.Scale(s,4)@Matrix.Translation(v2(0,0,-lo))@o.matrix_world
        if 'glass' in o.name.lower():
            o.visible_shadow=False; gm,gt,gb=nt('lampglass'); gb.inputs['Base Color'].default_value=(.20,.05,.004,1); gb.inputs['Specular IOR Level'].default_value=.1; gb.inputs['Roughness'].default_value=.1; gb.inputs['Alpha'].default_value=.8; gb.inputs['Emission Color'].default_value=(1,.30,.015,1); gb.inputs['Emission Strength'].default_value=.8; o.data.materials.clear(); o.data.materials.append(gm)
            gc=sum(((o.matrix_world@v.co) for v in o.data.vertices),v2(0,0,0))/len(o.data.vertices)
    m,t,b=nt('flame'); b.inputs['Emission Color'].default_value=(1,.62,.22,1); b.inputs['Emission Strength'].default_value=45; b.inputs['Base Color'].default_value=(0,0,0,1); k=s/6.5
    lathe('fl',[(0,.30*k),(.02*k,.24*k),(.055*k,.14*k),(.075*k,.05*k),(.05*k,-.02*k),(0,-.05*k)],m,24); f=bpy.data.objects['fl']; f.matrix_world=Matrix.Translation(gc-v2(0,.12*k,0))@U
    light('POINT',tuple(gc+v2(0,0,.25*k)),tuple(gc),power,(1,.56,.22),.2)
    w=light('POINT',(gc.x*(lib.CAM-1.1)/(lib.CAM-z),gc.y*(lib.CAM-1.1)/(lib.CAM-z)+.9,1.1),(gc.x,gc.y,0),wall,(1,.60,.26),.5); w.visible_glossy=False
def standup(folder,x,y,z=1.6,s=6,keep=None,drop=(),spin=0):
    wx=stand(x,z); ms=model(folder,keep=keep,drop=drop,loc=(0,0,0),rot=(0,0,spin),scale=s)
    for o in ms: o.matrix_world=Matrix.Translation(v2(wx,y,z))@Matrix.Rotation(math.radians(90),4,'X').inverted()@o.matrix_world
    return ms
def bundle(x,y,w=150,n=7,z=1.5,seed=1):
    """tied bundle of letters lying on the counter"""
    r=random.Random(seed); wx=stand(x,z); hh=0
    for k in range(n):
        t=.07 if w<280 else r.uniform(.03,.075); m=r.choice([cream,paper,cream,kraft]); ww=w/100*r.uniform(.91,1); wx=stand(x,z)+r.uniform(-.05,.05); dz=r.uniform(-.05,.05); prism('bd',[v2(wx-ww/2,y+hh),v2(wx+ww/2,y+hh),v2(wx+ww/2,y+hh+t),v2(wx-ww/2,y+hh+t)],z-.6+dz,z+.5+dz,m,.008,2); hh+=t+.006
    for dx in(-.06,.06): tube('bt',[v2(wx+dx,y,z+.6),v2(wx+dx,y+hh+.02,z+.6),v2(wx+dx,y+hh+.02,z-.6),v2(wx+dx,y,z-.6)],.028,twine)
    for sg in(-1,1): tube('bb',[v2(wx,y+hh+.03,z+.1),v2(wx+sg*.16,y+hh+.18,z+.1),v2(wx+sg*.32,y+hh+.12,z+.12),v2(wx+sg*.26,y+hh+.03,z+.14),v2(wx,y+hh+.03,z+.12)],.024,twine,False,4,True)
def bell(x,y,r=.5,z=1.9):
    wx=stand(x,z); o=lathe('bell',[(0,.62),(.06,.61),(.08,.56),(.05,.52),(.12,.50),(.35,.44),(.62,.30),(.84,.12),(.92,.04),(.96,.02),(.96,0)],copper,72); b=lathe('bb',[(0,-.02),(.75,-.02),(.86,-.06),(1.0,-.2),(1.02,-.26),(0,-.26)],oakd,60)
    for q in(o,b): q.matrix_world=Matrix.Translation(v2(wx,y+.39*r,z))@Matrix.Rotation(math.radians(-90),4,'X')@Matrix.Diagonal((r,r,r*1.5,1))
def books(x,y,n=4,z=1.4,s=6):
    cols=[(.16,.02,.03),(.02,.10,.12),(.20,.10,.03),(.03,.03,.04),(.12,.05,.02)]; wx=stand(x,z); cx=wx
    for k in range(n):
        w=random.uniform(.16,.26); h=random.uniform(1.15,1.5)*s/6; m=tex('bk%d'%k,'hide',.5,tint=cols[k%5],tintmix=.95,bump=.4,rmul=.5,radd=.2); prism('bk',[v2(cx,y),v2(cx+w,y),v2(cx+w,y+h),v2(cx,y+h)],z-.6,z+.4,m,.03)
        for q in(.16,.24,.80): prism('bb',[v2(cx-.004,y+h*q),v2(cx+w+.004,y+h*q),v2(cx+w+.004,y+h*q+.025),v2(cx-.004,y+h*q+.025)],z-.6,z+.408,copper,.004)
        cx+=w+.006
def candle(x,y,z=1.6,s=5):
    standup('brass_candleholders',x,y,z,s,keep=['brass_candleholder_01'])
def handstamp(x,y,s=1,z=1.8,m=None):
    wx=stand(x,z); P_=[(0,0),(.26,0),(.27,.05),(.25,.16),(.12,.2),(.08,.3)]; Q=[(.08,.3),(.07,.36),(.15,.55),(.19,.75),(.15,.95),(0,1.02)]
    for pr,mm in((P_,copper),(Q,m or petrol)): o=lathe('hs',[(a*s,b*s) for a,b in pr],mm,40); o.matrix_world=Matrix.Translation(v2(wx,y,z))@Matrix.Rotation(math.radians(-90),4,'X')
SUB=open(os.path.join(_d,f'office_{SC}.py')).read(); exec(SUB)
# --- light: lantern-lit night; amber lamps above, lantern on the counter, blue night from the window
hx,hy=W_/200,H_/200; pw=1.6 if PH else 1
world('lythwood_room',.10,2.2,(.85,.9,1),glossy=.26)
for x in LAMPS: light('SPOT',((x-W_/2)/100-.6,hy+2.2,4.6),((x-W_/2)/100*.85,-hy*.1,0),2500*pw,(1,.80,.55),.28,spot=80 if not PH else 100,blend=1).visible_glossy=False
light('AREA',(-hx-2,hy+1,6),(0,-hy*.1,0),420*pw,(1,.82,.58),1.6,1.0)
light('AREA',(hx+2.5,hy*.2,1.2),(hx*.2,0,.2),300*pw,(.22,.45,1),1.2,5)
light('AREA',(-hx-2.5,-hy*.4,.9),(0,0,.2),110*pw,(.22,.45,1),1,4)
light('AREA',(0,hy-.6,9),(0,0,0),110,(1,.86,.64),2.4*hx,.14)
fr=light('AREA',(0,-hy+6,LEDGE+9),(0,-hy-.4,LEDGE),150*pw,(1,.80,.56),2*hx,1.6); fr.data.spread=math.radians(26)
light('AREA',(0,-hy-1.6,6.5),(0,-hy+.8,1.0),200*pw,(1,.82,.58),2*hx,.5)
bpy.context.scene.view_settings.exposure=EXPO
if '--crop' in sys.argv:
    r=bpy.context.scene.render; r.use_border=True; r.use_crop_to_border=True; a=[float(q) for q in arg('--crop','').split(',')]; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=a[0]/W_,a[2]/W_,1-a[3]/H_,1-a[1]/H_
render(arg('--out','out/x.png'),PICS if '--nomask' not in sys.argv else None)
