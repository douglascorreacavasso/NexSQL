# Caso Real 017 — investigação de causa raiz por estágios

## Objetivo
Localizar em qual etapa lógica de uma consulta ocorrem aumentos e reduções da multiplicidade de uma chave da primeira fonte. Nenhuma consulta é executada automaticamente. Não se trata de comprovação automática de causa raiz, nem de análise do plano de execução físico.

## Fluxo
1. Abra **Causa raiz** ou **Casos e memória → Decompor causa raiz** (este atalho transfere cliente, ambiente, data e SQL). Informe as colunas da chave da fonte inicial, separadas por vírgula, sem alias (1 a 4).
2. Clique **Decompor SELECT**. O motor valida o subconjunto suportado e cria uma consulta agrupada para a fonte inicial, cada prefixo de JOIN e o WHERE completo. A projeção e ORDER BY externos são removidos; ONs e subconsultas originais são preservados.
3. Execute cada consulta em um ambiente autorizado, preferencialmente na mesma fotografia estável, com os mesmos parâmetros, permissões e representação dos valores. Exporte com cabeçalho TSV/CSV: K1, Z1, [K2, Z2, ...], N. Z=1 identifica NULL SQL independentemente do texto exportado. N é contagem positiva. Resultado vazio deve conter o cabeçalho.
4. Cole e registre cada evidência. O motor recalcula as transições entre estágios consecutivos recebidos. A edição de qualquer resultado invalida essa evidência e as comparações dependentes; alterar SQL/chave invalida o plano todo. Evidências fora de ordem são aceitas, mas a transição fica pendente até receber ambos os lados.
5. Exporte as métricas em JSON, sem os valores das chaves, para arquivamento manual com o caso. Esta versão mantém os resultados temporariamente na sessão, não os salva no SQLite de casos nem integra o relatório à validação de conclusões. O SQL original não é alterado.

## Métricas e invariantes
Para cada chave k, com contagens a(k) e b(k) nos estágios consecutivos, acréscimos = soma(max(0,b-a)); perdas = soma(max(0,a-b)). São calculadas chaves que aumentam, diminuem, aparecem e desaparecem, além dos totais e grupos com NULL. Uma mesma contagem global pode ocultar perdas e ganhos simultâneos. Em população estável, LEFT JOIN não reduz contagem por chave da fonte inicial; WHERE não aumenta; INNER/LEFT/WHERE não introduzem novas chaves daquela fonte. Violação gera alerta de consistência, não uma acusação de erro no SQL. Chaves nulas podem agrupar entidades não identificáveis. Comparação textual exige exportação consistente; não detecta troca de linhas dentro da mesma chave com mesma quantidade.

## Caso original
Com a chave SCO_ID_HR, a estrutura integral do primeiro SELECT gera quatro estágios: S0 M4SCO_H_HR_WUNIT A, S1 INNER JOIN STD_PERSON B, S2 LEFT JOIN da subconsulta de M4CBR_CJF_ENVFOLHA C (inclui MAX e ODBC), S3 WHERE integral (inclui unidade 110 e período). Como S0–S2 ainda não aplicam WHERE, representam uma população mais ampla, não apenas a unidade 110. O resultado original contém 23 linhas e 12 pessoas; não há resultados intermediários reais para localizar a origem das 11 ocorrências excedentes. Não incluí nomes nem linhas de funcionários nos testes. A contagem de um estágio pode ser alta; avalie custo e autorização antes de executar. Não antecipe manualmente filtros sem validar a equivalência.

## Limites
A decomposição aceita o subconjunto de SELECTs de leitura do motor de evolução com fonte inicial física, INNER/LEFT JOIN explícitos e até 16 fontes, sem DISTINCT, GROUP BY externo, UNION, CTE externa, paginação, comentários ou identificadores delimitados. A seleção de chave é manual; até quatro colunas simples. A projeção não é executada, portanto erros de avaliação de expressões projetadas não são diagnosticados. Subconsultas são caixas-pretas nesta versão. WHERE ainda não é dividido por expressão. A contagem usa COUNT(*) (limites específicos de cada dialeto, inclusive overflow de COUNT no SQL Server); não há garantia de portabilidade ou performance no banco real. Cada evidência aceita até 10 MB e 200 mil grupos. Os totais precisam caber no intervalo inteiro seguro do JavaScript. Resultados ficam no navegador enquanto a tela/sessão está aberta; não são persistidos automaticamente. A comparação não comprova causa funcional ou substituição de linhas de mesma chave e quantidade.

## Testes efetivamente executados
- `node APP/testes/t_causa_raiz.js`: primeiro SELECT estrutural, rejeições, chaves compostas/NULL, 150 populações sintéticas, 600 consultas agregadas SQLite comparadas a um cálculo independente e 450 transições conferidas; evidências inválidas e ausentes.
- `python APP/contrato.py`: 28/28 conjuntos aprovados, relatório JSON.
- `python APP/testes/test_ui_causa_raiz.py`: Chromium local, geração, entrada de evidências, detecção de aumentos/perdas e inconsistência, invalidação de evidência e edição da chave.
- Sem homologação nativa Windows ou execução no banco real do cliente.
