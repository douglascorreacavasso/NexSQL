# NexSQL

Aplicativo local para Windows baseado no projeto **SQL Perspectiva**.

## O que mudou nesta entrega
- Visual renovado: vidro, azul neon, aparência futurista e animações suaves.
- Execução principal em **janela própria do Windows** com o nome **NexSQL**.
- O navegador externo deixou de ser o fluxo padrão. Agora ele só existe como modo legado.
- Inicializador único na raiz: `INICIAR.bat`.
- Ícone e identidade visual preservados a partir do logo já existente no projeto.

## Como executar
1. Extraia o ZIP inteiro.
2. Clique em `INICIAR.bat`.
3. O instalador valida Python 3.11+ e cria um ambiente exclusivo.
4. Se necessário, instala automaticamente a dependência `pywebview` para abrir a janela local.
5. O programa abre como aplicativo local do Windows.

## Observação importante
O núcleo ainda usa um servidor interno local para a comunicação entre interface e motores, mas **ele não deve abrir o navegador** no uso normal. A interface é encapsulada em uma janela do aplicativo.

## GitHub Pages
Publique os arquivos deste ZIP diretamente na raiz do repositório e habilite Pages nessa raiz. O `index.html` público oferece `downloads/NexSQL_Windows.zip`; a interface local está em `APP/web/index.html`.

## Identidade
O símbolo original foi extraído da prancha `assets/logo.png` e convertido para PNG e ICO multirresolução. A janela usa WinForms/Icon e identificação própria do aplicativo. O executável experimental utiliza o mesmo ICO.

## Investigação contínua e memória (Caso Real 002)
Abra **Casos e memória**, informe cliente + ambiente e acompanhe cada investigação em revisões. O banco local preserva fotografias e referências observadas; o planejador gera SELECTs de diagnóstico e cruzamentos condicionais. Consulte [o manual e limites](DOCUMENTACAO/INVESTIGACAO_CONTINUA.md). Não publique bancos locais ou exportações contendo dados de clientes.

## Caso Real 003 — comparação e consistência investigativa
Em **Casos e memória**, abra **Comparar dois resultados / chaves compostas**. Compare fotografias por uma ou mais colunas, independente da ordem das linhas e colunas. As métricas são preservadas na revisão, não os resultados comparados. Quando a fotografia anterior integral foi autorizada e a chave continua igual, a nova fotografia é comparada automaticamente. Alterar uma evidência invalida os cruzamentos dependentes e a conclusão anterior. Veja `DOCUMENTACAO/CASO_REAL_003.md`.

## Caso Real 004 — mapa relacional observado
Em **Casos e memória → Mapa relacional**, veja relações extraídas dos JOINs dos casos gravados no contexto ativo, procure caminhos entre tabelas e acrescente testes bilaterais de multiplicidade, ausência de correspondência, nulos e totais ao caso aberto. Relações observadas não são chaves estrangeiras confirmadas. Consulte `DOCUMENTACAO/CASO_REAL_004.md`.

## Caso Real 005 — linhagem de dados
Em **Casos e memória**, monte um plano e consulte **Linhagem de dados — origem física por escopo**. O núcleo rastreia projeções simples, aliases, CTEs não recursivas, subconsultas correlacionadas e curingas únicos condicionais; distingue saídas calculadas e indeterminadas. As relações derivadas preservam a proveniência e não equivalem a FKs ou à população filtrada original. Para atualizar casos antigos, remonte o plano e grave uma revisão. Veja `DOCUMENTACAO/CASO_REAL_005.md`.

## Caso Real 006 — cardinalidade bilateral
Em **Casos e memória**, monte um plano e use **Adicionar perfil bilateral** em um relacionamento. Execute o SELECT de diagnóstico no banco autorizado e cole as duas linhas A/B com cabeçalho. O programa calcula a cardinalidade das chaves válidas e das chaves com par, cobertura, multiplicidade e tamanho dos JOINs isolados. Grave a revisão para disponibilizar o perfil histórico no mapa relacional. As oito consultas de triagem anteriores permanecem disponíveis. Consulte `DOCUMENTACAO/CASO_REAL_006.md`.

## Caso Real 007 — engenharia reversa de bancos
Em **Casos e memória → Engenharia reversa**, selecione SQL Server ou MySQL, gere os dois SELECTs de catálogo, execute no banco autorizado e cole os resultados TSV com cabeçalho. Pré-visualize tabelas, colunas, PK/UK/FK, hipóteses por nomenclatura e consultas de validação. Grave uma fotografia por cliente/ambiente e data; o histórico é preservado e o mapa usa somente a fotografia atual para as FKs declaradas. Consulte `DOCUMENTACAO/CASO_REAL_007.md`.

## Caso Real 008 — investigação temporal e históricos
Em **Casos e memória**, selecione o modo Temporal, monte o plano e abra **Investigação temporal — vigências e histórico**. Informe tabela física, chaves de negócio, início, fim opcional, data de referência e convenção de término. Execute o SELECT de leitura no ambiente autorizado; cole o resultado ISO com cabeçalho. O motor calcula sobreposições, lacunas internas, vigências ativas, empates no último início e datas inválidas, sem gravar os registros individuais. Nova fotografia do mesmo SQL reaproveita a configuração, mas exige evidência nova. Consulte `DOCUMENTACAO/CASO_REAL_008.md`.

## Caso Real 009 — planejador inteligente de investigações
Em **Casos e memória**, monte o plano e veja **Planejador inteligente — próximo passo**. A agenda prioriza testes conforme a modalidade selecionada, evidências e dependências; erros não impedem a execução manual de ramos independentes. Os atalhos abrem ferramentas já existentes. Consulte `DOCUMENTACAO/CASO_REAL_009.md` para regras, testes e limites.

## Caso Real 010 — aprendizado reutilizável de estratégias
Em **Casos e memória**, monte ou reabra um plano e consulte **Aprendizado de estratégias — mesmo contexto**. O histórico de casos com modalidade e fonte física em comum ajusta a prioridade de famílias de testes, sem copiar SQL ou evidências antigas. É possível desativar a influência e atualizar a consulta histórica. Consulte `DOCUMENTACAO/CASO_REAL_010.md`.

## Caso Real 011 — autocrítica e contraprovas
Em **Casos e memória**, após receber o cruzamento, execute a **Contraprova de cobertura** gerada automaticamente. O painel Autocrítica compara grupos e excedentes e sinaliza inconsistências. Para validar, revise alternativas e confirme a revisão. Consulte `DOCUMENTACAO/CASO_REAL_011.md`.

## Caso Real 012 — evolução assistida de SELECTs
Em **Casos e memória → Evolução de SELECT — proposta e comparação**, acrescente uma coluna, um filtro ou um JOIN candidato do mapa do contexto. O original permanece intacto. Compare resultados com cabeçalhos iguais às projeções esperadas; o motor verifica as ocorrências de todas as colunas originais, inclusive quando há novas colunas ou duplicidades. Exporte o candidato para revisão manual; grave a revisão para manter proposta e métricas. Consulte `DOCUMENTACAO/CASO_REAL_012.md`.

## Caso Real 013 — investigação preventiva
Em **Casos e memória**, abra o cliente e ambiente, informe a data e cole o SELECT completo. Clique **Investigar antes de executar** (não exige resultado nem objetivo). O relatório distingue riscos demonstrados no subconjunto lógico, riscos a revisar e perfis históricos do mesmo contexto. Edite o SQL/data para invalidar o relatório e reanalise; use **Montar plano com este SQL** após informar o objetivo. Nenhuma consulta é executada ou alterada. Consulte `DOCUMENTACAO/CASO_REAL_013.md`.

## Caso Real 014 — auditoria comparativa dos motores
Em **Controle e aprendizado → Auditoria dos motores**, execute os 25 critérios de referência locais e exporte o relatório JSON. A comparação entre o original, 013 e 014 está em `DOCUMENTACAO/CASO_REAL_014.md`, com resultados completos em `DOCUMENTACAO/RESULTADOS_TESTES/CASO_REAL_014_COMPARATIVO.json`. Corrigida a sugestão legada de JOIN sem ligação conhecida. A auditoria é uma regressão direcionada, não uma certificação de inteligência geral nem homologação em banco real.

## Caso Real 015 — interpretação de objetivos
Em **Casos e memória**, descreva o objetivo e clique em **Interpretar objetivo**. O classificador local sugere modalidades a partir de expressões em português, apresenta alternativas para pedidos múltiplos e exige confirmação. Alterações no objetivo exigem remontar o plano antes de gravar. Não é um tradutor geral de linguagem natural para SQL. Veja `DOCUMENTACAO/CASO_REAL_015.md` e os relatórios de regressão e interface.

### Caso Real 016 — Regras de negócio
Em **Regras de negócio**, ou pelo atalho **Investigar regras de negócio** em Casos e memória, informe o contexto e analise um SELECT. O núcleo reconhece classificações CASE binárias por NULL e rastreia a origem. O analista pode declarar um contrato de rótulos, significado e fonte da confirmação. A base local versiona o contrato por cliente, ambiente, tabela, coluna e saída, e compara consultas futuras na data selecionada. Isso não comprova a regra funcional nem resolve automaticamente o significado de códigos. Veja `DOCUMENTACAO/CASO_REAL_016.md`.

### Caso Real 017 — investigação de causa raiz por estágios
Em **Causa raiz**, ou pelo atalho **Decompor causa raiz** em Casos e memória, cole o SELECT original e informe de uma a quatro colunas da primeira fonte (sem alias). Gere as consultas de contagem por estágio, execute-as manualmente no mesmo ambiente autorizado e cole os resultados com cabeçalho. Compare acréscimos e perdas por chave, inclusive quando o total não muda. As evidências ficam na sessão; exporte o relatório de métricas JSON, sem chaves individuais. Veja `DOCUMENTACAO/CASO_REAL_017.md`.

### Caso Real 018 — filtros e parâmetros
Em **Causa raiz**, marque **Decompor condições do WHERE (preservar OR e BETWEEN)** antes de gerar o plano. O mapa identifica conjunções principais, possíveis parâmetros opcionais e limites temporais. Os SELECTs cumulativos medem perdas por chave, mantendo grupos OR, CASE, NOT, BETWEEN e subconsultas intactos; a última consulta conserva o WHERE integral. A opção desmarcada mantém a ferramenta 017. As evidências ficam na sessão, sem execução automática. Consulte `DOCUMENTACAO/CASO_REAL_018.md`.

### Caso Real 019 — SQL complexo, escopos e subconsultas
Em **SQL complexo**, ou **Casos e memória → Investigar SQL complexo**, cole o SELECT original e clique em **Investigar escopos**. O motor inventaria CTEs, consultas derivadas, subconsultas de expressão, dependências externas, agregações, operações de conjuntos e janelas. Gera contagens candidatas somente nas formas suportadas, inclusive contagem de grupos repetidos após MAX correlacionado. Registre as contagens, revise os alertas e exporte métricas sem SQL ou linhas individuais. As evidências permanecem na sessão. Veja `DOCUMENTACAO/CASO_REAL_019.md`.

### Caso Real 020 — receitas investigativas aprendidas
Em **Casos e memória**, grave um caso validado com autocrítica revisada e use **Extrair receita da revisão gravada → Gravar proposta de receita → Aprovar receita**. A receita abstrai famílias, sequência, dependências e erros históricos, sem copiar SQL ou evidências. Novos casos compatíveis recebem recomendações conservadoras para testes já existentes. Revisões de origem superadas invalidam a receita; consulte ou retire pelo painel. Veja `DOCUMENTACAO/CASO_REAL_020.md`.

### Caso Real 021 — investigação paralela por hipóteses
Em **Casos e memória**, monte o plano e consulte **Investigação paralela — hipóteses concorrentes**. A frente de trabalho reúne testes prontos sem repetição, apresenta evidências compartilhadas e permite criar hipóteses alternativas vinculadas a testes existentes. Grave a revisão para preservar a configuração manual e os resultados. Consulte `DOCUMENTACAO/CASO_REAL_021.md` para limites e testes.

### Caso Real 022 — qualidade das evidências
Em **Casos e memória**, declare a completude e fotografia ao registrar cada resultado e consulte **Qualidade das evidências — decisão**. O painel recomenda reparos, distingue evidência não conferida de incompleta ou incompatível e bloqueia validação de resultados explicitamente inválidos pela interface. Grave a revisão para preservar o diagnóstico e as declarações; confira origem, parâmetros e instante no banco. Consulte `DOCUMENTACAO/CASO_REAL_022.md`.

### Caso Real 023 — cooperação entre motores
Em **Casos e memória**, monte o plano e consulte **Cooperação entre motores — central de investigação**. Leia os achados e encaminhamentos, atualize o contexto cooperativo para incluir histórico do ambiente e selecione diagnósticos complementares de contagem. A agenda, qualidade e autocrítica orientam a ação; contagens incompatíveis no mesmo escopo declarado bloqueiam validação pela interface. Testes incorporados e evidências são graváveis no caso, e a central é reconstruída ao reabrir. Veja `DOCUMENTACAO/CASO_REAL_023.md`.

### Caso Real 024 — aprendizado específico por cliente
Em **Glossário do cliente**, informe cliente, ambiente e data. Cadastre uma expressão/abreviação vinculada a uma coluna física, consulte o histórico, descreva significado e fonte, confirme e grave. Revise ou desative sem apagar o histórico. Em **Casos e memória → Consultar termos do cliente**, o objetivo é confrontado com os termos ativos na fotografia escolhida. Vínculos múltiplos aparecem como ambíguos; nenhuma coluna é escolhida automaticamente nem SQL produzido. Consulte `DOCUMENTACAO/CASO_REAL_024.md`.

### Caso Real 025 — segurança e privacidade
Em **Segurança da memória**, ative o cofre opcional AES-GCM da base investigativa, exporte e teste o backup, depois remova logicamente a cópia aberta se autorizado. Desbloqueie por senha, consulte auditoria e pseudonimize matrizes JSON localmente. Leia `DOCUMENTACAO/CASO_REAL_025.md` antes de migrar dados reais. Não é criptografia de todos os arquivos nem segregação de acesso por usuário.

### Caso Real 026 — auditoria de equivalência
Em **Auditoria dos motores**, execute a bateria 026 de 48 casos locais. O contrato inclui 640 comparações com gabaritos executados em SQLite, além das regressões anteriores. Consulte `DOCUMENTACAO/CASO_REAL_026.md` para os resultados, correções no simulador e lacunas de linguagem natural. Não é homologação de dialetos nem competição cega de inteligências.

### Caso Real 027 — tradução contextual de português para SQL
Abra **Português → SQL (cliente)**, selecione contexto e fotografia, informe o dialeto e escreva um pedido na gramática indicada. A tradução usa catálogo, glossário, relações diretas e contratos de negócio conhecidos; não inventa ligações nem executa o candidato. Revise as ambiguidades e os avisos de cardinalidade. Consulte `DOCUMENTACAO/CASO_REAL_027.md`.

### Caso Real 028 — tradução contextual de SQL para português
Abra **SQL → Português (cliente)** ou use **Explicar em português** após gerar um SELECT no tradutor 027. Cole um SELECT único de leitura; opcionalmente informe cliente, ambiente e fotografia e marque o uso da memória. Alterne entre explicação simplificada, técnica, funcional/linhagem, literal e riscos, sem reexecutar a análise. O motor preserva AND/OR/NOT e BETWEEN, apresenta dependências, explica projeções conhecidas e consulta glossário/contratos ativos sem enviar o SQL ao backend. Nenhum SQL é executado. Exporte TXT somente se autorizado: pode conter nomes e valores sensíveis. Consulte `DOCUMENTACAO/CASO_REAL_028.md`.

### Caso Real 029 — conversão entre dialetos SQL
Abra **SQL → SQL (dialetos)**, informe origem e destino e cole um SELECT único. O motor local traduz delimitadores, paginação principal, literais de data e funções binárias de NULL selecionadas, sinalizando riscos e bloqueando padrões não suportados. Seis perfis, 30 direções dentro do subconjunto; todo SQL produzido é candidato para revisão. O original não é modificado. É possível encaminhar o candidato ao explicador 028 e exportar relatório JSON não criptografado. Nenhum SQL é executado pela ferramenta. Consulte `DOCUMENTACAO/CASO_REAL_029.md`.

### Caso Real 030 — validação de traduções
Abra **Validação de traduções** ou encaminhe o candidato pelo conversor 029 ou pelo tradutor contextual 027. Execute as consultas em ambiente autorizado e cole os resultados de referência e candidato. Compare JSON tipado (todos os números como strings decimais, NULL JSON como null) ou TSV textual. Informe se a fotografia e a completude são comparáveis e se a ordenação importa. O relatório distingue diferenças, correspondência na amostra declarada e inconclusão, preserva multiplicidade e não exporta células. Nenhuma consulta é executada nem os dados são gravados automaticamente. Consulte `DOCUMENTACAO/CASO_REAL_030.md`.

### Evolução 031 — Dicionário evolutivo
Sinônimos, abreviações e variantes de ação aprovados por cliente/ambiente, com histórico e revisão vinculada ao glossário. Integrados à tradução contextual e explicação funcional. Consulte `DOCUMENTACAO/CASO_REAL_031.md`. Regressão: 45/45 grupos aprovados em execução paralela; 7 testes específicos, incluindo 45 variações em SQLite; interface Chromium inline aprovada.

### Evolução 032 — Aprendizado com correções
Em **Português → SQL (cliente)**, compare o pedido original com um pedido corrigido suportado, registre o motivo e confirme a revisão. A memória sinaliza erros conhecidos, recupera alternativas explícitas e exige nova revisão após mudanças no conhecimento. Não executa SQL, não generaliza pedidos nem comprova equivalência. Leia `DOCUMENTACAO/CASO_REAL_032.md`. Regressão: 46/46 grupos; 8 testes específicos com 40 comparações SQLite; fluxo Chromium por ponte local.

### Evolução 033 — auditoria final dos tradutores
Novo painel de auditoria 033, 19 divergências corrigidas em 44 critérios (25/44 → 44/44), correção de avanço do lexer com Unicode e 300 comparações SQLite de pedidos controlados. Oito pedidos livres continuam fora da gramática. Primeiro ciclo 33/33 etapas, não homologação universal. Consulte `DOCUMENTACAO/CASO_REAL_033.md` para resultados, limites e proposta de continuidade.

### Evolução 034 — consultas avançadas em português
O tradutor contextual passa a suportar sintaxe explícita de DISTINCT, alternativas OR agrupadas, top N ordenado, EXISTS/NOT EXISTS por vínculo conhecido, HAVING, contagem de grupos, últimos registros com empates, total acumulado diário e comparação de períodos ISO. Exibe a intenção estruturada parcial e mantém bloqueio de ambiguidades. Consulte `DOCUMENTACAO/CASO_REAL_034.md`. Regressão 49/49; 360 comparações SQLite; 12 pedidos na interface Chromium. Não equivale a linguagem livre irrestrita nem homologação em banco real.
