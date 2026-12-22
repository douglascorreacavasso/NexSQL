# NexSQL: ordenar sugestões de JOIN por evidência bilateral

O ranking consultivo usa o grafo relacional existente por cliente/ambiente.
Sinais: cobertura bilateral, multiplicidade máxima, pares e chaves nulas no
perfil histórico da população inteira. As revisões explícitas rotulam relações
do mesmo escopo. Um classificador logístico ajusta pesos localmente se houver
ao menos oito registros com as duas classes; não aprende dos caminhos que
está avaliando. Sem perfil compatível em todos os caminhos considerados, mantém
a ordem do grafo e sinaliza abstenção. Não executa SQL, grava dados, promove uma
FK, certifica segurança da junção, nem estima a expansão final de um caminho.

Use a ação `graph_rank` da API local autenticada POST
`/api/investigation/memory`, levando o cliente/ambiente já autorizado,
`from`, `to` e `reviews` com pares `{"edge":"id do grafo","aprovado":true}`.
O cofre e os demais critérios continuam necessários. O endpoint existente
`graph` e o instalador não mudam. A ação nova não se torna o padrão da tela.

## Validação em SQLite

Quatro esquemas de treino (12 revisões), cinco esquemas de holdout
sem etiquetas usadas no treino. A sonda bilateral real teve o total
de pares conferido contra JOIN independente, com SQLite `query_only=ON`.
BFS atual: 1/5 em ordem rotacionada; heurística estática de cobertura e
multiplicidade: 5/5; candidato aprendido: 5/5. Empatou com a regra forte:
fica em laboratório. Fixture sintética; faltam amostra real prospectiva,
filtros de negócio, junções multissalto reais e validação SQL Server/MySQL.
A regressão relevante do motor passou 16/16.

```
PYTHONPATH=APP python APP/testes/test_aprender_joins.py
PYTHONPATH=APP:APP/testes python -m unittest test_aprender_joins test_grafo test_cardinalidade test_estrategias test_memoria_investigativa test_receitas_investigativas
```
