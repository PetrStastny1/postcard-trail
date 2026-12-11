# render + picture mask -> one RGBA background; the opening becomes a transparent shadow layer over the live scene
import sys,numpy as np
from PIL import Image,ImageFilter
src,dst=sys.argv[1:3]; opt=dict(a.split('=') for a in sys.argv[3:]); f=lambda k,d: float(opt.get(k,d))
im=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)/255; m=np.asarray(Image.open(src.replace('.png','-mask.png')).convert('RGBA').split()[3]).astype(np.float32)/255
h,w,_=im.shape; k=min(w,h)/900
def blur(a,r): 
    a8=Image.fromarray((np.clip(a,0,1)*255).astype('uint8')); return np.asarray(a8.filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
lum=im@np.array([.2126,.7152,.0722]); sh=blur(lum,1.2*k); inside=sh[m>.99]; ref=np.percentile(inside,90) if inside.size else 1; ap=np.clip(1-sh/ref,0,1)*f('shade',.85)*np.clip(blur(1-m,22*k)*2.4,0,1)  # keep the picture clean: only contact shadows along its edges
g=im.copy(); hi=np.clip(g*(1-m)[...,None]-f('thr',.86),0,1)*2
bl=sum(wt*blur(hi,r*k) for wt,r in((.5,6),(.35,18),(.3,50))); g=1-(1-g)*(1-np.clip(bl*f('bloom',.16),0,.9)*np.array([1,.86,.6]))
yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
for gl in filter(None,opt.get('glow','').split(';')):  # lantern halo: cx:cy:r:amount in shares of the width / height
    cx,cy,r,am=map(float,gl.split(':')); q=np.sqrt((xx-cx*w)**2+(yy-cy*h)**2)/(r*min(w,h)); hl=am*(.75*np.exp(-(q*1.9)**2)+.25*np.exp(-(q*6)**2)); g=1-(1-g)*(1-hl[...,None]*np.array([1,.62,.24]))
g=np.clip((g-.5)*f('con',1.1)+.5,0,1); l=(g@np.array([.2126,.7152,.0722]))[...,None]; g=np.clip(l+(g-l)*f('sat',1.1),0,1)
us=Image.fromarray((np.clip(g,0,1)*255).astype('uint8')).filter(ImageFilter.UnsharpMask(radius=1.1*k,percent=int(f('sharp',70)),threshold=1)); g=np.asarray(us).astype(np.float32)/255
y,x=np.mgrid[0:h,0:w]; d=np.sqrt(((x/w-.5)/.62)**2+((y/h-.48)/.62)**2); g*=(1-f('vig',.5)*np.clip(d-.55,0,1)**1.4)[...,None]
rs=np.random.RandomState(2); g+=rs.normal(0,.004,(h,w,1))
tint=np.array([.10,.045,.015]); a=(1-m)+m*ap; pm=np.clip(g,0,1)*(1-m)[...,None]+tint*(m*ap)[...,None]; rgb=pm/np.maximum(a,1e-4)[...,None]
out=Image.fromarray((np.clip(np.dstack([rgb,a]),0,1)*255+.5).astype('uint8'),'RGBA'); out.save(dst,quality=int(f('q',88)),method=4)
