# NexSQL — evolução 034: operações avançadas em português → SQL

Pacote integral a partir da V033. Preserva os módulos anteriores, o esquema de memória e a distribuição. Não inclui dados de clientes. A nova sintaxe é controlada, e não interpretação irrestrita de linguagem natural.

## Como usar
Em Português → SQL (cliente), selecione contexto, fotografia e dialeto. Use nomes confirmados no catálogo ou glossário. Os exemplos na interface são modelos, não afirmações sobre a estrutura real do cliente.

| Operação | Exemplo com esquema sintético |
|---|---|
| NOT EXISTS | Listar funcionário sem correspondência em tabela Folha |
| EXISTS | Listar funcionário com correspondência em tabela Folha |
| Top N | Listar remuneração onde remuneração não nulo ordenar por remuneração decrescente limitar a 3 |
| Último por grupo | Listar últimos registros de Folha.pessoa, Folha.empresa, remuneração, data de início por Folha.pessoa e Folha.empresa usando data data de início mantendo empates |
| DISTINCT | Listar distintos funcionário |
| OR agrupado | Listar funcionário onde matrícula igual a 1 ou também matrícula igual a 2 e também Pessoa.empresa igual a 1 |
| Acumulado | Listar total acumulado de remuneração por data data de início |
| Contagem de grupos | Contar grupos de Folha.pessoa e Folha.empresa de tabela Folha tendo contagem maior que 1 |
| HAVING | Contar registros de tabela Folha por Folha.empresa tendo resultado maior que 1 |
| Comparação temporal | Comparar soma de remuneração por data data de início entre 2026-01-01 e 2026-01-31 com 2026-02-01 e 2026-02-28 |

O resultado inclui um registro estruturado parcial de intenção, visível em detalhes no tradutor. A construção utiliza as referências conhecidas, sem executar SQL. EXISTS e NOT EXISTS usam todas as chaves do vínculo direto. A contagem de grupos não pressupõe que os grupos sejam pessoas. Agrupe por todas as chaves relevantes. Último por grupo mantém empates e ignora datas nulas. Acumulado agrega por dia antes da janela. Comparação de períodos exige datas ISO explícitas, inclusivas e não sobrepostas; sem valores não nulos o resultado é NULL. Funções de janela requerem MySQL 8+. Top N exige ordenação, mas empates podem tornar a seleção não determinística. Operações temporais especializadas exigem tipo DATE conhecido; não assumem a semântica de timestamps.

## Testes executados
- 360 comparações diferenciais SQLite: 12 pedidos avançados × 30 populações sintéticas, incluindo populações vazias, nulos, duplicidades e empates. Consultas de referência escritas separadamente; multiconjunto e ordenação quando explicitada.
- 15 pedidos inválidos verificados, teste estrutural TOP SQL Server e isolamento de clientes.
- 49/49 conjuntos de regressão do contrato, execução paralela. Relatório `RESULTADOS_TESTES/CASO_REAL_034_REGRESSAO.json`.
- Chromium: 12 pedidos avançados, exibição da intenção, rejeição sem ordenação, limpeza e isolamento. HTML local e ponte para memória Python, não navegação HTTP real. Relatório `RESULTADOS_TESTES/CASO_REAL_034_UI.txt`.

## Limites e decisões
As oito operações ausentes na V033 agora têm representação em sintaxe explícita; os oito enunciados livres originais continuam fora da gramática (regressão histórica preservada). A representação de intenção é parcial, não uma AST SQL universal. A tradução contextual segue limitada a duas tabelas e aos perfis MySQL/SQL Server. As novas consultas foram executadas apenas em SQLite, não em servidores MySQL ou SQL Server; não houve homologação Windows nativo. Nenhuma consulta do cliente foi executada. Não implementa as etapas 035–039. O pacote mantém o instalador existente, não um executável recém-compilado para Windows.
