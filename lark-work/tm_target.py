from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def match(na,nb,box,label):
    # box = (x,y,w,h) in nb; find in na
    A=np.asarray(Image.open(os.path.join(base,na+'.jpg')).convert('L'),dtype=np.float32)
    B=np.asarray(Image.open(os.path.join(base,nb+'.jpg')).convert('L'),dtype=np.float32)
    x,y,w,h=box
    patch=B[y:y+h,x:x+w]
    print(label,'patch std',round(float(patch.std()),2))
    best=(1e9,None,None)
    for dy in range(0,1100):
        for dx in range(-30,31,3):
            ax=x+dx
            if ax<0 or ax+w>A.shape[1] or dy+h>A.shape[0]: continue
            d=np.mean(np.abs(A[dy:dy+h,ax:ax+w]-patch))
            if d<best[0]: best=(float(d),dy,dx)
    _,dy0,dx0=best
    for dy in range(max(0,dy0-4),min(1100-h,dy0+5)):
        for dx in range(max(-30,dx0-4),min(31,dx0+5)):
            ax=x+dx
            if ax<0 or ax+w>A.shape[1] or dy+h>A.shape[0]: continue
            d=np.mean(np.abs(A[dy:dy+h,ax:ax+w]-patch))
            if d<best[0]: best=(float(d),dy,dx)
    print('  best err=%.2f in %s at y=%d dx=%d (patch from %s y=%d)'%(best[0],na,best[1],best[2],nb,y))
    return best
# predict seam1: patch in predict_test (B) of header area y 100..200 x 800..1500? search in predict_top
match('predict_top','predict_test',(800,100,650,100),'pred 0-1')
# predict seam2: patch in predict_p1 of '周期分量' header y 100..200 x 800..1500; search in predict_test
match('predict_test','predict_p1',(820,100,700,100),'pred 1-2')
# algo seam0-1: patch in algo_p1 of header '13章' y 190..270 x 400..900; search in algo_top2
match('algo_top2','algo_p1',(400,185,600,100),'algo 0-1')
# algo seam1-2: patch in algo_p2 of top card text y 90..230 x 620..1200; search in algo_p1
match('algo_p1','algo_p2',(600,90,650,150),'algo 1-2')
