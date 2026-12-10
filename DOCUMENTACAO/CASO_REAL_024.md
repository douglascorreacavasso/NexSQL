# Caso Real 024 — aprendizado específico por cliente

## Uso
A tela Glossário do cliente permite cadastrar termos, abreviações e expressões de negócio associados a uma tabela e coluna física simples. Cada entrada exige significado, fonte e confirmação do analista. Em Casos e memória, abra o cliente e ambiente, escreva o objetivo e clique Consultar termos do cliente. A classificação existente de intenção é exibida ao lado das correspondências lexicais, com origem, data e revisão. O atalho Glossário do cliente transporta o contexto e objetivo. Não há criação automática de SQL, mudanças de modalidade, regras ou chaves inferidas por essa ferramenta.

## Persistência e segurança
Nova tabela glossario no SQLite existente, criada de forma aditiva. A chave é cliente, ambiente, termo normalizado, tabela, coluna e revisão. O catálogo usa a maior revisão observada até a data solicitada; alterações exigem revisão atual e data não anterior. Desativação não apaga histórico. Termos são comparados por palavras contíguas, sem distinção de caixa e com acentos preservados; pontuação pode separar palavras. Identificadores físicos mantêm caixa. Vários vínculos ativos para o mesmo termo são exibidos como ambíguos. Não há prova de que a coluna exista nem interpretação de negação, sinônimos, plural ou significado contextual. Não inclua dados pessoais; SQLite não tem criptografia própria. Contextos isolados logicamente, não por credenciais de usuários. As sugestões são transitórias e devem ser consultadas de novo após alterações.

## Exemplo (não cadastrado automaticamente)
Unidade de trabalho → M4SCO_H_HR_WUNIT.SCO_ID_WORK_UNIT. Pessoa → STD_PERSON.STD_ID_PERSON. São propostas de terminologia a confirmar, não contratos de negócio validados. O termo status de envio requer distinguir CBR_STATUS da classificação calculada STATUS_ENVIO, ainda não representável como vínculo físico direto.

## Testes
Sete testes unittest específicos, 36 conjuntos do contrato, fluxo Chromium com assets inline e dispatch local sobre SQLite temporário. Não houve homologação em Windows nativo, banco real ou testes de escala de glossários muito grandes. Os motores de geração e tradução entre dialetos SQL não foram alterados.
