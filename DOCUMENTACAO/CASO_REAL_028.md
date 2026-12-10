# Caso Real 028 — tradução contextual de SQL para português

## Uso
Na barra lateral, abra **SQL → Português (cliente)**. Também é possível abrir a ferramenta pelo botão **Explicar em português**, após gerar um SELECT na tela 027; cliente, ambiente, fotografia e SQL são transportados. Sem contexto, a ferramenta trabalha inteiramente no navegador local. Para consultar significados cadastrados, marque **Usar memória do cliente** e informe cliente, ambiente e fotografia. Se o cofre estiver bloqueado, desbloqueie-o antes de consultar a memória. Não existe fallback silencioso para outro contexto.

## Cinco modos
- Simplificada: objetivo estrutural, projeções, classificação reconhecida e cuidados, sem atribuir finalidade de negócio não confirmada.
- Técnica: inventário de escopos, fontes, ON, WHERE, HAVING, projeções, agregação, janela, ordenação e operações de conjunto. Grupos lógicos são interpretados com precedência e parênteses; condições não suportadas permanecem literais.
- Funcional e linhagem: dependências físicas inferidas, caminho de aliases, termos cadastrados, revisão e data, classificação binária por NULL e comparação de contratos. Correspondências de glossário são exatas por tabela e coluna; não inferem significado de tabelas ou colunas desconhecidas. As referências qualificadas delimitadas simples produzidas pelo tradutor 027 têm suporte adicional de linhagem direta.
- Literal: SQL original e condições, sem alteração do código.
- Riscos: achados do motor preventivo, incluindo MAX/MIN, limites de datas, NULL e possíveis perdas/multiplicações. São alertas estáticos, não evidências de causa.

## Exemplo — estrutura do primeiro caso
A consulta principal parte de M4SCO_H_HR_WUNIT, associa STD_PERSON e uma subconsulta C de M4CBR_CJF_ENVFOLHA. Dentro dela, o MAX da ordem depende do identificador do escopo X e dos limites de DT_START aplicados a Y. STATUS_ENVIO classifica CBR_STATUS nulo como NÃO ENVIADO, caso contrário ENVIADO. Não comprova sucesso de processamento nem existência de registro físico. O resultado final depende dos filtros e dos dados. A classificação pode ser confrontada com contrato cadastrado; nenhum significado funcional foi presumido.

## Implementação e segurança
`traducao_pt.js` no núcleo reutiliza estrutura, linhagem, SQL complexo, contratos de negócio e prevenção. A API local `explain_context` lê as revisões do glossário e dos contratos para o contexto e data informados em uma transação de leitura. Não recebe o SQL nem salva a explicação. A interface invalida o relatório quando SQL, contexto ou data mudam; respostas atrasadas são ignoradas. A exportação TXT é deliberada e não criptografada; o cofre não protege a informação já exibida, copiada ou exportada.

## Validação
- Núcleo: regressão do primeiro SELECT (sem resultado com dados pessoais), três escopos, cinco modos, 150 variações da árvore lógica, NULL, BETWEEN, aspas delimitadas, projeções, CTEs, UNION, janelas, contratos, glossário e rejeições.
- Backend: dois métodos unittest, incluindo isolamento cliente/ambiente, data inválida, histórico e desativação.
- Interface: Chromium inline com ponte para o backend Python real, usando base sintética; fluxo português → SQL → português, contexto, invalidação, modos, rejeição de DELETE, sem erros de página. Não é teste HTTP real.

## Limites
SELECT único de leitura de até 100 mil caracteres, sem comentários, até 64 escopos e 40 níveis de parênteses conforme o motor de SQL complexo. Não interpreta integralmente toda função, condição ou dialeto; IN/EXISTS, expressões complexas e casos não suportados são preservados literalmente. Linhagem por UNION e curingas múltiplos permanece parcial. O reconhecimento de contratos CASE conserva as limitações da V016 (binários por NULL, identificadores simples); identificadores delimitados em expressões complexas podem não ser resolvidos. Glossário é cadastrado e não é prova de significado atual. Não há garantia de equivalência semântica; nenhum SQL foi executado por esta ferramenta. Não houve homologação em Windows ou bancos SQL Server/MySQL reais. O explicador legado permanece disponível e não foi substituído.
- Contrato completo: 42/42 conjuntos aprovados (`RESULTADOS_TESTES/CASO_REAL_028_CONTRATO.json`). Evidência de interface: `RESULTADOS_TESTES/CASO_REAL_028_UI.txt`.
