# Auditoria e status de implementação — item 27

Data: 08/12/2026. Fonte de requisitos: LISTA DESENVOLVER DOMINGO 9.00 — ENGENHARIA E CONTINUIDADE, item 27, pesquisa profunda e plano de construção. Fonte de código: RAR fornecido pelo usuário. Regra zero: o código real prevalece sobre o estado histórico; não reconstruir o que já funciona.

## Inventário inicial
- Núcleo JS real: lexer, estrutura, formatador, regras, explicador, esquema_parser, descrever, motor, tabela, investigar, planilha, xlsx.
- Módulos existentes: início, aula, esquema, investigar. Curso com exercícios, XP e dois dialetos. O motor de consulta do curso é simulador, não servidor MySQL.
- Referências sem arquivo: modulos/planilha.js, modulos/ajuda.js, tour.js e tour_sql.js.
- TELAS_V2: 18 mockups e PNGs, com documentação de navegação. Não constituíam 18 telas de produção.
- Não havia servidor, backend SQL real no aplicativo, banco de teste persistente, conector real, JSON editável, exportador XLSX, snapshots de alteração, grafo ou inicializador.

## Lista de desenvolvimento e estado
| ID | Lacuna ou melhoria | Implementação / evidência | Status |
|---|---|---|---|
| 01 | Restaurar módulos ausentes | planilha.js, ajuda.js, tour.js, tour_sql.js | Feito |
| 02 | Preservar análise SQL e aulas | Motores originais; 68 gabaritos reexecutados | Feito |
| 03 | Corrigir comparação de células/linhas | motor.js e compare no servidor: tipos, multiplicidade, fronteiras e ordem | Feito |
| 04 | Privacidade de SQL e esquema | app.js bloqueia persistência e limpa chaves antigas | Feito |
| 05 | Consulta real local | servidor.py, SQLite em memória, authorizer, query_only, parâmetros, limites | Feito |
| 06 | Plano real de execução | EXPLAIN QUERY PLAN SQLite | Feito |
| 07 | Comparação de resultados | multiconjunto exato, ordem separada, inconclusivo se truncado | Feito |
| 08 | JSON bidirecional | tipos exatos com Decimal/int, campos ausentes, objetos/arrays, edição paginada | Feito dentro dos limites |
| 09 | Reparo JSON | prévia de BOM e vírgula final; erros ambíguos rejeitados | Feito parcial; não é reparador universal |
| 10 | XLSX/CSV | importação, análise, exportação sem fórmulas, precisão textual | Feito dentro dos limites |
| 11 | Arquivos SQL | cópia SQLite em memória e consulta de tabela de importação | Feito |
| 12 | Investigação | busca parametrizada por colunas no laboratório; motor de duplicação existente | Feito local; não há varredura real geral |
| 13 | Alterar | simulação em savepoint, confirmação, assinatura vinculada ao estado, DML local | Feito apenas em TESTE |
| 14 | Backups/desfazer | SHA-256, snapshot em memória, estado pós-alteração conferido | Feito em TESTE; não backup persistente de produção |
| 15 | Diagnóstico conexão | validação estática + instruções PDO | Parcial |
| 16 | MySQL/MariaDB | TLS, conta restrita por SHOW GRANTS, SELECT estruturado e parametrizado | Implementado experimental; sem homologação real |
| 17 | SQL Server remoto | análise sintática preservada | Conector não implementado |
| 18 | Novo banco | gerador de DDL simples, nome/tipos validados, leva ao esquema | Feito parcial; não OCR ou clone automático |
| 19 | Texto→SQL | motor V1 preservado, recusa JOIN sem caminho, alias corrigido | Parcial; gramática livre e 23 padrões completos não homologados |
| 20 | Aprendizado em grafo | 57 regras do analisador + 5 princípios, feedback/peso Beta, SQLite, exportação | Feito local; não GEP oficial ou aprendizado autônomo |
| 21 | Interface | 18 módulos, navegação agrupada recolhível, modo origem, responsividade | Feito e testado isoladamente |
| 22 | Integração | CLI Python/JS, contrato de testes local | Interface pronta; integração BIM/VIGIA/JARVIS/SUTIL/MCR não instalada |
| 23 | Segurança de arquivos | parser CSV multilinha, campos extras preservados, limites XLSX, fórmula como texto | Feito dentro dos limites |
| 24 | Arquitetura compartilhada | módulos separados sem dependência de serviços externos | Feito local; unificação com motores do PC pendente |
| 25 | Documentação | pesquisa, plano, manual, status, contrato e logs | Feito |

## Melhoria lógica e design
- Substituir a confiança em correções automáticas por propostas explícitas; a V1 ainda é heurística e não prova equivalência universal. A aba Comparar usa SQLite real e compara resultados de amostra; não prova equivalência em todos os bancos possíveis.
- Distinguir leitura, arquivo, teste e alteração. A navegação é agrupada por fluxo; o banner permanente usa nome e cor, sem piscadas. Painéis de dados têm rolagem e o menu recolhe em dispositivos estreitos.
- Respeitar tipos exatos JSON; comparar valores tipados e não strings concatenadas. Nunca confundir campo ausente, null, string vazia ou código com zeros iniciais.
- Bloquear escrita na camada SQLite e na conta externa, não apenas no texto. DML externo fica fora da edição atual. Toda consulta real precisa de homologação com as permissões do banco.
- Não ativar mudança sem prévia atual. Feedback de regras usa peso (p+1)/(p+n+2) para ordenação no grafo, sem alterar silenciosamente semântica SQL. O grafo não recebe valores ou textos das consultas.

## Maturidade em relação ao plano mestre
M0: base local e inicializador implementados; não GEP oficial, sqlglot/sqlfluff ou moldura compartilhada do PC. M1: análise/explicação, prévia e comparação de laboratório implementadas; não equivalência universal. M2: editor JSON e conversões implementados dentro de limites; não streaming 48 MB ou reparo universal. M3: arquivo SQLite e conector MySQL estruturado implementados; falta teste real, diagnóstico de sete passos integral, réplica automática e OCR. M4: plano SQLite e comparação implementados; falta bateria aprovada de 86 perguntas e cobertura comprovada dos 23 padrões. M5: alteração e undo do laboratório implementados; falta backup criptografado, seletivo e produção. M6: feedback/grafo local implementado; falta contrato GEP oficial, camada por conexão, leitura cérebro e ativação autônoma validada. M7: CLI e contrato local implementados; falta integrar nas instalações reais e medir no Nerael.

## Próxima tarefa exata para a IA
1. No Windows, conferir Python, iniciar e executar contrato. Rodar teste UI em navegador com HTTP real.
2. Localizar AGENTS.md, gep.py, contrato GEP, moldura comum e API do Triângulo/BIM no PC; conferir versão atual antes de integrar. Não copiar estados históricos como verdade.
3. Em servidor MySQL/MariaDB isolado, criar conta de leitura e executar bateria de permissões/TLS e casos de falha. Só então reconsiderar ampliar consultas remotas. Manter SQL Server remoto como projeto separado de homologação.
4. Implementar 23 padrões texto→SQL explícitos e parametrizados, 86 perguntas aprovadas pelo usuário em dois bancos e resultado-oráculo. Recusar pedidos ambíguos. Implementar JSON streaming e backup persistente apenas após decidir limites/retensão e regras de dados.
5. Criar exportador GEP compatível somente após conferir contrato real. Testar em grafo separado; nunca gravar diretamente no cérebro.

Nenhum teste executado aqui é homologação no PC do usuário. Os logs registram o que efetivamente foi rodado. Os arquivos de pesquisa histórica não são declaração de estado real.
