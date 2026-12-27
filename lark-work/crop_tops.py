from PIL import Image
base=r'C:\dsh\dw-plugin\lark-work\shots'
for n in ['predict_test','predict_p1','algo_p1','algo_p2']:
    im=Image.open(base+'\\'+n+'.jpg')
    im.crop((300,80,2000,300)).save(base+'\\top_'+n+'.jpg')
