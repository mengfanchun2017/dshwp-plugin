from PIL import Image
import os
base=r'C:\dsh\dw-plugin\lark-work\shots'
for name in ['predict_top','predict_test','predict_p1','algo_top2','algo_p1','algo_p2','algo_p3']:
    im=Image.open(os.path.join(base,name+'.jpg')); print(name, im.size)
# make preview crops
im=Image.open(os.path.join(base,'predict_top.jpg'))
im.crop((0,80,2000,1190)).save(os.path.join(base,'prev_predict_crop.jpg'))
im=Image.open(os.path.join(base,'algo_top2.jpg'))
im.crop((0,80,2000,1190)).save(os.path.join(base,'prev_algo_crop.jpg'))
im=Image.open(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots\invest_new.png').convert('RGB')
print('invest', im.size)
im.resize((1600,int(im.height*1600/im.width))).save(r'C:\dsh\dw-plugin\lark-work\shots\prev_invest_small.jpg', quality=88)
