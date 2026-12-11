"""Look D: a traveller's writing desk. desk.py <game|result|shop> <w|m> --out f.png [--spp n] [--pct n]
All coordinates are virtual px: desktop 1440x900, phone 780x1688 (2x of 390x844)."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
from mathutils import noise
arg=lambda k,d: sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
SC,DEV=sys.argv[1:3]; W_,H_=(1440,900) if DEV=='w' else (780,1688); PH=DEV=='m'
reset(W_,H_,28 if not PH else 40,int(arg('--spp',40)),int(arg('--pct',100))); OWN=A+'own/'; random.seed(4)
wood=tex('wood','smoked_walnut_veneer',.16,tint=(.080,.050,.031),tintmix=1,gain=1.05,bump=.25,rmul=.45,radd=.14,coat=.5,coatr=.2,contrast=.12)
woodf=tex('woodf','dark_wood',.3,tint=(.26,.09,.04),tintmix=.6,gain=.8,bump=.15,rmul=.4,radd=.1,coat=.8,coatr=.12)
green=tex('green','hide',.42,tint=(.016,.098,.066),tintmix=.96,gain=1.1,bump=.8,bdist=.05,rmul=.45,radd=.16,coat=.2,coatr=.3)
tan=tex('tan','hide',.35,bump=.5,rmul=.5,radd=.2,tint=(.165,.060,.020),tintmix=.93,coat=.12,coatr=.3)
paper=tex('paper','Paper006',.3,tint=(.93,.88,.74),tintmix=.95,gain=1.22,bump=.35,rmul=.3,radd=.5)
cream=tex('cream','Paper006',.5,tint=(.93,.88,.75),tintmix=.95,gain=1.16,bump=.3,rmul=.3,radd=.5)
gold=brass(); hammer=brass('hammer',(.88,.54,.15),.2,.16); goldd=brass('gild',(.84,.50,.13),.27); steel=brass('steel',(.62,.64,.66),.25); plate_g=brass('plateg',(.97,.66,.22),.17,.5,.55,.35); starg=brass('starg',(.95,.58,.13),.16)
ivory=plain('ivory',(.90,.80,.58),.28,coat=.6,coatr=.1); thread=plain('thread',(.86,.66,.36),.6); dark=plain('dark',(.02,.012,.008),.5); enam=plain('en',(.03,.02,.012),.2,coat=1); white=plain('white',(.8,.8,.8),.9)
wax=plain('wax',(.20,.008,.014),.22,coat=1,coatr=.06,sss=.08); pen=plain('pen',(.012,.07,.045),.12,coat=1,coatr=.05); stringm=plain('str',(.62,.42,.2),.9)
PICS=[]
slab('desk',-600,-600,W_+600,H_+600,4,-.3,0,wood,0)
def v2(x,y,z=0): return Vector((x,y,z))
def button(x,y,r=.4,face=green):
    lathe('btn',[(0,.2),(r*.72,.2),(r*.75,.22),(r*.84,.25),(r*.9,.24),(r*.96,.15),(r,0)],gold,loc=P(x,y)); lathe('face',[(0,.225),(r*.67,.225),(r*.73,.2)],face,loc=P(x,y))
def strap(x0,y0,x1,y1):
    slab('strap',x0,y0,x1,y1,30,.0,.17,tan,.06); stitches(rr(x0+9,y0+9,x1-9,y1-9,24,.175),.13,.085,.011,thread,.172)
def rivet(x,y): lathe('rivet',[(0,.06),(.05,.055),(.085,.03),(.1,0)],gold,loc=P(x,y,.17))
def studs(X0,X1,y,n,cur,r0=.225,r1=.29):
    st=(X1-X0)/(n-1)
    for k in range(n):
        x=X0+st*k; r=r1 if k==cur else r0
        lathe('sock',[(r-.06,.19),(r-.045,.235),(r-.02,.25),(r,.235),(r+.02,.17)],gold,loc=P(x,y)); lathe('enam',[(0,.21),(r-.06,.2)],enam,loc=P(x,y))
        if k<n-1: tube('lnk',[P(x+(r*100+6),y,.185),P(x+st-((r1 if k+1==cur else r0)*100+6),y,.185)],.018,gold,False)
def frame(x0,y0,x1,y1,k=1,corner=92,zk=1):
    pr=[(0,0,woodf),(0,.2,woodf),(2,.27,woodf),(5,.31,woodf),(11,.32,woodf),(18,.30,woodf),(20,.27,gold),(21,.27,gold),(22.5,.30,gold),(25,.30,gold),(26.5,.26,gold),(28,.20,goldd),(32,.17,goldd),(37,.17,gold),(38.5,.2,gold),(40,.2,gold),(42,.15,gold),(44,.06,gold),(44,0,gold)]
    moulding(x0,y0,x1,y1,[(d*k,z*zk,m) for d,z,m in pr]); slab('fb',x0+1,y0+1,x1-1,y1-1,2,.0,.02,dark,0); b=32.5*k
    beads(x0+b,y0+b,x1-b,y1-b,max(9*k,5),.036*max(k,.6),.2*zk,gold)
    c=corner
    for cx,cy,sx,sy in((x0,y0,1,1),(x1,y0,-1,1),(x1,y1,-1,-1),(x0,y1,1,-1)):
        q=lambda a,b:P(cx+sx*a*c/92,cy+sy*b*c/92,.335*zk)
        pts=[q(-3,-3),q(92,-3)]+[q(92-26*math.sin(t)-6*math.sin(2*t),-3+30*(t/(math.pi/2))) for t in [j*math.pi/16 for j in range(1,9)]]+[q(30,30)]+[q(-3+30*(t/(math.pi/2)),92-26*math.sin(t)-6*math.sin(2*t)) for t in [j*math.pi/16 for j in range(8,0,-1)]]+[q(-3,92)]
        prism('corner',pts,.19*zk,.35*zk,hammer,.03,4); cc=q(24,24); tube('eng',[cc+(p-cc)*.80+v2(0,0,.016) for p in pts],.011,goldd)
        if c>60:
            for a,b2 in((14,14),(60,12),(12,60)): lathe('scr',[(0,.035),(.03,.03),(.048,.012),(.052,0)],goldd,20,loc=q(a,b2)+v2(0,0,.012))
    O=44*k; pic(x0+O,y0+O,x1-O,y1-O)
def pic(x0,y0,x1,y1,z=.05,rot=0): o=slab('picture',x0-1,y0-1,x1+1,y1+1,1,z-.05,z,white,0,math.radians(rot)); PICS.append(o); return o
def letter(x0,y0,x1,y1,seal=True,env=True,pm=True,z=.08,rot=-.35,seed=3):
    if env: uvquad('env',(x0+x1)/2+10,(y0+y1)/2-10,(x1-x0)+18,(y1-y0)+18,z-.05,OWN+'airmail.png',1.4,.8,bend=.03)
    m=paper
    if pm: m=decal(m,OWN+'postmark.png',(x1-216,y0+2,x1-6,y0+123),col=(.26,.09,.03),strength=.8)
    m=decal(m,OWN+'stain.png',(x0-8,y0-8,x1+8,y1+8),col=(.42,.20,.06),strength=.42); sheet('letter',x0,y0,x1,y1,z,m,rot,.16,.022,seed,.014,.03)
    if seal: waxseal(x1-30,y1-16)
def waxseal(sx,sy,z=.1,s=1):
    pts=[]; c0=P(sx,sy,.2)
    for k in range(40):
        t=k*math.pi/20; r=.33*s*(1+.06*math.sin(3*t+1)+.05*math.sin(5*t)); pts.append(v2(c0.x+r*math.cos(t),c0.y+r*math.sin(t)))
    prism('wax',pts,z-.02,z+.12,wax,.05,4); lathe('wr',[(.24*s,0),(.25*s,.035),(.28*s,.04),(.30*s,0)],wax,loc=(c0.x,c0.y,z+.115)); star(sx,sy,.17*s,z+.1,z+.15,wax,.015)
def star(x,y,r,z0,z1,m,bev=.03,inner=.45,rot=0):
    c0=P(x,y,z1); st=[v2(c0.x+(r if k%2==0 else r*inner)*math.cos(math.pi/2+rot+k*math.pi/5),c0.y+(r if k%2==0 else r*inner)*math.sin(math.pi/2+rot+k*math.pi/5)) for k in range(10)]
    return prism('star',st,z0,z1,m,bev,3)
def choice(x0,y0,x1,y1,k=0,sil=True,num=True,face=None,r=18):
    m=face or green
    if sil: m=decal(m,OWN+f'sky{k}.png',(max(x0+120,x1-390),y0+(6 if y1-y0<95 else 14),x1-6,y1-3),col=(.001,.016,.012),strength=1.9,bump=.1)
    slab('plate',x0+5,y0+5,x1-5,y1-5,r-2,.0,.27,m,.13); rim(x0+3,y0+3,x1-3,y1-3,r,.12,.052,gold); slab('pb',x0,y0,x1,y1,r+2,0,.08,goldd,.03)
    if num:
        c=P(x0+50,(y0+y1)/2,.26); lathe('num',[(0,.07),(.2,.07),(.23,.055),(.245,.0)],ivory,loc=c); lathe('numr',[(.235,.03),(.25,.075),(.275,.085),(.295,.06),(.31,.0)],gold,loc=c)
def nameplate(x0,y0,x1,y1,r=20):
    """primary action: polished brass name plate"""
    slab('np0',x0,y0,x1,y1,r+2,0,.14,hammer,.05); slab('np',x0+7,y0+7,x1-7,y1-7,r-4,.1,.24,plate_g,.05); rim(x0+14,y0+14,x1-14,y1-14,max(6,r-9),.245,.014,hammer)
    for x in(x0+30,x1-30): lathe('scr',[(0,.045),(.035,.04),(.06,.015),(.065,0)],gold,24,loc=P(x,(y0+y1)/2,.24))
def tag(x,y,w=176,h=72,c=18):
    pts=[P(px,py,.12) for px,py in((x+c,y),(x+w-8,y),(x+w,y+8),(x+w,y+h-8),(x+w-8,y+h),(x+c,y+h),(x,y+h-c),(x,y+c))][::-1]
    prism('tag',pts,.02,.12,cream,.03,3); tube('tl',[P(px,py,.125) for px,py in((x+c+3,y+7),(x+w-9,y+7),(x+w-7,y+9),(x+w-7,y+h-9),(x+w-9,y+h-7),(x+c+3,y+h-7),(x+7,y+h-c-3),(x+7,y+c+3))],.012,gold)
    lathe('eye',[(.05,0),(.055,.04),(.085,.045),(.105,.02),(.11,0)],gold,32,loc=P(x+26,y+h/2,.12)); m=y+h/2
    tube('string',[P(x+27,m,.10),P(x+20,m-5,.18),P(x+6,m-12,.19),P(x-8,m-16,.10),P(x-19,m-8,.03),P(x-19,m+5,.03),P(x-8,m+14,.10),P(x+8,m+11,.19),P(x+20,m+5,.18),P(x+27,m,.10)],.016,stringm,False,4,True)
def watch(wx,wy,wr=.9,ang=18,chain=(),hands=False):
    if hands:
        c=P(wx,wy,.2)
        for an,l,wd in((62,.40,.05),(130,.60,.035)):
            a=math.radians(an); e=v2(math.cos(a),math.sin(a)); n=v2(-e.y,e.x); prism('hand',[c-e*.1*wr+n*wd*wr*.6,c-e*.1*wr-n*wd*wr*.6,c+e*l*wr*.75-n*wd*wr,c+e*l*wr,c+e*l*wr*.75+n*wd*wr],.21,.23,dark,.004,1)
        lathe('hub',[(0,.05),(.05*wr,.04),(.06*wr,0)],gold,24,loc=P(wx,wy,.21))
    lathe('case',[(0,.16),(wr*.80,.16),(wr*.82,.25),(wr*.86,.31),(wr*.93,.31),(wr,.22),(wr,.12),(wr*.9,.0)],gold,96,loc=P(wx,wy,.02)); lathe('case2',[(wr*.80,.2),(wr*.815,.29),(wr*.83,.2)],goldd,96,loc=P(wx,wy,.02))
    uvquad('dial',wx,wy,wr*163,wr*163,.185,OWN+('dial_full.png' if hands else 'dial.png'),0,.35,alpha=True,bend=0)
    a=math.radians(ang); d=v2(math.cos(a),math.sin(a)); pc=P(wx,wy,.14); cyl=lambda p,q,r,m: tube('cy',[p,q],r,m,False,6)
    cyl(pc+d*(wr*.97),pc+d*(wr+.14),.07,gold); cyl(pc+d*(wr+.12),pc+d*(wr+.26),.11,gold); bow=pc+d*(wr+.36); tube('bow',[bow+v2(math.cos(t)*.2,math.sin(t)*.2) for t in [k*math.pi/12 for k in range(24)]],.035,gold)
    o=[];dd=0;nx=0
    for p,q in zip(chain,chain[1:]):
        p,q=P(*p,.06),P(*q,.06); l=(q-p).length
        while nx<=dd+l: o.append((p.lerp(q,(nx-dd)/l),(q-p).normalized())); nx+=.105
        dd+=l
    for i,(p,e) in enumerate(o):
        s=v2(-e.y,e.x) if i%2 else v2(0,0,1); tube('lk',[p+e*.08*math.cos(t)+s*.045*math.sin(t) for t in [k*math.pi/8 for k in range(16)]],.014,gold)
def stick(p,q,segs):
    p=Vector(p);q=Vector(q);dv=(q-p).normalized();l=(q-p).length; rot=dv.to_track_quat('Z','Y')
    for prof,m in segs: o=lathe('pen',[(r,z*l) for r,z in prof],m,40,loc=p); o.rotation_mode='QUATERNION'; o.rotation_quaternion=rot
def fountain(a,b,z=.12): stick(P(*a,z),P(*b,z),[([(0,.0),(.05,.005),(.075,.03),(.09,.2),(.095,.36)],pen),([(.095,.36),(.102,.365),(.102,.385),(.095,.39)],gold),([(.095,.39),(.088,.6),(.08,.72)],pen),([(.08,.72),(.086,.725),(.086,.74),(.07,.745)],gold),([(.066,.745),(.06,.86),(.05,.88)],pen),([(.045,.88),(.04,.92),(.018,.97),(0,1)],gold)])
def sealstamp(a,b): stick(P(*a,.22),P(*b,.12),[([(0,0),(.22,.0),(.23,.03),(.21,.1),(.08,.2)],gold),([(.08,.2),(.07,.24),(.11,.28),(.07,.32)],gold),([(.07,.32),(.12,.5),(.14,.7),(.10,.9),(.0,1)],woodf)])
def cup(x,y,s=1):
    model('tea_set_01',keep=['cup_small_01'],loc=P(x,y,.12*s),rot=(0,0,35),scale=10*s); model('tea_set_01',keep=['saucer_circular_04'],loc=P(x,y,.0),scale=12.5*s); lathe('tea',[(0,0),(.38*s,0)],plain('tea',(.13,.036,.008),.05,coat=1),loc=P(x,y,.6*s))
def camera(x,y,s=19,r=14):
    model('Camera_01',keep=['Camera_01'],drop=['strap'],loc=P(x,y,0),rot=(-90,0,r),scale=s)
    # blank ring and coated glass: the model carries a lens engraving we do not want
    c=P(x,y,0)+Matrix.Rotation(math.radians(r),3,'Z')@v2(.00987*s,-.0055*s); z=.0822*s
    lathe('lring',[(.0152*s,-.004*s),(.0158*s,.0006*s),(.0192*s,.0068*s),(.0250*s,.0076*s),(.0256*s,.005*s)],plain('lr',(.012,.011,.010),.3,coat=.6),96,loc=(c.x,c.y,z)); lathe('lgold',[(.0215*s,.0072*s),(.0218*s,.0078*s),(.0222*s,.0073*s)],gold,96,loc=(c.x,c.y,z))
    lathe('lens',[(0,.0),(.005*s,-.0004*s),(.010*s,-.0016*s),(.0151*s,-.0038*s)],plain('lensg',(.010,.014,.05),.04,coat=1,coatr=.02),96,loc=(c.x,c.y,z))
def journal(x,y,r=-7,s=14): model('binder_notebook',keep=['binder_notebook_closed'],loc=P(x,y,.02),rot=(0,0,r),scale=s)
def coins(spots,r=.19):
    for x,y,n in spots:
        for k in range(n): lathe('coin',[(0,.04),(r*.55,.035),(r*.60,.055),(r*.66,.035),(r*.84,.035),(r*.9,.06),(r,.05),(r,0)],plate_g if k<n-1 else hammer,48,loc=P(x+random.uniform(-2,2),y+random.uniform(-2,2),.08+k*.06))
def stamp(x,y,w,h,f,rot=0,z=.07): uvquad('st',x,y,w,h,z,OWN+f,rot,alpha=True,bend=.03)
def photo(x0,y0,x1,y1,b=8,foot=34,rot=0,z=.03,lift=.03):
    """cream photo card with a live picture"""
    sheet('card',x0,y0,x1,y1,z,cream,rot,.03,.006,x0*.1,.014,.0); cx,cy=(x0+x1)/2,(y0+y1)/2; o=pic(x0+b,y0+b,x1-b,y1-foot,z+.02,0)
    if rot:
        c=P(cx,cy,z); a=math.radians(rot); d=o.location-c; o.location=c+Matrix.Rotation(a,3,'Z')@d; o.rotation_euler.z=a
def tray(x0,y0,x1,y1,r=20,m=None):
    """sunken leather tray with a brass lip"""
    slab('tr0',x0,y0,x1,y1,r,0,.10,woodf,.04); rim(x0+6,y0+6,x1-6,y1-6,r-4,.1,.04,gold); slab('tr',x0+10,y0+10,x1-10,y1-10,r-8,.02,.115,m or tan,.01)
def paperstrip(x0,y0,x1,y1,z=.1,rot=0,seed=9): sheet('strip',x0,y0,x1,y1,z,cream,rot,.05,.012,seed,.014,.012)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),f'desk_{SC}.py')).read())
# brighten the dark CC0 props so they read at a glance
for m in bpy.data.materials:
    if 'binder' in m.name or 'Camera' in m.name:
        t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs['Base Color']
        if i.links: h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value=1.8; h.inputs['Saturation'].default_value=1.2; t.links.new(i.links[0].from_socket,h.inputs['Color']); t.links.new(h.outputs[0],i)
# --- light: low sun through a window, upper left
cam=bpy.context.scene.camera.data; cam.dof.use_dof=True; cam.dof.focus_distance=lib.CAM-.3; cam.dof.aperture_fstop=cam.lens/1000/.05
world('lythwood_room',.085,2.2,(.95,.92,.86),glossy=.28)
hx,hy=W_/200,H_/200
light('SUN',(-8,6,6.2),(0,0,0),5.2,(1,.80,.55),angle=1.0)
light('AREA',(-hx-2,hy+1.5,7),(0,0,0),230*(1.3 if PH else 1),(1,.72,.44),6,3)
light('AREA',(hx+3,-hy,9),(hx/2,-hy/2,0),70,(.55,.70,1),6,6)
light('AREA',(0,hy-1,10),(0,0,0),170,(1,.80,.5),2.5*hx,.22); light('AREA',(-hx+2,0,10),(0,0,0),130,(1,.80,.5),.22,2.6*hy)
light('AREA',(0,-hy-2.2,2.6),(0,-hy+.9,.2),240,(1,.86,.66),2*hx,.8)   # rim light on the bottom props
light('SPOT',(hx*.2,hy*.4,12),(hx*.05,hy*.1,0),900,(1,.80,.54),1.5,spot=56,blend=1).visible_glossy=False
D=Vector((-8,6,6.2)).normalized(); U=Vector((6,8,0)).normalized(); Vv=D.cross(U); gm=plain('gobo',(0,0,0),1)
for q,wd,*seg in BARS:   # q: offset across the sun direction; seg: shadow run along it (world units)
    s0,s1=seg or(-30,30); f=math.sin(math.asin(D.z)); sg=1 if Vv.z>0 else -1; o=tube('g',[D*13+U*q+Vv*(sg*s0*f),D*13+U*q+Vv*(sg*s1*f)],wd,gm,False); o.visible_camera=False; o.visible_glossy=False
def leaves(at,rot,sc,cam):
    for o in model('potted_plant_01',keep=['leaves'],loc=at,rot=rot,scale=sc,floor=False): o.visible_camera=cam; o.visible_glossy=False
for tgt,r in LEAFSH: leaves(Vector((*tgt,0))+D*4,(60,r,r),5.5,False)
for at,r,sc in LEAVES: leaves(Vector(at),r,sc,True)
bpy.context.scene.view_settings.exposure=EXPO
if '--crop' in sys.argv:
    r=bpy.context.scene.render; r.use_border=True; r.use_crop_to_border=True; a=[float(q) for q in arg('--crop','').split(',')]; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=a[0]/W_,a[2]/W_,1-a[3]/H_,1-a[1]/H_
render(arg('--out','out/x.png'),PICS if '--nomask' not in sys.argv else None)
