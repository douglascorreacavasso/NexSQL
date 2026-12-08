// SQL · Conteúdo do modo Aula (Claude, 02/12/2026). Do básico ao avançado, SQL Server e MySQL.
// Tipos de exercício: escrever (roda e compara o resultado), escolha, completar, ordenar, erro (achar o erro).
// Texto que muda conforme o banco: D('versão SQL Server', 'versão MySQL').
'use strict';
(function (G) {
  const D = (sqlserver, mysql) => ({ sqlserver, mysql });
  const NIVEIS = [
    {
      id: 'n1', titulo: 'Primeiros passos: SELECT', icone: '🌱',
      teoria: [
        'SELECT escolhe as colunas; FROM diz de qual tabela. É como dizer: "me mostre o NOME e o EMAIL, da tabela CLIENTES".',
        'SELECT * traz todas as colunas (bom para espiar, ruim para relatório).',
        'Você pode dar outro nome à coluna com AS: SELECT nome AS cliente FROM clientes.',
      ],
      exemplo: 'SELECT nome, email\nFROM clientes;',
      exercicios: [
        { tipo: 'escrever', enunciado: 'Mostre o nome e o email de todos os clientes.', gabarito: 'SELECT nome, email FROM clientes', dica: 'SELECT coluna1, coluna2 FROM tabela' },
        { tipo: 'escolha', pergunta: 'O que faz SELECT * FROM produtos?', opcoes: ['Apaga os produtos', 'Mostra todas as colunas de todos os produtos', 'Conta os produtos', 'Mostra só a primeira coluna'], certa: 1, explicacao: 'O * quer dizer "todas as colunas". Sem WHERE, vêm todas as linhas.' },
        { tipo: 'escrever', enunciado: 'Mostre o nome dos produtos e o preço, com a coluna de preço chamada valor.', gabarito: 'SELECT nome, preco AS valor FROM produtos', dica: 'Use AS para renomear.' },
        { tipo: 'completar', pergunta: 'Complete para listar as cidades:', sql: 'SELECT nome, uf ___ cidades', respostas: ['FROM'], explicacao: 'FROM diz de onde vêm os dados.' },
        { tipo: 'ordenar', pergunta: 'Ponha as partes na ordem certa:', pecas: ['SELECT', 'nome, preco', 'FROM', 'produtos'], explicacao: 'Sempre: SELECT … FROM …' },
      ],
    },
    {
      id: 'n2', titulo: 'Filtrar com WHERE', icone: '🔎',
      teoria: [
        'WHERE escolhe quais LINHAS entram. Comparações: = igual, <> diferente, > maior, < menor, >= e <=.',
        'Junte condições com AND (as duas valem) e OR (pelo menos uma vale). Na dúvida, use parênteses.',
        'Texto vai entre aspas simples: \'SP\'. Número vai sem aspas: 100.',
        'Vazio no banco é NULL e se testa com IS NULL / IS NOT NULL (nunca com = NULL).',
      ],
      exemplo: "SELECT nome, preco\nFROM produtos\nWHERE preco > 100;",
      exercicios: [
        { tipo: 'escrever', enunciado: 'Liste o nome dos produtos que custam mais de 100.', gabarito: 'SELECT nome FROM produtos WHERE preco > 100' },
        { tipo: 'escrever', enunciado: 'Liste nome e email dos clientes que NÃO têm email cadastrado.', gabarito: 'SELECT nome, email FROM clientes WHERE email IS NULL', dica: 'Vazio = NULL. Use IS NULL.' },
        { tipo: 'erro', pergunta: 'Esta consulta não devolve nada. Por quê?', sql: 'SELECT nome FROM clientes WHERE email = NULL', opcoes: ['Falta o FROM', 'Com NULL se usa IS NULL, não =', 'email não existe', 'Falta ponto e vírgula'], certa: 1, explicacao: '"= NULL" nunca é verdadeiro: NULL é "sem valor". O certo é IS NULL.' },
        { tipo: 'escrever', enunciado: 'Clientes ativos (ativo = 1) que são VIP (vip = 1): mostre o nome.', gabarito: 'SELECT nome FROM clientes WHERE ativo = 1 AND vip = 1' },
        { tipo: 'escrever', enunciado: "Produtos da categoria 1 ou da categoria 3 que custam menos de 100: mostre nome e preço.", gabarito: 'SELECT nome, preco FROM produtos WHERE (categoria_id = 1 OR categoria_id = 3) AND preco < 100', dica: 'Parênteses no OR!' },
        { tipo: 'escolha', pergunta: 'WHERE a = 1 AND b = 2 OR c = 3 é lido como…', opcoes: ['a = 1 AND (b = 2 OR c = 3)', '(a = 1 AND b = 2) OR c = 3', 'dá erro', 'tanto faz'], certa: 1, explicacao: 'O AND é resolvido antes do OR. Por isso use parênteses.' },
      ],
    },
    {
      id: 'n3', titulo: 'IN, BETWEEN e LIKE', icone: '🎯',
      teoria: [
        "IN (a, b, c) é o mesmo que = a OR = b OR = c: WHERE uf IN ('SP', 'PR').",
        'BETWEEN 10 AND 50 inclui o 10 e o 50. Com data e hora, cuidado: o último dia termina à meia-noite.',
        "LIKE procura um modelo: 'A%' começa com A, '%ão' termina com ão, '%bol%' tem bol no meio. _ vale uma letra.",
      ],
      exemplo: "SELECT nome\nFROM cidades\nWHERE uf IN ('SP', 'PR');",
      exercicios: [
        { tipo: 'escrever', enunciado: "Cidades de SP ou do PR: mostre nome e uf (use IN).", gabarito: "SELECT nome, uf FROM cidades WHERE uf IN ('SP','PR')" },
        { tipo: 'escrever', enunciado: 'Produtos com preço entre 50 e 100 (incluindo os dois): nome e preço.', gabarito: 'SELECT nome, preco FROM produtos WHERE preco BETWEEN 50 AND 100' },
        { tipo: 'escrever', enunciado: "Clientes cujo nome começa com a letra G ou H: só o nome.", gabarito: "SELECT nome FROM clientes WHERE nome LIKE 'G%' OR nome LIKE 'H%'" },
        { tipo: 'escolha', pergunta: "Qual modelo acha 'Caixa de Som' e 'Bola de Futebol', mas não 'Fone Bluetooth'?", opcoes: ["'%de%'", "'C%'", "'%o'", "'_a%'"], certa: 0, explicacao: "Os dois têm ' de ' no meio; 'Fone Bluetooth' não." },
        { tipo: 'completar', pergunta: 'Complete para achar pedidos de março de 2026:', sql: "SELECT id FROM pedidos WHERE data ___ '2026-03-01' AND '2026-03-31'", respostas: ['BETWEEN'], explicacao: 'BETWEEN … AND … pega o intervalo com as pontas.' },
      ],
    },
    {
      id: 'n4', titulo: 'Ordenar e limitar', icone: '🔢',
      teoria: [
        'ORDER BY coluna ordena do menor para o maior; ORDER BY coluna DESC, do maior para o menor.',
        D('No SQL Server, para pegar só as primeiras linhas: SELECT TOP 3 … ORDER BY …', 'No MySQL, para pegar só as primeiras linhas: … ORDER BY … LIMIT 3'),
        'Sem ORDER BY, "as primeiras" podem ser quaisquer linhas.',
      ],
      exemplo: D('SELECT TOP 3 nome, preco\nFROM produtos\nORDER BY preco DESC;', 'SELECT nome, preco\nFROM produtos\nORDER BY preco DESC\nLIMIT 3;'),
      exercicios: [
        { tipo: 'escrever', enunciado: 'Liste nome e preço dos produtos, do mais barato para o mais caro.', gabarito: 'SELECT nome, preco FROM produtos ORDER BY preco', ordem: true },
        { tipo: 'escrever', enunciado: 'Os 3 produtos mais caros: nome e preço.', gabarito: D('SELECT TOP 3 nome, preco FROM produtos ORDER BY preco DESC', 'SELECT nome, preco FROM produtos ORDER BY preco DESC LIMIT 3'), ordem: true },
        { tipo: 'escolha', pergunta: D('No SQL Server, qual pega as 5 primeiras linhas?', 'No MySQL, qual pega as 5 primeiras linhas?'), opcoes: D(['SELECT TOP 5 * FROM t', 'SELECT * FROM t LIMIT 5', 'SELECT FIRST 5 * FROM t', 'SELECT * FROM t TOP 5'], ['SELECT TOP 5 * FROM t', 'SELECT * FROM t LIMIT 5', 'SELECT FIRST 5 * FROM t', 'SELECT * FROM t TOP 5']), certa: D(0, 1), explicacao: 'SQL Server usa TOP no começo; MySQL usa LIMIT no fim.' },
        { tipo: 'escrever', enunciado: 'Clientes ordenados por cidade_id e, dentro da mesma cidade, por nome: mostre nome e cidade_id.', gabarito: 'SELECT nome, cidade_id FROM clientes ORDER BY cidade_id, nome', ordem: true },
      ],
    },
    {
      id: 'n5', titulo: 'Fórmulas dentro do SELECT', icone: '🧮',
      teoria: [
        'Dá para calcular no SELECT: quantidade * preco_unit AS subtotal.',
        'CASE WHEN condição THEN valor … ELSE outro END cria faixas e rótulos.',
        D('Troca vazio por um valor: ISNULL(frete, 0) ou COALESCE(frete, 0).', 'Troca vazio por um valor: IFNULL(frete, 0) ou COALESCE(frete, 0).'),
        'Funções de texto: UPPER, LOWER, ' + 'LEFT, SUBSTRING. De data: YEAR, MONTH, DAY.',
        'Toda coluna calculada deve ganhar um nome com AS.',
      ],
      exemplo: "SELECT nome,\n       preco,\n       CASE WHEN preco >= 100 THEN 'caro' ELSE 'em conta' END AS faixa\nFROM produtos;",
      exercicios: [
        { tipo: 'escrever', enunciado: 'Para cada item de pedido mostre pedido_id e o subtotal (quantidade × preço unitário) com o nome subtotal.', gabarito: 'SELECT pedido_id, quantidade * preco_unit AS subtotal FROM itens_pedido' },
        { tipo: 'escrever', enunciado: "Mostre nome e uma coluna faixa: 'caro' se o preço for 100 ou mais, senão 'em conta'.", gabarito: "SELECT nome, CASE WHEN preco >= 100 THEN 'caro' ELSE 'em conta' END AS faixa FROM produtos" },
        { tipo: 'escrever', enunciado: 'Mostre o id do pedido e o frete, trocando frete vazio por 0 (coluna frete).', gabarito: D('SELECT id, ISNULL(frete, 0) AS frete FROM pedidos', 'SELECT id, IFNULL(frete, 0) AS frete FROM pedidos') },
        { tipo: 'escrever', enunciado: 'Mostre nome e o ano de nascimento de cada cliente (coluna ano).', gabarito: 'SELECT nome, YEAR(nascimento) AS ano FROM clientes' },
        { tipo: 'escolha', pergunta: 'Por que dar nome (AS) a uma coluna calculada?', opcoes: ['Deixa mais rápido', 'Sem nome o resultado fica sem título e quebra view, relatório e Excel', 'É obrigatório no WHERE', 'Não precisa nunca'], certa: 1, explicacao: 'O SQL Server mostra "(No column name)"; numa view ou subconsulta dá erro.' },
        { tipo: 'escolha', pergunta: D('No SQL Server, quanto dá SELECT 7 / 2?', 'No MySQL, quanto dá SELECT 7 / 2?'), opcoes: ['3', '3.5', '4', 'erro'], certa: D(0, 1), explicacao: D('Inteiro dividido por inteiro dá inteiro no SQL Server. Use 7 * 1.0 / 2 para ter 3.5.', 'O MySQL devolve 3.5000. Para inteiro use DIV: 7 DIV 2 = 3.') },
      ],
    },
    {
      id: 'n6', titulo: 'Contar, somar e agrupar', icone: '📊',
      teoria: [
        'COUNT(*) conta linhas; SUM soma; AVG faz a média; MIN e MAX dão o menor e o maior.',
        'GROUP BY coluna: uma linha por valor da coluna, e as contas são feitas dentro de cada grupo.',
        'Toda coluna do SELECT que não está numa conta precisa estar no GROUP BY.',
        'WHERE filtra linhas ANTES de agrupar; HAVING filtra os grupos DEPOIS.',
      ],
      exemplo: 'SELECT cliente_id, COUNT(*) AS pedidos\nFROM pedidos\nGROUP BY cliente_id\nHAVING COUNT(*) >= 2;',
      exercicios: [
        { tipo: 'escrever', enunciado: 'Quantos clientes existem? (uma coluna chamada total)', gabarito: 'SELECT COUNT(*) AS total FROM clientes' },
        { tipo: 'escrever', enunciado: 'Quantos pedidos cada cliente fez: cliente_id e qtd.', gabarito: 'SELECT cliente_id, COUNT(*) AS qtd FROM pedidos GROUP BY cliente_id' },
        { tipo: 'escrever', enunciado: 'Clientes com 2 pedidos ou mais: cliente_id e qtd.', gabarito: 'SELECT cliente_id, COUNT(*) AS qtd FROM pedidos GROUP BY cliente_id HAVING COUNT(*) >= 2' },
        { tipo: 'escrever', enunciado: 'Preço médio dos produtos por categoria: categoria_id e media.', gabarito: 'SELECT categoria_id, AVG(preco) AS media FROM produtos GROUP BY categoria_id' },
        { tipo: 'erro', pergunta: 'Qual o erro?', sql: 'SELECT cliente_id, status, COUNT(*)\nFROM pedidos\nGROUP BY cliente_id', opcoes: ['COUNT(*) precisa de coluna', 'status não está no GROUP BY nem numa conta', 'Falta WHERE', 'GROUP BY vem antes do FROM'], certa: 1, explicacao: 'Cada coluna do SELECT tem de ser do grupo ou um resumo (COUNT, MAX…).' },
        { tipo: 'escolha', pergunta: 'COUNT(email) e COUNT(*) dão o mesmo número?', opcoes: ['Sempre', 'Não: COUNT(email) não conta os emails vazios (NULL)', 'Não: COUNT(*) não conta NULL', 'Só no MySQL'], certa: 1, explicacao: 'COUNT(coluna) ignora NULL. Aqui: 8 clientes, 6 emails.' },
      ],
    },
    {
      id: 'n7', titulo: 'Juntar tabelas: JOIN', icone: '🔗',
      teoria: [
        'INNER JOIN junta as linhas que têm par nas duas tabelas: pedidos com o cliente de cada um.',
        'LEFT JOIN mantém TODAS as linhas da tabela da esquerda, mesmo sem par (as colunas da direita vêm vazias).',
        'A ligação vai no ON: ON p.cliente_id = c.id. Use apelidos curtos (c, p) e escreva sempre c.coluna.',
        'Cuidado: se um lado tem várias linhas para o outro (1 para N), as linhas se multiplicam. Somas podem dobrar!',
      ],
      exemplo: 'SELECT c.nome, p.id AS pedido\nFROM clientes c\nINNER JOIN pedidos p ON p.cliente_id = c.id;',
      exercicios: [
        { tipo: 'escrever', enunciado: 'Liste cada pedido com o nome do cliente: id do pedido e nome.', gabarito: 'SELECT p.id, c.nome FROM pedidos p INNER JOIN clientes c ON c.id = p.cliente_id' },
        { tipo: 'escrever', enunciado: 'Liste TODOS os clientes e a cidade (nome da cidade), mesmo quem não tem cidade: nome do cliente e nome da cidade.', gabarito: 'SELECT c.nome, ci.nome FROM clientes c LEFT JOIN cidades ci ON ci.id = c.cidade_id' },
        { tipo: 'escrever', enunciado: 'Clientes que nunca fizeram pedido: só o nome (dica: LEFT JOIN + IS NULL).', gabarito: 'SELECT c.nome FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL' },
        { tipo: 'escrever', enunciado: 'Total vendido por categoria (soma de quantidade × preço unitário dos itens): nome da categoria e total.', gabarito: 'SELECT ca.nome, SUM(i.quantidade * i.preco_unit) AS total FROM itens_pedido i JOIN produtos pr ON pr.id = i.produto_id JOIN categorias ca ON ca.id = pr.categoria_id GROUP BY ca.nome' },
        { tipo: 'escolha', pergunta: 'LEFT JOIN pedidos p … WHERE p.status = \'entregue\'. O que acontece com os clientes sem pedido?', opcoes: ['Aparecem com status vazio', 'Somem: o WHERE corta as linhas com NULL, e o LEFT vira INNER', 'Dá erro', 'Aparecem duas vezes'], certa: 1, explicacao: 'Para manter, ponha a condição no ON: LEFT JOIN pedidos p ON p.cliente_id = c.id AND p.status = \'entregue\'.' },
        { tipo: 'escrever', enunciado: 'Cada vendedor com o nome do seu gerente (auto-relacionamento): vendedor e gerente. Inclua quem não tem gerente.', gabarito: 'SELECT v.nome AS vendedor, g.nome AS gerente FROM vendedores v LEFT JOIN vendedores g ON g.id = v.gerente_id' },
      ],
    },
    {
      id: 'n8', titulo: 'Subconsultas e WITH (CTE)', icone: '🪆',
      teoria: [
        'Uma consulta pode ficar dentro de outra: WHERE id IN (SELECT cliente_id FROM pedidos).',
        'EXISTS (SELECT 1 …) pergunta "existe pelo menos uma linha?" e é seguro com NULL; NOT IN com NULL na lista não devolve nada.',
        'WITH nome AS (SELECT …) cria uma tabela temporária com nome, que deixa consultas grandes legíveis.',
      ],
      exemplo: "WITH totais AS (\n  SELECT pedido_id, SUM(quantidade * preco_unit) AS total\n  FROM itens_pedido GROUP BY pedido_id\n)\nSELECT * FROM totais WHERE total > 200;",
      exercicios: [
        { tipo: 'escrever', enunciado: 'Nome dos clientes que têm algum pedido entregue (use IN ou EXISTS).', gabarito: "SELECT nome FROM clientes WHERE id IN (SELECT cliente_id FROM pedidos WHERE status = 'entregue')" },
        { tipo: 'escrever', enunciado: 'Produtos mais caros que a média de preço: nome e preço.', gabarito: 'SELECT nome, preco FROM produtos WHERE preco > (SELECT AVG(preco) FROM produtos)' },
        { tipo: 'escrever', enunciado: 'Com WITH: calcule o total de cada pedido (pedido_id, total) e mostre só os acima de 200.', gabarito: 'WITH t AS (SELECT pedido_id, SUM(quantidade * preco_unit) AS total FROM itens_pedido GROUP BY pedido_id) SELECT pedido_id, total FROM t WHERE total > 200' },
        { tipo: 'escolha', pergunta: 'Por que NOT EXISTS costuma ser mais seguro que NOT IN (SELECT …)?', opcoes: ['É mais curto', 'Se a subconsulta trouxer um NULL, NOT IN não devolve nada', 'NOT IN não existe no MySQL', 'Não há diferença'], certa: 1, explicacao: 'x NOT IN (1, NULL) é "desconhecido" para todo x.' },
      ],
    },
    {
      id: 'n9', titulo: 'Funções de janela (ranking)', icone: '🏆',
      teoria: [
        'Funções de janela calculam olhando outras linhas SEM juntar tudo numa linha só.',
        'ROW_NUMBER() OVER (ORDER BY preco DESC) numera 1, 2, 3…; RANK empata e pula; DENSE_RANK empata sem pular.',
        'PARTITION BY recomeça a conta a cada grupo: o produto mais caro DE CADA categoria.',
        'SUM(x) OVER (ORDER BY data) dá o acumulado. Funciona no SQL Server e no MySQL 8+.',
      ],
      exemplo: 'SELECT nome, categoria_id, preco,\n       ROW_NUMBER() OVER (PARTITION BY categoria_id ORDER BY preco DESC) AS posicao\nFROM produtos;',
      exercicios: [
        { tipo: 'escrever', enunciado: 'Numere os produtos do mais caro ao mais barato: nome, preço e posicao (ROW_NUMBER).', gabarito: 'SELECT nome, preco, ROW_NUMBER() OVER (ORDER BY preco DESC) AS posicao FROM produtos' },
        { tipo: 'escrever', enunciado: 'O produto mais caro de cada categoria: categoria_id, nome e preço (dica: ROW_NUMBER com PARTITION BY numa CTE e filtre posição 1).', gabarito: 'WITH r AS (SELECT categoria_id, nome, preco, ROW_NUMBER() OVER (PARTITION BY categoria_id ORDER BY preco DESC) AS pos FROM produtos) SELECT categoria_id, nome, preco FROM r WHERE pos = 1' },
        { tipo: 'escolha', pergunta: 'Preços 100, 90, 90, 80. Qual a posição do 80 com RANK() e com DENSE_RANK()?', opcoes: ['4 e 3', '3 e 3', '4 e 4', '3 e 4'], certa: 0, explicacao: 'RANK pula depois do empate (1,2,2,4); DENSE_RANK não (1,2,2,3).' },
        { tipo: 'escrever', enunciado: 'Frete acumulado dos pedidos pela data: id, data e acumulado (SUM do frete OVER ORDER BY data).', gabarito: 'SELECT id, data, SUM(frete) OVER (ORDER BY data) AS acumulado FROM pedidos' },
      ],
    },
    {
      id: 'n10', titulo: 'Mudar dados com segurança', icone: '🛡️',
      teoria: [
        'INSERT INTO tabela (colunas) VALUES (valores) acrescenta linhas.',
        'UPDATE tabela SET coluna = valor WHERE … muda linhas. SEM WHERE muda TODAS.',
        'DELETE FROM tabela WHERE … apaga. SEM WHERE apaga TODAS.',
        'Antes, rode o SELECT com o mesmo WHERE e confira quantas linhas são. Use transação: ' + 'BEGIN TRAN / START TRANSACTION … e só depois COMMIT (ou ROLLBACK para desfazer).',
      ],
      exemplo: D("BEGIN TRAN;\nUPDATE produtos SET preco = preco * 1.10 WHERE categoria_id = 1;\n-- confira com SELECT antes de confirmar\nCOMMIT;", "START TRANSACTION;\nUPDATE produtos SET preco = preco * 1.10 WHERE categoria_id = 1;\n-- confira com SELECT antes de confirmar\nCOMMIT;"),
      exercicios: [
        { tipo: 'escolha', pergunta: 'UPDATE clientes SET ativo = 0 — o que acontece?', opcoes: ['Desativa um cliente', 'Desativa TODOS os clientes', 'Dá erro sem WHERE', 'Nada'], certa: 1, explicacao: 'Sem WHERE, o UPDATE vale para todas as linhas.' },
        { tipo: 'ordenar', pergunta: 'Monte o comando que aumenta 10% os produtos da categoria 1:', pecas: ['UPDATE produtos', 'SET preco = preco * 1.10', 'WHERE categoria_id = 1'], explicacao: 'UPDATE tabela, SET o quê, WHERE quais.' },
        { tipo: 'completar', pergunta: 'Complete para desfazer tudo dentro da transação:', sql: D('BEGIN TRAN; DELETE FROM pedidos WHERE id = 103; ___;', 'START TRANSACTION; DELETE FROM pedidos WHERE id = 103; ___;'), respostas: ['ROLLBACK', 'ROLLBACK TRAN', 'ROLLBACK TRANSACTION'], explicacao: 'ROLLBACK desfaz; COMMIT confirma.' },
        { tipo: 'erro', pergunta: 'Qual o problema?', sql: "INSERT INTO cidades (id, nome, uf)\nVALUES (6, 'Santos')", opcoes: ['Faltou o valor da uf: 3 colunas e 2 valores', 'cidades não aceita INSERT', 'Texto com aspas duplas', 'Falta WHERE'], certa: 0, explicacao: 'Cada coluna listada precisa de um valor, na mesma ordem.' },
        { tipo: 'escolha', pergunta: 'TRUNCATE TABLE x e DELETE FROM x:', opcoes: ['São iguais', 'TRUNCATE apaga tudo de uma vez, sem WHERE, mais rápido; DELETE apaga linha a linha e aceita WHERE', 'DELETE apaga a tabela', 'TRUNCATE só no MySQL'], certa: 1, explicacao: 'TRUNCATE esvazia; DROP é que apaga a tabela.' },
      ],
    },
    {
      id: 'n11', titulo: 'Views', icone: '🪟',
      teoria: [
        'VIEW é uma consulta guardada com nome. Depois é só SELECT * FROM minha_view, como se fosse tabela.',
        'Ela não guarda dados: roda a consulta toda vez. Serve para esconder complexidade e dar acesso só ao que se quer.',
        D('No SQL Server: CREATE VIEW nome AS SELECT … (sem ORDER BY dentro). Para mudar: ALTER VIEW ou CREATE OR ALTER VIEW.', 'No MySQL: CREATE VIEW nome AS SELECT …. Para mudar: CREATE OR REPLACE VIEW.'),
        'Liste as colunas na view (evite SELECT *).',
      ],
      exemplo: "CREATE VIEW vw_pedidos_entregues AS\nSELECT p.id, c.nome, p.data\nFROM pedidos p\nJOIN clientes c ON c.id = p.cliente_id\nWHERE p.status = 'entregue';",
      exercicios: [
        { tipo: 'ordenar', pergunta: 'Monte a view de produtos sem estoque:', pecas: ['CREATE VIEW vw_sem_estoque AS', 'SELECT id, nome', 'FROM produtos', 'WHERE estoque = 0'], explicacao: 'CREATE VIEW nome AS e depois o SELECT normal.' },
        { tipo: 'escolha', pergunta: 'Uma view guarda os dados?', opcoes: ['Sim, uma cópia', 'Não, ela roda a consulta toda vez que é usada', 'Só no MySQL', 'Só as 100 primeiras linhas'], certa: 1, explicacao: 'View comum é só a consulta guardada. (Existe "view indexada/materializada", que é outro assunto.)' },
        { tipo: 'escolha', pergunta: D('Para mudar uma view que já existe no SQL Server:', 'Para mudar uma view que já existe no MySQL:'), opcoes: D(['CREATE OR ALTER VIEW', 'UPDATE VIEW', 'REPLACE TABLE', 'MODIFY VIEW'], ['CREATE OR REPLACE VIEW', 'UPDATE VIEW', 'ALTER TABLE', 'MODIFY VIEW']), certa: 0, explicacao: D('SQL Server 2016 SP1+: CREATE OR ALTER. Antes: ALTER VIEW.', 'MySQL: CREATE OR REPLACE VIEW (ou ALTER VIEW).') },
        { tipo: 'erro', pergunta: D('No SQL Server, por que esta view dá erro?', 'Qual o risco desta view?'), sql: 'CREATE VIEW vw_produtos AS\nSELECT * FROM produtos\nORDER BY preco', opcoes: D(['ORDER BY não é aceito em view sem TOP', 'Falta WHERE', 'View não aceita *', 'Nome inválido'], ['A ordem não é garantida e o * congela as colunas', 'Falta WHERE', 'View não aceita FROM', 'Nome inválido']), certa: 0, explicacao: 'Ordene no SELECT que usa a view, e liste as colunas.' },
      ],
    },
    {
      id: 'n12', titulo: 'Procedures', icone: '⚙️',
      teoria: [
        'PROCEDURE é um programinha guardado no banco, com parâmetros.',
        D('SQL Server: CREATE PROCEDURE nome @id INT AS BEGIN … END. Roda com EXEC nome @id = 5.', 'MySQL: CREATE PROCEDURE nome(IN p_id INT) BEGIN … END. Roda com CALL nome(5). No cliente, troque o DELIMITER antes: DELIMITER $$ … END $$ DELIMITER ;'),
        D('Parâmetro de saída: @total INT OUTPUT.', 'Parâmetro de saída: OUT p_total INT.'),
        'Dentro dela podem ir vários comandos, IF, variáveis e transação.',
      ],
      exemplo: D("CREATE PROCEDURE sp_pedidos_do_cliente\n    @cliente_id INT\nAS\nBEGIN\n    SET NOCOUNT ON;\n    SELECT id, data, status\n    FROM pedidos\n    WHERE cliente_id = @cliente_id;\nEND;\n\nEXEC sp_pedidos_do_cliente @cliente_id = 1;", "DELIMITER $$\nCREATE PROCEDURE sp_pedidos_do_cliente(IN p_cliente_id INT)\nBEGIN\n    SELECT id, data, status\n    FROM pedidos\n    WHERE cliente_id = p_cliente_id;\nEND $$\nDELIMITER ;\n\nCALL sp_pedidos_do_cliente(1);"),
      exercicios: [
        { tipo: 'escolha', pergunta: D('Como se roda uma procedure no SQL Server?', 'Como se roda uma procedure no MySQL?'), opcoes: D(['EXEC nome @p = 1', 'CALL nome(1)', 'RUN nome', 'SELECT nome()'], ['EXEC nome @p = 1', 'CALL nome(1)', 'RUN nome', 'SELECT nome()']), certa: D(0, 1), explicacao: 'SQL Server: EXEC. MySQL: CALL.' },
        { tipo: 'ordenar', pergunta: D('Monte a procedure (SQL Server):', 'Monte a procedure (MySQL):'), pecas: D(['CREATE PROCEDURE sp_estoque_baixo @limite INT', 'AS', 'BEGIN', 'SELECT nome FROM produtos WHERE estoque < @limite;', 'END'], ['CREATE PROCEDURE sp_estoque_baixo(IN p_limite INT)', 'BEGIN', 'SELECT nome FROM produtos WHERE estoque < p_limite;', 'END']), explicacao: 'Cabeçalho com parâmetros, corpo entre BEGIN e END.' },
        { tipo: 'completar', pergunta: D('Parâmetro que devolve valor (SQL Server):', 'Parâmetro que devolve valor (MySQL):'), sql: D('CREATE PROCEDURE sp_total @cliente INT, @total DECIMAL(10,2) ___ AS …', 'CREATE PROCEDURE sp_total(IN p_cliente INT, ___ p_total DECIMAL(10,2)) …'), respostas: D(['OUTPUT', 'OUT'], ['OUT', 'INOUT']), explicacao: D('OUTPUT marca o parâmetro de saída.', 'OUT marca o parâmetro de saída.') },
        { tipo: 'erro', pergunta: 'Esta procedure é de MySQL. O que está errado?', sql: 'CREATE PROCEDURE sp_x @id INT\nBEGIN\n  SELECT * FROM clientes WHERE id = @id;\nEND', opcoes: ['No MySQL o parâmetro não tem @ e vai entre parênteses: sp_x(IN p_id INT)', 'Falta GO', 'Procedure não aceita SELECT', 'Falta COMMIT'], certa: 0, explicacao: '@ é do SQL Server (ou variável de sessão no MySQL).' },
        { tipo: 'escolha', pergunta: 'Para que serve SET NOCOUNT ON no SQL Server?', opcoes: ['Desliga as contagens', 'Não manda a mensagem "N linhas afetadas" a cada comando', 'Impede COUNT(*)', 'Liga o modo seguro'], certa: 1, explicacao: 'Deixa a procedure mais limpa e às vezes mais rápida para programas que a chamam.' },
      ],
    },
    {
      id: 'n13', titulo: 'SQL Server × MySQL', icone: '⚖️',
      teoria: [
        'Limitar: TOP n (SQL Server) × LIMIT n (MySQL).',
        'Vazio por valor: ISNULL(a, b) × IFNULL(a, b). COALESCE funciona nos dois.',
        'Agora: GETDATE() × NOW(). Tamanho do texto: LEN() × CHAR_LENGTH().',
        'Nome com espaço: [nome da coluna] × `nome da coluna`.',
        'Juntar texto: a + b ou CONCAT × CONCAT (no MySQL, + soma números!).',
        'Número automático: IDENTITY(1,1) × AUTO_INCREMENT.',
      ],
      exemplo: "-- SQL Server\nSELECT TOP 5 [nome], ISNULL(email, '-') FROM clientes;\n-- MySQL\nSELECT `nome`, IFNULL(email, '-') FROM clientes LIMIT 5;",
      exercicios: [
        { tipo: 'escolha', pergunta: 'Qual funciona nos DOIS bancos para trocar NULL?', opcoes: ['ISNULL', 'IFNULL', 'COALESCE', 'NVL'], certa: 2, explicacao: 'COALESCE é do padrão SQL.' },
        { tipo: 'escolha', pergunta: "No MySQL, SELECT 'Ana' + ' Souza' dá…", opcoes: ["'Ana Souza'", '0 (tenta somar como números)', 'erro', 'NULL'], certa: 1, explicacao: 'No MySQL, + é só soma. Use CONCAT.' },
        { tipo: 'escolha', pergunta: 'O equivalente de AUTO_INCREMENT no SQL Server é…', opcoes: ['SERIAL', 'IDENTITY(1,1)', 'AUTONUMBER', 'SEQUENCE AUTO'], certa: 1, explicacao: 'IDENTITY(início, passo).' },
        { tipo: 'completar', pergunta: 'Passe para MySQL: SELECT TOP 3 nome FROM produtos ORDER BY preco DESC', sql: 'SELECT nome FROM produtos ORDER BY preco DESC ___ 3', respostas: ['LIMIT'], explicacao: 'MySQL: LIMIT no fim.' },
        { tipo: 'escrever', enunciado: 'Escreva no banco escolhido: os 2 clientes mais novos (maior nascimento): nome e nascimento.', gabarito: D('SELECT TOP 2 nome, nascimento FROM clientes ORDER BY nascimento DESC', 'SELECT nome, nascimento FROM clientes ORDER BY nascimento DESC LIMIT 2'), ordem: true },
      ],
    },
    {
      id: 'n14', titulo: 'Investigar dados repetidos', icone: '🕵️',
      teoria: [
        'Linha "duplicada" quase sempre nasce de um JOIN 1 para N: cada pedido tem vários itens, então o pedido se repete.',
        'Para achar repetidos: GROUP BY nas colunas + HAVING COUNT(*) > 1.',
        'DISTINCT esconde a repetição, mas não a causa: somas feitas antes continuam erradas.',
        'Se só precisa saber se existe, use EXISTS em vez de JOIN.',
      ],
      exemplo: 'SELECT cliente_id, COUNT(*) AS vezes\nFROM pedidos\nGROUP BY cliente_id\nHAVING COUNT(*) > 1;',
      exercicios: [
        { tipo: 'escrever', enunciado: 'Quais pedidos aparecem mais de uma vez em itens_pedido? pedido_id e vezes.', gabarito: 'SELECT pedido_id, COUNT(*) AS vezes FROM itens_pedido GROUP BY pedido_id HAVING COUNT(*) > 1' },
        { tipo: 'escolha', pergunta: 'SELECT c.nome FROM clientes c JOIN pedidos p ON p.cliente_id = c.id — por que a Ana aparece 3 vezes?', opcoes: ['Erro no banco', 'Ela tem 3 pedidos: o JOIN repete o cliente para cada pedido', 'Falta ORDER BY', 'O nome está repetido na tabela'], certa: 1, explicacao: 'JOIN 1 para N multiplica as linhas do lado "1".' },
        { tipo: 'escrever', enunciado: 'Nome dos clientes que têm pedido, SEM repetir e SEM usar DISTINCT (use EXISTS).', gabarito: 'SELECT c.nome FROM clientes c WHERE EXISTS (SELECT 1 FROM pedidos p WHERE p.cliente_id = c.id)' },
      ],
    },
  ];
  G.SQLAulaConteudo = { NIVEIS, D };
})(typeof window !== 'undefined' ? window : globalThis);
