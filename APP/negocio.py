"""Contratos declarados pelo analista, versionados por ambiente; sem inferência automática."""
import datetime,json,re

def date(s):
    if not isinstance(s,str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',s):raise ValueError('Data ISO obrigatória.')
    return datetime.date.fromisoformat(s).isoformat()

def identity(p):
    vals=tuple(p.get(k) for k in ('tabela','coluna','saida'))
    if not all(isinstance(v,str) and len(v)<=200 and re.fullmatch(r'[A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*)*' if i==0 else r'[A-Za-z_][\w$]*',v,re.ASCII) for i,v in enumerate(vals)):raise ValueError('Identificadores simples obrigatórios; tabela pode ter esquema.')
    return vals

def ensure(db):
    db.execute('CREATE TABLE IF NOT EXISTS negocio (cliente TEXT, ambiente TEXT, tabela TEXT, coluna TEXT, saida TEXT, rev INTEGER, observado TEXT, recebido TEXT, dados TEXT, PRIMARY KEY(cliente,ambiente,tabela,coluna,saida,rev))')

def operate(db,c,a,p):
    ensure(db)
    op=p['action']
    if op=='business_list':
        day=date(p['observado']);rows=db.execute('SELECT n.rev,n.observado,n.recebido,n.dados FROM negocio n WHERE cliente=? AND ambiente=? AND observado<=? AND rev=(SELECT MAX(x.rev) FROM negocio x WHERE x.cliente=n.cliente AND x.ambiente=n.ambiente AND x.tabela=n.tabela AND x.coluna=n.coluna AND x.saida=n.saida AND x.observado<=?) ORDER BY tabela,coluna,saida',(c,a,day,day))
        return {'rules':[dict(json.loads(d),rev=r,observado=o,recebido=t) for r,o,t,d in rows]}
    ids=identity(p); key=(c,a,*ids)
    if op=='business_history':
        return {'versions':[dict(json.loads(d),rev=r,observado=o,recebido=t) for r,o,t,d in db.execute('SELECT rev,observado,recebido,dados FROM negocio WHERE cliente=? AND ambiente=? AND tabela=? AND coluna=? AND saida=? ORDER BY rev DESC',key)]}
    if op!='business_save' or p.get('confirm') is not True:raise ValueError('Confirmação explícita necessária.')
    day=date(p['observado']);d=dict(zip(('tabela','coluna','saida'),ids))
    for k,limit in [('nulo',500),('nao_nulo',500),('significado',1000),('fonte',1000)]:
        v=p.get(k)
        if not isinstance(v,str) or len(v)>limit or (k in ('significado','fonte') and not v.strip()):raise ValueError('Preencha significado e fonte da confirmação; verifique os limites de texto.')
        d[k]=v
    if type(p.get('ativo')) is not bool:raise ValueError('Estado inválido.')
    d['ativo']=p['ativo'];db.execute('BEGIN IMMEDIATE')
    prev=db.execute('SELECT rev,observado FROM negocio WHERE cliente=? AND ambiente=? AND tabela=? AND coluna=? AND saida=? ORDER BY rev DESC LIMIT 1',key).fetchone()
    if type(p.get('rev')) is not int or p['rev']!=(prev[0] if prev else 0):raise ValueError('Revisão desatualizada; consulte o histórico antes de gravar.')
    if prev and day<prev[1]:raise ValueError('Data anterior à revisão atual; não substitua o contrato por uma fotografia antiga.')
    rev=p['rev']+1; received=datetime.datetime.now(datetime.timezone.utc).isoformat()
    db.execute('INSERT INTO negocio VALUES (?,?,?,?,?,?,?,?,?)',(*key,rev,day,received,json.dumps(d,ensure_ascii=False)))
    return {'rev':rev}
