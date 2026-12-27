import re,glob,os,xml.etree.ElementTree as ET
for f in sorted(glob.glob(r'C:\dsh\dw-plugin\lark-work\pages_big\p*.xml')):
    x=open(f,encoding='utf-8').read()
    ET.fromstring(x)
    imgs=re.findall(r'<img[^>]*>',x)
    print(os.path.basename(f),'OK','font22->',re.findall(r'fontSize="27.5"',x)[:1],'imgs',[re.search(r'src="([^"]+)"',i).group(1) for i in imgs][:2])
