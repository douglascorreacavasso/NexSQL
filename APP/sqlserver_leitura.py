"""SQL Server opcional; seleção estruturada, sem comandos fornecidos pelo usuário.
Requer ODBC Driver 18 e conta dedicada somente leitura; não homologado em servidor real.
"""
import re

def operate(p,action,mask,cell):
    try:import pyodbc
    except ImportError:raise ValueError('Instale opcionalmente pyodbc e Microsoft ODBC Driver 18 (veja documentação).')
    host=p.get('host','');db=p.get('database','');user=p.get('user','');password=p.get('password','');port=int(p.get('port',1433))
    if not re.fullmatch(r'[A-Za-z0-9.-]{1,253}',host) or not 1<=port<=65535 or not db or not user:raise ValueError('Host DNS/IPv4, porta, banco e usuário necessários.')
    def odbc(v):
        if not isinstance(v,str) or '\x00' in v or len(v)>2048:raise ValueError('Configuração inválida')
        return '{'+v.replace('}','}}')+'}'
    cs='DRIVER={ODBC Driver 18 for SQL Server};SERVER='+odbc('tcp:'+host+','+str(port))+';DATABASE='+odbc(db)+';UID='+odbc(user)+';PWD='+odbc(password)+';Encrypt=yes;TrustServerCertificate=no;ApplicationIntent=ReadOnly;'
    try:c=pyodbc.connect(cs,timeout=5,autocommit=False,readonly=True)
    except Exception as e:raise ValueError('Conexão SQL Server falhou ('+type(e).__name__+'); confira TLS, driver e conta.') from None
    try:
        c.timeout=5;cur=c.cursor();cur.execute('SET LOCK_TIMEOUT 3000')
        # Reject elevated server/database roles and broad write/execute/DDL permissions.
        cur.execute("SELECT IS_SRVROLEMEMBER('sysadmin'), IS_MEMBER('db_owner'), IS_MEMBER('db_datawriter'), IS_MEMBER('db_ddladmin'), IS_MEMBER('db_securityadmin'), HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','CONTROL'), HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','ALTER'), HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','INSERT'), HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','UPDATE'), HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','DELETE'), HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','EXECUTE')")
        if any(v!=0 for v in cur.fetchone()):raise ValueError('Conta com privilégio elevado ou não verificável; recusada.')
        cur.execute("SELECT TOP (201) s.name,t.name FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id WHERE t.is_ms_shipped=0 AND HAS_PERMS_BY_NAME(QUOTENAME(s.name)+'.'+QUOTENAME(t.name),'OBJECT','SELECT')=1 ORDER BY s.name,t.name")
        tables=[tuple(r) for r in cur.fetchall()]
        if action=='schema':return {'tables':[{'schema':a,'table':b} for a,b in tables[:200]],'truncated':len(tables)>200,'mode':'BANCO REAL — SQL Server leitura estruturada experimental'}
        pair=(p.get('schema','dbo'),p.get('table',''))
        if pair not in tables[:200]:raise ValueError('Tabela não autorizada na lista.')
        ident=lambda x:'['+x.replace(']',']]')+']';qualified='.'.join(map(ident,pair))
        cur.execute("SELECT HAS_PERMS_BY_NAME(?,'OBJECT','INSERT'),HAS_PERMS_BY_NAME(?,'OBJECT','UPDATE'),HAS_PERMS_BY_NAME(?,'OBJECT','DELETE'),HAS_PERMS_BY_NAME(?,'OBJECT','ALTER'),HAS_PERMS_BY_NAME(?,'OBJECT','CONTROL')",*[qualified]*5)
        if any(v!=0 for v in cur.fetchone()):raise ValueError('Permissão de escrita ou administração na tabela; recusada.')
        cur.execute('SELECT TOP (201) c.name FROM sys.columns c JOIN sys.tables t ON t.object_id=c.object_id JOIN sys.schemas s ON s.schema_id=t.schema_id WHERE s.name=? AND t.name=? AND c.is_computed=0 ORDER BY c.column_id',*pair);cols=[r[0] for r in cur.fetchall()]
        chosen=p.get('columns') or cols
        if not cols or len(cols)>200 or not isinstance(chosen,list) or any(x not in cols for x in chosen) or len(set(chosen))!=len(chosen):raise ValueError('Colunas inválidas')
        sql='SELECT TOP (101) '+','.join(map(ident,chosen))+' FROM '+qualified;args=[];fc=p.get('filter_column','')
        if fc:
            if fc not in cols:raise ValueError('Coluna de filtro inválida')
            sql+=' WHERE '+ident(fc)+' = ?';args=[p.get('filter_value','')]
        cur.execute(sql,*args);rows=[];size=0
        for r in cur:
            size+=sum(len(str(v)) for v in r)
            if size>8*1024*1024:raise ValueError('Resultado acima de 8 MiB')
            rows.append([('[oculto]' if mask(n) and v is not None else cell(v)) for n,v in zip(chosen,r)])
        return {'columns':chosen,'rows':rows[:100],'truncated':len(rows)>100,'sql':sql,'engine':'SQL Server — somente seleção estruturada; experimental'}
    finally:
        try:c.rollback()
        finally:c.close()
