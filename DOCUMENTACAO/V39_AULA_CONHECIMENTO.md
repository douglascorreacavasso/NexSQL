# V39 — Aula reativada e base de conhecimento

## Alterações
- Removida somente Aula da lista de telas bloqueadas; as rotas do servidor permanecem inalteradas.
- Explicação estática a partir de Análise rápida e Início, sem execução automática do texto do usuário.
- Trilha, desafios, simulação fictícia, revisão, XP e estrelas. Cancelamento de rodada ao sair e prevenção de pontuação repetida por conferência duplicada.
- Tutorial de seis passos com navegação acessível; Ajuda e Configurações revisadas.
- Central local: 18 referências, 8 FAQ, pesquisa, PDF oficial histórico V38, atualização V39, prompt NotebookLM, 5 calculadoras de indicadores e exportação JSON.
- Site de download atualizado; instalador original preservado.

## Testes reproduzíveis
Na pasta APP: `node testes/t_aula.js`, `node testes/t_organizador.js`, `node testes/t_investigacao_direta.js`, `node testes/t_analise_rapida.js`, `node testes/t_equivalencia.js`. Para as interfaces, instale Playwright, Pillow e Chromium e execute `python testes/test_ui_v39_aula.py` e `python testes/test_ui_v39_regressao.py --prints`. Variável CHROMIUM_PATH permite indicar o binário. Relatórios em RESULTADOS_TESTES/V39_AULA.json e V39_REGRESSAO.json; capturas em PRINTS/V39.md.

## Limites
A bancada Chromium bloqueia navegação localhost; HTML/CSS/JS foram carregados inline, e o HTTP real foi verificado separadamente. O teste interativo concluiu o primeiro nível, não todos os 14 níveis por interface. Foram testados 68 gabaritos de escrita nos dois dialetos. O treino é uma simulação de subconjunto SQL, não homologação de banco externo; consultas didáticas complexas ainda podem ser lentas. Não foi homologada instalação/atualização no Windows real. NotebookLM requer configuração externa manual; não há integração generativa, cobrança, métricas de campo ou telemetria automática. PDF V38 preservado integralmente, com complemento V39 para atualização das regras e status.
