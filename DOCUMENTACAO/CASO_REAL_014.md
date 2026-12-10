# Caso Real 014 — auditoria comparativa e fechamento do ciclo

## Método
O mesmo núcleo de auditoria executado em Node avaliou o ZIP original fornecido, a versão 013 e a versão 014. A consulta reproduz a estrutura do primeiro desafio e a tabela sintética reproduz a distribuição de 23 linhas em 12 pessoas, com 8 grupos repetidos, 11 linhas excedentes, 2 status nulos e 21 zeros. Não inclui nomes, identificadores pessoais, banco, credenciais ou resultados brutos reais. Não se atribui causa raiz sem evidências das fontes. Os critérios e resultados esperados foram definidos por ChatGPT, não por uma segunda IA independente. Esta bateria direcionada inclui regressões conhecidas e não mede inteligência geral, semântica livre, precisão global ou facilidade de uso com pessoas reais. A categoria indisponível indica ausência do módulo chamado; não prova inexistência de qualquer função equivalente na versão original.

## Resultados
| Versão | Atendidos | Falhas | Indisponíveis |
|---|---:|---:|---:|
| Original | 5 | 4 | 16 |
| 013 | 24 | 1 | 0 |
| 014 | 25 | 0 | 0 |

| ID | Critério | Original | 013 | 014 |
|---|---|---|---|---|
| 01 | Contagem e chave candidata | passou | passou | passou |
| 02 | Duplicatas exatas: grupos e excedentes | passou | passou | passou |
| 03 | Duplicatas por chave: grupos, excedentes e maior grupo | passou | passou | passou |
| 04 | Perfil de status: nulos e zeros | passou | passou | passou |
| 05 | Padrão corporativo com vírgula à esquerda | falhou | passou | passou |
| 06 | Idempotência do formatador | passou | passou | passou |
| 07 | Ausência de falso alerta de alias/agregação no caso | falhou | passou | passou |
| 08 | Data ODBC no simulador | falhou | passou | passou |
| 09 | Cinco testes iniciais, incluindo empate MAX | indisponivel | passou | passou |
| 10 | Aviso sobre NULL e regra funcional | indisponivel | passou | passou |
| 11 | Origem física por subconsulta e CASE | indisponivel | passou | passou |
| 12 | Não inferir relação por coluna calculada | indisponivel | passou | passou |
| 13 | Mesma quantidade, identidade alterada | indisponivel | passou | passou |
| 14 | 2×3 pares e linhas sem par | indisponivel | passou | passou |
| 15 | Sobreposição e dois vínculos ativos | indisponivel | passou | passou |
| 16 | Erro de referência não bloqueia outros testes | indisponivel | passou | passou |
| 17 | Dependência ausente impede execução | indisponivel | passou | passou |
| 18 | Inconsistência de fotografia bloqueia validação | indisponivel | passou | passou |
| 19 | Filtro adicional preserva precedência OR | indisponivel | passou | passou |
| 20 | LEFT JOIN rejeita extensão nula | indisponivel | passou | passou |
| 21 | OR IS NULL preserva possibilidade de linha sem par | indisponivel | passou | passou |
| 22 | Filtro opcional neutraliza comparação NULL | indisponivel | passou | passou |
| 23 | Não afirmar rejeição por função não interpretada | indisponivel | passou | passou |
| 24 | Não gerar JOIN sem evidência nem confirmação explícita | falhou | falhou | passou |
| 25 | Sem geração diagnóstica de escrita | indisponivel | passou | passou |

## Descoberta e correção
A função legada `SQLInvestigar.ligarTabelaNova` tinha uma condição `|| true`, permitindo sugerir uma ligação inventada na ausência de ON, exemplo ou esquema. Foi removido esse fallback. A interface apresenta uma mensagem orientando o usuário a fornecer ligação explícita, exemplo ou esquema. Relações fornecidas ou inferidas de um esquema ainda precisam ser revisadas; não há prova de validade de todo exemplo, esquema ou ON manual. O teste 24 garante especificamente a ausência de geração no caso sem evidência. O teste legado `t_investigar.js` também foi executado, inclusive exemplo válido e perfil de 500 mil linhas por 50 colunas.

## Uso e reprodução
- Controle e aprendizado → Auditoria dos motores → Executar auditoria local; exporte JSON para comparar versões. A tela apresenta a referência histórica fixa e executa os 25 critérios sobre o núcleo corrente, sem enviar dados.
- Em APP: `node testes/auditoria014.js` (versão local); `node testes/auditoria014.js /caminho/versao_extraida` (versão anterior com carregador de testes).
- `python contrato.py`: 24 conjuntos aprovados. `python testes/test_ui_auditoria.py`: teste opcional Chromium/Playwright aprovado, incluindo exportação JSON.
- Relatórios em RESULTADOS_TESTES/CASO_REAL_014_*.

## Comparação qualitativa com ChatGPT
NexSQL: perfis e duplicidades sistemáticos, execução local determinística, reprodução dos testes, memória por cliente/ambiente, controle de dependências, geração de diagnósticos e contraprovas dentro das receitas. ChatGPT: interpretar objetivo livre e contexto de negócio, criar hipóteses novas e contraprovas fora das receitas, adaptar linguagem e estratégia. Ambos precisam de evidências reais para confirmar causalidade. Não há pontuação independente de ChatGPT nesta entrega.

## Pendências priorizadas
1. Interpretar objetivo de negócio livre e grão esperado, com confirmação de regras funcionais.
2. Reproduzir filtros, parâmetros e vigências originais em todos os diagnósticos e identificar causalidade por etapa de JOIN, não só cobertura de chaves.
3. Ampliar SQL complexo (UNION, CTE recursiva, janelas, dialetos, chaves compostas nas contraprovas, datas com horários).
4. Validar relacionamentos antigos fornecidos por exemplos, impedir referências a aliases ausentes, controlar validação também na API local.
5. Homologar conectores e EXPLAIN reais com acesso autorizado de leitura; Windows nativo; proteção/criptografia e ciclo de retenção de memória local.
6. Criar conjunto cego de casos inéditos, gabaritos independentes e teste de usabilidade (tempo, cliques, erros, intervenções, conclusão correta, falso positivo/negativo), comparando NexSQL, analista humano e ChatGPT sem acesso aos gabaritos.

As 14 etapas iniciais foram entregues em incrementos, não representam 100% de maturidade do produto. Não houve homologação no Windows nativo nem execução no banco real do cliente nesta etapa.
