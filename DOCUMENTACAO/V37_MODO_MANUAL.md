# V37 — revisão desktop e modo manual

## Fluxo
SQL → Analisar → retorno, erro ou hipótese opcional → selecionar tabelas → copiar SELECT gerado → executar fora do NexSQL → colar retorno → revisar correção → adaptar ao formato original. Sem pré-requisitos para a análise inicial.

## Melhorias
- Inicialização diretamente no modo rápido, com cabeçalho fixo, contraste claro/escuro e foco visível. Ao concluir a análise, o diagnóstico é mostrado; há botão para voltar ao SQL.
- Leitura de UTF-8, UTF-16 com BOM e Windows-1252 (fallback), até 32 MB por arquivo; importação sem cabeçalho permite selecionar colunas numeradas. Contagem de linhas idênticas até 50 mil registros; além disso a limitação é informada.
- Seletor de status/pessoa, comparação entre esperado e encontrado, status 0 distinto de NULL, tabelas selecionáveis para gerar amostras. Diagnóstico exportável TXT, sem gravação automática de dados brutos. Alteração do SQL ou evidência marca o diagnóstico anterior como desatualizado; geração/cópia do diagnóstico exige nova análise.
- Bloqueio no servidor HTTP por lista de rotas permitidas e remoção dos atalhos de execução. Código legado preservado para manutenção. Não há conexão a SQL Server/MySQL nem execução de SQL inserido. Operações internas de armazenamento da aplicação não são consultas ao banco do cliente.
- Memória avançada por cliente e ambiente mantida. As regras de negócio não são inferidas automaticamente de códigos de status. Amostras `TOP/LIMIT` não comprovam cobertura.

## Testes desta entrega
- `node APP/testes/t_analise_rapida.js` e `node APP/testes/t_investigacao_direta.js`: regressões dirigidas, inclusive leitura do retorno real externo (120 linhas, 12 pessoas; nenhum dado real incluído no ZIP).
- `python APP/testes/test_ui_v37.py --prints`: fluxo rápido, reanálise, geração selecionada, erro 8124, passagem ao avançado, 13 rotas HTTP bloqueadas, 24 telas em 1440×900 e 1024×768; zero erros JS ou excesso horizontal do documento observados; cabeçalho fixo verificado após rolagem. 31 capturas atuais. Resultado em `RESULTADOS_TESTES/V37_DESKTOP.json`.
- O Chromium não permitiu a navegação localhost; a renderização e interação foram feitas com HTML/CSS/JS reais incorporados em memória; os bloqueios HTTP foram testados separadamente com cliente Python. Nenhuma consulta do usuário foi executada. Não houve homologação do WebView2/instalador em Windows real, nem execução integral da suíte histórica, nem revisão de cada ação de cada tela. A análise é baseada em padrões locais, não resolve qualquer SQL arbitrário.

## Arquitetura e entrega
`APP/web/js/nucleo` (motores estáticos), `APP/web/js/modulos` (telas), `APP/servidor.py` (HTTP local/memória), `APP/desktop.py` (janela), `INICIAR.bat` (preparo local), `index.html` (página pública), `downloads/NexSQL_Windows.zip` (distribuição), `.github/workflows/validar.yml` (CI), `DOCUMENTACAO/PRINTS` (galeria). O pacote preserva a identidade visual e o ícone anteriores.
