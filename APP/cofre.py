"""Cofre opcional da memória investigativa. Nenhum SQLite temporário em disco."""
import base64, datetime, hashlib, os, pathlib, secrets, sqlite3, tempfile, time
from contextlib import contextmanager, closing
from threading import RLock
import memoria_investigativa as memoria

MAGIC=b'NEXVAULT1\0'
LIMIT=10*1024*1024
# Session key only, never written to disk. Lock applies to this server process.
SESSION={}
MUTEX=RLock()
TTL=900

def crypto():
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
        return AESGCM,Scrypt
    except ImportError as e:
        raise ValueError('Criptografia indisponível. Instale cryptography no Python do NexSQL.') from e

def derive(password,salt):
    if not isinstance(password,str) or not 12<=len(password)<=1024:raise ValueError('Senha entre 12 e 1024 caracteres.')
    _,K=crypto();return K(salt=salt,length=32,n=2**17,r=8,p=1).derive(password.encode('utf-8'))

def encrypt(raw,key,salt):
    if len(raw)>LIMIT:raise ValueError('Cofre excede 10 MiB; alteração não gravada.')
    A,_=crypto();nonce=secrets.token_bytes(12);head=MAGIC+salt+nonce
    return head+A(key).encrypt(nonce,raw,head)

def decrypt(blob,key):
    n=len(MAGIC);head=blob[:n+28]
    if not blob.startswith(MAGIC) or not n+44<=len(blob)<=LIMIT+n+44:raise ValueError('Formato ou tamanho do cofre inválido.')
    A,_=crypto()
    try:return A(key).decrypt(head[-12:],blob[len(head):],head)
    except Exception:raise ValueError('Senha incorreta ou cofre adulterado.') from None

def salt_of(blob):
    if not blob.startswith(MAGIC) or not len(MAGIC)+44<=len(blob)<=LIMIT+len(MAGIC)+44:raise ValueError('Formato ou tamanho do cofre inválido.')
    return blob[len(MAGIC):len(MAGIC)+16]

def read(path):
    with path.open('rb') as f:return f.read(LIMIT+len(MAGIC)+45)

def atomic(path,blob):
    fd,name=tempfile.mkstemp(prefix='.cofre-',dir=path.parent)
    try:
        with os.fdopen(fd,'wb') as f:f.write(blob);f.flush();os.fsync(f.fileno())
        os.replace(name,path)
        if os.name!='nt':
            try:
                d=os.open(path.parent,os.O_RDONLY);os.fsync(d);os.close(d)
            except OSError:pass
    finally:
        if os.path.exists(name):os.unlink(name)

@contextmanager
def guard(path):
    path.parent.mkdir(parents=True,exist_ok=True)
    with MUTEX,open(path.parent/'investigacoes.lock','a+b') as f:
        if os.name=='nt':
            import msvcrt
            if f.tell()==0:f.write(b'0');f.flush()
            f.seek(0);msvcrt.locking(f.fileno(),msvcrt.LK_LOCK,1)
        else:
            import fcntl;fcntl.flock(f.fileno(),fcntl.LOCK_EX)
        try:yield
        finally:
            if os.name=='nt':f.seek(0);msvcrt.locking(f.fileno(),msvcrt.LK_UNLCK,1)
            else:fcntl.flock(f.fileno(),fcntl.LOCK_UN)

def connect(raw=None):
    db=sqlite3.connect(':memory:');db.execute('PRAGMA temp_store=MEMORY');db.execute('PRAGMA trusted_schema=OFF')
    if raw is not None:
        if not raw.startswith(b'SQLite format 3\0'):db.close();raise ValueError('Conteúdo não é SQLite.')
        db.deserialize(raw)
        db.execute('PRAGMA trusted_schema=OFF');db.execute('PRAGMA temp_store=MEMORY')
    return db

def validate(db):
    if db.execute('PRAGMA quick_check').fetchall()!=[('ok',)]:raise ValueError('Integridade SQLite inválida.')
    if db.execute("SELECT count(*) FROM sqlite_master WHERE type IN ('trigger','view') OR (type='table' AND sql LIKE 'CREATE VIRTUAL TABLE%')").fetchone()[0]:raise ValueError('Estrutura não permitida no cofre.')
    memoria.operate_db(db,{'action':'scopes'});db.commit()

def audit(db,action):
    db.execute('CREATE TABLE IF NOT EXISTS cofre_auditoria (id INTEGER PRIMARY KEY, momento TEXT NOT NULL, acao TEXT NOT NULL)')
    db.execute('INSERT INTO cofre_auditoria(momento,acao) VALUES (?,?)',(datetime.datetime.now(datetime.timezone.utc).isoformat(),action))
    db.execute('DELETE FROM cofre_auditoria WHERE id NOT IN (SELECT id FROM cofre_auditoria ORDER BY id DESC LIMIT 1000)')

def current(vault):
    item=SESSION.get(vault)
    if item and time.monotonic()-item[2]>=TTL:SESSION.pop(vault,None);item=None
    return item

def unlock(vault,blob,password):
    salt=salt_of(blob);key=derive(password,salt);raw=decrypt(blob,key)
    with closing(connect(raw)) as db:validate(db)
    SESSION[vault]=(key,salt,time.monotonic());return raw

def write_ops(op):return op in ('save','delete','sequence_case_start','sequence_case_accept') or op.endswith(('_save','_delete','_approve','_withdraw','_retire','_extract','_propose','_import'))

def memory(path,p):
    path=path.resolve();vault=path.with_suffix('.nexvault')
    with guard(path):
        if not vault.exists():
            if current(vault) or path.with_suffix('.protected').exists():raise ValueError('Cofre ausente. Restaure o backup; não foi usada base aberta.')
            return memoria.operate(path,p)
        item=current(vault)
        if not item:raise ValueError('Memória protegida: desbloqueie em Segurança da memória.')
        key,salt,_=item;blob=read(vault)
        if salt_of(blob)!=salt:SESSION.pop(vault,None);raise ValueError('Cofre alterado externamente; desbloqueie novamente.')
        raw=decrypt(blob,key)
        with closing(connect(raw)) as db:
            with db:
                result=memoria.operate_db(db,p)
                op=p.get('action','list')
                if write_ops(op):audit(db,op)
            new=db.serialize()
            if raw!=new:atomic(vault,encrypt(new,key,salt))
        SESSION[vault]=(key,salt,time.monotonic());return result

def operate(path,p):
    path=path.resolve();vault=path.with_suffix('.nexvault');op=p.get('action')
    with guard(path):
        if op=='status':
            return {'protected':vault.exists() or path.with_suffix('.protected').exists(),'missing':not vault.exists() and path.with_suffix('.protected').exists(),'unlocked':bool(vault.exists() and current(vault)),'legacy':path.exists(),'legacy_sidecars':any(pathlib.Path(str(path)+x).exists() for x in ('-wal','-shm','-journal')),'limit_mib':10,'idle_seconds':TTL}
        if op=='lock':SESSION.pop(vault,None);return {'locked':True}
        if op=='enable':
            if vault.exists() or path.with_suffix('.protected').exists():raise ValueError('Já existe proteção configurada; desbloqueie ou restaure o cofre.')
            if p.get('confirm')!='ATIVAR COFRE':raise ValueError('Confirmação necessária.')
            if p.get('password')!=p.get('repeat'):raise ValueError('As senhas não coincidem.')
            salt=secrets.token_bytes(16);key=derive(p.get('password'),salt)
            with closing(connect()) as db:
                if path.exists():
                    with closing(sqlite3.connect(path.as_uri()+'?mode=ro',uri=True)) as src:src.backup(db)
                validate(db);audit(db,'enable');db.commit();raw=db.serialize()
            encrypted=encrypt(raw,key,salt)
            atomic(path.with_suffix('.protected'),b'NEXVAULT1\n');atomic(vault,encrypted);SESSION[vault]=(key,salt,time.monotonic())
            return {'protected':True,'legacy_retained':path.exists()}
        if op=='restore':
            if vault.exists() or path.exists():raise ValueError('Restauração somente em diretório de dados vazio; nunca sobrescreve a base.')
            if p.get('confirm')!='RESTAURAR COFRE VAZIO':raise ValueError('Confirmação necessária.')
            blob=base64.b64decode(p.get('base64',''),validate=True);unlock(vault,blob,p.get('password'))
            try:
                atomic(path.with_suffix('.protected'),b'NEXVAULT1\n');atomic(vault,blob)
            except Exception:SESSION.pop(vault,None);raise
            return {'restored':True}
        if not vault.exists():raise ValueError('Ative ou restaure um cofre primeiro.')
        if op=='unlock':
            SESSION.pop(vault,None);unlock(vault,read(vault),p.get('password'));return {'unlocked':True}
        item=current(vault)
        if not item:raise ValueError('Desbloqueie o cofre.')
        key,salt,_=item;blob=read(vault)
        if salt_of(blob)!=salt:SESSION.pop(vault,None);raise ValueError('Cofre alterado; desbloqueie novamente.')
        raw=decrypt(blob,key)
        if op=='backup':return {'base64':base64.b64encode(blob).decode('ascii'),'sha256':hashlib.sha256(blob).hexdigest()}
        if op=='audit':
            with closing(connect(raw)) as db:
                entries=db.execute('SELECT momento,acao FROM cofre_auditoria ORDER BY id DESC LIMIT 100').fetchall() if db.execute("SELECT 1 FROM sqlite_master WHERE name='cofre_auditoria'").fetchone() else []
            return {'entries':entries}
        if op=='remove_legacy':
            if p.get('confirm')!='REMOVER COPIA ABERTA':raise ValueError('Confirmação necessária.')
            # No removal of SQLite sidecars while another version may be running.
            if any(pathlib.Path(str(path)+x).exists() for x in ('-wal','-shm','-journal')):raise ValueError('Existem arquivos auxiliares SQLite. Feche versões antigas e revise manualmente.')
            if path.exists():
                with closing(connect(raw)) as db,closing(sqlite3.connect(path.as_uri()+'?mode=ro',uri=True)) as src:
                    # Every original user table and every row must still be represented in vault.
                    for (name,) in src.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"):
                        q='"'+name.replace('"','""')+'"'
                        if not db.execute('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=?',(name,)).fetchone():raise ValueError('Cópia aberta contém tabelas ausentes no cofre; não removida.')
                        from collections import Counter
                        if Counter(src.execute('SELECT * FROM '+q))-Counter(db.execute('SELECT * FROM '+q)):raise ValueError('Cópia aberta contém registros ausentes no cofre; não removida.')
                path.unlink()
            return {'removed':True,'note':'Remoção lógica, não apagamento seguro.'}
        raise ValueError('Operação do cofre desconhecida.')
