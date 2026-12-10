# Caso Real 029 — conversão entre dialetos SQL

## Como utilizar
Abra **SQL → SQL (dialetos)** na barra lateral. Selecione explicitamente origem e destino, cole um SELECT único e clique em **Converter SELECT**. O resultado é um candidato para revisão, não uma consulta homologada. A ferramenta não executa SQL nem envia o texto ao backend. O original permanece intacto. Alterar a origem, destino ou texto invalida o resultado. O candidato pode ser copiado, explicado pela ferramenta 028 ou exportado como JSON (não criptografado, contém trechos de SQL).

## Escopo implementado
Seis perfis: SQL Server 2012+, MySQL 8+, PostgreSQL, Oracle 12c+, SQLite e MariaDB. São 30 direções possíveis dentro do subconjunto de SELECTs suportado. O lexer existente impede substituições dentro de textos e distingue identificadores delimitados. O motor novo registra edições de intervalo e bloqueios, sem substituir o conversor legado de estruturas.

- Identificadores delimitados: colchetes, crases, aspas duplas e escapes duplicados; aspas duplas MySQL/MariaDB são ambíguas e bloqueadas. Nomes não delimitados ficam intactos; case folding e mapeamento físico requerem revisão.
- Paginação principal: TOP inteiro positivo, LIMIT n, LIMIT n OFFSET m, LIMIT m,n (MySQL/MariaDB/SQLite), OFFSET/FETCH e FETCH FIRST/NEXT. Requer ORDER BY explícito; unicidade e collation não são comprovadas. TOP PERCENT, WITH TIES, LIMIT 0, offset sem limite, paginação interna e parâmetros não são suportados.
- Datas: literal ODBC d e DATE ISO válido; gera DATE literal para PostgreSQL/Oracle, CAST AS DATE para SQL Server/MySQL/MariaDB e texto ISO para SQLite. Não traduz horários, timestamp ou fusos; a representação real das colunas exige verificação.
- ISNULL (SQL Server), IFNULL (MySQL/MariaDB/SQLite), NVL (Oracle) de dois argumentos: candidato COALESCE, com alerta sobre tipo, tamanho, coerção e avaliação dos argumentos. Não constitui equivalência geral.
- SELECT, JOINs e subconsultas sem construções bloqueadas são preservados textualmente. O primeiro SELECT real foi reproduzido sem resultados pessoais e convertido estruturalmente em cinco destinos, assumindo o perfil SQL Server como origem para este teste, não como identificação do banco real.
- Bloqueios explícitos: comandos não SELECT, SELECT INTO, lotes, comentários, tokens abertos, funções não mapeadas, operadores específicos, variáveis, UNION/INTERSECT/EXCEPT, CTEs, FULL JOIN para MySQL/MariaDB, CAST de origem, funções de data não mapeadas e outros padrões. Não é parser completo nem garantia de que todo SQL inválido seja rejeitado.

## Referências para paginação
- Microsoft SQL Server: https://learn.microsoft.com/en-us/sql/t-sql/queries/select-order-by-clause-transact-sql
- Oracle 19c: https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/SELECT.html
- MySQL 8: https://dev.mysql.com/doc/refman/8.0/en/select.html
- SQLite: https://www.sqlite.org/lang_select.html

## Validação
- Contrato geral: 43/43 conjuntos aprovados, incluindo `testes/t_dialetos.js`.
- 710 verificações de núcleo: 270 combinações de paginação entre seis dialetos, 30 direções para delimitadores, preservação de literais, datas, funções de NULL, cinco conversões estruturais do caso real e 22 casos de bloqueio. São asserções, não 710 consultas executadas em bancos distintos.
- 120 candidatos executados em SQLite com gabarito Python independente, cobrindo paginação e substituição de NULL em colunas inteiras; três perfis de origem representados estruturalmente (SQL Server, MySQL, Oracle). Nenhum servidor de origem foi executado.
- Interface Chromium inline: conversão, original intacto, exportação JSON, envio ao explicador, invalidação e bloqueio, sem erros de página. Não é teste HTTP/Windows nativo.

## Limites e próxima etapa
Não há validação completa de sintaxe, tipos, funções, conversões implícitas, collation, NULL, semântica de ordenação ou equivalência de resultados entre bancos. SQL Server, MySQL, MariaDB, PostgreSQL e Oracle reais não foram utilizados. Não há suporte a DDL, PL/SQL, procedures, funções específicas arbitrárias, CTEs, operações de conjunto, parâmetros ou paginação interna. Até 100 mil caracteres e 40 níveis de parênteses. O relatório JSON fica aberto e pode conter informações sensíveis. A próxima etapa 030 será validação de equivalência com fotografias, multiplicidades e comparação de resultados entre origem e destino.
