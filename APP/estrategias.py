"""Reutilização de procedimentos observados, não de conclusões nem SQL histórico."""
import datetime,json


def grupo(t):
    i=t.get('id',''); k=t.get('kind','')
    if not isinstance(i,str):return 'outro'
    if i=='final':return 'referencia'
    if i.startswith('contra_'):return 'contraprova'
    if i.startswith('cruza_'):return 'cruzamento'
    if k in ('temporal','cardinalidade'):return k
    if i.startswith('empate'):return 'empate'
    if i.startswith('ausente'):return 'ausencia'
    if k=='manual':return 'manual'
    if i.startswith('fonte'):return 'fonte'
    return 'outro'


def fontes(data):
    return {f['tabela'].strip().casefold() for f in data.get('plano',{}).get('fontes',[]) if isinstance(f.get('tabela'),str) and f['tabela']!='(subconsulta)' and f.get('tipo') not in ('cte','derivada','indeterminada')}


def pares(data):
    tests={t['id']:t for t in data.get('plano',{}).get('testes',[]) if isinstance(t.get('id'),str)}
    return [(tests[e['id']],e) for e in data.get('evidencias',[]) if e.get('id') in tests]


def learn(db,c,a,p):
    mode=p.get('modo'); date=p.get('observado'); names=p.get('fontes',[]); current=p.get('id')
    if not isinstance(mode,str) or not mode or len(mode)>100 or not isinstance(date,str) or not isinstance(names,list) or len(names)>200 or any(not isinstance(x,str) or len(x)>512 for x in names):raise ValueError('Contexto de estratégia inválido.')
    datetime.date.fromisoformat(date)
    names={n.strip().casefold() for n in names if n.strip()}
    stats={}; examples=[]; eligible=0; scanned=0
    # Current latest revision only: no resurrection of superseded validations.
    rows=db.execute('SELECT id,rev,observado,dados FROM casos k WHERE cliente=? AND ambiente=? AND rev=(SELECT MAX(rev) FROM casos WHERE id=k.id) AND observado<=? ORDER BY observado DESC,recebido DESC,id LIMIT 200',(c,a,date))
    for ident,rev,observed,raw in rows:
        scanned+=1
        if ident==current or not names:continue
        data=json.loads(raw)
        if data.get('modo')!=mode or not (fontes(data)&names):continue
        eligible+=1
        ps=pares(data); tests=data.get('plano',{}).get('testes',[])
        valid=data.get('estado')=='validado' and bool(str(data.get('conclusao','')).strip()) and bool(tests) and all(any(e.get('id')==t.get('id') and e.get('status') in ('indício','sem indício','recebido') for _,e in ps) for t in tests)
        groups={grupo(t) for t,e in ps if e.get('status') in ('indício','sem indício','recebido')} if valid else set()
        errors=set()
        # Earlier recorded errors are retained as execution friction, not failed hypotheses.
        for (oldraw,) in db.execute('SELECT dados FROM casos WHERE cliente=? AND ambiente=? AND id=? AND observado<=? ORDER BY rev DESC LIMIT 20',(c,a,ident,date)):
            old=json.loads(oldraw)
            if old.get('modo')==mode and fontes(old)&names:
                errors.update(grupo(t) for t,e in pares(old) if e.get('status')=='erro')
        for g in groups|errors:
            s=stats.setdefault(g,{'grupo':g,'validados':0,'erros':0})
            s['validados']+=int(g in groups);s['erros']+=int(g in errors)
        if valid and len(examples)<12:
            seq=[grupo(t) for t,e in sorted(ps,key=lambda pair: str(pair[1].get('recebido',''))) if e.get('status') in ('indício','sem indício','recebido')]
            examples.append({'id':ident,'rev':rev,'observado':observed,'sequencia':seq[:40]})
    for g,s in stats.items():
        # A small explainable adjustment, never a probability or a cause attribution.
        s['ajuste']=0 if g in ('manual','outro','referencia') else max(-8,min(12,3*s['validados']-2*s['erros']))
    return {'casos':eligible,'examinados':scanned,'limite':200,'grupos':sorted(stats.values(),key=lambda s:s['grupo']),'estrategias':examples}
