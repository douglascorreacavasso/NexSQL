"""Atomic streaming JSON transformation, CLI only; source is never overwritten."""
import argparse, os, pathlib, tempfile
from avancado import scan
from servidor import strict_json,dump_exact

def transform(source,dest,action,key='',value=None):
    source=pathlib.Path(source);dest=pathlib.Path(dest)
    if source.resolve()==dest.resolve() or dest.exists():raise ValueError('Escolha saída nova')
    if action not in ('set','remove','copy'):raise ValueError('Ação inválida')
    if action=='set':value=strict_json(value)
    fd,tmp=tempfile.mkstemp(dir=dest.parent);count=0
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as out,source.open('rb') as inp:
            out.write('[')
            def visit(i,v,raw):
                nonlocal count
                if action!='copy':
                    if not isinstance(v,dict):raise ValueError('Edição exige objetos')
                    if action=='set':v[key]=value
                    else:v.pop(key,None)
                out.write((',' if count else '')+(raw if action=='copy' else dump_exact(v)));count+=1
            report=scan(inp,source.stat().st_size,strict_json,visitor=visit);out.write(']');out.flush();os.fsync(out.fileno())
        # Hard link publishes without overwriting an existing path.
        os.link(tmp,dest);return {'count':count,'source_sha256':report['sha256']}
    finally:os.unlink(tmp)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('dest');p.add_argument('action',choices=['set','remove','copy']);p.add_argument('--key',default='');p.add_argument('--value');a=p.parse_args();print(transform(a.source,a.dest,a.action,a.key,a.value))
