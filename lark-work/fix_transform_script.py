p=r'C:\dsh\dw-plugin\lark-work\final_transform_v6b.py'
x=open(p,encoding='utf-8').read()
old="""                for p in content.findall('p'):
                    sp=p.find('span')
                    if sp is not None and (sp.text or '').startswith('• '):
                        cnt+=1
                        sp.text=f'{cnt}. '
                        p.set('marginLeft','18'); p.set('indent','-18')"""
new="""                for pe in content.findall('p'):
                    sp=pe.find('span')
                    if sp is not None and (sp.text or '').startswith('• '):
                        cnt+=1
                        sp.text=f'{cnt}. '
                        pe.set('marginLeft','18'); pe.set('indent','-18')"""
print(x.count(old)); x=x.replace(old,new); open(p,'w',encoding='utf-8').write(x)
