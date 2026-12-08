# Gera uma planilha de teste com 3 abas e problemas plantados (Claude, 02/12/2026)
import openpyxl, random, datetime, sys
random.seed(7)
wb=openpyxl.Workbook(); c=wb.active; c.title='Clientes'
c.append(['id','nome','tipo','cpf','cidade','renda','nascimento'])
for i in range(1,301):
    if i in (17,88,140): continue  # buracos na sequência
    tipo='PJ' if i%5==0 else 'PF'
    cpf=None if tipo=='PJ' else f'{i:011d}'
    if i%37==0: cpf='NULL'
    renda=random.randint(1500,20000) if i%23 else 0
    nasc=datetime.date(1960+i%40, 1+i%12, 1+i%27)
    c.append([i,f'Cliente {i}',tipo,cpf,random.choice(['SP','RJ','PR']),renda,nasc])
p=wb.create_sheet('Pedidos'); p.append(['pedido','id','data_pedido','data_entrega','qtd','preco_unit','total','status'])
n=1
for i in range(1,301):
    for k in range((i%4)+ (2 if i%10==0 else 0)):
        d=datetime.date(2026,1+ (n%11 if n%11!=5 else 6),1+n%27)
        e=d+datetime.timedelta(days=random.randint(1,9))
        if n%97==0: e=d-datetime.timedelta(days=3)
        q=random.randint(1,5); pr=round(random.uniform(10,200),2); t=round(q*pr,2)
        if n%53==0: t=t+50
        if n%71==0: q=-q
        p.append([n, i if n%113 else 999, d, e, q, pr, t, random.choice(['ok','ok','cancelado'])]); n+=1
x=wb.create_sheet('Resumo'); x.append(['id','nome','renda'])
for i in range(1,50): x.append([i,f'Cliente {i}' if i!=9 else 'Cliente Nove', random.randint(1500,20000)])
wb.save(sys.argv[1]); print('ok', n)
