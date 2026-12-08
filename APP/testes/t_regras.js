const C=require('./carregar.js');
const casos=[
 ["selct nome form clientes where id = null", 'sqlserver'],
 ["SELECT c.nome, COUNT(*), SUM(p.valor) FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.status = 'ok' AND c.ativo=1 OR c.vip=1 LIMIT 10", 'sqlserver'],
 ["SELECT TOP 5 a.nome b.cidade, x.y FROM clientes a, pedidos b", 'mysql'],
 ["UPDATE clientes SET ativo = 0", 'mysql'],
 ["SELECT nome, cidade, COUNT(*) AS qtd FROM clientes GROUP BY nome HAVING COUNT(*) > 1 ORDER BY 3", 'sqlserver'],
 ["SELECT * FROM pedidos WHERE YEAR(data) = 2024 AND cliente_id NOT IN (SELECT id FROM bloqueados) AND nome LIKE '%ana' AND total > 1/2", 'sqlserver'],
 ["CREATE VIEW v AS SELECT * FROM t ORDER BY x", 'sqlserver'],
 ["CREATE PROCEDURE sp(IN p_id INT) BEGIN SELECT * FROM t WHERE id = p_id; END", 'mysql'],
 ["SELECT `nome`, IFNULL(x,0), NOW() FROM `clientes`", 'sqlserver'],
];
for(const [sql,d] of casos){const r=C.SQLRegras.verificar(sql,{dialeto:d});console.log('\n### '+sql+' ['+d+']');for(const a of r.achados)console.log(` [${a.nivel}] ${a.regra}: ${a.msg}${a.troca?' (corrige)':''}`);const ap=C.SQLRegras.aplicarTrocas(sql,r.achados);console.log(' >> '+ap.sql);}
