"""V3: streaming JSON, consultas estruturadas e backups portáteis de laboratório."""
import json, hashlib, re, io, base64, secrets, sqlite3, collections
from decimal import Decimal

PATTERNS = {'contar':'Contar linhas','distintos':'Contar distintos','somar':'Somar','media':'Média','extremos':'Mínimo e máximo','soma_grupo':'Soma por grupo','contagem_grupo':'Contagem por grupo','media_grupo':'Média por grupo','maiores':'Maiores N','menores':'Menores N','intervalo':'Intervalo de datas [início, fim)','mes':'Por mês','ano':'Por ano','filtrar':'Filtrar por valor','recentes':'Últimos N dias (data de referência explícita)','existe':'Existe','nao_existe':'Não existe','periodos':'Comparar períodos','percentual':'Percentual do total por grupo','duplicados':'Duplicados','nulos':'Nulos ou vazios','maior_grupo':'Maior por grupo','texto':'Buscar texto literal'}

def build(p, schema):
    op=p['pattern']; t=p['table']; cols=schema.get(t)
    if op not in PATTERNS or not cols: raise ValueError('Padrão ou tabela não reconhecido.')
    def ident(x):return '"'+x.replace('"','""')+'"'
    def col(k):
        x=p.get(k)
        if x not in cols:raise ValueError('Selecione uma coluna válida: '+k)
        return ident(x)
    T=ident(t); args=[]
    if op=='contar':sql=f'SELECT COUNT(*) AS total FROM {T}'
    elif op in ('distintos','somar','media','extremos'):
        c=col('column');expr={'distintos':f'COUNT(DISTINCT {c})','somar':f'SUM({c})','media':f'AVG({c})','extremos':f'MIN({c}) AS minimo, MAX({c}) AS maximo'}[op];sql=f'SELECT {expr} FROM {T}'
    elif op in ('soma_grupo','contagem_grupo','media_grupo','maior_grupo','percentual'):
        g=col('group');c='*' if op=='contagem_grupo' else col('column');fn={'soma_grupo':'SUM','contagem_grupo':'COUNT','media_grupo':'AVG','maior_grupo':'MAX','percentual':'SUM'}[op];expr=f'{fn}({c})' if op!='percentual' else f'100.0*SUM({c})/NULLIF((SELECT SUM({c}) FROM {T}),0)';sql=f'SELECT {g}, {expr} AS resultado FROM {T} GROUP BY {g}'
    elif op in ('maiores','menores'):
        n=int(p.get('limit',10));
        if not 1<=n<=1000:raise ValueError('N deve estar entre 1 e 1000')
        c=col('column');sql=f'SELECT * FROM {T} WHERE {c} IS NOT NULL ORDER BY {c} '+('DESC' if op=='maiores' else 'ASC')+' LIMIT ?';args=[n]
    elif op in ('intervalo','recentes','periodos'):
        import datetime as d
        c=col('column')
        def date(k):return d.date.fromisoformat(p[k])
        if op=='recentes':
            end=date('end');n=int(p.get('limit',10));
            if not 1<=n<=36500:raise ValueError('Dias inválidos')
            start=end-d.timedelta(days=n-1);end=end+d.timedelta(days=1)
        else:start,end=date('start'),date('end')
        if start>=end:raise ValueError('Intervalo inválido')
        args=[str(start),str(end)]
        if op=='periodos':
            a,b=date('start2'),date('end2');
            if a>=b:raise ValueError('Segundo intervalo inválido')
            sql=f'SELECT COUNT(CASE WHEN {c}>=? AND {c}<? THEN 1 END) AS periodo_a, COUNT(CASE WHEN {c}>=? AND {c}<? THEN 1 END) AS periodo_b FROM {T}';args += [str(a),str(b)]
        else:sql=f'SELECT * FROM {T} WHERE {c}>=? AND {c}<?'
    elif op in ('mes','ano'):
        c=col('column');fmt='%Y-%m' if op=='mes' else '%Y';sql=f"SELECT strftime('{fmt}',{c}) AS periodo, COUNT(*) AS total FROM {T} GROUP BY 1 ORDER BY 1"
    elif op in ('filtrar','existe','nao_existe','texto'):
        c=col('column');v=p.get('value','');
        if not isinstance(v,(str,int,float,bool)) and v is not None:raise ValueError('Valor inválido')
        pred=f'{c} IS NULL' if v is None else f'{c} = ?';args=[] if v is None else [v]
        if op=='texto':pred=f'instr(CAST({c} AS TEXT),?)>0';args=[str(v)]
        sql=f'SELECT * FROM {T} WHERE {pred}' if op in ('filtrar','texto') else f'SELECT '+('NOT ' if op=='nao_existe' else '')+f'EXISTS(SELECT 1 FROM {T} WHERE {pred}) AS resultado'
    elif op=='duplicados':
        c=col('column');sql=f'SELECT {c}, COUNT(*) AS total FROM {T} GROUP BY {c} HAVING COUNT(*)>1'
    elif op=='nulos':
        c=col('column');sql=f'SELECT * FROM {T} WHERE {c} IS NULL OR {c}=\'\''
    else:raise ValueError('Não reconhecido')
    return {'pattern':op,'confirmation':f'{PATTERNS[op]} na tabela {t}; revise colunas, tipos e parâmetros antes de executar. Dialeto SQLite.','sql':sql,'params':args}

# Bounded streaming of a top-level array. Strict parsing of each element, no silent trailing commas.
def scan(stream, length, parse, max_bytes=256*1024*1024, offset=0, page_size=5, visitor=None):
    if not isinstance(offset,int) or not 0<=offset<=100000000 or not 1<=page_size<=50:raise ValueError('Página inválida')
    if not 0<length<=max_bytes:raise ValueError('Arquivo deve ter até 256 MiB')
    import codecs
    dec=codecs.getincrementaldecoder('utf-8-sig')('strict'); remaining=length; buf=''; pos=0; eof=False; digest=hashlib.sha256(); count=0; keys=collections.Counter(); types=collections.Counter(); sample=[]; overflow=False
    def more():
        nonlocal remaining,buf,pos,eof
        if pos:buf=buf[pos:];pos=0
        if remaining:
            raw=stream.read(min(65536,remaining))
            if not raw:raise ValueError('Arquivo truncado')
            remaining-=len(raw);digest.update(raw);buf+=dec.decode(raw,final=remaining==0)
        eof=remaining==0
    def ws():
        nonlocal pos
        while True:
            while pos<len(buf) and buf[pos] in ' \r\n\t':pos+=1
            if pos<len(buf) or eof:return
            more()
    def peek():
        ws();return buf[pos] if pos<len(buf) else ''
    more()
    if peek()!='[':raise ValueError('Streaming aceita array JSON no nível raiz')
    pos+=1;first=True
    while True:
        ch=peek()
        if ch==']' and first:pos+=1;break
        if not ch or ch==']':raise ValueError('Elemento ausente ou vírgula final')
        # Lexical boundary scanner, preserving quoted strings and nested arrays/objects.
        parts=[];depth=0;quoted=False;esc=False;size=0
        while True:
            if pos==len(buf):
                if eof:raise ValueError('Array incompleto')
                more();continue
            start=pos
            while pos<len(buf):
                c=buf[pos]
                if not quoted and depth==0 and c in ',]':break
                if quoted:
                    if esc:esc=False
                    elif c=='\\':esc=True
                    elif c=='"':quoted=False
                elif c=='"':quoted=True
                elif c in '[{':depth+=1
                elif c in ']}':depth-=1
                pos+=1
            piece=buf[start:pos];size+=len(piece)
            if size>2*1024*1024:raise ValueError('Elemento individual acima de 2 Mi caracteres')
            parts.append(piece)
            if pos<len(buf):break
        raw=''.join(parts);v=parse(raw);count+=1;types[type(v).__name__]+=1
        if visitor:visitor(count-1,v,raw)
        if isinstance(v,dict):
            for k in v:
                if len(k)<=256 and (k in keys or len(keys)<200):keys[k]+=1
                else:overflow=True
        if offset<count<=offset+page_size:sample.append({'index':count-1,'json':raw.strip() if size<=65536 else None,'omitted':size>65536})
        delimiter=buf[pos];pos+=1;first=False
        if delimiter==']':break
    if peek():raise ValueError('Conteúdo após o array')
    return {'count':count,'bytes':length,'sha256':digest.hexdigest(),'types':dict(types),'fields':dict(keys),'fields_truncated':overflow,'sample_json':[x['json'] for x in sample if x['json'] is not None],'page':sample,'offset':offset,'page_size':page_size,'has_more':count>offset+page_size,'mode':'Streaming de array raiz; amostra limitada; sem gravação'}

def encrypt_snapshot(data,password):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
    if not isinstance(password,str) or not 12<=len(password)<=1024:raise ValueError('Senha entre 12 e 1024 caracteres')
    salt=secrets.token_bytes(16);nonce=secrets.token_bytes(12);key=Scrypt(salt=salt,length=32,n=2**15,r=8,p=1).derive(password.encode());header=b'SQLP3\x00'+salt+nonce
    return header+AESGCM(key).encrypt(nonce,data,header)
def decrypt_snapshot(blob,password):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
    if not isinstance(password,str) or not 12<=len(password)<=1024 or not blob.startswith(b'SQLP3\x00') or len(blob)>8*1024*1024:raise ValueError('Backup ou senha inválida')
    header=blob[:34];salt=blob[6:22];nonce=blob[22:34];key=Scrypt(salt=salt,length=32,n=2**15,r=8,p=1).derive(password.encode())
    try:return AESGCM(key).decrypt(nonce,blob[34:],header)
    except Exception:raise ValueError('Senha incorreta ou backup adulterado') from None

def lab_rows(db):
    return {t:[list(r) for r in db.execute(f'SELECT * FROM {t} ORDER BY id')] for t in ('clientes','pedidos')}
def read_snapshot(blob):
    with __import__('contextlib').closing(sqlite3.connect(':memory:')) as d:
        d.deserialize(blob);return lab_rows(d)
def selective_plan(before,after,current):
    changes=[];conflicts=[]
    for t in ('clientes','pedidos'):
        a,b,c=({r[0]:r for r in x[t]} for x in (before,after,current))
        for key in sorted(a.keys()|b.keys()):
            old,new,now=a.get(key),b.get(key),c.get(key)
            if old==new:continue
            entry={'table':t,'id':key,'restore':old,'expected':new}
            (changes if now==new else conflicts).append(entry)
    return changes,conflicts

def apply_selective(db,changes):
    # Delete dependent rows first, insert parents first; one atomic transaction.
    db.execute('SAVEPOINT selective');db.execute('PRAGMA defer_foreign_keys=ON')
    try:
        for t in ('pedidos','clientes'):
            for e in changes:
                if e['table']==t and e['restore'] is None:db.execute(f'DELETE FROM {t} WHERE id=?',(e['id'],))
        for t in ('clientes','pedidos'):
            for e in changes:
                if e['table']==t and e['restore'] is not None:
                    cols={'clientes':'nome=excluded.nome,cidade=excluded.cidade','pedidos':'cliente_id=excluded.cliente_id,valor=excluded.valor,status=excluded.status'}[t]
                    db.execute(f'INSERT INTO {t} VALUES('+','.join('?' for _ in e['restore'])+f') ON CONFLICT(id) DO UPDATE SET {cols}',e['restore'])
        if db.execute('PRAGMA foreign_key_check').fetchone():raise ValueError('Reversão parcial violaria chave estrangeira; nenhuma alteração aplicada.')
        db.execute('RELEASE selective')
    except Exception:
        db.execute('ROLLBACK TO selective');db.execute('RELEASE selective');raise

# Banco sintético adicional para datas, duplicados, nulos e comparação de períodos.
SALES_SCHEMA="""CREATE TABLE vendas(id INTEGER PRIMARY KEY, valor NUMERIC, categoria TEXT, data TEXT, status TEXT); INSERT INTO vendas VALUES (1,100,'A','2025-01-01','pago'),(2,50,'A','2025-01-31 23:59:59','pendente'),(3,200,'B','2025-02-01','pago'),(4,NULL,'B','2025-02-02',''),(5,100,'A','2025-02-02',NULL),(6,-25,'C','2025-03-01','estorno');"""

def schema_db(db):
    return {t:[r[1] for r in db.execute('PRAGMA table_info("'+t.replace('"','""')+'")')] for t, in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}

def parse_question(text, schema, aliases=None):
    """Gramática explícita, determinística: não improvisa nomes nem ignora resto da pergunta.
    Sintaxe: intenção; tabela; coluna; grupo; valor; N; início; fim; início2; fim2.
    Valores podem usar aspas CSV; nenhum SQL livre é concatenado.
    """
    import csv,unicodedata
    def norm(x):return ''.join(c for c in unicodedata.normalize('NFD',x.casefold()) if unicodedata.category(c)!='Mn').strip()
    if not isinstance(text,str) or len(text)>4096:raise ValueError('Pergunta muito longa')
    fields=next(csv.reader([text],delimiter=';',strict=True));
    if not 2<=len(fields)<=10:raise ValueError('Não reconheço: use intenção; tabela; coluna; grupo; valor; N; início; fim; início2; fim2')
    lookup={norm(k):k for k in PATTERNS};lookup.update({norm(v):k for k,v in PATTERNS.items()})
    op=lookup.get(norm(fields[0]));
    if op is None:raise ValueError('Não reconheço esta intenção; escolha um dos 23 padrões.')
    fields += ['']*(10-len(fields));_,t,c,g,v,n,start,end,start2,end2=fields
    aliases=aliases or {}
    t=aliases.get(t.strip(),t.strip());c=aliases.get(c.strip(),c.strip());g=aliases.get(g.strip(),g.strip())
    # Refuse unused arguments rather than silently drop meaningful text.
    needs_col=op not in ('contar','contagem_grupo');needs_group=op in ('soma_grupo','contagem_grupo','media_grupo','maior_grupo','percentual');needs_value=op in ('filtrar','existe','nao_existe','texto');needs_n=op in ('maiores','menores','recentes');needs_start=op in ('intervalo','periodos');needs_end=needs_start or op=='recentes';needs_second=op=='periodos'
    for x,needed in ((c,needs_col),(g,needs_group),(v,needs_value),(n,needs_n),(start,needs_start),(end,needs_end),(start2,needs_second),(end2,needs_second)):
        if x and not needed:raise ValueError('Argumento não utilizado pelo padrão; revise a pergunta.')
    if needs_value:
        if not v:raise ValueError('Informe valor (use JSON null para nulo, ou "" como literal via formulário).')
        # Text by default, typed values using prefix JSON:
        if v.startswith('json:'):v=json.loads(v[5:])
    p={'pattern':op,'table':t,'column':c,'group':g,'value':v,'limit':n or 10,'start':start,'end':end,'start2':start2,'end2':end2}
    return build(p,schema)

def dbml(db):
    # Only schema metadata, no rows. Use JSON quoting to avoid line injection.
    import re
    quote=lambda x:json.dumps(str(x),ensure_ascii=False)
    ident=lambda x:'"'+x.replace('"','""')+'"'
    output=[];refs=[]
    for table, in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name LIMIT 200"):
        output.append('Table '+quote(table)+' {')
        for _,name,typ,nn,default,pk in db.execute('PRAGMA table_info('+ident(table)+')'):
            settings=[]
            if pk:settings.append('pk')
            if nn:settings.append('not null')
            safe_type=typ if re.fullmatch(r'[A-Za-z0-9_]+(?:\([0-9, ]+\))?',typ or '') else 'text'
            output.append('  '+quote(name)+' '+safe_type+(' ['+', '.join(settings)+']' if settings else ''))
        output.append('}')
        for _,_,target,source_col,target_col,*_ in db.execute('PRAGMA foreign_key_list('+ident(table)+')'):
            if source_col and target_col:refs.append('Ref: '+quote(table)+'.'+quote(source_col)+' > '+quote(target)+'.'+quote(target_col))
    return '\n'.join(output+refs)+'\n'

def snapshot_payload(rows):
    import math
    def enc(v):
        if isinstance(v,bytes):return {'blob':base64.b64encode(v).decode('ascii')}
        if v is None or isinstance(v,(int,str)):return v
        if isinstance(v,float) and math.isfinite(v):return v
        raise ValueError('Tipo não suportado no backup portátil; mantenha o snapshot interno.')
    data={t:[[enc(v) for v in r] for r in rows[t]] for t in ('clientes','pedidos')}
    body=json.dumps(data,ensure_ascii=True,separators=(',',':'),allow_nan=False).encode()
    return json.dumps({'format':'sqlp.lab.v1','count':sum(map(len,data.values())),'sha256':hashlib.sha256(body).hexdigest(),'data':data},ensure_ascii=True,separators=(',',':')).encode()

def decode_payload(payload):
    import math
    def unique(items):
        d={}
        for k,v in items:
            if k in d:raise ValueError('Chave duplicada no backup')
            d[k]=v
        return d
    if len(payload)>7*1024*1024:raise ValueError('Backup lógico acima de 7 MiB')
    obj=json.loads(payload,object_pairs_hook=unique,parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Número inválido')))
    if not isinstance(obj,dict) or obj.get('format')!='sqlp.lab.v1':raise ValueError('Formato de backup não suportado')
    data=obj.get('data')
    if not isinstance(data,dict) or set(data)!= {'clientes','pedidos'}:raise ValueError('Esquema de backup inválido')
    if any(not isinstance(x,list) or len(x)>10000 for x in data.values()):raise ValueError('Limite de 10 mil linhas por tabela')
    body=json.dumps(data,ensure_ascii=True,separators=(',',':'),allow_nan=False).encode()
    if obj.get('count')!=sum(map(len,data.values())) or obj.get('sha256')!=hashlib.sha256(body).hexdigest():raise ValueError('Contagem ou hash divergente')
    def val(v):
        if isinstance(v,dict) and set(v)=={'blob'} and isinstance(v['blob'],str):return base64.b64decode(v['blob'],validate=True)
        if v is None or isinstance(v,str) or (type(v)==int and -(2**63)<=v<2**63) or (type(v)==float and math.isfinite(v)):return v
        raise ValueError('Tipo de célula inválido')
    result={}
    for t,rs in data.items():
        width=3 if t=='clientes' else 4;seen=set();result[t]=[]
        for r in rs:
            if not isinstance(r,list) or len(r)!=width or type(r[0])!=int or r[0] in seen:raise ValueError('Linha inválida ou ID duplicado')
            seen.add(r[0]);result[t].append([val(v) for v in r])
    return result

def restore_lab(db,rows):
    # Only predefined tables and parameterized values. Foreign keys verified before commit.
    db.execute('SAVEPOINT restore_lab');db.execute('PRAGMA defer_foreign_keys=ON')
    try:
        db.execute('DELETE FROM pedidos');db.execute('DELETE FROM clientes');db.executemany('INSERT INTO clientes VALUES(?,?,?)',rows['clientes']);db.executemany('INSERT INTO pedidos VALUES(?,?,?,?)',rows['pedidos'])
        if db.execute('PRAGMA foreign_key_check').fetchone():raise ValueError('Backup contém referência inválida')
        db.execute('RELEASE restore_lab')
    except Exception:
        db.execute('ROLLBACK TO restore_lab');db.execute('RELEASE restore_lab');raise

def infer_table(text,name='tabela_inferida',delimiter='\t'):
    import csv,unicodedata
    if not isinstance(text,str) or len(text)>256*1024 or delimiter not in ('\t',',',';') or not re.fullmatch('[A-Za-z_][A-Za-z0-9_]{0,63}',name):raise ValueError('Tabela, separador ou texto inválido')
    rows=list(csv.reader(io.StringIO(text),delimiter=delimiter,strict=True))
    if not rows or not 1<=len(rows[0])<=100 or len(rows)>1001 or any(len(r)!=len(rows[0]) for r in rows):raise ValueError('Grade irregular ou acima de 100 colunas × 1000 linhas; revise o OCR.')
    used=set();fields=[]
    for i,header in enumerate(rows[0]):
        ident=''.join(c for c in unicodedata.normalize('NFKD',header) if not unicodedata.combining(c));ident=re.sub('[^A-Za-z0-9_]','_',ident).strip('_')[:55] or 'coluna';ident=('c_'+ident) if ident[0].isdigit() else ident;root=ident;k=2
        while ident.casefold() in used:ident=root+'_'+str(k);k+=1
        used.add(ident.casefold());values=[r[i] for r in rows[1:] if r[i]!=''];typ='TEXT'
        # Do not infer numeric identifiers with leading zeros or >15 digits.
        if values and all(re.fullmatch(r'-?(?:0|[1-9][0-9]{0,14})',v) for v in values):typ='INTEGER'
        elif values and all(re.fullmatch(r'-?(?:0|[1-9][0-9]{0,11})\.[0-9]{1,4}',v) for v in values):typ='NUMERIC'
        fields.append({'original':header,'column':ident,'type':typ,'inferred':True,'nullable':any(r[i]=='' for r in rows[1:])})
    ddl='CREATE TABLE "'+name+'" (\n  '+',\n  '.join('"'+f['column']+'" '+f['type'] for f in fields)+'\n);'
    return {'ddl':ddl,'fields':fields,'sample_rows':len(rows)-1,'notice':'Inferido; conferir. Nenhum dado de amostra inserido; chaves e relacionamentos não são deduzidos de uma imagem.'}

def ocr_image(blob):
    import shutil,subprocess
    if not isinstance(blob,bytes) or not 0<len(blob)<=5*1024*1024 or not (blob.startswith(b'\x89PNG\r\n\x1a\n') or blob.startswith(b'\xff\xd8\xff')):raise ValueError('Use PNG ou JPEG confiável de até 5 MiB')
    exe=shutil.which('tesseract')
    if not exe:raise ValueError('OCR opcional indisponível: instale Tesseract local conscientemente ou cole o texto reconhecido pelo Ocrota.')
    # PNG dimension preflight; JPEG dimension is bounded by Pillow if available, otherwise reject.
    try:
        from PIL import Image
        with Image.open(io.BytesIO(blob)) as im:
            if im.width*im.height>16000000:raise ValueError('Imagem acima de 16 megapixels')
            if im.format not in ('PNG','JPEG'):raise ValueError('Formato inválido')
            im.verify()
    except ImportError:
        if not blob.startswith(b'\x89PNG') or len(blob)<24:raise ValueError('Sem Pillow, apenas PNG com cabeçalho verificável é aceito')
        if int.from_bytes(blob[16:20],'big')*int.from_bytes(blob[20:24],'big')>16000000:raise ValueError('Imagem muito grande')
    except (OSError,Image.DecompressionBombError):raise ValueError('Imagem inválida ou excessiva') from None
    try:p=subprocess.run([exe,'stdin','stdout','--psm','6'],input=blob,capture_output=True,timeout=15)
    except subprocess.TimeoutExpired:raise ValueError('Tempo de OCR excedido') from None
    if p.returncode or len(p.stdout)>256*1024:raise ValueError('Falha no OCR; revise imagem e instalação local')
    return {'text':p.stdout.decode('utf-8','replace'),'notice':'OCR local Tesseract, idioma padrão da instalação. Texto bruto, não é tabela confirmada. Ocrota não está conectado.'}
