from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def find_pair(na,nb,label):
    A=np.asarray(Image.open(os.path.join(base,na+'.jpg')).convert('L'),dtype=np.float32)
    B=np.asarray(Image.open(os.path.join(base,nb+'.jpg')).convert('L'),dtype=np.float32)
    # content area approx y 85..1190, x 300..1950 for both
    res=[]
    for fy in [0.45,0.55,0.65,0.72,0.8,0.86]:
        py=int(85+fy*(1190-85))
        for px in [420,760,1100,1400]:
            pw=380; ph=80
            if py+ph>1190 or px+pw>1950: continue
            patch=A[py:py+ph,px:px+pw]
            if patch.std()<8: continue
            best=(1e9,None,None)
            # search dy 0..1000, dx -25..25 (step 1 for dx)
            for dy in range(0,1000,2):
                for dx in range(-25,26,5):
                    bx=px+dx
                    if bx<0 or bx+pw>B.shape[1]: continue
                    d=np.mean(np.abs(B[dy:dy+ph,bx:bx+pw]-patch))
                    if d<best[0]: best=(float(d),dy,dx)
            _,dy0,dx0=best
            for dy in range(max(0,dy0-3),min(1000,dy0+4)):
                for dx in range(max(-25,dx0-5),min(26,dx0+6)):
                    bx=px+dx
                    if bx<0 or bx+pw>B.shape[1]: continue
                    d=np.mean(np.abs(B[dy:dy+ph,bx:bx+pw]-patch))
                    if d<best[0]: best=(float(d),dy,dx)
            res.append((best[0],py,best[1],best[2],px,fy))
    res.sort()
    print('\n===',label,na,'->',nb)
    for r in res[:6]:
        print('err=%.2f A_y=%d B_y=%d dx=%d px=%d fy=%.2f  scroll=%d overlap=%d'%(r[0],r[1],r[2],r[3],r[4],r[5],r[1]-r[2],1190-85-(r[1]-r[2])))
find_pair('predict_top','predict_test','predict 0-1')
find_pair('predict_test','predict_p1','predict 1-2')
find_pair('algo_top2','algo_p1','algo 0-1')
find_pair('algo_p1','algo_p2','algo 1-2')
find_pair('algo_p2','algo_p3','algo 2-3')
