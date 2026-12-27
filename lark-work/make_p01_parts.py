import json
frag=open(r'C:\dsh\dw-plugin\lark-work\pages\p01_pagenum.xml',encoding='utf-8').read()
parts=[{"action":"block_replace","block_id":"bbb","replacement":frag}]
json.dump(parts,open(r'C:\dsh\dw-plugin\lark-work\pages\p01_parts.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('ok')
