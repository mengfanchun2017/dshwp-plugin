from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def rows(n,x0,x1,y0=80):
    a=np.asarray(Image.open(os.path.join(base,n+'.jpg')).convert('L'),dtype=np.float32)[:,x0:x1]
    f=(a<110).mean(axis=1)
    # group rows with f>0.004
    ys=np.where(f>0.006)[0]
    groups=[]
    if len(ys):
        s=ys[0]; p=ys[0]
        for y in ys[1:]:
            if y-p>4:
                groups.append((s,p)); s=y
            p=y
        groups.append((s,p))
    return [(g[0],g[1]) for g in groups if g[1]>=y0 and (g[1]-g[0]>=3)]
for n,x0,x1 in [('algo_top2',420,900),('algo_p1',420,900),('algo_p2',420,900),('predict_top',760,1300),('predict_test',760,1300),('predict_p1',760,1300)]:
    print('\n==',n)
    print(rows(n,x0,x1))
