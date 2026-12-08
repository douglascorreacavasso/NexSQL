"""Conversões locais sem dependências; nunca executa fórmulas."""
import base64, io, zipfile, re, csv, sqlite3
from xml.sax.saxutils import escape

def repair_json(text):
    changes=[]
    if text.startswith('\ufeff'):text=text[1:];changes.append('BOM removido')
    out=[]; quoted=False; escaped=False;i=0;count=0
    while i<len(text):
        ch=text[i]
        if quoted:
            out.append(ch)
            if escaped:escaped=False
            elif ch=='\\':escaped=True
            elif ch=='"':quoted=False
        elif ch=='"':quoted=True;out.append(ch)
        elif ch==',':
            j=i+1
            while j<len(text) and text[j] in ' \r\n\t':j+=1
            k=len(out)-1
            while k>=0 and out[k].isspace():k-=1
            if j<len(text) and text[j] in ']}' and k>=0 and out[k] not in '[{,':
                count+=1;i+=1;continue
            out.append(ch)
        else:out.append(ch)
        i+=1
    if count:changes.append(f'{count} vírgula(s) final(is) removida(s)')
    return ''.join(out),changes

def xlsx(columns, rows):
    if len(columns)>200 or len(rows)>10000 or any(len(r)!=len(columns) for r in rows):raise ValueError('Dimensões inválidas (200 colunas × 10 mil linhas)')
    def col(i):
        result='';i+=1
        while i:i,r=divmod(i-1,26);result=chr(65+r)+result
        return result
    def cell(v,i,j):
        # All cells stored as text to preserve exact identifiers and block formula injection.
        text='' if v is None else str(v)
        if len(text)>32767:raise ValueError('Uma célula supera o limite do Excel de 32767 caracteres')
        if re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]',text):raise ValueError('Caractere inválido no XML do Excel')
        text=re.sub(r'(?i)_x[0-9a-f]{4}_',lambda m:'_x005F_'+m[0][1:],text)
        return f'<c r="{col(j)}{i}" t="inlineStr"><is><t xml:space="preserve">{escape(text)}</t></is></c>'
    buffer=io.BytesIO()
    ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'; rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';pack='http://schemas.openxmlformats.org/package/2006/relationships'
    with zipfile.ZipFile(buffer,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
        z.writestr('_rels/.rels',f'<Relationships xmlns="{pack}"><Relationship Id="rId1" Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr('xl/workbook.xml',f'<workbook xmlns="{ns}" xmlns:r="{rel}"><sheets><sheet name="Dados" sheetId="1" r:id="rId1"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels',f'<Relationships xmlns="{pack}"><Relationship Id="rId1" Type="{rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
        with z.open('xl/worksheets/sheet1.xml','w') as f:
            f.write(f'<worksheet xmlns="{ns}"><sheetData>'.encode())
            for i,row in enumerate([columns]+rows,1):f.write((f'<row r="{i}">'+''.join(cell(v,i,j) for j,v in enumerate(row))+'</row>').encode())
            f.write(b'</sheetData></worksheet>')
    return base64.b64encode(buffer.getvalue()).decode()
