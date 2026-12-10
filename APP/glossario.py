"""Glossário declarado, histórico por cliente/ambiente. Não produz nem executa SQL."""
import datetime, json, re, unicodedata
from negocio import date

def tokens(s):
    return re.findall(r'[^\W_]+|_',unicodedata.normalize('NFC',s).casefold(),re.UNICODE)

def term_key(s):
    if not isinstance(s,str) or not s.strip() or len(s)>120:raise ValueError('Termo obrigatório, até 120 caracteres.')
    t=tokens(s)
    if not t or not any(x!='_' for x in t):raise ValueError('Termo sem palavras.')
    return ' '.join(t)

def identity(p):
    k=term_key(p.get('termo')); t=p.get('tabela'); col=p.get('coluna')
    for v,pattern in [(t,r'[A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*)*'),(col,r'[A-Za-z_][\w$]*')]:
        if not isinstance(v,str) or len(v)>200 or not re.fullmatch(pattern,v,re.ASCII):raise ValueError('Tabela e coluna físicas obrigatórias (identificadores simples).')
    # Preserve case in physical identifiers: case sensitivity depends on the database.
    return k,t,col

def ensure(db):
    db.execute('CREATE TABLE IF NOT EXISTS glossario (cliente TEXT, ambiente TEXT, termo_key TEXT, tabela TEXT, coluna TEXT, rev INTEGER, observado TEXT, recebido TEXT, dados TEXT, PRIMARY KEY(cliente,ambiente,termo_key,tabela,coluna,rev))')

def versions(rows):
    return [dict(json.loads(d),rev=r,observado=o,recebido=t) for r,o,t,d in rows]

def current(db,c,a,day):
    return versions(db.execute('SELECT n.rev,n.observado,n.recebido,n.dados FROM glossario n WHERE cliente=? AND ambiente=? AND observado<=? AND rev=(SELECT MAX(x.rev) FROM glossario x WHERE x.cliente=n.cliente AND x.ambiente=n.ambiente AND x.termo_key=n.termo_key AND x.tabela=n.tabela AND x.coluna=n.coluna AND x.observado<=?) ORDER BY termo_key,tabela,coluna',(c,a,day,day)))

def match(entries,text):
    if not isinstance(text,str) or len(text)>12000:raise ValueError('Objetivo de até 12 mil caracteres.')
    words=tokens(text); groups={}
    for e in entries:
        if not e['ativo']:continue
        key=term_key(e['termo']); w=key.split()
        if any(words[i:i+len(w)]==w for i in range(len(words)-len(w)+1)):
            groups.setdefault(key,[]).append(e)
    return [{'termo':g[0]['termo'],'estado':'ambiguo' if len(g)>1 else 'candidato','opcoes':g} for g in groups.values()]

def operate(db,c,a,p):
    op=p['action']; ensure(db)
    if op in ('glossary_list','glossary_match'):
        entries=current(db,c,a,date(p['observado']))
        return {'entries':entries} if op=='glossary_list' else {'matches':match(entries,p.get('objetivo','')),'limit':'Correspondência lexical de termos declarados. Não comprova intenção, estrutura ou regra funcional; não gera SQL.'}
    k,t,col=identity(p);key=(c,a,k,t,col)
    if op=='glossary_history':
        return {'versions':versions(db.execute('SELECT rev,observado,recebido,dados FROM glossario WHERE cliente=? AND ambiente=? AND termo_key=? AND tabela=? AND coluna=? ORDER BY rev DESC',key))}
    if op!='glossary_save' or p.get('confirm') is not True:raise ValueError('Confirmação explícita necessária.')
    day=date(p['observado']); d={'termo':p['termo'].strip(),'tabela':t,'coluna':col}
    for name in ('significado','fonte'):
        v=p.get(name)
        if not isinstance(v,str) or not v.strip() or len(v)>1000:raise ValueError('Preencha significado e fonte (até 1000 caracteres cada).')
        d[name]=v.strip()
    if type(p.get('ativo')) is not bool:raise ValueError('Estado inválido.')
    d['ativo']=p['ativo'];db.execute('BEGIN IMMEDIATE')
    prev=db.execute('SELECT rev,observado FROM glossario WHERE cliente=? AND ambiente=? AND termo_key=? AND tabela=? AND coluna=? ORDER BY rev DESC LIMIT 1',key).fetchone()
    if type(p.get('rev')) is not int or p['rev']!=(prev[0] if prev else 0):raise ValueError('Revisão desatualizada. Consulte o histórico.')
    if prev and day<prev[1]:raise ValueError('Fotografia anterior à revisão atual.')
    rev=p['rev']+1
    db.execute('INSERT INTO glossario VALUES (?,?,?,?,?,?,?,?,?)',(*key,rev,day,datetime.datetime.now(datetime.timezone.utc).isoformat(),json.dumps(d,ensure_ascii=False)))
    return {'rev':rev}
