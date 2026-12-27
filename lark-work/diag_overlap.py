from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def load(n,x0,x1,y0=85):
    im=Image.open(os.path.join(base,n+'.jpg')).convert('L')
    return np.asarray(im.crop((x0,y0,x1,im.height)),dtype=np.float32)
def best_match(A,B,cx0,cx1,hr=40,search_from=50):
    # h=hr rows from top of B, find dy in A
    hb=B[:hr,cx0:cx1]
    best=(1e9,None,None)
    for dy in range(search_from,A.shape[0]-hr):
        d=np.mean(np.abs(A[dy:dy+hr,cx0:cx1]-hb))
        if d<best[0]: best=(float(d),dy,0)
    # refine dx around 0
    d0,dy0,_=best
    for dx in range(-25,26):
        x0=cx0+dx; x1=cx1+dx
        if x0<0 or x1>A.shape[1]: continue
        hb=B[:hr,x0:x1]
        for dy in range(max(search_from,dy0-8),min(A.shape[0]-hr,dy0+8)):
            dd=float(np.mean(np.abs(A[dy:dy+hr,x0:x1]-hb)))
            if dd<best[0]: best=(dd,dy,dx)
    return best
for label,names,x0,x1,cx0,cx1 in [
    ('predict',['predict_top','predict_test','predict_p1'],330,2000,300,1300),
    ('algo',['algo_top2','algo_p1','algo_p2','algo_p3'],392,2000,300,1300)]:
    segs=[load(n,x0,x1) for n in names]
    print('===',label)
    for i in range(len(segs)-1):
        d,dy,dx=best_match(segs[i],segs[i+1],cx0,cx1)
        print(i,'->',i+1,'err=%.2f'%d,'dy=',dy,'dx=',dx,'overlap=',segs[i].shape[0]-dy)
