import sys
sys.path.insert(0,r'C:\dsh\dw-plugin\lark-work\pylibs')
import pillow_heif
pillow_heif.register_heif_opener()
from PIL import Image
src=r'C:\Users\franc\Pictures\相机\IMG_20261217_182845.HEIC'
im=Image.open(src).convert('RGB')
print('size',im.size)
im.save(r'C:\dsh\dw-plugin\lark-work\shots2\printer_3d.jpg',quality=92)
im.resize((1000,int(im.height*1000/im.width))).save(r'C:\dsh\dw-plugin\lark-work\shots2\printer_3d_preview.jpg',quality=88)
