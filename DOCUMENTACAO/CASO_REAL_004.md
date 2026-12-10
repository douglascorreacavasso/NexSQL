# Caso Real 004 — mapa relacional e investigação de ligações

Base: Caso Real 003. Compatível com a base SQLite existente; não modifica revisões anteriores.

## Uso
1. Abra cliente e ambiente em Casos e memória. Monte um plano de SELECT e grave a revisão com consentimento.
2. Clique em Mapa relacional. O mapa textual reúne os relacionamentos observados na revisão mais recente de cada caso deste contexto. Cada aresta mostra as colunas, casos, revisões, datas e tipo/direção do JOIN observado. Nomes de tabelas são preservados sem fundir grafias distintas.
3. Selecione duas tabelas conectadas; Descobrir caminhos retorna até cinco alternativas, com até cinco ligações por caminho, priorizando os menores. Busca limitada a 10 mil expansões/itens na fila. A ausência de caminho não comprova inexistência de relacionamento.
4. Em cada relação, clique em Gerar testes desta relação. São oito SELECTs: quatro em cada direção, para duplicidade de chaves completas, linhas sem correspondência, linhas com chave nula ou incompleta e total de linhas. Os testes não são executados automaticamente; revise custo, filtros e vigência no banco autorizado.
5. Acrescentar testes ao caso aberto integra as consultas ao plano, reabre a conclusão e impede adição repetida. Cole os resultados com cabeçalho QUANTIDADE; os testes de duplicidade devem retornar uma linha por grupo repetido. Para contagens agregadas, uma única linha numérica, inclusive zero. O programa conserva o total e máximo, número de linhas e cabeçalhos, não as chaves individuais. Grave revisão para persistir.
6. Casos antigos sem extração relacional podem ser reabertos e ter o plano remontado e gravado em nova revisão (mesmo SQL, modo, chave e data preservam o plano anterior e suas evidências, acrescentando os relacionamentos). Não é necessário fornecer novos dados para a mesma fotografia; para data diferente, informe o resultado atualizado.

## Limites deliberados
- O grafo reúne referências SQL, não metadados declarados pelo banco; não infere cardinalidade confirmada, FK ou equivalência semântica. Uma cadeia de relações não é automaticamente um JOIN correto.
- Extração conservadora de JOIN INNER/LEFT/RIGHT/FULL com ON contendo apenas igualdade qualificada de aliases locais, simples ou composta por AND, entre duas fontes com nomes não delimitados. Exclui CTEs, nomes delimitados, subconsultas derivadas como fontes da relação, funções, self-joins, OR e predicados adicionais. Não resolve a linhagem de C, X e Y do caso original. Tabelas sem relação reconhecida permanecem no catálogo anterior, não no mapa.
- Não une nomes de grafia diferente ou nomes qualificados/não qualificados; não presume schema padrão. Banco real e dialeto podem exigir ajustes. Os testes isolados não reproduzem filtros de negócio, vigência ou segurança por linha.
- Novos testes são investigativos; resultados quantitativos exigem interpretação. Testes anexados a casos preservam as referências históricas e não promovem a relação automaticamente a validada. Revalide ao trocar fotografia/contexto.
- O grafo deriva da revisão atual de cada caso; exclusão/atualização retira observações dessa visão, sem misturar outros ambientes. Casos antigos não são migrados silenciosamente. Não há conexão ao banco real nem aprendizado autônomo de novas regras.
