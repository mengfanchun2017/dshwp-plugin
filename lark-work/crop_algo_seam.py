from PIL import Image
base=r'C:\dsh\dw-plugin\lark-work\shots'
Image.open(base+'\\algo_p1.jpg').crop((395,1000,1988,1190)).save(base+'\\bottom_algo_p1.jpg')
Image.open(base+'\\algo_p2.jpg').crop((395,112,1988,400)).save(base+'\\top_algo_p2b.jpg')
