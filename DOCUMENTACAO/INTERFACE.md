# Interface local para outras IAs

Aplicativo não depende de IA externa. O CLI permite que um orquestrador envie uma solicitação JSON pelo stdin e receba uma resposta JSON pelo stdout; não há conexão de produção no CLI.

## JavaScript (Node.js opcional)
Em APP, executar `node sqlp_cli.js` e enviar:
```json
{"action":"corrigir","dialect":"mysql","sql":"selct id form clientes"}
```
Ações: `explicar`, `corrigir`, `perguntar`. O último exige `text` e `schema` (DDL ou lista suportada pelo parser). Resultados de correção são propostas e `requires_review` não é aprovação. O CLI não executa SQL no banco remoto.

## Python 3.11+
Executar `python sqlp_cli.py` e enviar:
```json
{"action":"consulta_teste","data":{"sql":"SELECT id, valor FROM pedidos WHERE id=?","params":[1]}}
```
Ações: `consulta_teste`, `comparar_teste`, `json2tab`, `tab2json`, `json_reparo`, `criar_ddl`. Dados de consulta somente sintéticos/arquivo de sessão; o CLI inicia laboratório novo por chamada. Parâmetros devem ser JSON array ou objeto compatível com SQLite. Números SQL maiores que a precisão do JavaScript devem ser passados como texto quando gerados na interface e tratados explicitamente pelo banco.

## Contrato local
`python contrato.py` produz relatório JSON de validação. É um contrato isolado; o formato interno do Triângulo instalado não estava no RAR. Não assuma que é compatível com o executor real sem adaptador validado.

## Grafo local
`sqlp.feedback.v1`: `nodes` contém `SQLP` e regras identificadas por IDs fixos; `edges` registra positivos, negativos, observações e peso (p+1)/(p+n+2). Não grava SQL, consultas, nomes de clientes nem valores. Exportação pelo módulo Grafo. O contrato oficial GEP e portão JARVIS precisam ser verificados no ambiente do usuário antes de qualquer conversão. Sem aprendizado autônomo validado ou escrita no Nerael.

## V3 — novas ações Python

- `pergunta_guiada`: `{dataset:"vendas", question:"somar; vendas; valor", aliases:{}}` → SQL parametrizado e conferência.
- `gerar_padrao`: `{dataset:"vendas",pattern:"somar",table:"vendas",column:"valor"}`.
- `executar_padrao_teste`: `{dataset:"vendas",sql:"SELECT SUM(valor) FROM vendas",params:[]}`; somente laboratório sintético.
- `esquema_dbml`: `{source:"teste"}`; somente metadados.
- `inferir_tabela`: `{name:"tabela",text:"id\tvalor\n007\t10",delimiter:"\t"}`; retorna DDL inferido.

O serviço HTTP é local, exige token e origem válida. CLI não aceita operações de escrita, backup, OCR ou conexão externa. O contrato executa a bateria V3. O grafo de receitas `sqlp.recipes.v1-local` não é GEP e contém apenas IDs de catálogo, estado, fingerprint e contagens. Proposta, validação e aprovação explícita são separadas. Revisão de código/bateria torna evidência anterior obsoleta. Nunca copiar dados da sessão para o grafo.
