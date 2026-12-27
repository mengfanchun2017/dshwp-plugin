from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def match(na,nb,box,label,dyrange=(0,1100),dxrange=(-25,26)):
    A=np.asarray(Image.open(os.path.join(base,na+'.jpg')).convert('L'),dtype=np.float32)
    B=np.asarray(Image.open(os.path.join(base,nb+'.jpg')).convert('L'),dtype=np.float32)
    x,y,w,h=box; patch=B[y:y+h,x:x+w]
    print(label,'std',round(float(patch.std()),2))
    best=(1e9,None,None)
    for dy in range(dyrange[0],dyrange[1]):
        if dy+h>A.shape[0]: break
        for dx in range(dxrange[0],dxrange[1],3):
            ax=x+dx
            if ax<0 or ax+w>A.shape[1]: continue
            d=np.mean(np.abs(A[dy:dy+h,ax:ax+w]-patch))
            if d<best[0]: best=(float(d),dy,dx)
    _,dy0,dx0=best
    for dy in range(max(0,dy0-3),min(A.shape[0]-h,dy0+4)):
        for dx in range(max(dxrange[0],dx0-3),min(dxrange[1],dx0+4)):
            ax=x+dx
            if ax<0 or ax+w>A.shape[1]: continue
            d=np.mean(np.abs(A[dy:dy+h,ax:ax+w]-patch))
            if d<best[0]: best=(float(d),dy,dx)
    print('  best err=%.2f A_y=%d dx=%d (B patch y=%d) => scroll=%d overlap=%d'%(best[0],best[1],best[2],y,y-best[1],1190-(y-best[1])))
    return best
match('algo_top2','algo_p1',(420,200,400,40),'algo 0-1')
match('algo_p1','algo_p2',(430,150,700,140),'algo 1-2')
# also try a smaller text line patch for p2 top
match('algo_p1','algo_p2',(620,160,500,35),'algo 1-2 b')
