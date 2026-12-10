# Caso Real 027 — Tradução contextual de português para SQL

## Uso
Na barra lateral, abra **Português → SQL (cliente)** ou use **Traduzir objetivo para SQL** em Casos e memória. Informe cliente, ambiente, fotografia e dialeto. Importe antes o catálogo de metadados ou grave casos com linhagem e relações. Cadastre os termos do glossário que deseja usar. O botão produz um SELECT candidato, fonte da informação, avisos e decisões. Nenhuma consulta é executada no banco por esta ferramenta.

## Gramática suportada
Ação (listar/mostrar/trazer/contar/somar/média de/maior valor de/menor valor de) + colunas ou alvo da agregação + `de tabela` + `com junção interna|esquerda` + `onde` + `por` + `ordenar por`. Cláusulas opcionais nessa ordem. Colunas separadas por vírgula ou `e`; filtros adicionais separados por `e também`. Comparações, BETWEEN, IS NULL e IS NOT NULL; números, datas ISO e textos entre aspas duplas. COUNT DISTINCT por coluna, SUM/AVG com tipo numérico conhecido, MAX/MIN, GROUP BY e ordenação simples. `classificação NOME` usa contrato de negócio binário confirmado. O catálogo da fotografia tem precedência sobre observações SQL. JOIN direto único, inclusive composto, até duas tabelas; relação meramente observada exige confirmação explícita. Identificadores conhecidos são delimitados segundo o dialeto; textos têm aspas simples duplicadas e prefixo N no SQL Server. Sintaxe desconhecida, ambiguidade, relação ausente e contexto sem evidência retornam pedido de revisão, sem candidato.

## Exemplos sintéticos
- Listar funcionário, remuneração de tabela Pessoa com junção esquerda
- Contar registros de tabela Pessoa
- Somar remuneração onde data de início entre 2026-01-01 e 2026-01-31
- Somar remuneração por Folha.empresa ordenar por resultado decrescente

## Validação
- 8 métodos unittest específicos, com vários subcasos de rejeição e execução de SELECTs MySQL compatíveis com SQLite em catálogo sintético; inclui JOIN composto, classificação, datas, contexto, versões e formatação SQL Server.
- 40 conjuntos do contrato de regressão aprovados (arquivo CASO_REAL_027_CONTRATO.json).
- Bateria linguística da 026 reexecutada: 8/8, contra 5/8; os três exemplos antes falhos foram incorporados aos padrões, portanto não são inéditos nesta versão.
- Chromium inline com bridge para backend Python real: geração de JOIN, invalidação, ambiguidade e isolamento. Não homologou rede HTTP nesta execução nem Windows nativo.

## Limites e segurança
Gramática controlada, não interpretação irrestrita. Não gera subconsultas, OR arbitrário, múltiplos JOINs, janelas, HAVING ou filtros temporais implícitos. Não recupera automaticamente as condições funcionais de consultas antigas. A classificação de negócio é um contrato cadastrado, não uma comprovação de processamento. Catálogo e JOIN observados não asseguram cardinalidade atual; conferir antes de executar. SQL Server validado estruturalmente, não executado no SQL Server real; MySQL também não homologado nativamente. A ferramenta não salva automaticamente nem executa o SQL produzido. O cofre opcional existente continua disponível. Não use a aprovação nos testes como certificação de equivalência universal.
