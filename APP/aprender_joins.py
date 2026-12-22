"""Rank observed JOIN paths from reviewed cardinality; never executes SQL."""
import math
from grafo_relacional import paths

def _feature(e):
    profiles=e.get("perfis",[])
    if not profiles:return None
    latest=max(profiles,key=lambda p:(str(p.get("data","")),str(p.get("recebido","")),p.get("rev") or 0))
    metrics=latest.get("perfil",{})
    sides=[]
    for name in ("a","b"):
        s=metrics.get(name,{})
        vals=tuple(s.get(k) for k in ("TOTAL","LINHAS_CASADAS","MAX_CASADO","PARES","NULAS"))
        if any(type(v) is not int or not 0<=v<=2**53-1 for v in vals):return None
        total,matched,degree,pairs,null=vals
        if total==0 or matched<=0 or matched>total or null>total-matched or degree<1 or degree>matched or pairs<matched:return None
        sides.append(vals)
    a,b=sides
    if a[3]!=b[3] or a[3]>a[1]*b[2] or b[3]>b[1]*a[2]:return None
    return [1,min(a[1]/a[0],b[1]/b[0]),1/max(a[2],b[2]),min(a[1],b[1])/a[3],
            max(a[4]/a[0],b[4]/b[0])]

def _prob(w,x):return 1/(1+math.exp(-max(-25,min(25,sum(u*v for u,v in zip(w,x))))))
def _fit(rows):
    w=[0.0]*5
    for _ in range(250):
        g=[0.0]*5
        for x,y in rows:
            err=_prob(w,x)-y
            for j,v in enumerate(x):g[j]+=err*v
        w=[a-.5*(g[j]/len(rows)+(.02*a if j else 0)) for j,a in enumerate(w)]
    return w

def rank(g,start,end,reviews):
    if not isinstance(reviews,list) or len(reviews)>300:raise ValueError("Limite de 300 revisões")
    by={x["id"]:x for x in g["edges"]}
    baseline=paths(g,start,end); search=baseline["paths"]
    excluded={edge for route in search for edge in route["edges"]}
    labels={}
    for r in reviews:
        if not isinstance(r,dict) or type(r.get("aprovado")) is not bool or not isinstance(r.get("edge"),str) or r["edge"] not in by or r["edge"] in labels:
            raise ValueError("Revisão inválida, duplicada ou de outro escopo")
        labels[r["edge"]]=r["aprovado"]
    rows=[(x,int(y)) for i,y in labels.items() if i not in excluded and (x:=_feature(by[i])) is not None]
    w=_fit(rows) if len(rows)>=8 and len({y for _,y in rows})==2 else None
    out=[]
    for n,p in enumerate(search):
        terms=[_feature(by[i]) for i in p["edges"]]
        complete=all(x is not None for x in terms)
        heuristic=min(x[1]*x[2] for x in terms) if complete else None
        pred=min(_prob(w,x) for x in terms) if complete and w else None
        out.append(dict(p,ordem_original=n,cobertura_completa=complete,prioridade_consultiva=pred,baseline_perfil=heuristic))
    # With missing profiles, do not quietly hide alternatives. These estimates
    # cannot certify business semantics, a key, or amplification of multi-hop paths.
    scored=w is not None and bool(out) and all(p["cobertura_completa"] for p in out)
    return {"schema":"nexsql-join-review/1","paths":sorted(out,key=lambda p:-p["prioridade_consultiva"]) if scored else out,
            "baseline":search,"truncated":baseline["truncated"],"treino":len(rows),"candidato_usado":scored,
            "abster":not scored,"escopo":"ordem consultiva; perfis históricos das tabelas inteiras, sem execução SQL"}
