"""Helpers for the Postcard Trail v3 scenes. 1 unit = 100 screen px on the z=0 plane."""
import bpy, bmesh, math, os, glob, random
from mathutils import Vector, Matrix
ROOT=os.environ.get('R4',os.getcwd()); A=ROOT+'/assets/'
W=H=0; CAM=28.0
def reset(w,h,cam=28.0,spp=96,scale=150):
    global W,H,CAM; W,H,CAM=w,h,cam
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=5
    s.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.kernel_optimization_level='OFF'; p.get_devices()
    for d in p.devices: d.use=True
    s.cycles.device=os.environ.get('CYDEV','GPU'); s.cycles.samples=spp; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.max_bounces=8; s.cycles.sample_clamp_indirect=6
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=scale
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); s.collection.objects.link(o); o.location=(0,0,cam); s.camera=o
    c.sensor_fit='HORIZONTAL' if w>=h else 'VERTICAL'; c.angle=2*math.atan((max(w,h)/200)/cam); c.clip_end=200
    s.view_settings.view_transform='Khronos PBR Neutral'; s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'; s.cycles.denoising_prefilter='ACCURATE'; s.cycles.adaptive_threshold=.012
    return s
def P(x,y,z=0):
    k=(CAM-z)/CAM; return Vector(((x-W/2)/100*k,(H/2-y)/100*k,z))
def link(o): bpy.context.scene.collection.objects.link(o); return o
# ---------- materials
def nt(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; return m,t,t.nodes['Principled BSDF']
def img(path,data=False):
    i=bpy.data.images.load(path,check_existing=True)
    if data: i.colorspace_settings.name='Non-Color'
    return i
def files(f):
    d=A+f+'/'; g=lambda *ks: next((x for k in ks for x in glob.glob(d+'*') if k in os.path.basename(x)),None)
    return g('Diffuse','_Color'),g('Rough'),g('Displacement')
def tex(name,folder,scale=.25,tint=None,tintmix=1,gain=1,bump=.3,bdist=.02,rmul=1,radd=0,coat=0,coatr=.15,rot=0,sat=1,spec=.5,sss=0,contrast=0,vary=0):
    m,t,b=nt(name); N=t.nodes; L=t.links; c,r,d=files(folder)
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; mp.inputs['Rotation'].default_value=(0,0,rot)
    g=N.new('ShaderNodeNewGeometry'); L.new(g.outputs['Position'],mp.inputs['Vector'])
    def im(p,data):
        n=N.new('ShaderNodeTexImage'); n.image=img(p,data); n.projection='BOX'; n.projection_blend=.15; L.new(mp.outputs['Vector'],n.inputs['Vector']); return n
    ci=im(c,False); col=ci.outputs['Color']
    if tint:
        bw=N.new('ShaderNodeRGBToBW'); L.new(col,bw.inputs[0]); mr=N.new('ShaderNodeMapRange'); L.new(bw.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=0; mr.inputs[2].default_value=.5; mr.inputs[3].default_value=.35; mr.inputs[4].default_value=1.35
        mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[6].default_value=(*tint,1); L.new(mr.outputs[0],mx.inputs[7]); tinted=mx.outputs[2]
        m2=N.new('ShaderNodeMix'); m2.data_type='RGBA'; m2.inputs[0].default_value=tintmix; L.new(col,m2.inputs[6]); L.new(tinted,m2.inputs[7]); col=m2.outputs[2]
    hs=N.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; hs.inputs['Value'].default_value=gain; L.new(col,hs.inputs['Color']); col=hs.outputs[0]
    if contrast:
        bc=N.new('ShaderNodeBrightContrast'); bc.inputs['Contrast'].default_value=contrast; L.new(col,bc.inputs[0]); col=bc.outputs[0]
    L.new(col,b.inputs['Base Color'])
    if r:
        ri=im(r,True); ma=N.new('ShaderNodeMath'); ma.operation='MULTIPLY_ADD'; ma.inputs[1].default_value=rmul; ma.inputs[2].default_value=radd; L.new(ri.outputs[0],ma.inputs[0]); L.new(ma.outputs[0],b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value=.6*rmul+radd
    if d and bump:
        di=im(d,True); bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=bump; bu.inputs['Distance'].default_value=bdist; L.new(di.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=coatr; b.inputs['Specular IOR Level'].default_value=spec
    return m
def brass(name='brass',col=(.96,.64,.20),rough=.18,bump=0,ns=5,dist=.05):
    """Polished metal; only a very fine hammered bump when asked, never a mottled colour."""
    m,t,b=nt(name); N=t.nodes; L=t.links; b.inputs['Metallic'].default_value=1; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    if bump:
        g=N.new('ShaderNodeNewGeometry'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=ns; n.inputs['Detail'].default_value=.5; L.new(g.outputs['Position'],n.inputs['Vector']); bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=bump; bu.inputs['Distance'].default_value=dist; L.new(n.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
    return m
def plain(name,col,rough=.5,coat=0,metal=0,coatr=.1,sss=0):
    m,t,b=nt(name); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=coatr; b.inputs['Metallic'].default_value=metal
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.1,.04,.02)
    return m
def decal(base,path,rect,mode='color',col=(0,0,0),strength=1,bump=0):
    """Mix an own mask/picture into a material over a px rect (x0,y0,x1,y1) by world position. mode: color=mask paints col, rgba=picture."""
    m=base.copy(); t=m.node_tree; N=t.nodes; L=t.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); x0,y0,x1,y1=rect
    g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); a=P(x0,y1); z=P(x1,y0); sx,sy=1/(z.x-a.x),1/(z.y-a.y)
    mp.inputs['Scale'].default_value=(sx,sy,1); mp.inputs['Location'].default_value=(-a.x*sx,-a.y*sy,0); L.new(g.outputs['Position'],mp.inputs['Vector'])
    i=N.new('ShaderNodeTexImage'); i.image=img(path,mode!='rgba'); i.extension='CLIP'; L.new(mp.outputs['Vector'],i.inputs['Vector'])
    fac=i.outputs['Alpha'] if mode=='rgba' else i.outputs['Color']
    mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=strength; L.new(fac,mu.inputs[0])
    inp=b.inputs['Base Color']; mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(mu.outputs[0],mx.inputs[0])
    if inp.links: L.new(inp.links[0].from_socket,mx.inputs[6])
    else: mx.inputs[6].default_value=inp.default_value
    if mode=='rgba': L.new(i.outputs['Color'],mx.inputs[7])
    else: mx.inputs[7].default_value=(*col,1)
    L.new(mx.outputs[2],inp)
    if bump:
        bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=abs(bump); bu.invert=bump<0; bu.inputs['Distance'].default_value=.03; L.new(i.outputs['Color'],bu.inputs['Height'])
        ni=b.inputs['Normal']
        if ni.links: L.new(ni.links[0].from_socket,bu.inputs['Normal'])
        L.new(bu.outputs[0],ni)
    return m
# ---------- geometry
def rr(x0,y0,x1,y1,r,z=0,n=8):
    pts=[]
    for cx,cy,a0 in((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)):
        for k in range(n+1):
            a=math.radians(a0+90*k/n); pts.append(P(cx+r*math.cos(a),cy+r*math.sin(a),z))
    return pts
def prism(name,pts,z0,z1,mat,bevel=.03,seg=3,rot=0):
    """pts: world xy outline; extruded z0..z1."""
    me=bpy.data.meshes.new(name); bm=bmesh.new(); c=sum((Vector((p.x,p.y,0)) for p in pts),Vector())/len(pts)
    f=bm.faces.new([bm.verts.new((p.x-c.x,p.y-c.y,z0)) for p in pts]); f.normal_update()
    if f.normal.z>0: f.normal_flip()
    e=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,z1-z0)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=link(bpy.data.objects.new(name,me)); o.location=(c.x,c.y,0); o.rotation_euler.z=rot; me.materials.append(mat)
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.harden_normals=False
    for p in me.polygons: p.use_smooth=False
    if bevel:
        for p in me.polygons: p.use_smooth=True
        w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True
    return o
def slab(name,x0,y0,x1,y1,r,z0,z1,mat,bevel=.04,rot=0): return prism(name,rr(x0,y0,x1,y1,r,z1),z0,z1,mat,bevel,4,rot)
def tube(name,pts,rad,mat,cyc=True,res=4,curvy=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=rad; c.bevel_resolution=res; s=c.splines.new('NURBS' if curvy else 'POLY'); s.points.add(len(pts)-1)
    for q,p in zip(s.points,pts): q.co=(*p,1)
    s.use_cyclic_u=cyc; s.use_smooth=True
    if curvy: s.order_u=4; s.use_endpoint_u=True; s.resolution_u=12
    c.materials.append(mat); return link(bpy.data.objects.new(name,c))
def rim(x0,y0,x1,y1,r,z,rad,mat): return tube('rim',rr(x0,y0,x1,y1,r,z,10),rad,mat)
def lathe(name,prof,mat,seg=72,loc=(0,0,0)):
    me=bpy.data.meshes.new(name); V=[];F=[]
    for k in range(seg):
        a=2*math.pi*k/seg
        for r,z in prof: V.append((r*math.cos(a),r*math.sin(a),z))
    n=len(prof)
    for k in range(seg):
        for j in range(n-1): F.append((k*n+j,((k+1)%seg)*n+j,((k+1)%seg)*n+j+1,k*n+j+1))
    me.from_pydata(V,[],F); me.validate(); [setattr(p,'use_smooth',True) for p in me.polygons]
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    me.materials.append(mat); o=link(bpy.data.objects.new(name,me)); o.location=loc; m=o.modifiers.new('e','EDGE_SPLIT'); m.split_angle=math.radians(50); return o
def moulding(x0,y0,x1,y1,prof):
    """prof: list of (inset px, z, mat) outer->inner; mitred frame."""
    mats=[]; 
    for side in range(4):
        me=bpy.data.meshes.new('mould'); V=[];F=[];mi=[]
        for d,z,m in prof:
            c=[P(x0+d,y0+d,z),P(x1-d,y0+d,z),P(x1-d,y1-d,z),P(x0+d,y1-d,z)]; V+= [c[side],c[(side+1)%4]]
        for j in range(len(prof)-1):
            F.append((2*j,2*j+1,2*j+3,2*j+2)); mi.append(prof[j][2])
        me.from_pydata([tuple(v) for v in V],[],F)
        ms=[]; 
        for p,m in zip(me.polygons,mi):
            if m not in ms: ms.append(m); me.materials.append(m)
            p.material_index=ms.index(m); p.use_smooth=True
        bm=bmesh.new(); bm.from_mesh(me)
        for f in bm.faces:
            f.normal_update()
        bm.to_mesh(me); bm.free()
        o=link(bpy.data.objects.new('mould',me)); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=math.radians(40)
def beads(x0,y0,x1,y1,step,rad,z,mat,flat=1):
    me=bpy.data.meshes.new('bead'); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=8,radius=rad); [setattr(f,'smooth',True) for f in bm.faces]; bm.to_mesh(me); bm.free(); me.materials.append(mat)
    nx=round((x1-x0)/step); ny=round((y1-y0)/step)
    L=[(x0+(x1-x0)*k/nx,y) for k in range(nx+1) for y in(y0,y1)]+[(x,y0+(y1-y0)*k/ny) for k in range(1,ny) for x in(x0,x1)]
    for x,y in L: o=link(bpy.data.objects.new('bead',me)); o.location=P(x,y,z); o.scale.z=flat
def stitches(pts,step,ln,rad,mat,z):
    """dashes along a closed world polyline."""
    me=bpy.data.meshes.new('st'); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=6,radius=1); [setattr(f,'smooth',True) for f in bm.faces]; bm.to_mesh(me); bm.free(); me.materials.append(mat)
    d=0; nxt=step/2; n=len(pts)
    for i in range(n):
        a,b=pts[i],pts[(i+1)%n]; l=(b-a).length
        while l>0 and nxt<=d+l:
            q=a.lerp(b,(nxt-d)/l); o=link(bpy.data.objects.new('st',me)); o.location=(q.x,q.y,z); o.scale=(ln/2,rad,rad*.7); o.rotation_euler.z=math.atan2(b.y-a.y,b.x-a.x); nxt+=step
        d+=l
def sheet(name,x0,y0,x1,y1,z,mat,rot=0,curl=.12,ragged=.02,seed=0,thick=.012,wave=.02):
    """Paper with a slightly irregular edge and lifted corners."""
    import mathutils; nx=max(8,int((x1-x0)/6)); ny=max(8,int((y1-y0)/6)); a,b=P(x0,y1,z),P(x1,y0,z); w,h=b.x-a.x,b.y-a.y; me=bpy.data.meshes.new(name); V=[];F=[]
    from mathutils import noise
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx,j/ny; x,y=(u-.5)*w,(v-.5)*h; ex=min(u,1-u)*w; ey=min(v,1-v)*h
            n=noise.noise(Vector((x*3+seed,y*3,seed)))*.6+noise.noise(Vector((x*11,y*11+seed,seed)))*.4
            if ex<1e-6: x-=math.copysign(abs(n)*ragged*1.6,x)
            if ey<1e-6: y-=math.copysign(abs(n)*ragged*1.6,y)
            k=(abs(2*u-1)**5)*(abs(2*v-1)**3); zz=curl*k*(1 if (u>.5)==(v>.5) else .35)+wave*(noise.noise(Vector((x*.7+seed,y*.7,3)))+.5)
            V.append((x,y,zz))
    for j in range(ny):
        for i in range(nx): q=j*(nx+1)+i; F.append((q,q+1,q+nx+2,q+nx+1))
    me.from_pydata(V,[],F); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(mat); o=link(bpy.data.objects.new(name,me)); o.location=((a.x+b.x)/2,(a.y+b.y)/2,z); o.rotation_euler.z=math.radians(rot)
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=-1; return o
def uvquad(name,cx,cy,w,h,z,path,rot=0,rough=.75,alpha=False,bend=.02,thick=.008):
    """Own printed picture (stamp, envelope) lying on the table; w,h in px."""
    n=10; a=P(cx,cy,z); me=bpy.data.meshes.new(name); V=[((i/n-.5)*w/100,(j/n-.5)*h/100,bend*((2*i/n-1)**2)) for j in range(n+1) for i in range(n+1)]; F=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)]
    me.from_pydata(V,[],F); uv=me.uv_layers.new(); 
    for p in me.polygons:
        p.use_smooth=True
        for li in p.loop_indices: v=me.loops[li].vertex_index; uv.data[li].uv=((v%(n+1))/n,(v//(n+1))/n)
    m,t,b=nt(name); i=t.nodes.new('ShaderNodeTexImage'); i.image=img(path); t.links.new(i.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough
    if alpha: t.links.new(i.outputs[1],b.inputs['Alpha'])
    me.materials.append(m); o=link(bpy.data.objects.new(name,me)); o.location=a; o.rotation_euler.z=math.radians(rot); return o
def model(folder,keep=None,drop=(),loc=(0,0,0),rot=(0,0,0),scale=10,center=True,floor=True):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(A+folder+'/*.gltf')[0]); new=[o for o in bpy.data.objects if o not in before]
    for o in list(new):
        if o.type=='MESH' and ((keep and not any(k in o.name for k in keep)) or any(k in o.name for k in drop)): new.remove(o); bpy.data.objects.remove(o)
    bpy.context.view_layer.update(); ms=[o for o in new if o.type=='MESH']
    R=Matrix.Rotation(math.radians(rot[2]),4,'Z')@Matrix.Rotation(math.radians(rot[1]),4,'Y')@Matrix.Rotation(math.radians(rot[0]),4,'X')@Matrix.Scale(scale,4)
    pts=[R@(o.matrix_world@v.co) for o in ms for v in o.data.vertices]
    lo=Vector([min(p[i] for p in pts) for i in range(3)]); hi=Vector([max(p[i] for p in pts) for i in range(3)]); c=(lo+hi)/2
    T=Matrix.Translation(Vector(loc)-Vector((c.x if center else 0,c.y if center else 0,lo.z if floor else 0)))
    mw={o:o.matrix_world.copy() for o in ms}
    for o in ms: o.parent=None; o.matrix_world=T@R@mw[o]
    return ms
# ---------- light
def world(hdr,strength,rot=0,tint=None,glossy=0,bands=85):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=img(glob.glob(A+hdr+'/*.hdr')[0]); tc=t.nodes.new('ShaderNodeTexCoord'); m=t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value=(0,0,rot)
    t.links.new(tc.outputs['Generated'],m.inputs[0]); t.links.new(m.outputs[0],e.inputs[0]); src=e.outputs[0]
    if tint:
        mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*tint,1); t.links.new(src,mx.inputs[6]); src=mx.outputs[2]
    t.links.new(src,bg.inputs[0]); bg.inputs[1].default_value=strength
    if glossy:
        N=t.nodes; L=t.links; lp=N.new('ShaderNodeLightPath'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'],sx.inputs[0])
        def mth(op,a,b=None):
            n=N.new('ShaderNodeMath'); n.operation=op
            for i,q in enumerate((a,b)):
                if q is None: continue
                if hasattr(q,'is_output'): L.new(q,n.inputs[i])
                else: n.inputs[i].default_value=q
            return n.outputs[0]
        tt=mth('ADD',mth('MULTIPLY',sx.outputs['X'],.78),mth('MULTIPLY',sx.outputs['Y'],-.62)); w1=mth('MULTIPLY',mth('ADD',mth('SINE',mth('MULTIPLY',tt,bands)),1),.5); w2=mth('MULTIPLY',mth('ADD',mth('SINE',mth('ADD',mth('MULTIPLY',tt,bands*2.7),1.3)),1),.12)
        z=mth('POWER',mth('MAXIMUM',sx.outputs['Z'],0),3); val=mth('MULTIPLY',mth('ADD',mth('MULTIPLY',mth('POWER',w1,2.2),1.2),mth('ADD',w2,.05)),z); col=N.new('ShaderNodeVectorMath'); col.operation='SCALE'; col.inputs[0].default_value=(1,.9,.72); L.new(val,col.inputs['Scale'])
        hd=N.new('ShaderNodeVectorMath'); hd.operation='SCALE'; L.new(src,hd.inputs[0]); hd.inputs['Scale'].default_value=glossy; ad=N.new('ShaderNodeVectorMath'); L.new(col.outputs[0],ad.inputs[0]); L.new(hd.outputs[0],ad.inputs[1])
        b2=N.new('ShaderNodeBackground'); L.new(ad.outputs[0],b2.inputs[0]); mxs=N.new('ShaderNodeMixShader'); L.new(lp.outputs['Is Glossy Ray'],mxs.inputs[0]); L.new(bg.outputs[0],mxs.inputs[1]); L.new(b2.outputs[0],mxs.inputs[2]); L.new(mxs.outputs[0],t.nodes['World Output'].inputs[0])
def light(kind,loc,target,energy,col,size=1,size_y=None,angle=2,spot=40,blend=.6,cam=False):
    l=bpy.data.lights.new('l',kind); l.energy=energy; l.color=col; o=link(bpy.data.objects.new('l',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if kind=='AREA': l.shape='RECTANGLE'; l.size=size; l.size_y=size_y or size
    if kind=='SUN': l.angle=math.radians(angle)
    if kind=='SPOT': l.spot_size=math.radians(spot); l.spot_blend=blend; l.shadow_soft_size=size
    o.visible_camera=cam; return o
def render(path,picture=None):
    s=bpy.context.scene; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_depth='8'; s.render.filepath=path; bpy.ops.render.render(write_still=True)
    if picture:  # coverage of the scene opening -> alpha mask
        for o in s.objects:
            if o.type in('MESH','CURVE') and o not in picture: o.is_holdout=True
        s.render.film_transparent=True; s.cycles.samples=24; s.cycles.use_denoising=False; s.world=None
        s.render.filepath=path.replace('.png','-mask.png'); s.render.image_settings.color_mode='RGBA'; bpy.ops.render.render(write_still=True)
