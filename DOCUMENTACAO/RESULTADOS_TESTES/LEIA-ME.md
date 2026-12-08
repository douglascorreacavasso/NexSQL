# Resultados executados

Python: 18 métodos de teste aprovados. Inclui 500 cenários JSON gerados por semente fixa, 18 comandos de escrita indevida rejeitados, HTTP real (token e origem), comparação, alterações, backups, arquivos, XLSX, grafo, pesquisa e limites. Os testes não provam segurança completa.

JS: 68 gabaritos de aula sem erro; novos testes de CSV multilinha, precisão/comparação, XLSX e JOIN sem relação. O teste de investigação original leu 500 mil linhas × 50 colunas (74 MB de texto), depois investigou duplicatas e perfis; tempos específicos no log. Os scripts originais de regras/investigação imprimem diagnósticos, não constituem todos testes com assert.

Interface: 31 verificações em Chromium com assets embutidos e API despachada diretamente pelo backend Python via binding de teste. A navegação HTTP no navegador foi bloqueada pelo ambiente; o teste HTTP via socket Python passou separadamente. Não houve homologação end-to-end no Windows, MySQL real ou SQL Server real. A imagem é captura do teste de interface, não mockup.
