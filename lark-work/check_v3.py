import glob, os, re, xml.etree.ElementTree as ET
for f in sorted(glob.glob(r'C:\dsh\dw-plugin\lark-work\pages_v3\p*.xml')):
    try:
        root=ET.parse(f).getroot(); print(os.path.basename(f),'OK',root.tag.split('}')[-1],root.get('id'))
    except Exception as e: print(os.path.basename(f),'ERR',e)
    x=open(f,encoding='utf-8').read()
    bad=re.findall(r'.{0,12}AI\s+.{0,10}', x)
    bad2=re.findall(r'.{0,12}\s+AI.{0,10}', x)
    # ignore attribute contexts? print only text-ish matches with Chinese
    bad=[b for b in bad if re.search(r'[\u4e00-\u9fff]',b)]
    bad2=[b for b in bad2 if re.search(r'[\u4e00-\u9fff]',b)]
    if bad or bad2: print('  AI space suspects:',bad[:5],bad2[:5])
