# SQL Perspectiva V3 — auditoria de entrega e continuidade

Base: código real da V2 entregue e `27_PLANO_CONSTRUCAO.md`, `27_PESQUISA_PROFUNDA.md`, `27_ESPECIFICACAO_HISTORICA.md` incluídos no pacote. O estado histórico não prevalece sobre código e testes. Os motores originais, a aula, módulos, arquivos de referência e testes da V2 foram mantidos. A pasta PROGRAMA_V1 preserva seu nome por compatibilidade, mas contém V3.

## Implementação da próxima leva

| Item | Implementação | Evidência | Limite |
|---|---|---|---|
| 23 padrões | Gerador parametrizado SQLite, seleção de esquema e dois bancos de teste, gramática com ponto e vírgula e apelidos por solicitação | 92 comparações de resultado em dois conjuntos sintéticos; testes de recusa | Não é compreensão livre universal nem tradutor entre dialetos |
| JSON massivo | Scanner incremental UTF-8, hash, tipos, contagem, campos, páginas, 256 MiB de limite e 2 Mi caracteres por elemento | Teste >48 MiB com 25 mil objetos; malformed, duplicadas, tipos, HTTP | Somente array raiz; paginação relê arquivo; sem edição massiva persistente, NDJSON e objetos-raiz grandes não suportados |
| Reversão seletiva | Previsão de linhas elegíveis e conflitantes, verificação de hashes e estado lógico, transação atômica | Conflito posterior preservado; testes de prévia e reversão | Só laboratório predefinido; detecta diferenças de estado, não história ABA de linha que voltou ao valor anterior |
| Backup portátil | Payload lógico autenticado, Scrypt + AES-GCM, contagem/hash, validação FK e confirmação explícita antes de restaurar | Senha incorreta, adulteração, restauração e recusa sem confirmação | Arquivos de laboratório, não backup de produção; senha escolhida pelo usuário, sem integração com Cofre do Windows; arquivo exportado deve ser guardado/excluído pelo usuário |
| SQL Server | Conector ODBC opcional com criptografia obrigatória, certificado confiável, permissões e consultas estruturadas com TOP, timeout e parâmetros | Código compilado; UI abre | Não há servidor SQL Server nem driver pyodbc neste ambiente; não homologado. ApplicationIntent/readonly não substituem permissões. Use conta SELECT dedicada, valide no servidor real antes de uso |
| MySQL/MariaDB | Conector TLS estruturado da V2 preservado | Núcleo existente preservado | Não homologado em banco real; não confundir análise sintática com execução |
| Réplica | DBML de laboratório ou arquivo SQLite importado | Teste de relação FK, sem dados de linhas | Tipos e chaves compostas aproximados; não reconstrói views, índices, gatilhos ou todos os detalhes; não executa DDL no remoto |
| Clone por imagem | OCR opcional Tesseract local, revisão de grade CSV/TSV, inferência conservadora e DDL | OCR sintético, grade, tipos, zeros à esquerda, teste de UI | Não é reconstrução visual automática de relações; Ocrota não está conectado; imagem precisa ser confiável |
| Receitas | Catálogo fixo, proposta, validação de 92 comparações, aprovação literal, revisão por hash e prioridade de recomendação | Teste do portão, recusa de ID estranho e aprovação | Não cria código, não ativa novas regras arbitrárias; não implementa GEP oficial |
| Integração | CLI de padrões, esquema DBML e inferência; contrato executável, README e manifesto | CLI/contrato local | APIs e arquivos do BIM, Nerael e Triângulo não estavam disponíveis; não instalados nem conectados |
| Interface | 25 módulos, agrupamento, páginas avançadas, estados de origem, legenda, tema e menu mobile | 42 verificações Chromium isoladas, zero erros JS | Navegador isolado; HTTP real testado separadamente; não testado no Windows físico do usuário |

## Resultado da bancada

`V3_CONTRATO.json`: 18 grupos originais de Python, 12 grupos avançados, 1 bateria de 92 comparações; testes JavaScript e 68 gabaritos preservados. `V3_UI.json`: 42 verificações. `V3_AVANCADO.txt` e `V3_BATERIA_92.txt`: resultados. A bateria grande usa exatamente 25.000 objetos sintéticos; não foram usados dados reais. `V3_PREVIA.png`: captura real. Relatórios V2 mantidos como histórico; não são novas medições.

## Critérios ainda não homologados

- M0/M6/M7: GEP oficial, terminologia do cérebro, portão JARVIS, leitura da cópia cerebral conforme contrato real, integração BIM/Triângulo. Não escrever no cérebro nem afirmar compatibilidade.
- M1: validação com consultas reais anonimizadas; AST/sqlglot e SQLFluff não estão instalados; equivalência de amostra não garante equivalência geral.
- M2: edição e exportação massiva por streaming, schema completo, subtabelas avançadas e Excel acima de um milhão de linhas não fechados; hoje leitura paginada e editor menor preservado.
- M3: homologar MySQL/MariaDB e SQL Server com conta dedicada e TLS; conjunto de 38 tentativas remotas depende do servidor. Não habilitar SQL livre remoto nem DML remoto.
- M4: os 23 padrões da lista proposta têm motor estruturado, com 92 comparações sintéticas. A pergunta livre antiga continua sendo uma heurística; não presumir que passou em 86 perguntas reais. Tradução de padrões para outros dialetos e verificação de planos reais pendentes.
- M5: reversão e backup cifrado são do laboratório; não habilitar alteração de banco de site sem transações, autorização, backup de produção, políticas de recuperação e homologação.
- M6: aprendizado de ranking local supervisionado; não é automelhoria autônoma de código. A revisão da bateria invalida recomendações antigas. Não há ingestão ou exportação GEP oficial.
- M7: chamadas CLI e contrato local são interfaces preparadas, não integração instalada.
- Distribuição: inicializador de código-fonte; não há .exe assinado nem instalador com todas as bibliotecas/driver. Não foram baixados ou instalados pacotes externos nesta etapa. GitHub não publicado.

## Próxima tarefa externa de homologação

1. Em uma cópia, execute TESTAR.bat no Windows com Python 3.11+ e Node se disponível; verifique telas 25/25.
2. Para backups cifrados, instale a dependência opcional somente se desejar. Execute o contrato novamente.
3. Crie banco isolado MySQL/MariaDB e SQL Server com conta SELECT mínima, TLS e dados sintéticos. Valide permissões, expiração, erros e ataques, não produção.
4. Forneça os contratos reais de GEP, Ocrota, BIM e Triângulo em cópia; criar adaptador isolado com validação e portão explícito, nunca editar o cérebro diretamente.
5. Só classificar versão de produção depois de homologação e revisão de segurança. Nenhuma pendência histórica implica apagar funcionalidades existentes.
