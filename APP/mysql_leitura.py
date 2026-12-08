"""Conector opcional MySQL/MariaDB. Somente leitura estruturada; falha fechada.
Não persiste credenciais, não aceita SQL livre nem comandos DML.
"""
import re,ssl

def connect_read(p):
    try:import pymysql
    except ImportError:raise ValueError('Conector opcional ausente. Instale PyMySQL no Python usado pelo programa (veja LEIA-ME).')
    host=p.get('host','').strip();database=p.get('database','').strip();user=p.get('user','').strip();port=int(p.get('port',3306));ca=p.get('ca','').strip()
    if not host or not database or not user or not 1<=port<=65535 or not ca:raise ValueError('Host, porta, banco, usuário e caminho do certificado CA são obrigatórios.')
    context=ssl.create_default_context(cafile=ca);context.check_hostname=True;context.verify_mode=ssl.CERT_REQUIRED
    try:
        c=pymysql.connect(host=host,port=port,user=user,password=p.get('password',''),database=database,ssl=context,charset='utf8mb4',connect_timeout=5,read_timeout=8,write_timeout=5,autocommit=False,local_infile=False)
    except Exception as e:raise ValueError(f'Conexão falhou ({type(e).__name__}); confira DNS, TLS, porta, usuário e senha.') from None
    try:
        if not isinstance(c._sock,ssl.SSLSocket):raise ValueError('TLS não confirmado: conexão encerrada.')
        with c.cursor() as cur:
            cur.execute('SHOW GRANTS');grants=[r[0] for r in cur.fetchall()]
            # Reject roles, PROXY, ALL, GRANT OPTION and every privilege beyond USAGE/SELECT/SHOW VIEW.
            for g in grants:
                m=re.match(r'^GRANT\s+(.+?)\s+ON\s+.+?\s+TO\s+',g,re.I)
                if not m or 'WITH GRANT OPTION' in g.upper() or any(x.strip().upper() not in {'USAGE','SELECT','SHOW VIEW'} for x in m[1].split(',')):
                    raise ValueError('Conta recusada: privilégios ou papéis além de leitura.')
            if not any(re.match(r'^GRANT\s+.*\bSELECT\b',g,re.I) for g in grants):raise ValueError('Conta sem SELECT direto confirmado.')
            try:cur.execute('SET SESSION MAX_EXECUTION_TIME=3000')
            except Exception:cur.execute('SET SESSION max_statement_time=3')
            cur.execute('START TRANSACTION READ ONLY')
        return c
    except Exception:
        c.close();raise

def operate(p,action,mask,cell):
    c=connect_read(p)
    try:
        with c.cursor() as cur:
            cur.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=%s AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME LIMIT 201",(p['database'],));tables=[r[0] for r in cur.fetchall()]
            if action=='mysql_schema':return {'tables':tables[:200],'truncated':len(tables)>200,'mode':'BANCO REAL — leitura estruturada TLS, conta restrita'}
            table=p.get('table','')
            if table not in tables:raise ValueError('Tabela fora da lista de tabelas-base autorizadas.')
            cur.execute('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=%s AND TABLE_NAME=%s ORDER BY ORDINAL_POSITION LIMIT 201',(p['database'],table));cols=[r[0] for r in cur.fetchall()]
            if not cols or len(cols)>200:raise ValueError('Quantidade de colunas não suportada.')
            chosen=p.get('columns') or cols
            if not isinstance(chosen,list) or len(set(chosen))!=len(chosen) or any(x not in cols for x in chosen):raise ValueError('Colunas inválidas.')
            ident=lambda x:'`'+x.replace('`','``')+'`'
            sql='SELECT '+', '.join(map(ident,chosen))+' FROM '+ident(table);args=[]
            fc=p.get('filter_column','')
            if fc:
                if fc not in cols:raise ValueError('Coluna de filtro inválida.')
                sql+=' WHERE '+ident(fc)+' = %s';args.append(p.get('filter_value',''))
            sql+=' LIMIT 101';cur.execute(sql,args);rows=cur.fetchmany(101)
            if sum(sum(len(str(v)) for v in r) for r in rows)>8*1024*1024:raise ValueError('Resultado remoto acima do limite de 8 MB.')
            return {'columns':chosen,'rows':[[('[oculto]' if mask(n) and v is not None else cell(v)) for n,v in zip(chosen,r)] for r in rows[:100]],'truncated':len(rows)>100,'sql':sql,'engine':'MySQL/MariaDB — leitura estruturada; sem escrita'}
    finally:
        try:c.rollback()
        finally:c.close()
