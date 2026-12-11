import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
spp=int(sys.argv[sys.argv.index('--spp')+1]) if '--spp' in sys.argv else 48; pct=int(sys.argv[sys.argv.index('--pct')+1]) if '--pct' in sys.argv else 100; out=sys.argv[sys.argv.index('--out')+1]
reset(1440,900,spp=spp,scale=pct); OWN=A+'own/'; random.seed(4)
wood=tex('wood','smoked_walnut_veneer',.16,tint=(.135,.064,.029),tintmix=.9,gain=.95,bump=.25,rmul=.45,radd=.12,coat=.5,coatr=.2,contrast=.25)
woodf=tex('woodf','dark_wood',.3,tint=(.26,.09,.04),tintmix=.6,gain=.8,bump=.15,rmul=.4,radd=.1,coat=.8,coatr=.12)
green=tex('green','hide',.42,tint=(.020,.105,.070),tintmix=.95,gain=1.25,bump=1,bdist=.06,rmul=.45,radd=.14,coat=.2,coatr=.3)
tan=tex('tan','hide',.35,gain=.62,sat=1.1,bump=.5,rmul=.55,radd=.2,tint=(.36,.13,.04),tintmix=.7)
paper=tex('paper','Paper006',.3,tint=(.92,.77,.52),tintmix=.85,gain=1.06,bump=.35,rmul=.3,radd=.5)
cream=tex('cream','Paper006',.5,tint=(.92,.80,.58),tintmix=.9,gain=1.0,bump=.3,rmul=.3,radd=.5)
gold=brass(bump=.015,rough=.2); hammer=brass('hammer',(.62,.36,.11),rough=.27,bump=.07); goldd=brass('gild',(.80,.47,.15),.33,.25); ivory=plain('ivory',(.85,.74,.52),.28,coat=.6,coatr=.1); thread=plain('thread',(.86,.66,.36),.6); dark=plain('dark',(.02,.012,.008),.5)
# desk
slab('desk',-300,-300,1740,1200,4,-.3,0,wood,0)
# --- strap
slab('strap',104,12,1336,80,30,.0,.17,tan,.06); 
stitches(rr(113,21,1327,71,24,.175),.13,.085,.011,thread,.172)
for x in(124,1316):
    lathe('rivet',[(0,.06),(.05,.055),(.085,.03),(.1,0)],gold,loc=P(x,46,.17))
# round brass buttons
for x in(52,1388):
    lathe('btn',[(0,.2),(.285,.2),(.3,.22),(.335,.25),(.36,.24),(.385,.15),(.4,0)],gold,loc=P(x,46)); lathe('face',[(0,.225),(.27,.225),(.29,.2)],green,loc=P(x,46))
# route studs: empty brass sockets on the strap
X0,X1=318,1036; n=10
for k in range(n):
    x=X0+(X1-X0)*k/(n-1); r=.225 if k<9 else .29
    lathe('sock',[(r-.06,.19),(r-.045,.235),(r-.02,.25),(r,.235),(r+.02,.17)],gold,loc=P(x,46)); lathe('enam',[(0,.21),(r-.06,.2)],plain('en',(.03,.02,.012),.2,coat=1),loc=P(x,46))
    if k<n-1:
        tube('lnk',[P(x+30,46,.185),P(x+(X1-X0)/(n-1)-(30 if k<8 else 36),46,.185)],.018,gold,False)
# --- picture frame
x0,y0,x1,y1=36,90,752,806
prof=[(0,0,woodf),(0,.2,woodf),(2,.27,woodf),(5,.31,woodf),(11,.32,woodf),(18,.30,woodf),(20,.27,gold),(21,.27,gold),(22.5,.30,gold),(25,.30,gold),(26.5,.26,gold),(28,.20,goldd),(32,.17,goldd),(37,.17,gold),(38.5,.2,gold),(40,.2,gold),(42,.15,gold),(44,.06,gold),(44,0,gold)]
moulding(x0,y0,x1,y1,prof); slab('fb',x0+1,y0+1,x1-1,y1-1,2,.0,.02,dark,0)
beads(x0+32.5,y0+32.5,x1-32.5,y1-32.5,9,.036,.2,gold)
# campaign corners
for cx,cy,sx,sy in((x0,y0,1,1),(x1,y0,-1,1),(x1,y1,-1,-1),(x0,y1,1,-1)):
    q=lambda a,b:P(cx+sx*a,cy+sy*b,.335)
    pts=[q(-3,-3),q(92,-3)]+[q(92-26*math.sin(t)*1.0-6*math.sin(2*t),-3+30*(t/(math.pi/2))) for t in [k*math.pi/16 for k in range(1,9)]]+[q(30,30)]+[q(-3+30*(t/(math.pi/2)),92-26*math.sin(t)-6*math.sin(2*t)) for t in [k*math.pi/16 for k in range(8,0,-1)]]+[q(-3,92)]
    prism('corner',pts,.19,.35,hammer,.018,3)
    for a,b in((14,14),(60,12),(12,60)): lathe('scr',[(0,.035),(.03,.03),(.048,.012),(.052,0)],goldd,20,loc=q(a,b)+Vector((0,0,.012)))
O=44; pic=slab('picture',x0+O-1,y0+O-1,x1-O+1,y1-O+1,1,.0,.05,plain('white',(.8,.8,.8),.9),0)
# stake: paper strip + stamp tucked over the frame
strip=sheet('stake',92,700,372,756,.34,cream,-1.2,.05,.012,9,.014,.012); 
uvquad('st',100,728,62,76,.40,OWN+'stamp_silver.png',-7,alpha=True,bend=.03)
# zoom: brass lens
lathe('lens',[(.20,.30),(.215,.37),(.25,.39),(.285,.37),(.30,.28)],gold,loc=P(668,722)); lathe('lf',[(0,.33),(.2,.31)],ivory,loc=P(668,722))
# streak plate pinned on the glass
slab('sk',98,150,196,198,23,.1,.2,green,.05); rim(100,152,194,196,21,.18,.035,gold)
# --- question letter
uvquad('env',1100,178,630,200,.03,OWN+'env3.png',1.6,.8,bend=.03)
mp=decal(paper,OWN+'postmark.png',(1180,96,1400,223),col=(.22,.09,.035),strength=.62)
mp=decal(mp,OWN+'stain.png',(776,92,1404,290),col=(.30,.13,.04),strength=.6)
sheet('letter',784,100,1396,282,.08,mp,-.35,.16,.022,3,.014,.03)
# --- answers
R0=300
for k in range(4):
    y=R0+k*102; b=(776,y,1400,y+88); m=decal(green,OWN+f'sky{k}.png',(1030,y+12,1396,y+86),col=(.30,.22,.07),strength=.42,bump=.6)
    slab('plate',b[0]+5,b[1]+5,b[2]-5,b[3]-5,16,.0,.27,m,.13); rim(b[0]+3,b[1]+3,b[2]-3,b[3]-3,18,.11,.05,gold); slab('pb',*b,20,0,.08,goldd,.03)
    c=P(826,y+44,.26); lathe('num',[(0,.07),(.2,.07),(.23,.055),(.245,.0)],ivory,loc=c); lathe('numr',[(.235,.03),(.25,.075),(.275,.085),(.295,.06),(.31,.0)],gold,loc=c)
# --- joker tags
for x in(776,966):
    y=716; w=176; h=72; c=18
    pts=[P(px,py,.12) for px,py in((x+c,y),(x+w-8,y),(x+w,y+8),(x+w,y+h-8),(x+w-8,y+h),(x+c,y+h),(x,y+h-c),(x,y+c))][::-1]
    prism('tag',pts,.02,.12,cream,.03,3); rim2=[p+Vector((0,0,.0)) for p in [P(px,py,.125) for px,py in((x+c+3,y+7),(x+w-9,y+7),(x+w-7,y+9),(x+w-7,y+h-9),(x+w-9,y+h-7),(x+c+3,y+h-7),(x+7,y+h-c-3),(x+7,y+c+3))]]; tube('tl',rim2,.012,gold)
    lathe('eye',[(.05,0),(.055,.04),(.085,.045),(.105,.02),(.11,0)],gold,32,loc=P(x+26,y+h/2,.12))
    tube('string',[P(x+26,y+36,.1),P(x+8,y+30,.17),P(x-8,y+22,.1),P(x-18,y+34,.03),P(x-8,y+50,.1),P(x+14,y+44,.17),P(x+24,y+38,.14)],.018,plain('str',(.62,.42,.2),.9),False)
# --- pocket watch timer
wx,wy=1292,770; wr=.9
lathe('case',[(0,.16),(wr*.80,.16),(wr*.82,.25),(wr*.86,.31),(wr*.93,.31),(wr,.22),(wr*1.0,.12),(wr*.9,.0)],gold,96,loc=P(wx,wy,.02))
lathe('case2',[(wr*.80,.2),(wr*.815,.29),(wr*.83,.2)],goldd,96,loc=P(wx,wy,.02))
uvq=uvquad('dial',wx,wy,wr*163,wr*163,.185,OWN+'dial.png',0,.35,alpha=True,bend=0)
a=math.radians(18); d=Vector((math.cos(a),math.sin(a),0)); pc=P(wx,wy,.14)
def cyl(p,q,r,m): return tube('cy',[p,q],r,m,False,6)
cyl(pc+d*(wr*.97),pc+d*(wr+.14),.07,gold); cyl(pc+d*(wr+.12),pc+d*(wr+.26),.11,gold)
bow=pc+d*(wr+.36); tube('bow',[bow+Vector((math.cos(t)*.2,math.sin(t)*.2,0)) for t in [k*math.pi/12 for k in range(24)]],.035,gold)
me=None; path=[(1418,716),(1436,724),(1440,745),(1428,770),(1420,800),(1430,830),(1446,850),(1462,866)]
def along(pts,step):
    o=[];d=0;nx=0
    for p,q in zip(pts,pts[1:]):
        p,q=P(*p,.06),P(*q,.06); l=(q-p).length
        while nx<=d+l: o.append((p.lerp(q,(nx-d)/l),(q-p).normalized())); nx+=step
        d+=l
    return o
for i,(p,dv) in enumerate(along(path,.105)):
    e=dv; s=Vector((-e.y,e.x,0)) if i%2 else Vector((0,0,1)); tube('lk',[p+e*.08*math.cos(t)+s*.045*math.sin(t) for t in [k*math.pi/8 for k in range(16)]],.014,gold)
# --- props
model('Camera_01',keep=['Camera_01'],drop=['strap'],loc=P(118,846,0),rot=(-90,0,14),scale=19)
uvquad('e0',30,560,300,200,.015,OWN+'env3.png',82,.8); uvquad('e1',372,874,330,214,.02,OWN+'env1.png',-8,.8,bend=.05); uvquad('e2',600,892,320,206,.06,OWN+'env2.png',5,.8,bend=.06)
model('binder_notebook',keep=['binder_notebook_closed'],loc=P(858,946,.02),rot=(0,0,-7),scale=14)
for m in bpy.data.materials:
    if 'binder' in m.name or 'Camera' in m.name:
        t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs['Base Color']
        if i.links:
            h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value=2.1; h.inputs['Saturation'].default_value=1.15; t.links.new(i.links[0].from_socket,h.inputs['Color']); t.links.new(h.outputs[0],i)
model('tea_set_01',keep=['cup_small_01'],loc=P(1112,896,.12),rot=(0,0,35),scale=10); model('tea_set_01',keep=['saucer_circular_04'],loc=P(1112,896,.0),scale=12.5)
lathe('tea',[(0,0),(.38,0)],plain('tea',(.10,.028,.006),.05,coat=1),loc=P(1112,896,.6))
wax=plain('wax',(.36,.022,.018),.3,coat=.6,sss=.15); sx,sy=1366,266
pts=[]
for k in range(40):
    t=k*math.pi/20; r=.33*(1+.06*math.sin(3*t+1)+.05*math.sin(5*t)); c0=P(sx,sy,.2); pts.append(Vector((c0.x+r*math.cos(t),c0.y+r*math.sin(t),0)))
prism('wax',pts,.08,.2,wax,.05,4); lathe('wr',[(.24,0),(.25,.035),(.28,.04),(.30,0)],wax,loc=P(sx,sy,.195))
st=[]
for k in range(10):
    t=math.pi/2+k*math.pi/5; r=.17 if k%2==0 else .075; c0=P(sx,sy,.2); st.append(Vector((c0.x+r*math.cos(t),c0.y+r*math.sin(t),0)))
prism('ws',st,.19,.235,wax,.015,3)
# fountain pen
pen=plain('pen',(.012,.05,.035),.12,coat=1,coatr=.05); L=[]
def stick(p,q,segs):
    p=Vector(p);q=Vector(q);dv=(q-p).normalized();l=(q-p).length; rot=dv.to_track_quat('Z','Y')
    for prof,m in segs: o=lathe('pen',[(r,z*l) for r,z in prof],m,40,loc=p); o.rotation_mode='QUATERNION'; o.rotation_quaternion=rot
stick(P(752,884,.44),P(980,858,.44),[([(0,.0),(.05,.005),(.075,.03),(.09,.2),(.095,.36)],pen),([(.095,.36),(.102,.365),(.102,.385),(.095,.39)],gold),([(.095,.39),(.088,.6),(.08,.72)],pen),([(.08,.72),(.086,.725),(.086,.74),(.07,.745)],gold),([(.066,.745),(.06,.86),(.05,.88)],pen),([(.045,.88),(.04,.92),(.018,.97),(0,1)],gold)])
# foliage near the lens (blurred foreground)
stick(P(668,812,.16),P(560,884,.16),[([(0,0),(.22,.0),(.23,.03),(.21,.1),(.08,.2)],gold),([(.07,.2),(.06,.24),(.10,.28),(.06,.32)],gold),([(.06,.32),(.11,.5),(.13,.7),(.10,.9),(.0,1)],woodf)])
# --- light
cam=bpy.context.scene.camera.data; cam.dof.use_dof=True; cam.dof.focus_distance=27.8; cam.dof.aperture_fstop=cam.lens/1000/.42
world('lythwood_room',.14,2.2,(1,.80,.58),glossy=.95)
light('SUN',(-8,6,6.2),(0,0,0),3.4,(1,.62,.30),angle=1.4)
light('AREA',(-9,6,7),(0,0,0),330,(1,.70,.40),6,3)
light('AREA',(10,-5,9),(3,-1,0),90,(.40,.58,1),6,6)
light('AREA',(3,8,4),(2.5,0,0),190,(1,.78,.5),9,.5)
light('SPOT',(1.5,2,12),(.2,.4,0),1500,(1,.80,.54),1.5,spot=50,blend=1)
D=Vector((-8,6,6.2)).normalized()
# leaves between the sun and the desk (soft dapple) and out-of-focus leaves next to the lens
def leaves(at,rot,sc,cam): 
    for o in model('potted_plant_01',keep=['leaves'],loc=at,rot=rot,scale=sc,floor=False): o.visible_camera=cam
for tgt,r in(((-8.1,2.2),20),((-7.6,-1.6),80),((-.5,5.2),120)): leaves(Vector((*tgt,0))+D*4,(60,r,r),5.5,False)
leaves(Vector((5.75,1.0,6)),(80,20,60),3.0,True); leaves(Vector((-5.75,.6,6)),(80,0,200),2.6,True)
bpy.context.scene.view_settings.exposure=.3
render(out,pic)
