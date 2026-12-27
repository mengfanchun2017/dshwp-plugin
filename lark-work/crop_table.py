from PIL import Image, ImageChops
im=Image.open(r'C:\dsh\dw-plugin\lark-work\p2_table_raw.png').convert('RGB')
bg=Image.new('RGB', im.size, (255,255,255))
diff=ImageChops.difference(im,bg)
bbox=diff.getbbox()
print('bbox',bbox)
if bbox:
    im.crop((max(0,bbox[0]-4),max(0,bbox[1]-4),min(im.width,bbox[2]+4),min(im.height,bbox[3]+4))).save(r'C:\dsh\dw-plugin\lark-work\p2_table.png')
