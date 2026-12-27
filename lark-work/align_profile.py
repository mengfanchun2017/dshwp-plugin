from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def prof(n,x0,x1,y0):
    im=Image.open(os.path.join(base,n+'.jpg')).convert('L').crop((x0,y0,x1,1190))
    a=np.asarray(im,dtype=np.float32)
    p=(a<170).mean(axis=1)
    return p
def best_shift(pa,pb,minov=60):
    n=len(pa); m=len(pb)
    best=(-1e9,None)
    for dy in range(20,n-minov+1):
        L=min(n-dy,m)
        x=pa[dy:dy+L]; y=pb[:L]
        if x.std()<1e-6 or y.std()<1e-6: continue
        c=float(np.corrcoef(x,y)[0,1])
        if c>best[0]: best=(c,dy)
    return best
for label,names,x0,x1 in [('predict',['predict_top','predict_test','predict_p1'],340,1960),('algo',['algo_top2','algo_p1','algo_p2','algo_p3'],420,1960)]:
    ps=[prof(n,x0,x1,85) for n in names]
    print('===',label,[len(p) for p in ps])
    for i in range(len(ps)-1):
        c,dy=best_shift(ps[i],ps[i+1])
        print(i,'->',i+1,'corr=%.3f'%c,'dy=',dy,'overlap=',len(ps[i])-dy)
