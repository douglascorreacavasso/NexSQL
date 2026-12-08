# SQL · Perspectiva — V4 — distribuição reorganizada

Aplicativo local Windows para criar, analisar, explicar e investigar SQL, MySQL, SQL Server, JSON e planilhas. Evolução da V1 enviada pelo usuário. **Edição funcional de laboratório, não homologada para produção.** A pasta APP contém o código funcional consolidado da V4.

## Abrir no Windows
1. Extraia todo o ZIP para uma pasta local. Não execute diretamente dentro do compactador.
2. No Windows, o inicializador detecta Python 3.11+ com SQLite e instala Python 3.13 via WinGet se necessário. Nenhum pacote adicional é necessário para o laboratório.
3. Clique em `INICIAR.bat`. O servidor escolhe uma porta livre, escuta apenas em 127.0.0.1 e abre o navegador padrão. Mantenha a janela do servidor aberta.
4. Para encerrar e descartar dados de sessão, feche a janela do servidor ou pressione Ctrl+C.

Linux/macOS: `python3 APP/servidor.py` (Python 3.11+). Para escolher porta: `python APP/servidor.py --port 8765`. O HTML pode ser aberto diretamente para funções antigas offline, mas os novos módulos do servidor exigem o inicializador.

## Primeira experiência
- Início: cole um SELECT ou descreva em português. O motor de regras produz **propostas**, não garantias; confira o esquema e os resultados. Em opções detalhadas, habilite a prévia de correções se quiser comparar alterações propostas.
- Consulta: execute SQL SQLite real no laboratório sintético. O resultado padrão traz três clientes/pedidos agregados, com nomes ocultos por padrão.
- JSON ↔ Tabela: valide o exemplo, edite células usando JSON literal (strings entre aspas, `null`, `true`, números ou estruturas), aplique ao texto e exporte. Célula vazia significa campo ausente em objetos, e `""` significa string vazia.
- Alterar: simule o UPDATE, digite `ALTERAR TESTE`, aplique e desfaça em Backups com `DESFAZER TESTE`. A prévia é vinculada ao estado e ao comando no servidor. Nenhuma escrita externa é permitida.
- Arquivos SQL: importe uma cópia SQLite, ou CSV/TSV/XLSX/JSON em tabela de sessão. Arquivos originais nunca são gravados. Em CSV/XLSX as células importadas são texto; em JSON são literais JSON como texto. Use CAST explicitamente quando precisar de números. XLSX usa a primeira aba para consulta; Planilhas analisa várias abas.
- Esquema, Investigar e Aula preservam os motores anteriores. F1 abre o tutorial. A opção Visual alterna tema e tamanho do texto.

## MySQL/MariaDB (opcional, experimental)
O laboratório funciona sem este conector. Para avaliar a aba MySQL, instale conscientemente o pacote opcional, se quiser: `"%LOCALAPPDATA%\SQLPerspectiva\venv\Scripts\python.exe" -m pip install -r APP\requirements-opcional.txt`. A versão sugerida não foi instalada nem validada nesta entrega. Use primeiro um servidor isolado, não um banco importante. A conexão exige certificado CA local, TLS com verificação de nome, conta dedicada com SELECT direto e sem privilégios adicionais, e transação somente leitura. A operação remota é estruturada: seleção de tabela-base, colunas e filtro de igualdade parametrizado. Não executa SQL livre remoto, procedures ou escrita. O código fecha a conexão após cada chamada. Senhas ficam apenas na sessão da tela e requisição local; não são gravadas pelo aplicativo. O usuário deve conferir a política de TLS, conta, certificados e permissões reais.

**Não homologado contra MySQL/MariaDB ou SQL Server reais.** A análise sintática SQL Server já existia, mas o conector SQL Server opcional ainda não foi homologado. Não use o conector em produção antes de validar com conta de teste e revisar segurança. O mascaramento de colunas pessoais é heurístico por nome, não uma garantia de anonimização. Evite dados sensíveis durante a homologação.

## Limites e segurança
- SQLite: no máximo 1.000 linhas por resposta, cerca de 3 s de instruções de consulta, 8 MiB de resultado; consultas de escrita bloqueadas por autorizer e query_only. Limites não equivalem a uma sandbox contra qualquer arquivo malicioso; use arquivos confiáveis.
- Arquivos: até 10 MiB na importação SQL; tabelas até 10 mil linhas/200 colunas. JSON editor até 8 MiB de arquivo; 10 mil linhas/200 colunas, processado em memória. Use a aba JSON massivo para leitura paginada de arrays de até 256 MiB, sem edição do arquivo grande. JSON sem mudanças preserva o texto carregado, não necessariamente os bytes de uma codificação/BOM original.
- XLSX: exportações gravam todos os campos como texto para preservar identificadores e não executar fórmulas; CSV neutraliza valores que parecem fórmulas. Importação XLSX usa valores salvos, não executa fórmulas. Limites de tamanho e expansão foram adicionados ao leitor.
- Backups de laboratório: até 10 snapshots em memória, verificados por SHA-256. V3 acrescenta reversão seletiva e exportação cifrada/restauração portátil opcional, somente para as tabelas de laboratório. Não são backups de produção.
- SQL, esquemas e resultados não são persistidos deliberadamente pelo aplicativo. Preferências/aulas usam armazenamento do navegador; grafo de feedback genérico usa SQLite em `%LOCALAPPDATA%/SQLPerspectiva/dados` (Windows via inicializador). Fechar a janela do navegador não encerra necessariamente o servidor: encerre também o processo para limpar o laboratório.
- Nenhum serviço em nuvem, modelo externo, conexão automática, alteração de dados do Nerael ou instalação automática de conectores externos.

## Testes
Execute `INICIAR.bat --testar` (Windows) ou `python APP/contrato.py`. Node.js é opcional para executar os testes JS; a interface não depende de Node. Para o teste visual isolado, instale Playwright/Chromium conscientemente; veja `APP/testes/test_ui_isolada.py`. O teste HTTP real está separado dos testes visuais.

Veja os arquivos AUDITORIA_E_STATUS.md, INTERFACE.md, AGENTS.md e RESULTADOS_TESTES nesta pasta. Os textos de pesquisa e os protótipos antigos são material histórico (removido da distribuição), não estado atual. Os clones de terceiros de `MATERIAL_BASE/github (arquivo original)` do RAR original não são dependências do aplicativo e não foram redistribuídos nesta edição; o índice original foi mantido. Guarde o RAR original.

## Novos módulos V3

- **23 padrões SQL:** escolha Loja ou Vendas 2025, carregue padrões e esquema, gere a proposta e execute explicitamente. A gramática guiada usa `intenção; tabela; coluna; grupo; valor; N; início; fim; início2; fim2`. Campos não usados ficam vazios. Exemplos: `somar; vendas; valor`, `contagem_grupo; vendas;; categoria`. Apelidos JSON só na solicitação. Não é interpretação livre universal.
- **JSON massivo:** selecione arquivo UTF-8, array raiz, até 256 MiB. Páginas de 1–50 elementos (amostra de cada elemento até 64 Ki caracteres); elementos acima de 2 Mi caracteres são recusados. A leitura é incremental, não grava arquivo, e relê o arquivo inteiro a cada página para validar e calcular hash. Não edita o arquivo massivo.
- **Versões avançadas:** após uma alteração no laboratório, liste versões; faça prévia seletiva; use `REVERTER SELETIVO TESTE` para restaurar somente as linhas elegíveis. Uma restauração pode falhar atomicamente por FK. Para backup portátil, instale opcionalmente cryptography, escolha senha forte, exporte. Na outra sessão, escolha arquivo, informe senha, verifique e use `RESTAURAR BACKUP TESTE`. O arquivo exportado é responsabilidade do usuário, senha não recuperável.
- **SQL Server:** se desejar homologar, instale o Microsoft ODBC Driver 18 e pyodbc por sua conta (não incluídos, versão ainda não homologada). Use banco isolado, TLS válido, conta com SELECT mínima. Apenas operações estruturadas com limite; não há SQL livre ou escrita remota.
- **Clone de tabela:** Tesseract local opcional no PATH; PNG/JPEG confiável. Revise texto reconhecido e forme uma grade TSV/CSV; o programa infere uma proposta, não executa nem copia linhas reais. Pode colar texto do Ocrota manualmente.
- **Réplica de esquema:** exporta DBML aproximado sem linhas, do TESTE ou arquivo SQLite de sessão.
- **Receitas:** proponha um ID fixo, execute a bateria, confirme `APROVAR RECEITA`. A aprovação altera a ordenação dos padrões e não a semântica do código. Não exporta para o Nerael automaticamente.

## Dependências opcionais da V3

O laboratório não exige instalação. Para backup cifrado, cryptography 46.0.4 foi usada na bancada; consulte licença e requisitos antes de instalar. Para OCR, Tesseract (executável externo; versão/idiomas da sua instalação) e Pillow opcional. O ODBC Driver 18 e pyodbc precisam de homologação. O inicializador Windows instala Python quando necessário; as dependências opcionais continuam manuais. Consulte DOCUMENTACAO/ENTREGA_V3.md para o estado atual e riscos.

## V4
Execute INICIAR.bat como antes. Cinco novas áreas: Auditoria e relações, Consulta visual, Correção e índices, Migração e conversão, Dados fictícios e privacidade. Para edição massiva: `python APP/transformar.py entrada.json saida.json set --key revisado --value true` (ou remove/copy); saída deve ser nova. Para a bancada de 500 mil ciclos: `cd APP` e `python testes/ciclos_v4.py`. O relatório das vinte melhorias e limitações está em DOCUMENTACAO/ENTREGA_V4.md. DISTRIBUICAO/GERAR_WINDOWS.bat é uma receita experimental de build, não um instalador pronto. Não habilite escrita em banco de produção.


## Revisão final V4
Leia DOCUMENTACAO/ENTREGA_FINAL.md para as mudanças, os resultados da nova bancada e os limites da entrega.

## Instalação automatizada Windows
Consulte [INSTALACAO_EXECUCAO.md](DOCUMENTACAO/INSTALACAO_EXECUCAO.md) para detecção, instalação, execução, autoteste e limitações.
