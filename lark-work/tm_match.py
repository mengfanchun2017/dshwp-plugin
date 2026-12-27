from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
A=np.asarray(Image.open(os.path.join(base,'predict_top.jpg')).convert('L'),dtype=np.float32)
B=np.asarray(Image.open(os.path.join(base,'predict_test.jpg')).convert('L'),dtype=np.float32)
# patch from A around bottom header 累计值区域（本年） ; choose region
for (px,py,pw,ph,label) in [(800,1040,500,90,'header1'),(390,830,400,80,'kpi'),(760,420,700,100,'chart-head')]:
    patch=A[py:py+ph,px:px+pw]
    if patch.std()<1: print(label,'flat'); continue
    best=(1e9,None,None)
    for dy in range(0,B.shape[0]-ph):
        # quick skip using mean abs over patch: compute at few dx
        for dx in range(-40,41,4):
            if px+dx<0 or px+dx+pw>B.shape[1]: continue
            d=np.mean(np.abs(B[dy:dy+ph,px+dx:px+dx+pw]-patch))
            if d<best[0]: best=(float(d),dy,dx)
    # refine dx/dy
    _,dy0,dx0=best
    for dy in range(max(0,dy0-4),min(B.shape[0]-ph,dy0+5)):
        for dx in range(max(-40,dx0-4),min(41,dx0+5)):
            d=np.mean(np.abs(B[dy:dy+ph,px+dx:px+dx+pw]-patch))
            if d<best[0]: best=(float(d),dy,dx)
    print(label,'best err=%.2f dy=%d dx=%d'%best,' => scroll delta in content coords=', (py+ (dy if False else 0)))
