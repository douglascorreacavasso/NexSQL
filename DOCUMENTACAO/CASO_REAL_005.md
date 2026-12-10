# Caso Real 005 — linhagem sintática

## Uso
1. Abra Casos e memória, escolha cliente e ambiente.
2. Cole o SQL e informe o objetivo, opcionalmente cole a fotografia.
3. Monte o plano. Abra Linhagem de dados — origem física por escopo.
4. Confira as saídas, referências em WHERE/HAVING/ON, estados e caminho de aliases. Grave uma revisão para que catálogo e grafo sejam atualizados.
5. No Mapa relacional, relações via projeção derivada têm a proveniência indicada. Gere testes apenas após revisar a semântica e o custo; eles consultam a fonte inteira, não reproduzem a população filtrada da derivação.

## Arquitetura
- `APP/web/js/nucleo/linhagem.js`: resolução por escopo sobre o parser existente, com limite de profundidade 40. CTEs reservadas antes da análise; referências recursivas não são tratadas como fontes físicas. Projeções simples e renomeações são rastreadas; listas explícitas de colunas de CTE são mapeadas por posição quando inequívocas. Referências correlacionadas qualificadas são resolvidas no escopo externo quando não sombreadas.
- `investigacao_dinamica.js` (núcleo): integra saídas, referências, fontes e relações; mantém as receitas investigativas existentes. `modulos/investigacao_dinamica.js` apresenta os caminhos e atualiza planos antigos.
- `memoria_investigativa.py`: catálogo ignora fontes virtuais novas e usa origens resolvidas; `grafo_relacional.py` guarda o caminho e a indicação de relação derivada por observação. Sem migração destrutiva de SQLite. Planos antigos precisam ser remontados.

## Estados
- direta: referência simples resolvida pela estrutura SQL, sem confirmar DDL ou existência da coluna.
- via_curinga: passagem por projeção única `alias.*`/`*`; condicional à existência da coluna no esquema.
- calculada: expressão com dependências identificadas, não uma coluna de passagem direta.
- parcial: expressão ou operação de conjuntos não totalmente rastreada; subconsultas escalares são exibidas em seus escopos.
- indeterminada: fonte, alias ou coluna ambígua/não suportada; não gera relação automática.

## Limites
Não é um parser SQL completo. Identificadores simples e relações de igualdade em conjunções são o foco. Não consolida UNION/EXCEPT/INTERSECT, CTEs recursivas, funções tabulares, listas de aliases de tabelas derivadas, curingas misturados com projeções ou múltiplas fontes sem qualificador. A resolução de colunas sem qualificador em fonte única pressupõe o esquema e pode exigir revisão, especialmente em consultas correlacionadas. Não distingue tabelas físicas de views sem metadados. As relações são observadas, não comprovadas; não se deve inferir cardinalidade, FK ou equivalência de filtros. Não executa automaticamente consultas no banco real.

## Validação
Contrato local de 14 conjuntos, teste estrutural equivalente ao SELECT inicial sem dados pessoais, 100 variações de aliases, cenários ambíguos, persistência de proveniência e teste Chromium de interface com backend local simulado pelo dispatch real. Resultados em `RESULTADOS_TESTES/CASO_005_CONTRATO.json` e `CASO_005_UI.txt`. Windows nativo e banco do cliente não testados.
