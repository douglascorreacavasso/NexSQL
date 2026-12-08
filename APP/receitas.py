"""Local staged recipe recommendations; no customer data, arbitrary SQL or automatic code changes."""
import hashlib, pathlib, sqlite3, subprocess, sys, time
from contextlib import closing
from avancado import PATTERNS
ROOT=pathlib.Path(__file__).resolve().parent

def fingerprint():
    h=hashlib.sha256()
    for name in ('avancado.py','testes/test_bateria.py'):
        h.update((ROOT/name).read_bytes())
    return h.hexdigest()

def operate(path,p):
    path=pathlib.Path(path);path.parent.mkdir(parents=True,exist_ok=True);rev=fingerprint();action=p.get('action','list');rule=p.get('recipe')
    if action not in ('list','propose','validate','approve','reject'):raise ValueError('Ação não reconhecida')
    if action!='list' and rule not in PATTERNS:raise ValueError('Receita fora do catálogo')
    with closing(sqlite3.connect(path)) as db,db:
        db.execute('CREATE TABLE IF NOT EXISTS recipes(id TEXT PRIMARY KEY,status TEXT NOT NULL,revision TEXT NOT NULL,validated INTEGER NOT NULL DEFAULT 0,observations INTEGER NOT NULL DEFAULT 0)')
        if action=='propose':
            db.execute("INSERT INTO recipes VALUES(?,'pending',?,0,1) ON CONFLICT(id) DO UPDATE SET status='pending',revision=excluded.revision,validated=0,observations=observations+1",(rule,rev))
        if action=='validate':
            row=db.execute('SELECT status,revision FROM recipes WHERE id=?',(rule,)).fetchone()
            if not row or row!=('pending',rev):raise ValueError('Proponha a receita nesta revisão antes de validar')
            run=subprocess.run([sys.executable,'-m','unittest','discover','-s','testes','-p','test_bateria.py'],cwd=ROOT,capture_output=True,text=True,timeout=20)
            ok=run.returncode==0 and 'Comparações de resultado aprovadas: 92' in run.stdout
            db.execute('UPDATE recipes SET status=?,validated=? WHERE id=?',('validated' if ok else 'rejected',92 if ok else 0,rule))
        if action=='approve':
            if p.get('confirm')!='APROVAR RECEITA':raise ValueError('Confirmação literal necessária')
            row=db.execute('SELECT status,revision,validated FROM recipes WHERE id=?',(rule,)).fetchone()
            if row!=('validated',rev,92):raise ValueError('Receita sem bateria aprovada nesta revisão')
            db.execute("UPDATE recipes SET status='active' WHERE id=?",(rule,))
        if action=='reject':db.execute("UPDATE recipes SET status='rejected' WHERE id=?",(rule,))
        rows={r[0]:r[1:] for r in db.execute('SELECT * FROM recipes')}
    recipes=[]
    for k,label in PATTERNS.items():
        status,r,n,obs=rows.get(k,('catalog','',0,0));status='stale' if r and r!=rev else status
        recipes.append({'id':k,'label':label,'status':status,'comparisons':n if r==rev else 0,'proposals':obs,'source':'infraestrutura_catalogo; aprovação local explicitamente registrada'})
    recipes.sort(key=lambda x:(x['status']!='active',x['id']))
    return {'schema':'sqlp.recipes.v1-local (não GEP)','revision':rev,'recipes':recipes,'notice':'Aprovação altera apenas ordem de recomendação, nunca o código ou a semântica da consulta. Não envia dados ao Nerael.'}
