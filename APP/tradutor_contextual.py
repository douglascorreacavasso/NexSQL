"""Read-only controlled Portuguese → SQL; exact schema references, no silent omission."""
import re, json, unicodedata, decimal, datetime
import dicionario, glossario, negocio, engenharia_reversa, grafo_relacional as graph

def norm(s):
    return ' '.join(''.join(c for c in unicodedata.normalize('NFD',s.casefold()) if not unicodedata.combining(c)).split())

def context(db,c,a,day,dialect):
    # Select only revisions visible at the requested date. Imported catalog takes precedence.
    row=db.execute('SELECT rev,observado,dados FROM metadados WHERE cliente=? AND ambiente=? AND observado<=? ORDER BY rev DESC LIMIT 1',(c,a,day)).fetchone()
    meta={'rev':row[0],'observado':row[1],'snapshot':json.loads(row[2])} if row else None
    rows=list(db.execute('SELECT id,rev,observado,titulo,dados FROM casos k WHERE cliente=? AND ambiente=? AND observado<=? AND rev=(SELECT MAX(rev) FROM casos x WHERE x.id=k.id AND x.observado<=?)',(c,a,day,day)))
    tables={}; warnings=[]
    if meta:
        snap=meta['snapshot']
        if dialect!=snap['dialect']:raise ValueError('Dialeto não corresponde ao catálogo desta fotografia.')
        for t in snap['tables']:
            if all(graph.ident(x) for x in [t['schema'],t['name']]):tables[t['schema']+'.'+t['name']]={x['name']:x['type'] for x in t['columns'] if graph.ident(x['name'])}
        g=graph.build(engenharia_reversa.graph_rows(meta)); provenance=f'Catálogo importado v{meta["rev"]} ({meta["observado"]})'
    else:
        for _,_,_,_,raw in rows:
            plan=json.loads(raw).get('plano',{})
            for scope in plan.get('linhagem',{}).get('escopos',[]):
                for item in scope.get('saidas',[])+scope.get('refs',[]):
                    for origin in item.get('resultado',{}).get('origens',[]):
                        t,k=origin.get('tabela'),origin.get('coluna')
                        if graph.table(t) and graph.ident(k):tables.setdefault(t,{})[k]=None
            for rel in plan.get('relacoes',[]):
                x,y=rel.get('esquerda'),rel.get('direita')
                if not graph.table(x) or not graph.table(y):continue
                for pair in rel.get('pares',[]):
                    if len(pair)==2 and all(map(graph.ident,pair)):
                        tables.setdefault(x,{})[pair[0]]=None;tables.setdefault(y,{})[pair[1]]=None
        g=graph.build(rows);provenance='Referências observadas em SQL gravados, não catálogo comprovado'
        warnings.append('Sem catálogo físico importado: tipos, vigências e existência atual não comprovados.')
    def resolve(t,col=None):
        opts=[x for x in tables if x==t] or [x for x in tables if x.split('.')[-1]==t and '.' not in t]
        return [(x,col) for x in opts if col is None or col in tables[x]]
    words={}; tablewords={}
    def add(d,key,value):d.setdefault(norm(key),set()).add(value)
    for t,cols in tables.items():
        for n in {t,t.split('.')[-1]}:add(tablewords,n,t)
        for k in cols:
            for n in {k,t+'.'+k,t.split('.')[-1]+'.'+k}:add(words,n,(t,k))
    for e in glossario.current(db,c,a,day):
        if e['ativo']:
            # Keep unresolved mappings as blockers instead of silently selecting a different meaning.
            matches=resolve(e['tabela'],e['coluna'])
            for ref in matches or [(e['tabela'],e['coluna'])]:add(words,e['termo'],ref)
    rules={}
    for e in negocio.operate(db,c,a,{'action':'business_list','observado':day})['rules']:
        if e['ativo']:
            for ref in resolve(e['tabela'],e['coluna']):rules.setdefault(norm(e['saida']),[]).append((ref,e))
    edges=[]
    for e in g['edges']:
        if e['a'] not in tables or e['b'] not in tables:continue
        if not any(not x.get('derivada') for x in e['observacoes']):continue
        if not all(x in tables[e['a']] and y in tables[e['b']] for x,y in e['pares']):continue
        edges.append(e)
    return tables,words,tablewords,rules,edges,provenance,warnings

NUMERIC={'int','integer','bigint','smallint','tinyint','decimal','numeric','float','double','real','money','smallmoney','mediumint'}
def translate(db,c,a,p):
    day=negocio.date(p['observado']); dialect=p.get('dialect'); text=p.get('pedido')
    if dialect not in ('sqlserver','mysql'):raise ValueError('Escolha SQL Server ou MySQL.')
    if not isinstance(text,str) or not text.strip() or len(text)>3000:raise ValueError('Pedido obrigatório, até 3000 caracteres.')
    tables,words,twords,rules,edges,source,warnings=context(db,c,a,day,dialect)
    learned=dicionario.resolved(db,c,a,day)
    aliases_words={e["chave"]:e for e in learned if e["tipo"]=="coluna" and e["ativo"]}
    understood=[]
    def stop(msg):return {'sql':None,'estado':'revisao','mensagem':msg,'entendido':understood,'avisos':warnings,'fonte':source}
    if not tables:return stop('Nenhuma estrutura conhecida nesta fotografia. Importe metadados ou grave um caso com linhagem.')
    q=lambda x:'['+x+']' if dialect=='sqlserver' else '`'+x+'`'
    qt=lambda t:'.'.join(q(s) for s in t.split('.'))
    # Tokenize outside quoted values. Normalize only keywords and identifiers, not literal text.
    raw=text.strip().rstrip('?').strip()
    tokens=re.findall(r'"[^"\r\n]*"|[^\s"]+',raw)
    if re.search(r'@literal\d+@',raw,re.I) or not re.fullmatch(r'(?:"[^"\r\n]*"|[^\s"]+)(?:\s+(?:"[^"\r\n]*"|[^\s"]+))*',raw) or any('\\' in x or any(ord(y)<32 for y in x) for x in tokens):return stop('Aspas ou caracteres de controle não suportados.')
    # Protect quoted values from delimiters. Every clause and filter is fully consumed.
    literals={}; parts=[]
    for i,t in enumerate(tokens):
        if t.startswith('"'):
            marker=f'@literal{i}@';literals[marker]=t[1:-1];parts.append(marker)
        else:parts.append(norm(t))
    s=' '.join(parts)
    if any(x in s for x in [';','--','/*','*/']):return stop('Apenas pedidos de leitura em linguagem natural, sem comandos SQL livres.')
    actions=[e for e in learned if e['tipo']=='acao' and e['estado']=='ativo' and s.startswith(e['chave']+' ')]
    if len(actions)>1:return stop('Variantes de ação ambíguas.')
    if actions:
        e=actions[0];s=e['destino']+s[len(e['chave']):];understood.append('Dicionário: '+e['variante']+' → '+e['destino']+' (v'+str(e['rev'])+')')
    # Explicit clause order; no heuristic dropping of remaining text.
    m=re.fullmatch(r'(listar|liste|mostrar|mostre|trazer|traga|contar|conte|quantos|quantas|somar|soma de|media de|maior valor de|menor valor de|comparar|compare) (.+)',s)
    if not m:return stop('Use listar, mostrar, contar, somar, média de, maior valor de ou menor valor de. Consulte os exemplos.')
    verb,body=m.groups(); clauses={}; rank={' de tabela ':0,' com juncao ':1,' onde ':2,' por ':3,' tendo ':4,' ordenar por ':5,' limitar a ':6}
    chunks=re.split(r'( de tabela | com juncao | onde | tendo | ordenar por | limitar a | por )',body)
    body=chunks[0];last=-1
    for i in range(1,len(chunks),2):
        k,v=chunks[i:i+2]
        if rank[k]<=last or not v:return stop('Ordem das cláusulas ambígua; use tabela, junção, onde, por, tendo, ordenar por, limitar a.')
        last=rank[k];clauses[k]=v
    primary=None; used=[]; aliases={}
    def col(term):
        term=term.strip();opts=set(words.get(term,set()));e=aliases_words.get(term)
        if e:
            if e['estado']!='ativo':raise ValueError('Variante desatualizada: '+term+'; confirme a revisão do glossário.')
            matches={t for t in tables if t==e['tabela']} or {t for t in tables if '.' not in e['tabela'] and t.split('.')[-1]==e['tabela']}
            refs={(t,e['coluna']) for t in matches if e['coluna'] in tables[t]}
            if len(refs)!=1:raise ValueError('Variante sem referência física única nesta fotografia: '+term)
            opts.update(refs)
            if len(opts)==1:understood.append('Dicionário: '+e['variante']+' → '+e['termo']+' (v'+str(e['rev'])+')')
        if len(opts)!=1:raise ValueError('Coluna desconhecida ou ambígua: '+term+'; use nome qualificado ou revise o glossário.')
        t,k=next(iter(opts))
        if t not in tables or k not in tables[t]:raise ValueError('O termo não possui coluna conhecida nesta fotografia: '+term)
        if t not in used:used.append(t)
        if t not in aliases:aliases[t]='T'+str(len(aliases)+1)
        return (t,k)
    def ref(c):return aliases[c[0]]+'.'+q(c[1])
    def table(term):
        opts=twords.get(term.strip(),set())
        if len(opts)!=1:raise ValueError('Tabela desconhecida ou ambígua: '+term)
        t=next(iter(opts))
        if t not in used:used.append(t)
        if t not in aliases:aliases[t]='T'+str(len(aliases)+1)
        return t
    def literal(v):
        if v in literals:
            x=literals[v];return ('N' if dialect=='sqlserver' else '')+"'"+x.replace("'","''")+"'"
        if re.fullmatch(r'-?\d+(?:[.,]\d+)?',v) and len(v)<=40:return v.replace(',','.')
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}',v):return "'"+negocio.date(v)+"'"
        raise ValueError('Valor não reconhecido: use número, data ISO ou texto entre aspas duplas.')
    def advanced():
        # Explicit intent records; each branch consumes the entire input before generating SQL.
        # Reuse the same exact catalog, glossary, quoting and literal checks as the base translator.
        def finish(sql, intent, notes=()):
            warnings.extend(notes)
            warnings.append('SQL candidato de leitura; valide tipos, intenção e resultados no ambiente autorizado. Não executado.')
            return {'sql':sql,'estado':'candidato','entendido':understood+[intent['operacao']], 'avisos':warnings,'fonte':source,'intencao':intent}
        def one(cols):
            if len({c[0] for c in cols})!=1:raise ValueError('A operação avançada exige colunas de uma mesma tabela.')
            return cols[0][0]
        def numeric(c):
            typ=tables[c[0]][c[1]]
            if not typ or typ.lower() not in NUMERIC:raise ValueError('Operação exige coluna de tipo numérico conhecido.')
        def datecol(c):
            typ=tables[c[0]][c[1]]
            if not typ or typ.lower()!='date':raise ValueError('Operação temporal exige coluna DATE conhecida (sem hora).')
        def link(t,u):
            es=[e for e in edges if {e['a'],e['b']}=={t,u}]
            if t==u or len(es)!=1:raise ValueError('Relacionamento direto ausente ou ambíguo.')
            e=es[0]
            if not any(o.get('metadata') for o in e['observacoes']) and p.get('confirm_observed_join') is not True:raise ValueError('Confirme a relação observada ou importe metadados.')
            return ' AND '.join(ref((e['a'],x))+' = '+ref((e['b'],y)) for x,y in e['pares'])
        m=re.fullmatch(r'(?:listar|liste|mostrar|mostre) (.+?) (sem|com) correspondencia em tabela (.+)',s)
        if m:
            fields=[col(x) for x in re.split(r',\s*| e ',m[1])];t=one(fields);u=table(m[3]);on=link(t,u)
            return finish('SELECT '+', '.join(map(ref,fields))+' FROM '+qt(t)+' '+aliases[t]+' WHERE '+('NOT ' if m[2]=='sem' else '')+'EXISTS (SELECT 1 FROM '+qt(u)+' '+aliases[u]+' WHERE '+on+')',{'operacao':'NOT EXISTS' if m[2]=='sem' else 'EXISTS','origem':t,'referencia':u,'campos':fields},['Usa todas as chaves do vínculo conhecido; NULL na chave não produz correspondência.'])
        m=re.fullmatch(r'(?:listar|liste|mostrar|mostre) ultimos registros de (.+?) por (.+?) usando data (.+?) mantendo empates',s)
        if m:
            fields=[col(x) for x in re.split(r',\s*| e ',m[1])];groups=[col(x) for x in re.split(r',\s*| e ',m[2])];d=col(m[3]);t=one(fields+groups+[d]);datecol(d)
            # Use unique internal projection aliases; keep output column names from catalog.
            out=[q('C'+str(i)) for i in range(len(fields))];inner=', '.join(ref(c)+' AS '+a for c,a in zip(fields,out))
            sql='SELECT '+', '.join('R.'+a+' AS '+q(c[1]) for c,a in zip(fields,out))+' FROM (SELECT '+inner+', DENSE_RANK() OVER (PARTITION BY '+', '.join(map(ref,groups))+' ORDER BY '+ref(d)+' DESC) AS '+q('RN')+' FROM '+qt(t)+' '+aliases[t]+' WHERE '+ref(d)+' IS NOT NULL) R WHERE R.'+q('RN')+' = 1'
            return finish(sql,{'operacao':'ULTIMO_POR_GRUPO','campos':fields,'grupo':groups,'data':d,'empates':'todos'},['Exclui datas NULL e mantém todos os empates na data máxima. Inclua todas as chaves da pessoa/unidade no grupo. MySQL 8+ para funções de janela.'])
        m=re.fullmatch(r'(?:listar|liste|mostrar|mostre) total acumulado de (.+?) por data (.+)',s)
        if m:
            v,d=col(m[1]),col(m[2]);t=one([v,d]);numeric(v);datecol(d)
            sql='SELECT '+ref(d)+', SUM(SUM('+ref(v)+')) OVER (ORDER BY '+ref(d)+' ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS '+q('ACUMULADO')+' FROM '+qt(t)+' '+aliases[t]+' WHERE '+ref(d)+' IS NOT NULL GROUP BY '+ref(d)+' ORDER BY '+ref(d)
            return finish(sql,{'operacao':'ACUMULADO_DIARIO','valor':v,'data':d},['Agrupa por dia antes de acumular; datas NULL excluídas, SUM ignora valores NULL. MySQL 8+.'])
        m=re.fullmatch(r'(?:comparar|compare) soma de (.+?) por data (.+?) entre (\d{4}-\d{2}-\d{2}) e (\d{4}-\d{2}-\d{2}) com (\d{4}-\d{2}-\d{2}) e (\d{4}-\d{2}-\d{2})',s)
        if m:
            v,d=col(m[1]),col(m[2]);t=one([v,d]);numeric(v);datecol(d);dates=[negocio.date(x) for x in m.groups()[2:]]
            if dates[0]>dates[1] or dates[2]>dates[3] or not (dates[1]<dates[2] or dates[3]<dates[0]):raise ValueError('Períodos devem ser válidos e não sobrepostos.')
            a,b,c1,e=map(literal,dates);dr=ref(d);vr=ref(v)
            sql=f'SELECT SUM(CASE WHEN {dr} BETWEEN {a} AND {b} THEN {vr} END) AS '+q('PERIODO_1')+f', SUM(CASE WHEN {dr} BETWEEN {c1} AND {e} THEN {vr} END) AS '+q('PERIODO_2')+' FROM '+qt(t)+' '+aliases[t]
            return finish(sql,{'operacao':'COMPARACAO_PERIODOS','valor':v,'data':d,'periodos':[dates[:2],dates[2:]]},['Períodos inclusivos; sem valores não nulos, o total é NULL, não zero.'])
        m=re.fullmatch(r'(?:contar|conte) grupos de (.+?) de tabela (.+?) tendo contagem (maior que|maior ou igual a|igual a|menor que) (\d{1,9})',s)
        if m:
            groups=[col(x) for x in re.split(r',\s*| e ',m[1])];t=table(m[2]);
            if one(groups)!=t:raise ValueError('Grupo não pertence à tabela selecionada.')
            op={'maior que':'>','maior ou igual a':'>=','igual a':'=','menor que':'<'}[m[3]];n=int(m[4]);g=', '.join(map(ref,groups))
            sql='SELECT COUNT(*) AS '+q('RESULTADO')+' FROM (SELECT '+g+' FROM '+qt(t)+' '+aliases[t]+' GROUP BY '+g+' HAVING COUNT(*) '+op+' '+str(n)+') R'
            return finish(sql,{'operacao':'CONTAR_GRUPOS','grupo':groups,'comparacao':op,'limite':n},['Conta grupos de registros, não pessoas necessariamente; inclua todas as chaves de identificação.'])
        return None
    try:
        special=advanced()
        if special:return special
        if verb in ('comparar','compare'):raise ValueError('Informe dois períodos ISO na sintaxe de comparação de somas.')
        if ' de tabela '  in clauses:primary=table(clauses[' de tabela '])
        agg={'contar':'COUNT','conte':'COUNT','quantos':'COUNT','quantas':'COUNT','somar':'SUM','soma de':'SUM','media de':'AVG','maior valor de':'MAX','menor valor de':'MIN'}.get(verb)
        fields=[]; projections=[]; groups=[]
        distinct_select=not agg and body.startswith('distintos ')
        if distinct_select:body=body.removeprefix('distintos ')
        if ' por ' in clauses:
            if not agg:raise ValueError('Agrupar por exige uma agregação nesta versão.')
            groups=[col(x) for x in re.split(r',\s*| e ',clauses[' por '])];fields.extend(ref(x) for x in groups)
        if agg:
            if agg=='COUNT' and body in ('registros','linhas','registros distintos'):
                if body=='registros distintos':raise ValueError('Informe a coluna para contar distintos.')
                target='*'
            else:
                distinct=body.startswith('distintos ')
                if distinct and agg!='COUNT':raise ValueError('DISTINCT só é suportado na contagem explícita.')
                c1=col(body.removeprefix('distintos '));typ=tables[c1[0]][c1[1]]
                if agg in ('SUM','AVG') and (not typ or typ.lower() not in NUMERIC):raise ValueError('Agregação numérica exige tipo numérico conhecido.')
                target=('DISTINCT ' if distinct else '')+ref(c1)
            fields.append(f'{agg}({target}) AS '+q('RESULTADO'));understood.append(agg+' sobre '+target)
        else:
            for item in re.split(r',\s*| e ',body):
                if item.startswith('classificacao '):
                    name=item.removeprefix('classificacao '); rr=rules.get(name,[])
                    if len(rr)!=1:raise ValueError('Classificação não cadastrada ou ambígua: '+name)
                    c1,r=rr[0]; t,k=c1
                    if t not in used:used.append(t);aliases[t]='T'+str(len(aliases)+1)
                    def label(x):
                        if '\\' in x or any(ord(y)<32 for y in x):raise ValueError('Rótulo de negócio não suportado.')
                        return ('N' if dialect=='sqlserver' else '')+"'"+x.replace("'","''")+"'"
                    fields.append(f'CASE WHEN {ref(c1)} IS NULL THEN {label(r["nulo"])} ELSE {label(r["nao_nulo"])} END AS {q(r["saida"])}')
                    warnings.append('Classificação declarada v'+str(r['rev'])+'; não implica sucesso nem reproduz automaticamente filtros de uma consulta anterior.')
                else:
                    c1=col(item);fields.append(ref(c1));projections.append(c1)
        filters=[]
        if ' onde ' in clauses:
            # Use explicit separator " e também " to avoid splitting ranges or column terms.
            def predicate(f):
                fm=re.fullmatch(r'(.+?) (entre) (.+?) e (.+)',f)
                if fm:return ref(col(fm[1]))+' BETWEEN '+literal(fm[3])+' AND '+literal(fm[4])
                fm=re.fullmatch(r'(.+?) (nao e nulo|e nulo|nao nulo|nulo)',f)
                if fm:return ref(col(fm[1]))+(' IS NOT NULL' if 'nao' in fm[2] else ' IS NULL')
                fm=re.fullmatch(r'(.+?) (igual a|diferente de|maior ou igual a|menor ou igual a|maior que|menor que|=|<>|>=|<=|>|<) (.+)',f)
                if not fm:raise ValueError('Filtro não reconhecido: '+f)
                op={'igual a':'=','diferente de':'<>','maior ou igual a':'>=','menor ou igual a':'<=','maior que':'>','menor que':'<'}.get(fm[2],fm[2]);return ref(col(fm[1]))+' '+op+' '+literal(fm[3])
            for f in clauses[' onde '].split(' e tambem '):
                alternatives=[predicate(x) for x in f.split(' ou tambem ')]
                filters.append('('+' OR '.join(alternatives)+')' if len(alternatives)>1 else alternatives[0])
        having=None
        if ' tendo ' in clauses:
            hm=re.fullmatch(r'resultado (maior que|maior ou igual a|igual a|menor que|menor ou igual a) (-?\d+(?:[.,]\d+)?)',clauses[' tendo '])
            if not hm or not agg or not groups:raise ValueError('HAVING exige agregação, grupo e comparação numérica do resultado.')
            op={'maior que':'>','maior ou igual a':'>=','igual a':'=','menor que':'<','menor ou igual a':'<='}[hm[1]]
            having=f'{agg}({target}) '+op+' '+literal(hm[2])
        order=None
        if ' ordenar por ' in clauses:
            ordertext=clauses[' ordenar por '];om=re.fullmatch(r'(.+?)(?: (crescente|decrescente))?',ordertext); term=om[1];direction=' DESC' if om[2]=='decrescente' else ' ASC'
            if agg and term=='resultado':order=q('RESULTADO')+direction
            else:
                oc=col(term)
                if agg and oc not in groups:raise ValueError('Ordenação de agregação deve usar grupo ou resultado.')
                if distinct_select and oc not in projections:raise ValueError('DISTINCT exige ordenação por coluna projetada.')
                order=ref(oc)+direction
        if not used:raise ValueError('Informe a tabela de origem com “de tabela”.')
        if len(used)>1 and not primary:raise ValueError('Mais de uma tabela: indique a principal com “de tabela”.')
        primary=primary or used[0]
        joinmode=clauses.get(' com juncao ')
        if len(used)>2:raise ValueError('Mais de duas tabelas exigem seleção manual de caminho nesta versão.')
        joins=[]
        if len(used)==2:
            if joinmode not in ('interna','esquerda'):raise ValueError('Indique “com junção interna” ou “com junção esquerda”.')
            other=next(t for t in used if t!=primary)
            matches=[e for e in edges if {e['a'],e['b']}=={primary,other}]
            if len(matches)!=1:raise ValueError('Relação direta ausente ou ambígua. Não vou inventar JOIN.')
            e=matches[0]
            if not any(o.get('metadata') for o in e['observacoes']) and p.get('confirm_observed_join') is not True:raise ValueError('Relação apenas observada em SQL. Confirme explicitamente a reutilização ou importe metadados.')
            on=' AND '.join(ref((e['a'],x))+' = '+ref((e['b'],y)) for x,y in e['pares'])
            joins.append(('LEFT JOIN' if joinmode=='esquerda' else 'INNER JOIN')+' '+qt(other)+' '+aliases[other]+' ON '+on)
            warnings.append('JOIN pode multiplicar ou eliminar registros; cardinalidade e vigência precisam ser verificadas. Filtros WHERE podem eliminar linhas sem correspondência.')
            understood.append('Relacionamento: '+e['estado'])
        elif joinmode:raise ValueError('Junção informada, mas apenas uma tabela identificada.')
        limit=None
        if ' limitar a ' in clauses:
            rawlimit=clauses[' limitar a ']
            if not re.fullmatch(r'[1-9]\d{0,4}',rawlimit) or not order:raise ValueError('Limite exige inteiro positivo até 99999 e ordenação explícita.')
            limit=int(rawlimit)
            warnings.append('Top N: empates na ordenação podem alterar as linhas escolhidas; confira uma ordenação total.')
        sql='SELECT '+('DISTINCT ' if distinct_select else '')+('TOP ('+str(limit)+') ' if limit and dialect=='sqlserver' else '')+',\n       '.join(fields)+'\n  FROM '+qt(primary)+' '+aliases[primary]
        if joins:sql+='\n  '+'\n  '.join(joins)
        if filters:sql+='\n WHERE '+'\n   AND '.join(filters)
        if groups:sql+='\n GROUP BY '+', '.join(ref(x) for x in groups)
        if having:sql+='\n HAVING '+having
        if order:sql+='\n ORDER BY '+order
        if limit and dialect=='mysql':sql+='\n LIMIT '+str(limit)
        understood.extend(['Fonte principal: '+primary,'Filtros: '+str(len(filters))])
        warnings.append('SQL candidato de leitura. Confirme intenção, tipos, parâmetros, cardinalidade e resultado no ambiente autorizado; não executado.')
        return {'sql':sql,'estado':'candidato','entendido':understood,'avisos':warnings,'fonte':source, 'intencao':{'operacao':agg or 'LISTAR','distintos':distinct_select,'filtros':len(filters),'grupo':groups,'having':bool(having),'limite':limit,'ordenacao':bool(order)}}
    except ValueError as e:return stop(str(e))
