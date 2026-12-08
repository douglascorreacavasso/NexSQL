# 27 – CRIAR ANALISAR E CORRIGIR SQL| MYSQL | JSON + PERPECTIVA

*Pasta criada pelo Claude em 13/11/2026. Texto do Douglas copiado do documento "LISTA DESENVOLVER DOMINGO" (v5) sem mudar palavras; o resto é organização e sugestão.*

**Estado:** projeto novo

## Regras
- Vale o processo geral: ver `00 - LEIA-ME.md` na pasta de cima.
- Backup antes de qualquer mudança, para poder desfazer.
- Dados do banco usados só na sessão: aprende as regras e descarta os dados.
- Aberto a outros formatos além de SQL, MySQL e JSON.

## Fluxo da ideia (sugestão)
![fluxo da ideia](fluxo_ideia.png)

## Descrição do Douglas

*[+] Descrição do Douglas*
É um sistema de aprendizado de máquina que vai ter todo o conteúdo que existe sobre, teórico, né? Sobre HTML mais QL, e o básico sobre JSON e tal, estruturas assim em que geralmente são montados os bancos de dados. Todos os básicos sobre select, pesquisas complexas, procedures, etc. Tudo isso daí. Com nível de SQL mais QL, etc. Básico, médio e profissional, com sistema de aprendizado de máquina. O objetivo desse programa basicamente eu vou chegar para ele com um problema, eu preciso fazer uma consulta em tal lugar e eu preciso procurar tal dado. Então ele vai girar para mim uma pesquisa select. Eu vou trazer o select de devolver e ele vai ter que analisar os dados que trouxe ali. E vai me resumir os dados que trouxe. Eu vou analisar os dados e vou falar assim, eu preciso saber que dados que tem aqui, se existe esse dado aqui em todo o banco. Ele vai montar um select específico ali que vai trazer todos ou vai fazer uma série de investigação e vai me gerar só um único select para aquilo. Puf, gerou para mim. Ok, esse aqui é o select específico para isso. Claro, ele vai ter um sistema óbvio de fazer backup sempre para desfazer o que ele fez anteriormente. Vai salvar esse backup ali dele. Né? O código que ele acabou de sugerir. Vai ter sistema de linguagem natural ali para conversar comigo, mais aprendizado de máquina, só a questão do banco de dados. Se eu der um banco de dados muito grande para ele indo consumindo, eu estou fazendo select, certo, e dando para ele esses dados, esses dados aí ele vai usar só naquela sessão, ele vai aprender ali, vai extrair suas regras, receitas e fórmulas ali do que ele aprendeu naquilo. E vai descartar isso, não vai ficar memorizando esses dados. Vai ter também o histórico da conversa e tal, que teve comigo e tal. Mas basicamente ele vai ser um especialista em analisar ali, criar e até conseguir me explicar como funciona cada parte. Ele pode até melhorar ali, eu posso trazer para ele um arquivo desses daí. E ele vai me explicar passo a passo o que está sendo feito. E ele pode literalmente me devolver esse comando com anotações do que está sendo feito em cada parte. Já na questão do arquivo JSON, um colega me apontou um detalhe interessante, mudar a perspectiva de visualização. Os arquivos JSON têm aquele formato de arquivamento, certo? Ele vai literalmente pode pegar um arquivo JSON desse e colocar em formato de tabelinhas, que eu posso estar consultando elas. E editando elas, posso ver elas de outra forma e posso literalmente mudar os dados dele ali e depois ele exporta em formato JSON. Formato perfeito. Ele pode receber um JSON, verificar e corrigir o JSON, a distância, etc., todos os detalhezinhos que estiverem quebrados ali no JSON, e fazer o mesmo tipo de coisa com o SQL e o MySQL. Ele sabe muito bem como fazer conexões com o banco também, via navegador, via computador, tem todos esses dados aí básicos da internet com instruções passo a passo. Análise de códigos do que faltou no código para fazer a conexão de acordo. Por exemplo, eu estou com dificuldade de fazer conexão com banco de dados em um site. O site usa esses dados aqui e meu banco é esse aqui no site. Esses são os dados que eu tenho do site. Ele analisa, vê o que faltou ali e tal e faz a correção do código específico para fazer aquilo. Lembrando que ele tem sistema de aprendizado de máquina e ele sabe todo o básico para fazer uma conexão com o banco de dados, seja em máquina local, seja em sites online. Pode instruir passo a passo como fazer cada um deles. Analisar, entender e ajustar, fazer até alterações ali. Lembrando que é um programa especializado em MySQL, SQL e JSON. Se você tiver ideia de algum outro tipo de sistema de arquivamento que queira adicionar além desses três, estou aberto. As formas de visualização dele também estou deixando abertas as opções a melhor que fique visualmente organizado ali, que a gente consiga organizar, ou deixe de forma dinâmica, que seja uma padrão e depois eu posso mudar a forma de visualização dos dados. E da estrutura onde eu estou vendo os dados. Eu acho que a melhor forma de melhorar ele seria como consultas SQL dar mais são do que tabelas, e as tabelas muito bem podem ser confundidas com planilhas de Excel. Quem sabe converter tabelas para Excel e vice-versa? Fazer consultas, gerar relatórios de saída e tal. Comandos de inserção de execuções. Eu quero ele bem completinho.]

## Pesquisas (internet e GitHub)

- SQLFluff (sqlfluff/sqlfluff, MIT): analisa e corrige SQL em vários dialetos, inclusive MySQL.
- sqlglot (tobymao/sqlglot, MIT): lê, converte entre dialetos e otimiza SQL.
- sqruff (quarylabs/sqruff): analisador e formatador de SQL rápido, em Rust.
- [Vanna](https://github.com/vanna-ai/vanna) – pergunta em português vira SQL, aprendendo o esquema do banco (MIT). Conferir se o projeto ainda está ativo.
- [thisdev/json2table](https://github.com/thisdev/json2table) – JSON vira tabela editável e volta a JSON, funciona offline e exporta CSV: exatamente a "mudança de perspectiva".
- [Control-Edge/jsontable](https://github.com/Control-Edge/jsontable) – várias visões sincronizadas do JSON, inclusive planilha (MIT).
- [nmeylan/json-table-editor](https://github.com/nmeylan/json-table-editor) – abre JSON grande como tabela com desempenho (Rust).
- [OldPeasant/json-canopy](https://github.com/OldPeasant/json-canopy) – visualizador/editor de JSON em tabela, vira horizontal ou vertical.

## Próximos passos (processo geral)
1. Pesquisa completa (net + GitHub) e mimetismo das ferramentas.
2. Desenho da arquitetura detalhada nesta pasta.
3. Bancadas de ataque (50 mil/15 agentes; 1 milhão de cenários; 100 mil/30 agentes) ou as do projeto.
4. Revisão final e entrega para teste do Douglas.