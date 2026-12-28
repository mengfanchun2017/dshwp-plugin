p=r'C:\dsh\dw-plugin\lark-work\build_v5_pages.py'
x=open(p,encoding='utf-8').read()
x=x.replace("def build():", "def img2(x,y,w,h,key):\n    return f'<img src=\"@./lark-work/final-assets/{key}\" width=\"{w}\" height=\"{h}\" topLeftX=\"{x}\" topLeftY=\"{y}\"/>'\n\ndef build():",1)
x=x.replace('s += img(346, 234','s += img2(346, 234').replace('s += img(640, 234','s += img2(640, 234')
open(p,'w',encoding='utf-8').write(x)
print('patched')
