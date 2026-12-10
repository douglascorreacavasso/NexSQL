# Caso Real 003 — comparação de fotografias e consistência de evidências

Base: pacote Caso Real 002; sem acesso a bancos de clientes.

## Fluxo
1. Abra o contexto cliente/ambiente e o caso.
2. Monte ou atualize o plano. Expanda “Comparar dois resultados / chaves compostas”.
3. Informe uma chave simples ou composta (nomes separados por vírgula); cole os dois resultados com cabeçalho. A comparação não exige guardar os resultados integrais. Se a revisão anterior contiver fotografia integral autorizada e a mesma chave simples, a atualização de fotografia compara automaticamente.
4. Confira novas chaves, chaves ausentes, comuns, alteradas e inalteradas; observe a multiplicidade. Grave a revisão se quiser guardar os totais.
5. Se uma evidência for substituída, os cruzamentos automáticos dependentes dela são removidos e regenerados conforme os indícios novos. A conclusão volta a aberto e precisa ser revisada. Testes manuais não têm dependências inferidas.
6. Para marcar validado, todos os testes registrados precisam ter resultado sem erro, além de conclusão preenchida; isso não comprova causalidade automaticamente.

## Regras e limites
- Comparação determinística textual por chave e multiconjunto de linhas. Ordem de linha e coluna não altera a equivalência. `01` e `1` são diferentes; não se aplica collation do banco ou normalização de valores.
- Chaves vazias e `NULL` textual são excluídas dos grupos, com contagem separada. Cabeçalhos repetidos, ausentes ou linhas irregulares são rejeitados quando detectados pelo leitor. Se os esquemas divergem, comparam-se apenas presença e quantidade por chave; alterações de conteúdo são indeterminadas.
- Uma mudança de valor corresponde a uma ocorrência removida e outra acrescentada. Linhas com chave inválida não entram nesses indicadores.
- Comparações manuais são vinculadas ao caso por decisão do analista. Mesma chave não garante filtros, parâmetros, data ou população equivalentes. Somente métricas agregadas são gravadas pela comparação; a opção anterior de preservar fotografia integral continua separada.
- Chave composta nesta versão é exclusiva da comparação de fotografias, não da geração geral de JOINs diagnósticos. Não há aprendizado de regras autônomo nem conexão real testada. A base existente não requer migração.

## Verificação
Contrato com 11 conjuntos; nova bateria inclui 100 permutações e verificações de alteração, exclusão, inclusão, multiplicidade, chaves compostas, estrutura, nulos e invalidação. Teste Chromium com interface e backend local de teste, não janela Windows nativa. Resultados em RESULTADOS_TESTES/CASO_003_*. Sem dados reais de funcionários nos testes.
