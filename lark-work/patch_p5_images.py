import re, os
files=['p5_skill_long.jpg','p5_predict_long.jpg','p5_humandays_long.jpg','p5_algo_long.jpg']
dims=[('192','241.17','48.6','180'),('159','280.62','288.43','180'),('148','275.06','514.26','180'),('136','280','746.59','180')]
for folder in ['pages_v3','pages_big']:
    p=os.path.join(r'C:\dsh\dw-plugin\lark-work',folder,'p05.xml')
    x=open(p,encoding='utf-8').read()
    # replace caption wording
    for a,b in [('示例：2张可编辑画板（组织架构图 / 产品时间线）','示例可编辑图生成结果'),('示例：2张可编辑画板','示例可编辑图生成结果')]:
        x=x.replace(a,b)
    # replace images in order
    idx=[0]
    def repl(m):
        i=idx[0]; idx[0]+=1
        w,h,tx,ty=dims[i]
        return f'<img src="@./lark-work/final-assets/{files[i]}" width="{w}" height="{h}" topLeftX="{tx}" topLeftY="{ty}"/>'
    x=re.sub(r'<img\b[^>]*/>', repl, x)
    print(folder,'img count',idx[0])
    open(p,'w',encoding='utf-8').write(x)
