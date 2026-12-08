# V4 — rastreabilidade das vinte melhorias
Base V3 preservada. Novas operações limitadas a dados sintéticos e cópias SQLite importadas. Não habilitar escrita em banco externo.

| ID | Entrega | Limite |
|---|---|---|
| 01 | Auditoria automática de contagens, nulos, vazios, repetições | 40 tabelas × 40 colunas, prazo 5s; não é auditoria completa |
| 02 | Hipóteses por nome de PK | Não prova relação por conteúdo |
| 03 | Nulos, vazios, órfãos e repetições | Não inclui regras de negócio específicas |
| 04 | Propostas por regras locais e comparação multiconjunto | Só SELECT válido, inconclusivo se truncado |
| 05 | EXPLAIN e proposta de índice com rollback | Índice de uma coluna, não executado |
| 06 | Órfãos de FKs declaradas inclusive compostas | SQLite, não inclui relações hipotéticas |
| 07 | Diff de colunas, PK, FK, índices | Sem triggers, views, dados |
| 08 | Proposta ADD/DROP COLUMN | Reversão destrutiva se coluna recebeu dados; não executada |
| 09 | DDL aproximado SQLite/MySQL/SQL Server e JSON tabular | Não é conversor SQL geral; restrições e precisão podem ser perdidas |
| 10 | Formulário de consulta com parâmetros, filtro, junção, ordenação | Sem blocos drag-and-drop |
| 11 | Mapa navegável de relações declaradas | Lista expansível, sem grafo espacial |
| 12 | Perspectivas de auditoria, esquema, consulta, relações e privacidade | Sem motor de inferência universal |
| 13 | Transformação incremental de arrays JSON via CLI | set/remove/copy; 256 MiB, saída nova, sem interface de edição massiva |
| 14 | Dados fictícios determinísticos por semente | Até 1000 linhas, esquema de exemplo |
| 15 | Histórico visual de snapshots com hashes e contagens | Até 10 versões em memória, somente laboratório |
| 16 | Sinalização heurística por nomes de colunas | Não identifica todos dados sensíveis; não é DLP |
| 17 | Supressão conservadora com campos a manter | Não garante anonimato, risco de reidentificação |
| 18 | Exportação JSON dos relatórios | Sem PDF ou agendamento |
| 19 | Propostas locais de correção + catálogo supervisionado V3 | Não inventa nem ativa regras novas autonomamente |
| 20 | Inicializador preservado e receita de build Windows | Não é instalador autossuficiente; build não homologado |

## Testes
`python contrato.py` (regressões e testes focais); `python testes/ciclos_v4.py` (500 mil propriedades determinísticas, 10 famílias, 150 mil ataques); `python testes/test_ui_isolada.py` (opcional Chromium/Playwright). Os ciclos não representam 500 mil bancos completos nem teste de produção. A interface é testada em isolamento, o HTTP em teste separado. Sem homologação de MySQL/SQL Server, Windows, Nerael, BIM ou Triângulo reais. Sem execução de DDL remoto. Ver resultados em TESTES_RESULTADOS.
