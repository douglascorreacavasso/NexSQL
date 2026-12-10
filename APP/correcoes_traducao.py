"""Feedback explicit, exact request, scoped and revision-bound. Never executes SQL."""
import datetime, hashlib, json
import negocio, tradutor_contextual

VERSION='032.1'
def digest(obj):
    return hashlib.sha256(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def ensure(db):
    db.execute('CREATE TABLE IF NOT EXISTS correcoes_traducao (cliente TEXT, ambiente TEXT, dialect TEXT, chave TEXT, rev INTEGER, observado TEXT, recebido TEXT, dados TEXT, PRIMARY KEY(cliente,ambiente,dialect,chave,rev))')
def request(p):
    day=negocio.date(p.get('observado')); dialect=p.get('dialect'); original=p.get('pedido')
    if dialect not in ('mysql','sqlserver') or not isinstance(original,str) or not original.strip() or len(original)>3000:raise ValueError('Pedido e dialeto obrigatórios.')
    consent=p.get('confirm_observed_join') is True
    return day,dialect,original.strip(),consent

def fingerprint(db,c,a,day):
    # Any visible change to knowledge conservatively requires review, even unrelated changes.
    state=[]
    for table in ('casos','metadados','negocio','glossario','dicionario'):
        rows=db.execute(f'SELECT * FROM {table} WHERE cliente=? AND ambiente=? AND observado<=?',(c,a,day))
        state.append((table,sorted(digest(list(row)) for row in rows)))
    return digest([VERSION,state])
def current(db,pk,day=None):
    sql='SELECT rev,observado,recebido,dados FROM correcoes_traducao WHERE cliente=? AND ambiente=? AND dialect=? AND chave=?'
    args=pk
    if day is not None:sql+=' AND observado<=?';args=(*pk,day)
    row=db.execute(sql+' ORDER BY rev DESC LIMIT 1',args).fetchone()
    return unpack(row) if row else None

def unpack(row):
    rev,day,received,raw=row
    return dict(json.loads(raw),rev=rev,observado=day,recebido=received)
def base(db,c,a,p,text):return tradutor_contextual.translate(db,c,a,dict(p,pedido=text))

def preview(db,c,a,p):
    day,dialect,original,consent=request(p); corrected=p.get('corrigido','')
    if not isinstance(corrected,str) or len(corrected)>3000:raise ValueError('Correção até 3000 caracteres.')
    corrected=corrected.strip(); first=base(db,c,a,p,original)
    second=base(db,c,a,p,corrected) if corrected else None
    if corrected and (other:=current(db,(c,a,dialect,digest(corrected)),day)) and other['ativo']:raise ValueError('A alternativa também tem erro registrado; revise-a separadamente.')
    if corrected and (corrected==original or not second['sql'] or (first['sql'] and first['sql']==second['sql'])):raise ValueError('Informe um pedido corrigido distinto que gere um SELECT diferente e suportado.')
    fp=fingerprint(db,c,a,day)
    stamp=digest([c,a,day,dialect,original,consent,corrected,fp,first['sql'],first.get('mensagem'),second['sql'] if second else None])
    return {'original':first,'corrigido':second,'stamp':stamp,'fingerprint':fp,'pedido_corrigido':corrected}

def operate(db,c,a,p):
    day,dialect,original,consent=request(p);pk=(c,a,dialect,digest(original));op=p['action']
    if op=='correction_history':
        return {'versions':[unpack(row) for row in db.execute('SELECT rev,observado,recebido,dados FROM correcoes_traducao WHERE cliente=? AND ambiente=? AND dialect=? AND chave=? ORDER BY rev DESC',pk)]}
    if op=='correction_preview':
        if not db.in_transaction:db.execute('BEGIN')
        out=preview(db,c,a,p); old=current(db,pk,day);out['rev']=old['rev'] if old else 0;return out
    if op!='correction_save' or p.get('confirm') is not True or type(p.get('ativo')) is not bool:raise ValueError('Confirme explicitamente a revisão e a gravação local.')
    reason=p.get('motivo')
    if not isinstance(reason,str) or not reason.strip() or len(reason)>1000:raise ValueError('Motivo obrigatório, até 1000 caracteres.')
    db.execute('BEGIN IMMEDIATE');old=current(db,pk)
    if type(p.get('rev')) is not int or p['rev']!=(old['rev'] if old else 0):raise ValueError('Revisão desatualizada; confira o histórico.')
    if old and day<old['observado']:raise ValueError('Fotografia anterior à última revisão.')
    if p['ativo']:
        out=preview(db,c,a,p)
        if p.get('stamp')!=out['stamp']:raise ValueError('Prévia desatualizada; compare novamente.')
        if p.get('revisado') is not True:raise ValueError('Confirme a revisão do erro e da alternativa, se houver.')
        record={'ativo':True,'pedido_corrigido':out['pedido_corrigido'],'motivo':reason.strip(),'fingerprint':out['fingerprint'],'consent':consent,'original_hash':digest([out['original']['sql'],out['original'].get('mensagem')]),'candidate_hash':digest(out['corrigido']['sql']) if out['corrigido'] else None}
    else:
        if not old:raise ValueError('Não há correção para desativar.')
        record=dict(old,ativo=False,motivo=reason.strip());record={k:v for k,v in record.items() if k not in ('rev','observado','recebido')}
    rev=p['rev']+1
    db.execute('INSERT INTO correcoes_traducao VALUES (?,?,?,?,?,?,?,?)',(*pk,rev,day,datetime.datetime.now(datetime.timezone.utc).isoformat(),json.dumps(record,ensure_ascii=False)))
    return {'rev':rev}

def translate(db,c,a,p):
    first=tradutor_contextual.translate(db,c,a,p)
    day,dialect,original,consent=request(p);pk=(c,a,dialect,digest(original));entry=current(db,pk,day)
    if not entry or not entry['ativo']:return first
    info={'rev':entry['rev'],'observado':entry['observado'],'motivo':entry['motivo'],'estado':'revisar','original_sql':first['sql'],'alternativa':None}
    if entry['consent']==consent and entry['fingerprint']==fingerprint(db,c,a,day) and entry['original_hash']==digest([first['sql'],first.get('mensagem')]):
        if not entry['pedido_corrigido']:info['estado']='erro_registrado'
        else:
            alt=base(db,c,a,p,entry['pedido_corrigido'])
            other=current(db,(c,a,dialect,digest(entry['pedido_corrigido'])),day)
            if not (other and other['ativo']) and alt['sql'] and digest(alt['sql'])==entry['candidate_hash']:
                info.update(estado='correcao_disponivel',alternativa={'pedido':entry['pedido_corrigido'],'sql':alt['sql'],'avisos':alt['avisos']})
    # No silent replacement, and no execution/navigation as original candidate when known error exists.
    return dict(first,sql=None,estado='revisao',mensagem='Erro de tradução registrado; revise a alternativa ou o histórico.',feedback=info)
