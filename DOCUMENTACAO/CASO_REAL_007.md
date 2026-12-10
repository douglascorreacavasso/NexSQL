# Caso Real 007 — Engenharia reversa de bancos

## Procedimento
1. Abra Casos e memória, informe cliente e ambiente e abra o contexto. Use um contexto por banco específico.
2. Clique Engenharia reversa; escolha SQL Server ou MySQL e data da fotografia.
3. Gere consultas de metadados. Execute os dois SELECTs de leitura em uma sessão autorizada no mesmo banco. Exporte resultados TSV com cabeçalho; para restrições vazias mantenha o cabeçalho. Cole no campo correspondente.
4. Pré-visualize o catálogo. Revise contagens, tipos, nulabilidade, ordinais, restrições e avisos de destino parcial. A importação não exige linhas de negócio.
5. Confirme a gravação local e grave. A fotografia substitui o catálogo ativo, não o histórico nem os casos. Revisões antigas podem ser consultadas sem sobrescrever a atual. Use exportações consistentes e completas; uma exportação parcial pode omitir FKs antes visíveis.
6. Use Mapa relacional para procurar caminhos entre tabelas. Apenas FKs declaradas com colunas presentes e identificadores simples entram automaticamente no mapa; relações de consultas continuam observadas. Não há fusão automática de nomes qualificados e não qualificados.
7. Examine hipóteses de FK (nome e tipo básico iguais, alvo PK/UK simples não ambíguo) e possíveis PKs simples (nomes típicos em tabelas sem PK declarada). Execute as consultas propostas e examine os resultados; zero órfãos ou unicidade em uma fotografia não comprova uma restrição. As hipóteses não entram no grafo automaticamente.

## Implementação e limites
- `APP/engenharia_reversa.py`: consultas de catálogo, leitura TSV estrita, validação de estrutura, hipóteses e consultas diagnósticas, revisão SQLite e adaptação ao grafo.
- `APP/memoria_investigativa.py`: tabela metadados, isolamento cliente/ambiente, transação com controle de revisão e data, escopos com catálogo sem caso.
- `APP/grafo_relacional.py`: rotulagem de FK declarada no catálogo, sem afirmar integridade ou estado de enforcement.
- Até 1 MB e 15.000 linhas por exportação; até 500 candidatos em cada classe. Identificadores com caracteres especiais ficam no catálogo, mas não entram automaticamente no grafo; probes de hipóteses usam escape de identificadores. FKs autorreferentes permanecem no catálogo. Consultas antigas do grafo usam nomes simples sem aspas, revise palavras reservadas.
- SQL Server: sys.key_constraints (PK/UK) e sys.foreign_keys, não todos os índices únicos independentes; MySQL: INFORMATION_SCHEMA. Visibilidade depende de permissões. Não captura índices, triggers, procedures, views, defaults, tamanhos, precisão, collation, confiança/enforcement da FK ou estrutura de outro dialeto. Não infere chaves compostas por nome. Não conecta automaticamente ao banco. Dados de catálogo fornecidos pelo usuário não são metadados autenticados pelo servidor; não há criptografia própria.
- Não há exclusão de revisões de catálogo pela interface nesta etapa; não confunda excluir caso com excluir catálogo. Proteja a base SQLite local.

## Verificação
17 conjuntos de contrato aprovados, incluindo 8 testes novos, e teste Chromium de prévia, gravação, descoberta de caminho, reabertura, atualização e histórico (assets inline com dispatch local). Consultas diagnósticas testadas com SQLite sintético. Consultas específicas de catálogo não foram executadas em SQL Server/MySQL reais; Windows nativo não homologado.
