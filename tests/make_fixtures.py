"""Small synthetic document fixtures, generated without external packages."""
from pathlib import Path
import zipfile

OUT=Path(__file__).resolve().parents[1]/'test-results'/'fixtures'
OUT.mkdir(parents=True,exist_ok=True)
NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
def docx(name,body,**parts):
    with zipfile.ZipFile(OUT/name,'w',compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>')
        z.writestr('word/document.xml',body)
        for path,text in parts.items():z.writestr(path,text)

def xml(text):return f'<w:document xmlns:w="{NS}"><w:body><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:body></w:document>'
docx('resume.docx',xml('Built Python and SQL tools. &lt;img src=x onerror=alert(1)&gt;'),**{'word/header1.xml':f'<w:hdr xmlns:w="{NS}"><w:p><w:r><w:t>Synthetic Candidate</w:t></w:r></w:p></w:hdr>','word/_rels/document.xml.rels':'<Relationships><Relationship Target="https://example.invalid/private" TargetMode="External"/></Relationships>'})
docx('entity.docx',f'<!DOCTYPE x [<!ENTITY leak SYSTEM "https://example.invalid/private">]>'+xml('&leak;'))
docx('bomb.docx',xml('A'*100000))
docx('macro.docx',xml('Macro fixture'),**{'word/vbaProject.bin':'synthetic'})
docx('invalid-xml.docx',f'<w:document xmlns:w="{NS}"><broken>')
with zipfile.ZipFile(OUT/'wrong.docx','w') as z:z.writestr('unrelated.txt','not Word')
raw=bytearray((OUT/'resume.docx').read_bytes());pos=raw.index(b'PK\x01\x02');raw[pos+8]|=1;(OUT/'encrypted.docx').write_bytes(raw)
raw=bytearray((OUT/'resume.docx').read_bytes());pos=raw.index(b'PK\x01\x02',raw.index(b'PK\x01\x02')+1);raw[pos+16]^=1;(OUT/'corrupt.docx').write_bytes(raw)

def pdf(name,text,pages=1):
    objects=[b'<< /Type /Catalog /Pages 2 0 R /OpenAction << /S /JavaScript /JS (localStorage.setItem\\(\'pdf-executed\',\'yes\'\\)) >> >>',f'<< /Type /Pages /Kids [{" ".join(f"{5+i} 0 R" for i in range(pages))}] /Count {pages} >>'.encode(),b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
    stream=f'BT /F1 12 Tf 72 720 Td ({text}) Tj ET'.encode();objects.append(f'<< /Length {len(stream)} >>\nstream\n'.encode()+stream+b'\nendstream')
    objects.extend([b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>']*pages)
    data=b'%PDF-1.7\n';offsets=[0]
    for i,obj in enumerate(objects,1):offsets.append(len(data));data+=f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n'
    start=len(data);data+=f'xref\n0 {len(objects)+1}\n0000000000 65535 f \n'.encode()+b''.join(f'{n:010} 00000 n \n'.encode() for n in offsets[1:]);data+=f'trailer\n<< /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF'.encode();(OUT/name).write_bytes(data)
pdf('resume.pdf','Built accessible JavaScript products for 20 users.')
pdf('scanned.pdf','')
pdf('too-many-pages.pdf','Synthetic resume',51)
print('Generated synthetic PDF/DOCX fixtures in test-results/fixtures')
