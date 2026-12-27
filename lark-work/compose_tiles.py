from PIL import Image, ImageDraw
import os, glob
out=r'C:\dsh\dw-plugin\lark-work\final-assets'
def tile(folder, cols, thumbw=180, gap=12, pad=16, name='tile.jpg'):
    files=sorted(glob.glob(os.path.join(folder,'p*.png')))
    ims=[Image.open(f).convert('RGB') for f in files]
    ratio=ims[0].height/ims[0].width
    th=int(round(thumbw*ratio))
    rows=(len(ims)+cols-1)//cols
    W=cols*thumbw+(cols-1)*gap+2*pad
    H=rows*th+(rows-1)*gap+2*pad
    canvas=Image.new('RGB',(W,H),(248,250,252))
    d=ImageDraw.Draw(canvas)
    for i,im in enumerate(ims):
        r=i//cols; c=i%cols
        x=pad+c*(thumbw+gap); y=pad+r*(th+gap)
        t=im.resize((thumbw,th),Image.LANCZOS)
        canvas.paste(t,(x,y))
        d.rectangle([x-1,y-1,x+thumbw,y+th],outline=(200,208,218),width=1)
    canvas.save(os.path.join(out,name),quality=92)
    print(name,len(ims),canvas.size,'h/w=',round(canvas.height/canvas.width,3))
tile(r'C:\dsh\dw-plugin\lark-work\report-pages\r1',6,180,12,16,'p3_r1_tiled.jpg')
tile(r'C:\dsh\dw-plugin\lark-work\report-pages\r2',7,168,10,14,'p3_r2_tiled.jpg')
# r3 from reference tiled image (18 pages)
im=Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\plan_pdf_tiled.jpg').convert('RGB')
im.save(os.path.join(out,'p3_r3_tiled.jpg'),quality=92)
print('r3',im.size,'h/w=',round(im.height/im.width,3))
