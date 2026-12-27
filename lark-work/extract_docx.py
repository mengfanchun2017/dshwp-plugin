from docx import Document
for p in [r'C:\dsh\dw-plugin\lark-work\job-description.docx', r'C:\dsh\dw-plugin\lark-work\submission-1.1.docx']:
    print('\n'+'='*25, p, '='*25)
    d=Document(p)
    for para in d.paragraphs:
        t=para.text.strip()
        if t: print(t)
    for ti,table in enumerate(d.tables):
        print(f'--- table {ti} ---')
        for row in table.rows:
            print(' | '.join(c.text.strip().replace('\n',' / ') for c in row.cells))
