# -*- coding: utf-8 -*-
from PIL import Image, ImageDraw, ImageFont
import os
base=r'C:\dsh\dw-plugin\lark-work\shots'; shots2=r'C:\dsh\dw-plugin\lark-work\shots2'; out=r'C:\dsh\dw-plugin\lark-work\final-assets'
os.makedirs(shots2,exist_ok=True)

def crop(name,x0,y0,x1,y1,src=base):
    return Image.open(os.path.join(src,name+'.jpg')).convert('RGB').crop((x0,y0,x1,y1))

def stack(panels, gap=14, bg=(245,248,251), name='x.jpg', target_w=820):
    W=max(p.width for p in panels)
    panels=[p.resize((W,int(p.height*W/p.width)),Image.LANCZOS) for p in panels]
    H=sum(p.height for p in panels)+gap*(len(panels)-1)
    canvas=Image.new('RGB',(W,H),bg); y=0
    for p in panels:
        canvas.paste(p,(0,y)); y+=p.height+gap
    if W!=target_w:
        canvas=canvas.resize((target_w,int(canvas.height*target_w/W)),Image.LANCZOS)
    canvas.save(os.path.join(out,name),quality=92)
    print(name,canvas.size,'h/w',round(canvas.height/canvas.width,3))

# --- algo new: hero + directory 01-12 + binary search page ---
algo=[crop('algo_top2',392,112,1950,1132), crop('algo_p1',392,112,1950,1190), crop('algo_binary',392,112,1950,1190,shots2)]
stack(algo,gap=16,name='p5_algo_long.jpg')

# --- humandays: remove sidebar consistently, keep portrait montage ---
inv=Image.open(os.path.join(r'C:\dsh\dw-plugin\lark-work\ref-app-src\assets\shots','invest_new.png')).convert('RGB')
hd=[inv.crop((470,40,2330,1080)), inv.crop((2340,300,3140,1040)), inv.crop((470,1050,3185,1700)), inv.crop((470,1680,3185,2000))]
stack(hd,gap=16,name='p5_humandays_long.jpg')

# --- skill: doc excerpt with org chart + explanation ---
W=820
bg=(255,255,255)
canvas_h=1600
img=Image.new('RGB',(W,canvas_h),bg)
d=ImageDraw.Draw(img)
font_path=r'C:\Windows\Fonts\msyh.ttc'; bold_path=r'C:\Windows\Fonts\msyhbd.ttc'
def font(sz,bold=False): return ImageFont.truetype(bold_path if bold else font_path, sz)
def wrap(text, fnt, maxw):
    lines=[]; cur=''
    for ch in text:
        if ch=='\n':
            lines.append(cur); cur=''; continue
        if d.textlength(cur+ch,font=fnt)<=maxw:
            cur+=ch
        else:
            lines.append(cur); cur=ch
    if cur: lines.append(cur)
    return lines
def draw_paras(y, items, left=30, maxw=W-60):
    for text,sz,bold,color,gap_after in items:
        fnt=font(sz,bold); lines=wrap(text,fnt,maxw)
        for ln in lines:
            d.text((left,y),ln,font=fnt,fill=color); y+=int(sz*1.45)
        y+=gap_after
    return y

def trim_white(im,thr=248,pad=20):
    g=im.convert('L').point(lambda v:255 if v<thr else 0)
    x0,y0,x1,y1=g.getbbox()
    return im.crop((max(0,x0-pad),max(0,y0-pad),min(im.width,x1+pad),min(im.height,y1+pad)))
wb=Image.open(r'C:\dsh\dw-plugin\lark-work\whiteboards\NxAZwZEP5hYxK8b1nq3cKXIWnoc.jpg').convert('RGB')
wb=trim_white(wb,pad=26)
# resize to width 740
wb=wb.resize((740,int(wb.height*740/wb.width)),Image.LANCZOS)
y=24
# doc title
d.text((30,y),'苹果公司组织结构与重点产品-20260723',font=font(17,True),fill=(80,88,100)); y+=28
d.text((30,y),'图1：苹果公司组织结构图',font=font(22,True),fill=(31,35,41)); y+=40
img.paste(wb,((W-740)//2,y)); y+=wb.height+18
# explanation
d.text((30,y),'对绘图概要解释（用于PPT）',font=font(20,True),fill=(31,78,121)); y+=34
y=draw_paras(y,[('苹果当前采用 CEO 直管 11 位 SVP/VP 的扁平治理架构，按“硬件 + 软件 + 服务 + Apple Silicon + AI 平台”五条主线分工：Eddy Cue 负责服务生态，Craig Federighi 负责操作系统，John Ternus 负责硬件产品线，John Srouji 负责自研芯片，John Giannandrea 主导 Apple Intelligence 与基础模型。',17,False,(31,35,41),8)])
y+=8
d.text((30,y),'图1读图要点',font=font(19,True),fill=(31,78,121)); y+=32
points=['CEO 直管 11 人，结构扁平、决策链短；','硬件 + 软件 + 服务 + 芯片 + AI 五条主线协同；','2024 年起 AI/ML 单列 SVP 岗位，AI 升为公司级战略；','COO 职责逐步调整，组织处于持续优化中。']
for pt in points:
    lines=wrap('· '+pt,font(16),W-60)
    for ln in lines:
        d.text((30,y),ln,font=font(16),fill=(31,35,41)); y+=24
    y+=2
y+=10
d.text((30,y),'详细说明（节选）',font=font(18,True),fill=(31,78,121)); y+=30
y=draw_paras(y,[('三层为核心业务子部门，按业务线归位：Services（App Store、iCloud、Apple Music等）、Software Engineering（iOS、macOS、Safari等）、Hardware Engineering（iPhone、iPad、Mac等）、Hardware Technologies（Apple Silicon、GPU等）、AI/ML（基础模型、Apple Intelligence、Core ML、Siri）、Marketing、People and Retail、Operations。',16,False,(31,35,41),6)])
y+=6
d.line([(30,y),(W-30,y)],fill=(225,230,238),width=1); y+=10
d.text((30,y),'来源：飞书文档《苹果公司组织结构与重点产品-20260723》· 绘图',font=font(13),fill=(120,128,140)); y+=22
img=img.crop((0,0,W,y))
img.save(os.path.join(out,'p5_skill_long.jpg'),quality=92)
print('p5_skill_long.jpg',img.size,'h/w',round(img.height/img.width,3))
