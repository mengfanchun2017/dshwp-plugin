from PIL import Image
import numpy as np
im=Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\invest_new.png').convert('RGB')
a=np.asarray(im)
for y in [60,150,300,500,800,1100,1300,1500,1800]:
    row=a[y]
    # find first x>=200 where pixel is bright (mean>230) for a run of 20 px
    found=None
    for x in range(200,900):
        if row[x:x+20].mean()>225:
            found=x; break
    print('y',y,'first bright x',found,'left pixel',row[0],row[400],row[450],row[500],row[550])
