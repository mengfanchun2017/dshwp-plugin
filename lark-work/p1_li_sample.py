x=open(r'C:\dsh\dw-plugin\lark-work\QfL5-slides.BACKUP-original.xml',encoding='utf-8').read()
s=x[x.find('<slide id="pYX"'):x.find('</slide>',x.find('<slide id="pYX"'))+8]
i=s.find('SHAPEbbX')
# find shape containing 国航存储系统一期项目
k=s.find('国航存储系统一期项目')
print(s[k-600:k+800])
