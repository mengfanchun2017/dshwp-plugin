import json
j=json.load(open(r'C:\dsh\dw-plugin\lark-work\sheet2026-style.json',encoding='utf-8'))
d=j.get('data',j); cells=d['ranges'][0]['cells']
for ri,row in enumerate(cells,2):
    if ri>16: break
    for ci,c in enumerate(row,2):
        if not isinstance(c,dict): continue
        st=c.get('cell_styles',{})
        bg=st.get('background_color'); fc=st.get('font_color'); b=st.get('font_weight'); fs=st.get('font_size'); wrap=st.get('word_wrap')
        v=c.get('value')
        has = (v is not None and str(v).strip()) or False
        if has or bg:
            print(ri,ci,'v=',(str(v)[:22] if has else ''),'bg=',bg,'fc=',fc,'b=',b,'fs=',fs,'wrap=',wrap)
