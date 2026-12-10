"""Importação explícita de catálogo: metadados, não dados de negócio."""
import csv,io,json,datetime,collections,re
import grafo_relacional as g
COLS='SCHEMA_NAME TABLE_NAME COLUMN_NAME ORDINAL DATA_TYPE IS_NULLABLE'.split()
KEYS='SCHEMA_NAME TABLE_NAME CONSTRAINT_NAME KIND ORDINAL COLUMN_NAME REF_SCHEMA REF_TABLE REF_COLUMN'.split()
QUERIES={
 'sqlserver':[
'''SELECT s.name AS SCHEMA_NAME, t.name AS TABLE_NAME, c.name AS COLUMN_NAME, c.column_id AS ORDINAL, ty.name AS DATA_TYPE, CASE c.is_nullable WHEN 1 THEN 'YES' ELSE 'NO' END AS IS_NULLABLE
FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id JOIN sys.columns c ON c.object_id=t.object_id JOIN sys.types ty ON ty.user_type_id=c.user_type_id
ORDER BY s.name,t.name,c.column_id''',
'''SELECT s.name AS SCHEMA_NAME,t.name AS TABLE_NAME,k.name AS CONSTRAINT_NAME,CASE k.type WHEN 'PK' THEN 'PK' ELSE 'UK' END AS KIND,ic.key_ordinal AS ORDINAL,c.name AS COLUMN_NAME,NULL AS REF_SCHEMA,NULL AS REF_TABLE,NULL AS REF_COLUMN
FROM sys.key_constraints k JOIN sys.tables t ON t.object_id=k.parent_object_id JOIN sys.schemas s ON s.schema_id=t.schema_id JOIN sys.index_columns ic ON ic.object_id=t.object_id AND ic.index_id=k.unique_index_id AND ic.key_ordinal>0 JOIN sys.columns c ON c.object_id=t.object_id AND c.column_id=ic.column_id
UNION ALL
SELECT s.name,t.name,f.name,'FK',fc.constraint_column_id,c.name,rs.name,rt.name,rc.name
FROM sys.foreign_keys f JOIN sys.foreign_key_columns fc ON fc.constraint_object_id=f.object_id JOIN sys.tables t ON t.object_id=f.parent_object_id JOIN sys.schemas s ON s.schema_id=t.schema_id JOIN sys.columns c ON c.object_id=t.object_id AND c.column_id=fc.parent_column_id JOIN sys.tables rt ON rt.object_id=f.referenced_object_id JOIN sys.schemas rs ON rs.schema_id=rt.schema_id JOIN sys.columns rc ON rc.object_id=rt.object_id AND rc.column_id=fc.referenced_column_id'''],
 'mysql':[
'''SELECT TABLE_SCHEMA AS SCHEMA_NAME,TABLE_NAME,COLUMN_NAME,ORDINAL_POSITION AS ORDINAL,DATA_TYPE,IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN (SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE') ORDER BY TABLE_NAME,ORDINAL_POSITION''',
'''SELECT k.TABLE_SCHEMA AS SCHEMA_NAME,k.TABLE_NAME,k.CONSTRAINT_NAME,CASE t.CONSTRAINT_TYPE WHEN 'PRIMARY KEY' THEN 'PK' WHEN 'UNIQUE' THEN 'UK' ELSE 'FK' END AS KIND,k.ORDINAL_POSITION AS ORDINAL,k.COLUMN_NAME,k.REFERENCED_TABLE_SCHEMA AS REF_SCHEMA,k.REFERENCED_TABLE_NAME AS REF_TABLE,k.REFERENCED_COLUMN_NAME AS REF_COLUMN FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE k JOIN INFORMATION_SCHEMA.TABLE_CONSTRAINTS t ON t.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA AND t.TABLE_SCHEMA=k.TABLE_SCHEMA AND t.TABLE_NAME=k.TABLE_NAME AND t.CONSTRAINT_NAME=k.CONSTRAINT_NAME WHERE k.TABLE_SCHEMA=DATABASE() AND t.CONSTRAINT_TYPE IN ('PRIMARY KEY','UNIQUE','FOREIGN KEY') ORDER BY k.TABLE_NAME,k.CONSTRAINT_NAME,k.ORDINAL_POSITION''']}

def read(text, fields):
    if not isinstance(text,str) or len(text.encode())>1_000_000: raise ValueError('Cada exportação deve ter até 1 MB.')
    rows=csv.reader(io.StringIO(text.lstrip('\ufeff')),delimiter='\t',strict=True)
    head=next(rows,[]); head=[x.strip().upper() for x in head]
    if len(head)!=len(fields) or set(head)!=set(fields):raise ValueError('Cabeçalho esperado: '+', '.join(fields))
    out=[]
    for line in rows:
        if not line:continue
        if len(line)!=len(head):raise ValueError('Linha com quantidade de campos incorreta.')
        out.append(dict(zip(head,line)))
        if len(out)>15000:raise ValueError('Limite de 15.000 linhas por exportação.')
    return out

def name(x):
    if not x.strip() or len(x)>128 or any(ord(c)<32 for c in x):raise ValueError('Identificador inválido.')
    return x

def ordinal(x):
    if not re.fullmatch('[0-9]{1,6}',x) or int(x)<1:raise ValueError('Ordinal inválido.')
    return int(x)

def parse(dialect,columns,keys):
    if dialect not in QUERIES:raise ValueError('Escolha SQL Server ou MySQL.')
    tables={};groups={}; warnings=[]
    for r in read(columns,COLS):
        t=(name(r['SCHEMA_NAME']),name(r['TABLE_NAME'])); c=name(r['COLUMN_NAME']); pos=ordinal(r['ORDINAL']); typ=name(r['DATA_TYPE']); null=r['IS_NULLABLE'].upper()
        if null not in ('YES','NO'):raise ValueError('IS_NULLABLE deve ser YES ou NO.')
        cols=tables.setdefault(t,{})
        if c in cols:raise ValueError('Coluna duplicada no catálogo.')
        cols[c]={'name':c,'ordinal':pos,'type':typ,'nullable':null=='YES'}
    if not tables:raise ValueError('Informe ao menos uma coluna de catálogo.')
    for t,cs in tables.items():
        if len({c['ordinal'] for c in cs.values()})!=len(cs):raise ValueError('Ordinais de colunas duplicados.')
    for r in read(keys,KEYS):
        t=(name(r['SCHEMA_NAME']),name(r['TABLE_NAME'])); k=name(r['CONSTRAINT_NAME']); kind=r['KIND'].upper(); col=name(r['COLUMN_NAME']); pos=ordinal(r['ORDINAL'])
        if kind not in ('PK','UK','FK') or col not in tables.get(t,{}):raise ValueError('Restrição inválida ou coluna ausente do catálogo.')
        ref=tuple(name(r[x]) for x in ('REF_SCHEMA','REF_TABLE','REF_COLUMN')) if kind=='FK' else None
        if kind!='FK' and any(r[x].upper() not in ('','NULL') for x in ('REF_SCHEMA','REF_TABLE','REF_COLUMN')):raise ValueError('PK/UK não deve ter referência externa.')
        group=groups.setdefault((t,k,kind),[]);group.append((pos,col,ref))
    constraints=[]
    for (t,k,kind),rows in sorted(groups.items()):
        rows.sort(); positions=[x[0] for x in rows]; cols=[x[1] for x in rows]
        if positions!=list(range(1,len(rows)+1)) or len(set(cols))!=len(cols):raise ValueError('Restrição incompleta, ordinal duplicado ou coluna repetida: '+k)
        refs=[x[2] for x in rows] if kind=='FK' else []
        target=None; complete=True
        if refs:
            target=refs[0][:2]
            if any(x[:2]!=target for x in refs) or len({x[2] for x in refs})!=len(refs):raise ValueError('Destino FK inconsistente: '+k)
            complete=all(x[2] in tables.get(target,{}) for x in refs)
            if not complete:warnings.append('Destino ausente ou parcial: '+k)
        constraints.append({'table':list(t),'name':k,'kind':kind,'columns':cols,'target':list(target) if target else None,'target_columns':[x[2] for x in refs],'complete':complete})
    out={'dialect':dialect,'tables':[{'schema':t[0],'name':t[1],'columns':sorted(cs.values(),key=lambda x:x['ordinal'])} for t,cs in sorted(tables.items())],'constraints':constraints,'warnings':warnings}
    out['candidates']=candidates(out)
    for item in out['candidates']:item['probe']=probe(dialect,item)
    out['primary_candidates']=primary_candidates(out)
    return out

def primary_candidates(snapshot):
    declared={tuple(k['table']) for k in snapshot['constraints'] if k['kind']=='PK'}
    out=[]
    dialect=snapshot['dialect']
    def q(x):return '['+x.replace(']',']]')+']' if dialect=='sqlserver' else '`'+x.replace('`','``')+'`'
    for t in snapshot['tables']:
        key=(t['schema'],t['name'])
        if key in declared:continue
        for c in t['columns']:
            n=c['name'].lower(); tn=t['name'].lower()
            if n not in ('id','codigo','code',tn+'_id','id_'+tn):continue
            table='.'.join(map(q,key)); col=q(c['name'])
            sql=f'SELECT COUNT(*) AS TOTAL, COUNT({col}) AS NAO_NULAS, COUNT(DISTINCT {col}) AS DISTINTAS FROM {table}'
            out.append({'table':list(key),'column':c['name'],'nullable':c['nullable'],'probe':sql})
            if len(out)>=500:return out
    return out

def candidates(snapshot):
    # Naming + exact base type only. Never promotes inferred links into graph.
    index=collections.defaultdict(list); lookup={(t['schema'],t['name']):{c['name']:c for c in t['columns']} for t in snapshot['tables']}; covered={(tuple(k['table']),tuple(k['columns'])) for k in snapshot['constraints'] if k['kind']=='FK'}
    for k in snapshot['constraints']:
        if k['kind'] not in ('PK','UK') or len(k['columns'])!=1:continue
        t=tuple(k['table']); c=k['columns'][0]; typ=lookup[t][c]['type'].lower(); names={t[1].lower()+'_id','id_'+t[1].lower()}
        if c.lower() not in ('id','key','codigo','code'):names.add(c.lower())
        for n in names:index[(n,typ)].append((t,c))
    out=[]
    for t,cols in sorted(lookup.items()):
        for c,meta in cols.items():
            if (t,(c,)) in covered:continue
            matches=sorted(set((dest,col) for dest,col in index.get((c.lower(),meta['type'].lower()),[]) if dest!=t))
            if len(matches)==1:
                dest,col=matches[0];out.append({'table':list(t),'column':c,'target':list(dest),'target_column':col,'state':'hipótese por nome e tipo; não FK'})
                if len(out)>=500:return out
    return out

def probe(dialect,item):
    def q(x):return '['+x.replace(']',']]')+']' if dialect=='sqlserver' else '`'+x.replace('`','``')+'`'
    a='.'.join(map(q,item['table'])); b='.'.join(map(q,item['target'])); c=q(item['column']); d=q(item['target_column'])
    return f'SELECT COUNT(*) AS SEM_PAR FROM {a} A WHERE A.{c} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM {b} B WHERE B.{d}=A.{c})'

def latest(db,c,a):
    row=db.execute('SELECT rev,observado,dados FROM metadados WHERE cliente=? AND ambiente=? ORDER BY rev DESC LIMIT 1',(c,a)).fetchone()
    return {'rev':row[0],'observado':row[1],'snapshot':json.loads(row[2])} if row else None

def operate(db,c,a,p):
    op=p['action']; dialect=p.get('dialect')
    if op=='metadata_queries':
        if dialect not in QUERIES:raise ValueError('Dialeto inválido.')
        return {'queries':QUERIES[dialect]}
    if op=='metadata_latest':return {'current':latest(db,c,a),'history':[{'rev':r,'observado':o,'recebido':t} for r,o,t in db.execute('SELECT rev,observado,recebido FROM metadados WHERE cliente=? AND ambiente=? ORDER BY rev DESC',(c,a))]}
    if op=='metadata_history':
        row=db.execute('SELECT observado,dados FROM metadados WHERE cliente=? AND ambiente=? AND rev=?',(c,a,p.get('rev'))).fetchone()
        if not row:raise ValueError('Revisão inexistente.')
        return {'rev':p['rev'],'observado':row[0],'snapshot':json.loads(row[1])}
    if op=='metadata_preview':return {'snapshot':parse(dialect,p['columns'],p['keys'])}
    if op!='metadata_save':raise ValueError('Operação desconhecida.')
    if p.get('consent') is not True:raise ValueError('Confirme a gravação local dos metadados.')
    data=parse(dialect,p['columns'],p['keys']); o=p['observado'];datetime.date.fromisoformat(o)
    db.execute('BEGIN IMMEDIATE'); old=latest(db,c,a); rev=old['rev'] if old else 0
    if p.get('rev')!=rev:raise ValueError('Revisão desatualizada; recarregue o catálogo.')
    if old and (o<old['observado'] or dialect!=old['snapshot']['dialect']):raise ValueError('Fotografia anterior ou dialeto diferente; use outro contexto para outro banco.')
    db.execute('INSERT INTO metadados VALUES (?,?,?,?,?,?)',(c,a,rev+1,o,datetime.datetime.now(datetime.timezone.utc).isoformat(),json.dumps(data,ensure_ascii=False)))
    return {'rev':rev+1,'observado':o,'snapshot':data}

def graph_rows(current):
    if not current:return []
    rel=[]
    for k in current['snapshot']['constraints']:
        if k['kind']!='FK' or not k['complete']:continue
        a='.'.join(k['table']);b='.'.join(k['target'])
        if a==b or not all(g.ident(x) for x in k['table']+k['target']+k['columns']+k['target_columns']):continue
        rel.append({'esquerda':a,'direita':b,'pares':[list(x) for x in zip(k['columns'],k['target_columns'])],'juncao':'FK declarada (catálogo importado; integridade não testada)','metadata':True,'constraint':k['name']})
    return [('catalogo',current['rev'],current['observado'],'Catálogo importado',json.dumps({'plano':{'relacoes':rel}}))]
