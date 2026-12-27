from PIL import Image
import numpy as np, os
base=r'C:\dsh\dw-plugin\lark-work\shots'
def row_sig(im):
    a=np.asarray(im.convert('L').resize((80, im.height)), dtype=np.float32)
    return a
def find_overlap(a, b, min_ov=30, max_ov=700):
    # find k rows such that bottom k rows of a match top k rows of b
    ha=a.shape[0]; hb=b.shape[0]
    best=(1e18,0)
    for k in range(min_ov, min(max_ov, ha, hb)+1):
        d=np.mean(np.abs(a[ha-k:ha]-b[0:k]))
        if d<best[0]: best=(d,k)
    # refine around best
    return best
def stitch(names, x0, x1, y0, trim_bottom_mid=70, final_trim_bottom=70, outname='out.jpg', target_w=820):
    segs=[]
    for i,n in enumerate(names):
        im=Image.open(os.path.join(base,n+'.jpg')).convert('RGB')
        c=im.crop((x0,y0,x1,im.height))
        if i < len(names)-1 and trim_bottom_mid>0:
            c=c.crop((0,0,c.width,c.height-trim_bottom_mid))
        segs.append(c)
    # compute overlaps sequentially
    overlaps=[]
    for i in range(len(segs)-1):
        a=row_sig(segs[i]); b=row_sig(segs[i+1])
        d,k=find_overlap(a,b)
        overlaps.append((round(float(d),2),k))
    print('overlaps', overlaps)
    # compose
    total_h=sum(s.height for s in segs)-sum(k for _,k in overlaps)
    W=segs[0].width
    canvas=Image.new('RGB',(W,total_h),(255,255,255))
    y=0
    for i,s in enumerate(segs):
        if i==0:
            canvas.paste(s,(0,0)); y=s.height
        else:
            k=overlaps[i-1][1]
            canvas.paste(s.crop((0,k,s.width,s.height)),(0,y))
            y+=s.height-k
    if final_trim_bottom>0:
        canvas=canvas.crop((0,0,canvas.width,canvas.height-final_trim_bottom))
    # crop right scrollbar area maybe
    canvas=canvas.crop((0,0,canvas.width-15,canvas.height))
    # downscale to target width
    if canvas.width>target_w:
        nh=int(canvas.height*target_w/canvas.width)
        canvas=canvas.resize((target_w,nh),Image.LANCZOS)
    canvas.save(os.path.join(base,outname),quality=90)
    print(outname, canvas.size, 'h/w=', round(canvas.height/canvas.width,3))
stitch(['predict_top','predict_test','predict_p1'], 330, 2000, 85, 70, 70, 'p5_predict_long.jpg')
stitch(['algo_top2','algo_p1','algo_p2','algo_p3'], 392, 2000, 80, 70, 70, 'p5_algo_long.jpg')
