"""V4: bounded, read-only SQLite diagnostics; no data values in reports."""
import sqlite3, time, re, random, collections

def q(s): return '"'+s.replace('"','""')+'"'
def metadata(db):
    # Only ordinary main tables; exclude views, virtual and shadow tables.
    names=[r[1] for r in db.execute('PRAGMA main.table_list') if r[0]=='main' and r[2]=='table' and not r[1].startswith('sqlite_')]
    if len(names)>200: raise ValueError('Limite de 200 tabelas')
    out={}
    for t in sorted(names):
        cols=[{'name':r[1],'type':r[2],'notnull':bool(r[3]),'default':r[4],'pk':r[5]} for r in db.execute('PRAGMA main.table_xinfo('+q(t)+')') if r[6]==0]
        fks=[{'id':r[0],'seq':r[1],'table':r[2],'from':r[3],'to':r[4],'on_update':r[5],'on_delete':r[6]} for r in db.execute('PRAGMA main.foreign_key_list('+q(t)+')')]
        indexes=[{'name':r[1],'unique':bool(r[2]),'partial':bool(r[4]),'columns':[c[2] for c in db.execute('PRAGMA main.index_info('+q(r[1])+')')]} for r in db.execute('PRAGMA main.index_list('+q(t)+')')]
        out[t]={'columns':cols,'foreign_keys':fks,'indexes':indexes}
    return out

def names(m,t):
    if t not in m: raise ValueError('Tabela inválida')
    return [c['name'] for c in m[t]['columns']]
def col(m,t,c):
    if c not in names(m,t): raise ValueError('Coluna inválida')
    return q(c)
def sensitive(c):
    return bool(re.search(r'cpf|cnpj|e.?mail|senha|password|token|telefone|phone|cart[aã]o|nome|name|endere[cç]o|address|nascimento|birth|secret',c,re.I))
def audit(db):
    m=metadata(db); report=[]; rel=[]; candidates=[]; deadline=time.monotonic()+5; complete=True
    # Data queries only against validated ordinary tables, no user SQL or values returned.
    db.set_progress_handler(lambda:int(time.monotonic()>deadline),1000)
    try:
        for t,info in list(m.items())[:40]:
            columns=info['columns'][:40]; total=db.execute('SELECT COUNT(*) FROM '+q(t)).fetchone()[0]
            items=[]
            for c in columns:
                n=q(c['name']); null,empty,distinct=db.execute(f"SELECT COUNT(*)-COUNT({n}), COALESCE(SUM(CASE WHEN typeof({n})='text' AND trim({n})='' THEN 1 ELSE 0 END),0), COUNT(DISTINCT {n}) FROM {q(t)}").fetchone()
                items.append({'column':c['name'],'nulls':null,'blank':empty,'distinct_nonnull':distinct,'repeated_nonnull':total-null-distinct,'sensitive_name':sensitive(c['name'])})
            report.append({'table':t,'rows':total,'columns':items,'partial_columns':len(info['columns'])>40})
            for fk_id in sorted({f['id'] for f in info['foreign_keys']}):
                fs=sorted([f for f in info['foreign_keys'] if f['id']==fk_id],key=lambda f:f['seq']); target=fs[0]['table']; tc=m.get(target,{}).get('columns',[]); pk=[c['name'] for c in sorted(tc,key=lambda c:c['pk']) if c['pk']]; pairs=[(f['from'],f['to'] or (pk[i] if i<len(pk) else None)) for i,f in enumerate(fs)]
                if target not in m or any(a not in names(m,t) or b not in names(m,target) for a,b in pairs):
                    rel.append({'table':t,'target':target,'columns':pairs,'orphans':None,'status':'referência não resolvida'});continue
                pred=' AND '.join('a.'+q(a)+' IS NOT NULL' for a,b in pairs); eq=' AND '.join('b.'+q(b)+'=a.'+q(a) for a,b in pairs)
                n=db.execute(f'SELECT COUNT(*) FROM {q(t)} a WHERE {pred} AND NOT EXISTS(SELECT 1 FROM {q(target)} b WHERE {eq})').fetchone()[0]
                rel.append({'table':t,'target':target,'columns':pairs,'orphans':n,'status':'declarada'})
            for c in columns:
                for target in m:
                    if target==t:continue
                    pk=[x['name'] for x in m[target]['columns'] if x['pk']]
                    # Name convention only; never infer a constraint from coincidence.
                    if len(pk)==1 and c['name'].lower() in {target.lower().rstrip('s')+'_id',target.lower()+'_id',pk[0].lower() if pk[0].lower()!='id' else '\x00'} and not any(f['from']==c['name'] for f in info['foreign_keys']):
                        if len(candidates)<100:candidates.append({'table':t,'column':c['name'],'target':target,'target_column':pk[0],'confidence':'hipótese por nome; revisar dados e domínio'})
    except sqlite3.OperationalError as e:
        if 'interrupted' not in str(e).lower():raise
        complete=False
    finally:db.set_progress_handler(None,0)
    return {'tables':report,'declared_relations':rel,'inferred_candidates':candidates,'complete':complete and len(m)<=40 and all(len(v['columns'])<=40 for v in m.values()),'scope':'até 40 tabelas × 40 colunas; 5 s de consulta; sem valores de linhas','warning':'Repetição não implica erro. Dados sensíveis são apenas indícios pelo nome.'}

def diff(a,b):
    x,y=metadata(a),metadata(b); changed=[]
    for t in sorted(x.keys() & y.keys()):
        if x[t]!=y[t]:changed.append({'table':t,'before':x[t],'after':y[t]})
    def objects(db):
        return {(r[0],r[1]):r[2] for r in db.execute("SELECT type,name,sql FROM main.sqlite_schema WHERE type IN ('view','trigger','table','index') AND name NOT LIKE 'sqlite_%'")}
    oa,ob=objects(a),objects(b)
    object_changes=[{'type':k[0],'name':k[1],'before':oa.get(k),'after':ob.get(k)} for k in sorted(oa.keys()|ob.keys()) if oa.get(k)!=ob.get(k)]
    return {'only_test':sorted(x.keys()-y.keys()),'only_file':sorted(y.keys()-x.keys()),'changed':changed,'object_changes':object_changes,'equal':x==y and oa==ob,'scope':'colunas, PK, FK, índices e definições SQL de tabelas, views e gatilhos; sem comparar dados; diferenças de formatação também contam'}

def builder(db,p):
    m=metadata(db);t=p['table'];columns=p.get('columns',[])
    if not isinstance(columns,list) or not 1<=len(columns)<=30:raise ValueError('Selecione 1 a 30 colunas')
    fields=['a.'+col(m,t,c) for c in columns]; join=p.get('join_table'); sql='SELECT '+', '.join(fields); source=' FROM '+q(t)+' a';args=[]
    if join:
        jc=col(m,join,p['join_right']); ac=col(m,t,p['join_left']); extra=p.get('join_columns',[])
        if not isinstance(extra,list) or len(extra)>20:raise ValueError('Colunas da junção inválidas')
        sql+= ''.join(', b.'+col(m,join,c)+' AS '+q('joined_'+c) for c in extra); kind=p.get('join_kind','LEFT')
        if kind not in ('LEFT','INNER'):raise ValueError('Junção inválida')
        source+=f' {kind} JOIN {q(join)} b ON a.{ac}=b.{jc}'
    sql+=source
    if p.get('filter_column'):
        c='a.'+col(m,t,p['filter_column']);op=p.get('operator','=');v=p.get('value')
        if op in ('IS NULL','IS NOT NULL'):sql+=f' WHERE {c} {op}'
        elif op in ('=','!=','>','>=','<','<=') and isinstance(v,(str,int,float,bool)):
            sql+=f' WHERE {c} {op} ?';args.append(v)
        else:raise ValueError('Filtro inválido')
    if p.get('sort'):
        direction=p.get('direction','ASC');
        if direction not in ('ASC','DESC'):raise ValueError('Ordenação inválida')
        sql+=' ORDER BY a.'+col(m,t,p['sort'])+' '+direction
    n=int(p.get('limit',100));
    if not 1<=n<=1000:raise ValueError('Limite inválido')
    sql+=' LIMIT ?';args.append(n)
    return {'sql':sql,'params':args,'dialect':'SQLite','notice':'Revise a junção; não cria relações no banco.'}

def index_advice(db,p,query):
    m=metadata(db);t=p['table'];c=p['column'];field=col(m,t,c); sql=f'SELECT * FROM {q(t)} WHERE {field} = ?';v=p.get('value','');plan=query(sql,[v],plan=True,db=db)
    info=m[t];covered=any(x['columns'] and x['columns'][0]==c and not x['partial'] for x in info['indexes']) or any(x['name']==c and x['pk']==1 for x in info['columns']);scan=any('SCAN' in str(r[-1]).upper() for r in plan['rows']); name='idx_sqlp_'+__import__('hashlib').sha256((t+'\0'+c).encode()).hexdigest()[:12]
    return {'plan':plan,'existing_leading_index_or_pk':covered,'suggestion':f'CREATE INDEX {q(name)} ON {q(t)} ({field});' if scan and not covered else None,'rollback':f'DROP INDEX {q(name)};' if scan and not covered else None,'warning':'Proposta apenas. Valide seletividade, escrita, espaço e plano numa cópia; não executada.'}

def synthetic(n,seed):
    if not 1<=n<=1000:raise ValueError('1–1000 linhas')
    rng=random.Random(seed);return {'columns':['id','cliente_ficticio','valor_centavos','status'],'rows':[[i,'Teste '+str(i),rng.randint(0,100000),rng.choice(['pago','pendente','cancelado'])] for i in range(1,n+1)],'seed':seed,'notice':'Dados artificiais sem origem em registros reais.'}

def correction(db,p,query):
    a=query(p['before'],p.get('params',[]),db=db,raw=True,masked=False)
    b=query(p['after'],p.get('params',[]),db=db,raw=True,masked=False)
    def bag(r):return collections.Counter(tuple((type(v).__name__,v) for v in row) for row in r['rows'])
    equal=None if a['truncated'] or b['truncated'] else a['columns']==b['columns'] and bag(a)==bag(b)
    return {'equivalent':equal,'before_count':len(a['rows']),'after_count':len(b['rows']),'warning':'Comparação de multiconjuntos nesta cópia; não prova equivalência universal nem ordem.'}

def anonymize(db,p,query):
    m=metadata(db);t=p['table'];names(m,t)
    # Export only explicitly selected non-sensitive columns; sensitive fields replaced, never hashed.
    cs=names(m,t); r=query('SELECT '+','.join(map(q,cs))+' FROM '+q(t)+' LIMIT 1001',[],db=db,raw=True,masked=False)
    keep=p.get('keep',[])
    if not isinstance(keep,list) or any(c not in cs or sensitive(c) for c in keep):raise ValueError('Colunas de retenção inválidas')
    rows=[[v if c in keep and isinstance(v,(str,int,float,type(None))) else None if v is None else '[removido]' for c,v in zip(cs,row)] for row in r['rows']]
    return {'columns':cs,'rows':rows,'truncated':r['truncated'],'warning':'Supressão conservadora; campos mantidos podem reidentificar. Não é garantia de anonimato.'}

def migration(db,p):
    m=metadata(db);t=p['table'];names(m,t);c=p['column'];typ=p.get('type','TEXT').upper()
    if not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]{0,63}',c) or c.casefold() in {x.casefold() for x in names(m,t)} or typ not in ('TEXT','INTEGER','REAL','BLOB','NUMERIC'):raise ValueError('Coluna nova ou tipo inválido')
    return {'forward':f'ALTER TABLE {q(t)} ADD COLUMN {q(c)} {typ};','rollback':f'ALTER TABLE {q(t)} DROP COLUMN {q(c)};','warning':'SQLite 3.35+; somente adição de coluna. Reversão perde dados novos; teste em cópia e faça backup. Não executado.'}

def convert(db,p,query):
    m=metadata(db);t=p['table'];cs=names(m,t);dialect=p.get('dialect','sqlite')
    if dialect not in ('sqlite','mysql','sqlserver','json'):raise ValueError('Dialeto inválido')
    def qi(n):return '`'+n.replace('`','``')+'`' if dialect=='mysql' else '['+n.replace(']',']]')+']' if dialect=='sqlserver' else q(n)
    if dialect=='json':return query('SELECT '+','.join(map(q,cs))+' FROM '+q(t),[],db=db)
    mapping={'sqlite':['INTEGER','REAL','TEXT','BLOB'],'mysql':['BIGINT','DOUBLE','LONGTEXT','LONGBLOB'],'sqlserver':['BIGINT','FLOAT','NVARCHAR(MAX)','VARBINARY(MAX)']}[dialect]
    def typ(c):
        u=c['type'].upper();return mapping[0 if 'INT' in u else 1 if any(x in u for x in ('REAL','FLOAT','DOUBLE')) else 3 if 'BLOB' in u or not u else 2]
    return {'ddl':'CREATE TABLE '+qi(t)+' (\n'+',\n'.join(qi(c['name'])+' '+typ(c) for c in m[t]['columns'])+'\n);','warning':'Conversão aproximada só das colunas; não preserva restrições, precisão decimal, defaults, índices ou dados. Revisão obrigatória.'}


def verify_migration(db,p):
    """Exercise generated DDL on a private copy, never on the source."""
    proposal=migration(db,p)
    if db.execute('PRAGMA page_count').fetchone()[0]*db.execute('PRAGMA page_size').fetchone()[0]>32*1024*1024:raise ValueError('Cópia acima de 32 MiB')
    copy=sqlite3.connect(':memory:')
    try:
        if db.in_transaction:raise ValueError('Finalize a transação antes de simular')
        db.backup(copy);copy.execute('PRAGMA trusted_schema=OFF')
        before=metadata(copy);copy.execute(proposal['forward']);added=p['column'] in names(metadata(copy),p['table'])
        copy.execute(proposal['rollback']);restored=metadata(copy)==before
        integrity=copy.execute('PRAGMA quick_check').fetchall()==[('ok',)]
        return {**proposal,'added':added,'schema_restored':restored,'integrity_ok':integrity,'verified':added and restored and integrity,'scope':'cópia descartável; verifica metadados e quick_check, não equivalência universal dos dados'}
    finally:copy.close()

def relation_evidence(db,p):
    m=metadata(db);t=p['table'];target=p['target'];a=col(m,t,p['column']);b=col(m,target,p['target_column']);deadline=time.monotonic()+3
    db.set_progress_handler(lambda:int(time.monotonic()>deadline),1000)
    try:
        total,matched=db.execute(f'SELECT COUNT(*), COALESCE(SUM(EXISTS(SELECT 1 FROM {q(target)} b WHERE b.{b}=a.{a})),0) FROM {q(t)} a WHERE a.{a} IS NOT NULL').fetchone()
        n,distinct=db.execute(f'SELECT COUNT({b}),COUNT(DISTINCT {b}) FROM {q(target)}').fetchone()
        return {'non_null':total,'matched':matched,'unmatched':total-matched,'coverage':matched/total if total else None,'target_unique_nonnull':n==distinct,'warning':'Evidência de conteúdo, não prova de relação; nenhuma restrição criada.'}
    finally:db.set_progress_handler(None,0)
