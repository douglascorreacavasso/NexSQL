# Caso Real 013 — investigação preventiva

## Fluxo
1. Abra Casos e memória, informe cliente e ambiente e clique Abrir contexto.
2. Selecione a data dos dados e cole o SELECT completo; não precisa executar nem fornecer resultado.
3. Clique Investigar antes de executar. Leia severidade, escopo/token, explicação e próximo passo.
4. Informe objetivo e, se disponível, chave; clique Montar plano com este SQL para usar os motores existentes. Nenhum SELECT é enviado ao banco pelo preventivo.
5. Refaça a pré-análise após editar o SQL ou mudar de contexto/data. O relatório é transitório, não é gravado como evidência. As evidências e testes do plano continuam sujeitos às revisões anteriores.

## Núcleo
`APP/web/js/nucleo/preventivo.js` usa lexer, estrutura e linhagem existentes. Interpretação conservadora de conjuntos de valores possíveis (TRUE, FALSE, UNKNOWN), NOT, AND, OR e parênteses, com tratamento do AND de BETWEEN, comparações simples, IS NULL/IS NOT NULL e constantes inteiras pequenas. Substitui referências qualificadas simples do lado opcional por NULL para avaliar rejeição de extensão nula. Expressões não reconhecidas devolvem todas as possibilidades. Não é parser completo nem prova de equivalência SQL. Pressupõe SQL padrão e parâmetros já substituídos; configurações/dialetos diferentes podem mudar semântica (por exemplo, tratamento de texto vazio ou ANSI_NULLS legado). Alertas sobre MAX/MIN, BETWEEN, CASE, NULL, parâmetros opcionais, curingas, nomes de saída repetidos, junções amplas, multiplicidade e LIKE inicial são triagem; não diagnosticam desempenho ou erro funcional.

## Histórico
Consulta grafo SQLite do contexto ativo via API existente. Só associa perfis a relações físicas com nomes e pares de colunas exatos, ajustando a direção. Escolhe perfil mais recente não posterior à data investigada, por data e recebimento. Não usa perfil futuro nem relações com colunas diferentes. Perfis descrevem fontes inteiras, não a população filtrada. Indícios não comprovam multiplicação ou perda no SELECT atual. O relatório não é salvo como evidência; somente o fluxo investigativo existente salva resultados mediante autorização. Não cria novos testes próprios: encaminha ao planejador existente.

## Verificação
- `python APP/contrato.py` executado a partir da raiz ou `cd APP && python contrato.py`: 23 conjuntos aprovados, incluindo `t_preventivo.js`.
- 400 expressões compostas, 5 valores de A.id cada, com B.id nulo: 2.000 verificações em SQLite de que o conjunto conservador inclui o valor observado. Também testa caso real estrutural anonimizado, direção, data e pares de chaves históricos, comandos fora do escopo.
- `python APP/testes/test_ui_preventivo.py`: Chromium aprovou pré-análise sem dados, preservação do SQL, invalidação ao editar, nova análise e transição para o planejador; API local simulada pelo dispatch real em banco temporário.
- Relatórios em RESULTADOS_TESTES/CASO_REAL_013_CONTRATO.json e CASO_REAL_013_UI.txt.

## Limites
Não valida sintaxe integral, collation, funções específicas, CTEs recursivas, custo/índices, execução real ou lógica de negócio. Pode não detectar contradições envolvendo expressões/variáveis, funções e comparações entre colunas. Não é ferramenta de autorização nem sandbox de execução. Sem teste em Windows nativo ou banco de produção. O uso de severidades é heurístico; ausência de alertas não é aprovação. Perfis históricos precisam de revalidação, inclusive após alterações de esquema. Não muda política de armazenamento anterior.
