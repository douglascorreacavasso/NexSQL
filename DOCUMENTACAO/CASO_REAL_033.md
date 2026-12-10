# NexSQL — Evolução 033: auditoria final do primeiro ciclo

## Escopo e método
Base: ZIP 032, preservado. A bateria de 44 critérios foi criada para esta etapa e executada antes de alterar os motores. Gabaritos definidos por análise técnica do ChatGPT; não são uma competição cega. Os mesmos critérios foram repetidos depois dos reparos. Os JSONs ANTES e DEPOIS são registros executáveis das decisões. Os critérios misturam bloqueios esperados e operações válidas; não representam porcentagem universal de traduções bem-sucedidas.

| Área | V032 | V033 |
|---|---:|---:|
| Conversão de dialetos | 10/20 | 20/20 |
| Comparação tipada | 7/16 | 16/16 |
| Explicação | 8/8 | 8/8 |
| Total | 25/44 | 44/44 |

## Correções
- Conversor: bloqueia literais hexadecimais, separadores numéricos não mapeados, números malformados, `==`, `GLOB`, `MATCH`, predicados `IS` não restritos a `IS [NOT] NULL`. Decisão conservadora: não tenta simular diferenças semânticas. Não é validador integral de sintaxe.
- Equivalência: verifica calendário gregoriano e componentes de horário, incluindo ano zero, dias inexistentes, horas/minutos/segundos e offsets fora do intervalo suportado. Perfil restrito: sem 24:00 ou segundos intercalares; datas e timestamps continuam comparados por representação textual, não por instante normalizado.
- Lexer: garante avanço sobre espaços Unicode; sete variantes testadas. Antes, a discrepância entre as duas expressões de whitespace podia causar loop infinito. Não foi executado um teste de travamento da V032.
- Interface: nova seção Auditoria 033 na tela Auditoria dos motores, com critérios, resultado e exportação JSON. Testada no Chromium com HTML/assets locais. Não acessa dados de cliente nem bancos remotos.

## Execução independente e lacunas
`APP/testes/test_auditoria033.py`: 12 pedidos de gramática controlada, 25 populações sintéticas inéditas, 300 comparações de resultados com consultas de referência escritas separadamente e executadas em SQLite. Verifica multiconjuntos e ordem quando explicitada. Todas passaram. Usa o esquema sintético de teste 027 com novas populações e pedidos. Também verifica um cenário de feedback e isolamento.

Oito pedidos livres não geraram SQL; são falhas de cobertura, ainda que a abstenção seja preferível a inventar uma consulta: ausência de folha, top 3, último pagamento por pessoa, nomes únicos, OR, total acumulado, contagem por pessoa com HAVING e comparação entre períodos. Neste conjunto deliberadamente misto de 20 pedidos, 12 foram traduzidos (60%), 8 abstiveram-se (40%). Não é amostra representativa de produção. Não há medida comparável do ChatGPT numa avaliação cega.

## Regressão e reprodução
- 48/48 conjuntos do contrato, executados em paralelo com os mesmos comandos do contrato serial. Relatório `RESULTADOS_TESTES/CASO_REAL_033_REGRESSAO.json`.
- `cd APP; node testes/t_auditoria033.js`: 44 critérios + 7 espaços Unicode.
- `cd APP; python -m unittest discover -s testes -p test_auditoria033.py`: 300 comparações, oito lacunas, cenário de feedback.
- `cd APP; python testes/test_ui_auditoria033.py`: Chromium local, painéis 014/026/033, exportação JSON e ausência de erros de página. Dependências Playwright/Chromium.
- `node testes/t_dialetos.js` (710 verificações) e `node testes/t_equivalencia.js` (412 cenários) também passaram.

## Planejamento inicial concluído (33/33 etapas), sem equivaler a produto homologado
Limitações: sem teste Windows nativo, SQL Server, PostgreSQL, MySQL, MariaDB ou Oracle reais nesta rodada; sem teste de carga ou auditoria de segurança independente; sem generalização autônoma do feedback; tradução contextual ainda limitada a duas tabelas e gramática controlada; equivalência de amostras não prova equivalência universal. O histórico e as correções de etapas anteriores foram mantidos, sem alterar dados de clientes.

## Segundo ciclo proposto (não implementado nesta entrega)
1. 034: representação intermediária da intenção e gramática de consultas avançadas (OR, DISTINCT, top N, HAVING, EXISTS/NOT EXISTS, último por grupo e janelas), com recusa de ambiguidades.
2. 035: JOINs em múltiplas tabelas, escolha explícita de caminho e cardinalidade; regras temporais e vigências.
3. 036: execução de referência em bancos reais com credenciais de leitura e ambientes isolados; validação diferencial por dialeto.
4. 037: aprendizado de padrões de correção com validação e revisão, sem aplicar substituições a outras fotografias sem consentimento.
5. 038: segurança e escala (cofre, autenticação, exportações, API), testes de carga e recuperação.
6. 039: homologação Windows e UX, instalação/atualização, auditoria de segurança e competição cega com gabaritos e avaliadores independentes.
