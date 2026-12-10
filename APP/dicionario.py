"""Vocabulário aprovado e versionado, sem substituição de literais ou SQL livre."""
import datetime,json,re,unicodedata
import glossario,negocio

VERBS=('listar','liste','mostrar','mostre','trazer','traga','contar','conte','quantos','quantas','somar','soma de','media de','maior valor de','menor valor de')
ACTIONS=('listar','contar','somar','media de','maior valor de','menor valor de')
def norm(s):
    return ' '.join(''.join(c for c in unicodedata.normalize('NFD',s.casefold()) if not unicodedata.combining(c)).split())

def ensure(db):
    db.execute('CREATE TABLE IF NOT EXISTS dicionario (cliente TEXT, ambiente TEXT, tipo TEXT, chave TEXT, rev INTEGER, observado TEXT, recebido TEXT, dados TEXT, PRIMARY KEY(cliente,ambiente,tipo,chave,rev))')

def key(p):
    kind=p.get('tipo'); term=p.get('variante')
    if kind not in ('coluna','acao') or not isinstance(term,str) or len(term)>120:raise ValueError('Tipo ou variante inválida.')
    k=norm(term)
    if not re.fullmatch(r'[a-z0-9]+(?: [a-z0-9]+)*',k) or not re.search('[a-z]',k):raise ValueError('Variante deve conter palavras ou abreviações, sem pontuação.')
    if any(x in k.split() for x in ('e','onde','por','juncao','classificacao','distintos','tambem')) or 'de tabela' in k:raise ValueError('Variante conflita com a gramática do tradutor.')
    if kind=='acao' and any(k==v or k.startswith(v+' ') or v.startswith(k+' ') for v in VERBS):raise ValueError('Variante de ação conflita com comando existente.')
    return kind,k

def versions(rows):return [dict(json.loads(d),rev=r,observado=o,recebido=t) for r,o,t,d in rows]
def current(db,c,a,day):
    return versions(db.execute('SELECT n.rev,n.observado,n.recebido,n.dados FROM dicionario n WHERE cliente=? AND ambiente=? AND observado<=? AND rev=(SELECT MAX(x.rev) FROM dicionario x WHERE x.cliente=n.cliente AND x.ambiente=n.ambiente AND x.tipo=n.tipo AND x.chave=n.chave AND x.observado<=?) ORDER BY tipo,chave',(c,a,day,day)))

def anchor(entries,e):
    return next((g for g in entries if glossario.term_key(g['termo'])==e.get('termo_key') and g['tabela']==e.get('tabela') and g['coluna']==e.get('coluna') and g['rev']==e.get('glossario_rev') and g['ativo']),None)

def resolved(db,c,a,day):
    entries=glossario.current(db,c,a,day); rows=current(db,c,a,day)
    return [dict(e,estado='inativo' if not e['ativo'] else 'revisar' if e['tipo']=='coluna' and not anchor(entries,e) else 'ativo') for e in rows]

def explain_entries(db,c,a,day):
    entries=glossario.current(db,c,a,day); result=[]
    for e in current(db,c,a,day):
        if e['ativo'] and e['tipo']=='coluna':
            g=anchor(entries,e)
            if g:result.append(dict(g,termo=e['variante'],significado=g['significado']+' (variante aprovada de '+g['termo']+'; dicionário v'+str(e['rev'])+')'))
    return result

def operate(db,c,a,p):
    op=p['action'];day=negocio.date(p['observado'])
    if op=='dictionary_list':return {'entries':resolved(db,c,a,day),'glossary':[g for g in glossario.current(db,c,a,day) if g['ativo']],'actions':list(ACTIONS)}
    kind,k=key(p); pk=(c,a,kind,k)
    if op=='dictionary_history':return {'versions':versions(db.execute('SELECT rev,observado,recebido,dados FROM dicionario WHERE cliente=? AND ambiente=? AND tipo=? AND chave=? ORDER BY rev DESC',pk))}
    if op!='dictionary_save' or p.get('confirm') is not True or type(p.get('ativo')) is not bool:raise ValueError('Confirmação e estado explícitos necessários.')
    source=p.get('fonte')
    if not isinstance(source,str) or not source.strip() or len(source)>1000:raise ValueError('Informe a fonte da aprovação (até 1000 caracteres).')
    db.execute('BEGIN IMMEDIATE')
    prev=db.execute('SELECT rev,observado,dados FROM dicionario WHERE cliente=? AND ambiente=? AND tipo=? AND chave=? ORDER BY rev DESC LIMIT 1',pk).fetchone()
    if type(p.get('rev')) is not int or p['rev']!=(prev[0] if prev else 0):raise ValueError('Revisão desatualizada. Atualize o dicionário.')
    if prev and day<prev[1]:raise ValueError('Fotografia anterior à revisão atual.')
    e={'tipo':kind,'variante':p['variante'].strip(),'chave':k,'ativo':p['ativo'],'fonte':source.strip()}
    if not e['ativo']:
        if not prev:raise ValueError('Não existe variante para desativar.')
        old=json.loads(prev[2]);e=dict(old,ativo=False,fonte=source.strip())
    elif kind=='acao':
        if p.get('destino') not in ACTIONS:raise ValueError('Ação de destino não suportada.')
        e['destino']=p['destino']
        for other in current(db,c,a,day):
            if other['tipo']=='acao' and other['ativo'] and other['chave']!=k and (k.startswith(other['chave']+' ') or other['chave'].startswith(k+' ')):raise ValueError('Prefixo de ação ambíguo com outra variante.')
    else:
        term,t,col=glossario.identity({'termo':p.get('termo'),'tabela':p.get('tabela'),'coluna':p.get('coluna')})
        if k==norm(p['termo']):raise ValueError('Variante já equivale ao termo original.')
        e.update(termo=p['termo'],termo_key=term,tabela=t,coluna=col,glossario_rev=p.get('glossario_rev'))
        if type(e['glossario_rev']) is not int or not anchor(glossario.current(db,c,a,day),e):raise ValueError('Selecione uma revisão ativa do glossário nesta fotografia.')
    rev=p['rev']+1
    db.execute('INSERT INTO dicionario VALUES (?,?,?,?,?,?,?,?)',(*pk,rev,day,datetime.datetime.now(datetime.timezone.utc).isoformat(),json.dumps(e,ensure_ascii=False)))
    return {'rev':rev}
