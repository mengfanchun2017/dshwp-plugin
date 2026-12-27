from PIL import Image
import numpy as np
for fn in ['p5_predict_long.jpg','p5_algo_long.jpg']:
    im=np.asarray(Image.open(r'C:\dsh\dw-plugin\lark-work\final-assets\\'+fn).convert('L'),dtype=np.float32)
    means=im.mean(axis=1)
    dark=np.where(means<120)[0]
    print(fn, im.shape, 'dark rows', dark[:30], '... count', len(dark))
# inspect seams in predict composite: find near-black rows between 300..1000
im=np.asarray(Image.open(r'C:\dsh\dw-plugin\lark-work\final-assets\p5_predict_long.jpg').convert('L'),dtype=np.float32)
means=im.mean(axis=1)
for y in range(0, im.shape[0], 20):
    print(y, round(float(means[y]),1), end=' | ')
