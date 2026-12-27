import xml.etree.ElementTree as ET
p=r'C:\dsh\dw-plugin\lark-work\QfL5-slides.xml'
root=ET.parse(p).getroot()
ns={'s':'https://www.larkoffice.com/sml/2.0'}
slides=root.findall('s:slide',ns)
s=slides[1]
# print theme + first card shapes + title + page num + footer
xml=ET.tostring(s,encoding='unicode')
print(xml[:9000])
