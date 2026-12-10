# V38 — Organizar SELECT e revisão do fluxo rápido

## Uso
1. Cole o SELECT ou o código concatenado `Querry = Querry + " ... "`.
2. Clique **Organizar SELECT** (Ctrl+Shift+Enter). Não é exigido nenhum dado de contexto, resultado, cliente ou hipótese. Não dispara análise, não envia SQL ao servidor e não executa consultas.
3. Confira a prévia. **Copiar SELECT organizado** mantém a entrada intacta; **Aplicar no editor** substitui a entrada; **Desfazer organização** restaura o original enquanto não houver nova edição.
4. Clique **Analisar** somente se quiser iniciar a investigação. A tela Início também oferece o botão, levando à mesma prévia.

## Implementação e correções
- `APP/web/js/nucleo/organizador.js`: scanner independente, preservação dos tokens e verificação de igualdade léxica antes da entrega. Recuo, separação de campos, cláusulas, junções e subconsultas. Preserva maiúsculas/minúsculas, comentários, espaços internos de literais, identificadores e parâmetros. Não é um compilador SQL nem uma prova de equivalência semântica para todos os dialetos. SQLCMD/GO, literais incompletos e concatenações que perderiam quebras significativas são recusados; o original permanece no editor. Limite de 1 MB por organização.
- `investigacao_direta.js`: decodificação estrita do formato concatenado (variável consistente e conteúdo reconhecido); proteção contra perda de quebras em literais e comentários; identificação de CTEs separada das tabelas físicas; nomes delimitados e qualificados; não confundir parâmetros dentro de comentários/literais com parâmetros reais.
- `analise_rapida.js`: alerta CJF de MAX condicionado à presença do padrão; não gerar amostras de CTEs ou funções de tabela reconhecidas; preservação das escolhas de coluna apenas enquanto o retorno é o mesmo.
- UI: prévia independente, restauração, invalidação de prévia ao editar, invalidação de análise ao transferir SQL da tela Início, cancelamento de importação pendente ao editar retorno ou limpar. Desfazer só aparece após aplicar a organização. Cabeçalho fixo, temas e fluxo manual V37 preservados.

## Verificação
- `node APP/testes/t_organizador.js`: 22 casos nomeados, 1.000 casos gerados, 2.066 verificações estáticas, incluindo preservação de tokens, idempotência, concatenação, entradas recusadas e extração de tabelas. Não são 2.066 execuções no banco.
- `node APP/testes/t_analise_rapida.js` e `node APP/testes/t_investigacao_direta.js`: regressões dirigidas com dados sintéticos. Nenhum SQL do usuário executado.
- `python APP/testes/test_ui_v38.py --prints`: fluxo de organização, restauração, código concatenado, invalidação de prévia, erro de aspas, entrada Início, fluxo anterior, 24 telas em duas resoluções desktop e 13 rotas de execução bloqueadas. Resultados em `RESULTADOS_TESTES/V38_DESKTOP.json`.
- Como na V37, Chromium bloqueia localhost nesta infraestrutura; a UI é testada com os arquivos reais incorporados em memória e o HTTP é verificado separadamente. Instalação nativa Windows/WebView2 e todos os fluxos históricos não foram homologados nesta revisão. Capturas usam dados sintéticos. Não há acesso ao banco do cliente.
