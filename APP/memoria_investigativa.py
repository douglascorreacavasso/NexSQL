"""Armazém local de casos: isolamento lógico por cliente/ambiente e revisões imutáveis."""
import sqlite3, json, uuid, datetime, unicodedata
from contextlib import closing
import grafo_relacional, engenharia_reversa, estrategias, negocio, receitas_investigativas, glossario, tradutor_contextual, dicionario, correcoes_traducao

def chave(s):
    if not isinstance(s,str) or not s.strip() or len(s)>120: raise ValueError('Informe cliente e ambiente (até 120 caracteres).')
    return unicodedata.normalize('NFC',s.strip()).casefold()

def operate(path,p):
    path.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(path,timeout=15)) as db, db:
        return operate_db(db,p)

def operate_db(db,p):
    db.execute('PRAGMA synchronous=FULL')
    db.execute('CREATE TABLE IF NOT EXISTS casos (id TEXT, cliente TEXT, ambiente TEXT, rev INTEGER, recebido TEXT, observado TEXT, titulo TEXT, dados TEXT, PRIMARY KEY(id,rev))')
    db.execute('CREATE INDEX IF NOT EXISTS idx_escopo ON casos(cliente,ambiente,id,rev)')
    db.execute('CREATE TABLE IF NOT EXISTS metadados (cliente TEXT, ambiente TEXT, rev INTEGER, observado TEXT, recebido TEXT, dados TEXT, PRIMARY KEY(cliente,ambiente,rev))')
    negocio.ensure(db)
    glossario.ensure(db)
    dicionario.ensure(db)
    correcoes_traducao.ensure(db)
    receitas_investigativas.ensure(db)
    op=p.get('action','list')
    if op in ('sequence_case_start','sequence_case_view','sequence_case_accept'):
        from nexsql_sequence_case_adapter import operate_case
        req=p.get('request')
        if set(p)!={'action','request'} or not isinstance(req,dict) or req.get('action')!=op.removeprefix('sequence_'):raise ValueError('Invalid sequence action envelope')
        return operate_case(db,operate_db,req)
    if op=='scopes':
        return {'scopes':[{'cliente':a,'ambiente':b} for a,b in db.execute('SELECT cliente,ambiente FROM casos UNION SELECT cliente,ambiente FROM metadados UNION SELECT cliente,ambiente FROM negocio UNION SELECT cliente,ambiente FROM glossario UNION SELECT cliente,ambiente FROM dicionario UNION SELECT cliente,ambiente FROM correcoes_traducao ORDER BY cliente,ambiente')]}
    c,a=chave(p['cliente']),chave(p['ambiente'])
    if op=='explain_context':
        day=negocio.date(p['observado'])
        if not db.in_transaction:db.execute('BEGIN')
        return {'entries':glossario.current(db,c,a,day)+dicionario.explain_entries(db,c,a,day),'rules':negocio.operate(db,c,a,{'action':'business_list','observado':day})['rules'],'label':f'{c} / {a} / {day}'}
    if op=='translate_pt':
        if not db.in_transaction:db.execute('BEGIN')
        return correcoes_traducao.translate(db,c,a,p)
    if op.startswith('correction_'):return correcoes_traducao.operate(db,c,a,p)
    if op.startswith('dictionary_'):return dicionario.operate(db,c,a,p)
    if op.startswith('glossary_'):return glossario.operate(db,c,a,p)
    if op.startswith('business_'):return negocio.operate(db,c,a,p)
    if op.startswith('recipe_'):return receitas_investigativas.operate(db,c,a,p)
    if op=='strategies':
        result=estrategias.learn(db,c,a,p)
        result['receitas']=receitas_investigativas.matching(db,c,a,p)
        return result
    if op.startswith('metadata_'):return engenharia_reversa.operate(db,c,a,p)
    if op=='profile':
        relation=p.get('relation')
        if not isinstance(relation,dict):raise ValueError('Relação inválida.')
        graph=grafo_relacional.build([('sessao',0,'','',json.dumps({'plano':{'relacoes':[relation]}}))])
        if len(graph['edges'])!=1:raise ValueError('Relação ambígua ou não suportada.')
        return {'cardinality':grafo_relacional.cardinality_probe(graph['edges'][0])}
    if op=='graph':
        rows=db.execute('SELECT id,rev,observado,titulo,dados FROM casos k WHERE cliente=? AND ambiente=? AND rev=(SELECT MAX(rev) FROM casos WHERE id=k.id) ORDER BY observado DESC, recebido DESC',(c,a))
        graph=grafo_relacional.build(list(rows)+engenharia_reversa.graph_rows(engenharia_reversa.latest(db,c,a)))
        if p.get('edge'):
            e=next((e for e in graph['edges'] if e['id']==p['edge']),None)
            if not e:raise ValueError('Relação não encontrada neste contexto atual.')
            return {'tests':grafo_relacional.probes(e),'cardinality':grafo_relacional.cardinality_probe(e)}
        if p.get('from') and p.get('to'):return grafo_relacional.paths(graph,p['from'],p['to'])
        return graph
    if op=='catalog':
        rows=db.execute('SELECT id,rev,observado,titulo,dados FROM casos k WHERE cliente=? AND ambiente=? AND rev=(SELECT MAX(rev) FROM casos WHERE id=k.id) ORDER BY observado DESC, recebido DESC',(c,a))
        catalog={}; links={}
        for i,r,o,n,d in rows:
            data=json.loads(d); plan=data.get('plano',{}); fs=plan.get('fontes',[])
            for f in fs:
                name=f.get('tabela',''); alias=f.get('alias','')
                if not name or name=='(subconsulta)' or f.get('tipo') in ('cte','derivada','indeterminada'):continue
                key=name.casefold(); entry=catalog.setdefault(key,{'tabela':name,'ultima_observacao':o,'casos':[],'colunas':[]})
                if not any(x['id']==i for x in entry['casos']):entry['casos'].append({'id':i,'rev':r,'titulo':n,'observado':o})
                # Only references whose alias resolves to one physical source across the plan.
                if 'linhagem' not in plan and sum(1 for x in fs if x.get('alias','').casefold()==alias.casefold())==1:
                    for col in plan.get('origens',[]):
                        for ref in col.get('refs',[]):
                            if ref.casefold().startswith(alias.casefold()+'.') and ref.split('.')[-1]!='*' and ref.split('.')[-1] not in entry['colunas']:entry['colunas'].append(ref.split('.')[-1])
                lig=f.get('ligacao','')
                if lig:links.setdefault((key,lig),{'tabela':name,'expressao':lig,'observado':o,'caso':n,'estado':'referência observada em SQL, não FK comprovada'})
            for scope in plan.get('linhagem',{}).get('escopos',[]):
                for item in scope.get('saidas',[])+scope.get('refs',[]):
                    for origin in item.get('resultado',{}).get('origens',[]):
                        entry=catalog.get(origin.get('tabela','').casefold()); col=origin.get('coluna')
                        if entry is not None and isinstance(col,str) and col not in entry['colunas']:entry['colunas'].append(col)
        return {'tables':list(catalog.values()),'links':list(links.values())}
    if op=='list':
        rows=db.execute('SELECT id,rev,recebido,observado,titulo,dados FROM casos k WHERE cliente=? AND ambiente=? AND rev=(SELECT MAX(rev) FROM casos WHERE id=k.id) ORDER BY recebido DESC',(c,a))
        return {'cases':[{'id':i,'rev':r,'recebido':t,'observado':o,'titulo':n,'estado':json.loads(d).get('estado','aberto'),'sql':json.loads(d).get('sql',''),'resumo':json.loads(d).get('resumo',{}),'conclusao':json.loads(d).get('conclusao',''),'fontes':json.loads(d).get('plano',{}).get('fontes',[])} for i,r,t,o,n,d in rows]}
    i=p.get('id')
    if op=='history':
        return {'versions':[{'id':i,'rev':r,'recebido':t,'observado':o,'titulo':n,'data':json.loads(d)} for r,t,o,n,d in db.execute('SELECT rev,recebido,observado,titulo,dados FROM casos WHERE cliente=? AND ambiente=? AND id=? ORDER BY rev DESC',(c,a,i))]}
    if op=='delete':
        if p.get('confirm')!='EXCLUIR CASO':raise ValueError('Confirmação necessária.')
        n=db.execute('DELETE FROM casos WHERE cliente=? AND ambiente=? AND id=?',(c,a,i)).rowcount
        return {'deleted_versions':n}
    if op!='save':raise ValueError('Operação desconhecida.')
    d=p['data']; titulo=p['titulo'].strip(); o=p['observado']
    datetime.date.fromisoformat(o)
    if not titulo or len(titulo)>200 or not isinstance(d,dict):raise ValueError('Título ou dados inválidos.')
    raw=json.dumps(d,ensure_ascii=False,allow_nan=False)
    if len(raw.encode())>2_000_000:raise ValueError('Limite de 2 MB por revisão; guarde apenas resumos.')
    db.execute('BEGIN IMMEDIATE')
    if i:
        prev=db.execute('SELECT MAX(rev),cliente,ambiente FROM casos WHERE id=?',(i,)).fetchone()
        if prev[0] is None or prev[1:]!=(c,a):raise ValueError('Caso inexistente neste cliente/ambiente.')
        if prev[0]!=p.get('rev'):raise ValueError('Revisão desatualizada; reabra o caso antes de gravar.')
        last=db.execute('SELECT observado FROM casos WHERE id=? AND rev=?',(i,prev[0])).fetchone()[0]
        if o<last:raise ValueError('Fotografia anterior à última revisão. Registre-a como outro caso histórico para não confundir a base atual.')
        r=prev[0]+1
    else:i=str(uuid.uuid4());r=1
    t=datetime.datetime.now(datetime.timezone.utc).isoformat()
    db.execute('INSERT INTO casos VALUES (?,?,?,?,?,?,?,?)',(i,c,a,r,t,o,titulo,raw))
    return {'id':i,'rev':r,'recebido':t}
