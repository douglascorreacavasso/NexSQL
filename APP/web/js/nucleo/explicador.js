// SQL · Explicador (Claude, 02/12/2026). Comenta cada parte do SQL em português simples
// e devolve o SQL anotado (com -- comentários) para copiar.
'use strict';
(function (G) {
  const L = G.SQLLex, E = G.SQLEstrutura, F = G.SQLFormatador;

  const FUNC_TXT = {
    UPPER: 'em letras maiúsculas', LOWER: 'em letras minúsculas', TRIM: 'sem espaços nas pontas', LTRIM: 'sem espaços à esquerda', RTRIM: 'sem espaços à direita',
    ROUND: 'arredondado', ABS: 'sem sinal (valor absoluto)', FLOOR: 'arredondado para baixo', CEILING: 'arredondado para cima', CEIL: 'arredondado para cima',
    LEN: 'quantidade de letras', LENGTH: 'tamanho', CHAR_LENGTH: 'quantidade de letras', SUBSTRING: 'um pedaço do texto', SUBSTR: 'um pedaço do texto', LEFT: 'as primeiras letras', RIGHT: 'as últimas letras',
    REPLACE: 'com um trecho trocado por outro', CONCAT: 'textos juntados', CONCAT_WS: 'textos juntados com separador',
    COALESCE: 'o primeiro valor que não está vazio (troca NULL por outro valor)', ISNULL: 'o valor, ou outro se estiver vazio (NULL)', IFNULL: 'o valor, ou outro se estiver vazio (NULL)', NULLIF: 'vazio (NULL) quando os dois valores são iguais',
    IIF: 'um valor ou outro, conforme a condição', IF: 'um valor ou outro, conforme a condição',
    CAST: 'convertido para outro tipo', CONVERT: 'convertido para outro tipo', TRY_CAST: 'convertido (ou vazio se não der)', TRY_CONVERT: 'convertido (ou vazio se não der)',
    YEAR: 'o ano', MONTH: 'o mês', DAY: 'o dia', DATEPART: 'uma parte da data', DATENAME: 'o nome de uma parte da data', EXTRACT: 'uma parte da data',
    DATEDIFF: 'a diferença entre duas datas', DATEADD: 'a data somada de um intervalo', DATE_ADD: 'a data somada de um intervalo', DATE_SUB: 'a data menos um intervalo',
    GETDATE: 'a data e hora de agora', NOW: 'a data e hora de agora', CURDATE: 'a data de hoje', SYSDATETIME: 'a data e hora de agora',
    FORMAT: 'formatado como texto', DATE_FORMAT: 'a data formatada como texto', EOMONTH: 'o último dia do mês', LAST_DAY: 'o último dia do mês',
    ROW_NUMBER: 'a posição da linha (1, 2, 3…)', RANK: 'a colocação (empates ganham o mesmo número e pulam o seguinte)', DENSE_RANK: 'a colocação (empates ganham o mesmo número, sem pular)',
    NTILE: 'em qual faixa a linha cai', LAG: 'o valor da linha anterior', LEAD: 'o valor da linha seguinte', FIRST_VALUE: 'o primeiro valor da janela', LAST_VALUE: 'o último valor da janela',
    STRING_AGG: 'os textos do grupo juntados numa linha só', GROUP_CONCAT: 'os textos do grupo juntados numa linha só', POWER: 'potência', SQRT: 'raiz quadrada',
    CHARINDEX: 'a posição de um texto dentro de outro', LOCATE: 'a posição de um texto dentro de outro', INSTR: 'a posição de um texto dentro de outro',
  };
  const AGREG_TXT = { COUNT: 'conta', SUM: 'soma', AVG: 'média de', MIN: 'menor valor de', MAX: 'maior valor de', COUNT_BIG: 'conta', STDEV: 'desvio padrão de', STDDEV: 'desvio padrão de' };

  function nomeTabela(ref, mapa) {
    if (!ref) return '';
    if (ref.qual) { const f = mapa.get(ref.qual.toLowerCase()); if (f) return `${ref.col} (de ${f.tabela === '(subconsulta)' ? 'a subconsulta ' + (f.alias || '') : f.tabela})`; return `${ref.col} (de ${ref.qual})`; }
    return ref.col;
  }
  function descreverItem(sig, it, mapa, emGrupo) {
    const toks = sig.slice(it.ini, it.fimExpr);
    if (it.estrela) {
      const q = toks.length > 1 ? toks[0].v : null;
      return q ? `todas as colunas de ${(mapa.get(q.toLowerCase()) || { tabela: q }).tabela}` : 'todas as colunas de todas as tabelas';
    }
    if (it.simples) return 'a coluna ' + nomeTabela(it.refs[0], mapa);
    const t0 = toks[0];
    // Função de janela
    if (it.janela) {
      const f = t0.up;
      const txt = it.texto;
      const part = txt.match(/PARTITION BY (.+?)( ORDER BY|\))/i);
      const ord = txt.match(/ORDER BY (.+?)\)/i);
      let s = (FUNC_TXT[f] || (AGREG_TXT[f] ? AGREG_TXT[f] + ' (sem agrupar as linhas)' : 'um cálculo de janela'));
      if (part) s += `, recomeçando a cada ${part[1]}`;
      if (ord) s += `, na ordem de ${ord[1].replace(/ desc$/i, ' (do maior para o menor)').replace(/ asc$/i, '')}`;
      return s;
    }
    // Agregada simples: COUNT(*), SUM(x)…
    if (AGREG_TXT[t0.up] && toks[1] && toks[1].v === '(' && E.fechaParen(sig, it.ini + 1, it.fimExpr) === it.fimExpr - 1) {
      const dentro = E.semEspacoAntesParen(sig, it.ini + 2, it.fimExpr - 1);
      const grupo = emGrupo ? ' (em cada grupo)' : ' (no total)';
      if (t0.up === 'COUNT' && /^(\*|1)$/.test(dentro)) return 'conta as linhas' + grupo;
      if (t0.up === 'COUNT' && /^DISTINCT/i.test(dentro)) return 'conta quantos valores diferentes de ' + dentro.replace(/^DISTINCT\s*/i, '') + ' existem' + grupo;
      if (t0.up === 'COUNT') return `conta as linhas em que ${dentro} está preenchido` + grupo;
      if (/CASE/i.test(dentro)) return `${AGREG_TXT[t0.up]} um valor condicional (CASE)` + grupo + ': conta/soma só o que passa na condição';
      return `${AGREG_TXT[t0.up]} ${dentro}` + grupo;
    }
    if (it.temCase) {
      const txt = it.texto;
      const whens = [...txt.matchAll(/WHEN (.+?) THEN (.+?)(?= WHEN | ELSE | END)/gi)].map(m => `se ${descreverCondicao(m[1])} → ${m[2]}`);
      const senao = (txt.match(/ELSE (.+?) END/i) || [])[1];
      return 'classifica cada linha: ' + whens.join('; ') + (senao ? `; senão → ${senao}` : '; senão → vazio (NULL)');
    }
    if (it.sub) return 'um valor buscado por outra consulta, para cada linha (subconsulta)';
    if ((L.ehNome(t0) || t0.tipo === 'chave') && toks[1] && toks[1].v === '(') {
      const d = FUNC_TXT[t0.up];
      const cols = it.refs.map(r => nomeTabela(r, mapa)).join(', ');
      if (d) return `${d}${cols ? ' — usando ' + cols : ''}`;
    }
    if (toks.some(t => /^[+\-*\/%]$/.test(t.v))) {
      const textoCalc = it.texto.replace(/\*/g, '×').replace(/\//g, '÷');
      if (toks.some(t => t.tipo === 'texto') && toks.some(t => t.v === '+')) return 'junta textos: ' + it.texto;
      return 'uma conta: ' + textoCalc;
    }
    if (toks.length === 1 && (t0.tipo === 'numero' || t0.tipo === 'texto')) return 'um valor fixo: ' + t0.v;
    return 'o resultado de ' + it.texto;
  }

  const OPS = { '=': 'é igual a', '<>': 'é diferente de', '!=': 'é diferente de', '>': 'é maior que', '>=': 'é maior ou igual a', '<': 'é menor que', '<=': 'é menor ou igual a' };
  function descreverCondicao(txt) {
    txt = txt.trim().replace(/^\((.*)\)$/, '$1');
    let m;
    if ((m = txt.match(/^(.+?) IS NOT NULL$/i))) return `${m[1]} está preenchido`;
    if ((m = txt.match(/^(.+?) IS NULL$/i))) return `${m[1]} está vazio (NULL)`;
    if ((m = txt.match(/^(.+?) (NOT )?LIKE N?'(.*)'$/i))) {
      const p = m[3], nao = m[2] ? 'não ' : '';
      if (/^%[^%]+%$/.test(p)) return `${m[1]} ${nao}contém "${p.slice(1, -1)}"`;
      if (/^[^%]+%$/.test(p)) return `${m[1]} ${nao}começa com "${p.slice(0, -1)}"`;
      if (/^%[^%]+$/.test(p)) return `${m[1]} ${nao}termina com "${p.slice(1)}"`;
      return `${m[1]} ${nao}segue o modelo '${p}' (% = qualquer coisa, _ = uma letra)`;
    }
    if ((m = txt.match(/^(.+?) (NOT )?BETWEEN (.+?) AND (.+)$/i))) return `${m[1]} ${m[2] ? 'fora do intervalo' : 'entre'} ${m[3]} e ${m[4]} (os dois incluídos)`;
    if ((m = txt.match(/^(.+?) (NOT )?IN \((SELECT .+)\)$/i))) return `${m[1]} ${m[2] ? 'NÃO aparece' : 'aparece'} no resultado de outra consulta`;
    if ((m = txt.match(/^(.+?) (NOT )?IN \((.+)\)$/i))) return `${m[1]} ${m[2] ? 'não é nenhum' : 'é um'} destes: ${m[3]}`;
    if ((m = txt.match(/^(NOT )?EXISTS ?\(/i))) return `${m[1] ? 'NÃO existe' : 'existe'} pelo menos uma linha na consulta de dentro`;
    if ((m = txt.match(/^(.+?) ?(<>|!=|>=|<=|=|>|<) ?(.+)$/))) {
      let dir = m[3];
      if (/^N?'.*'$/.test(dir)) dir = `o texto ${dir}`;
      return `${m[1]} ${OPS[m[2]]} ${dir}`;
    }
    if ((m = txt.match(/^NOT (.+)$/i))) return `não (${descreverCondicao(m[1])})`;
    return txt;
  }
  // Divide uma condição no nível 0 por AND/OR (respeitando BETWEEN … AND)
  function partesCondicao(sig, a, b) {
    const out = []; let p = 0, ini = a, entre = false, lig = null;
    for (let k = a; k < b; k++) {
      const t = sig[k]; if (t.v === '(') p++; else if (t.v === ')') p--;
      if (p) continue;
      if (t.up === 'BETWEEN') entre = true;
      else if ((t.up === 'AND' && !entre) || t.up === 'OR') { out.push({ lig, texto: E.semEspacoAntesParen(sig, ini, k) }); lig = t.up; ini = k + 1; }
      else if (t.up === 'AND' && entre) entre = false;
    }
    out.push({ lig, texto: E.semEspacoAntesParen(sig, ini, b) });
    return out;
  }
  function frasesCondicao(sig, a, b) {
    return partesCondicao(sig, a, b).map(c => (c.lig ? (c.lig === 'AND' ? 'e ' : 'OU ') : '') + descreverCondicao(c.texto));
  }

  const JUNCAO = {
    'INNER': (t, esq) => `junta com ${t} e só mantém as linhas que têm par nas duas tabelas`,
    'LEFT': (t, esq, tb) => `junta com ${t}, mas mantém TODAS as linhas de ${esq}, mesmo sem par (as colunas de ${tb} ficam vazias/NULL)`,
    'RIGHT': (t, esq, tb) => `junta com ${t} e mantém TODAS as linhas de ${tb}, mesmo sem par do lado de ${esq}`,
    'FULL': (t) => `junta com ${t} mantendo as linhas dos dois lados, com ou sem par`,
    'CROSS': (t) => `combina cada linha com TODAS as linhas de ${t} (todas as combinações)`,
    'CROSS APPLY': (t) => `para cada linha, roda ${t} e junta o que voltar (some com a linha se não voltar nada)`,
    'OUTER APPLY': (t) => `para cada linha, roda ${t} e junta o que voltar (mantém a linha mesmo se não voltar nada)`,
    'VÍRGULA': (t) => `junta com ${t} (ligação escrita no WHERE)`,
    'NATURAL': (t) => `junta com ${t} pelas colunas de mesmo nome`,
  };

  // ---------- explicação de uma consulta ----------
  function explicarConsulta(sig, q, ctx) {
    const partes = [];
    const mapa = E.apelidos(q);
    const grupo = !!q.partes.groupBy || q.itens.some(i => i.agregado);
    for (const c of q.ctes) partes.push({ chave: 'WITH', pos: c.ini, titulo: `WITH ${c.nome}`, frases: [`Cria uma "tabela temporária" chamada ${c.nome}, com o resultado da consulta entre parênteses. Ela só existe durante este comando e é usada mais abaixo.`], filhos: explicarConsulta(sig, c.q, ctx) });
    const sel = [];
    if (q.distinct) sel.push('DISTINCT: tira as linhas repetidas do resultado.');
    if (q.top) sel.push(`TOP ${q.top.valor}${q.top.percent ? ' PERCENT' : ''}: só as primeiras ${q.top.valor}${q.top.percent ? '%' : ''} linhas${q.partes.orderBy ? ' (na ordem do ORDER BY)' : ' (sem ORDER BY, quaisquer)'}.`);
    const itens = q.itens.map(it => ({ it, frase: descreverItem(sig, it, mapa, grupo) + (it.alias ? ` → coluna "${it.alias}"` : (!it.simples && !it.estrela ? ' → (sem nome de coluna!)' : '')) }));
    partes.push({ chave: 'SELECT', pos: q.partes.select, titulo: `SELECT — o que aparece no resultado (${q.itens.length} coluna${q.itens.length > 1 ? 's' : ''})`, frases: sel.concat(itens.map(x => `${x.it.alias || x.it.texto}: ${x.frase}`)), itens });
    q.fontes.forEach((f, i) => {
      const nome = f.tabela === '(subconsulta)' ? `uma subconsulta${f.alias ? ' chamada ' + f.alias : ''}` : `${f.tabela}${f.alias ? ` (apelido ${f.alias})` : ''}`;
      if (i === 0) partes.push({ chave: 'FROM', pos: q.partes.from.pos, titulo: 'FROM — de onde vêm os dados', frases: [`Lê ${nome}.`].concat(f.dicas.includes('NOLOCK') ? ['WITH (NOLOCK): lê sem esperar bloqueios (pode pegar dado ainda não confirmado).'] : []), filhos: f.sub ? explicarConsulta(sig, f.sub, ctx) : null });
      else {
        const esq = q.fontes[0].tabela === '(subconsulta)' ? 'a subconsulta' : q.fontes[0].tabela;
        const fr = [(JUNCAO[f.tipoJuncao] || JUNCAO.INNER)(nome, esq, f.tabela) + '.'];
        if (f.on) fr.push('Ligação: ' + frasesCondicao(sig, f.on[0], f.on[1]).join(' ') + '.');
        if (f.using) fr.push('Ligação pelas colunas de mesmo nome: ' + f.onTexto.replace(/^USING /, ''));
        partes.push({ chave: 'JOIN', pos: f.posJuncao, titulo: `${f.tipoJuncao === 'VÍRGULA' ? ',' : f.tipoJuncao + ' JOIN'} ${f.tabela}`, frases: fr, filhos: f.sub ? explicarConsulta(sig, f.sub, ctx) : null });
      }
    });
    if (q.partes.where) partes.push({ chave: 'WHERE', pos: q.partes.where.pos, titulo: 'WHERE — filtra as linhas' + (grupo ? ' (antes de agrupar)' : ''), frases: ['Só entram as linhas em que:'].concat(frasesCondicao(sig, q.partes.where.ini, q.partes.where.fim)) });
    if (q.partes.groupBy) partes.push({ chave: 'GROUP BY', pos: q.partes.groupBy.pos, titulo: 'GROUP BY — agrupa', frases: [`Junta as linhas que têm o mesmo ${q.partes.groupBy.itens.map(x => x.texto).join(' + ')}: sai uma linha por grupo, e as contas (COUNT, SUM…) são feitas dentro de cada grupo.`] });
    if (q.partes.having) partes.push({ chave: 'HAVING', pos: q.partes.having.pos, titulo: 'HAVING — filtra os grupos', frases: ['Depois de agrupar, só ficam os grupos em que:'].concat(frasesCondicao(sig, q.partes.having.ini, q.partes.having.fim)) });
    if (q.partes.orderBy) partes.push({ chave: 'ORDER BY', pos: q.partes.orderBy.pos, titulo: 'ORDER BY — ordena', frases: q.partes.orderBy.itens.map((x, i) => `${i ? 'depois por' : 'Por'} ${x.texto}${x.desc ? ', do maior para o menor (DESC)' : ', do menor para o maior'}`) });
    if (q.partes.limit) partes.push({ chave: 'LIMIT', pos: q.partes.limit.pos, titulo: 'LIMIT — quantas linhas', frases: [`Devolve no máximo ${q.limite.replace(/,\s*/, ' (pulando ').replace(/^(\d+) \(pulando (\d+)$/, '$2 linhas, pulando as primeiras $1')}${/,/.test(q.limite) ? ')' : ''} linhas.`.replace(/\)\) linhas\.$/, ').')] });
    if (q.partes.offset) partes.push({ chave: 'OFFSET', pos: q.partes.offset.pos, titulo: 'OFFSET — pula linhas', frases: ['Pula as primeiras linhas indicadas (usado para paginar).'] });
    for (const u of q.uniao) partes.push({ chave: u.tipo, pos: u.pos, titulo: u.tipo, frases: [u.tipo === 'UNION ALL' ? 'Empilha o resultado da consulta de baixo embaixo do de cima, mantendo repetidos.' : u.tipo === 'UNION' ? 'Empilha os dois resultados e tira as linhas repetidas.' : u.tipo === 'EXCEPT' ? 'Mostra o que está em cima e NÃO está embaixo.' : 'Mostra só o que está nos dois.'], filhos: explicarConsulta(sig, u.q, ctx) });
    for (const s of q.subconsultas) if (s.onde === 'where' || s.onde === 'select') partes.push({ chave: 'SUB', pos: s.ini, titulo: 'Subconsulta (dentro do ' + (s.onde === 'where' ? 'WHERE' : 'SELECT') + ')', frases: ['Uma consulta dentro da outra:'], filhos: explicarConsulta(sig, s, ctx) });
    partes.sort((a, b) => a.pos - b.pos);
    return partes;
  }

  function explicarComando(sig, c) {
    const pos = c.ini;
    switch (c.tipo) {
      case 'SELECT': {
        const q = c.consulta; const grupo = !!(q.partes.groupBy || q.itens.some(i => i.agregado));
        return { titulo: 'Consulta (SELECT)', resumo: resumoConsulta(q), partes: explicarConsulta(sig, q, {}), ordem: grupo || q.partes.where };
      }
      case 'INSERT': return { titulo: 'Inserir linhas (INSERT)', resumo: `Acrescenta ${c.valores ? c.valores + ' linha(s)' : 'as linhas que a consulta trouxer'} na tabela ${c.tabela}${c.colunas ? `, preenchendo ${c.colunas.join(', ')}` : ' (em todas as colunas, na ordem da tabela)'}.`, partes: c.consulta ? explicarConsulta(sig, c.consulta, {}) : [] };
      case 'UPDATE': return { titulo: 'Alterar linhas (UPDATE)', resumo: `Muda ${(c.atribuicoes || []).join('; ')} na tabela ${c.tabela}${c.where ? `, só onde ${partesTexto(c.where.texto)}` : ' — EM TODAS AS LINHAS (não tem WHERE!)'}.`, partes: [] };
      case 'DELETE': return { titulo: 'Apagar linhas (DELETE)', resumo: `Apaga linhas de ${c.tabela}${c.where ? `, só onde ${partesTexto(c.where.texto)}` : ' — TODAS (não tem WHERE!)'}.`, partes: [] };
      case 'CREATE': case 'ALTER': {
        const verbo = c.tipo === 'CREATE' ? 'Cria' : 'Altera';
        if (c.objeto === 'VIEW') return { titulo: `${verbo} a VIEW ${c.nome}`, resumo: `Uma view é uma consulta guardada com nome. Depois é só fazer SELECT … FROM ${c.nome}, como se fosse uma tabela. Ela não guarda dados: roda a consulta toda vez.`, partes: c.consulta ? explicarConsulta(sig, c.consulta, {}) : [] };
        if (c.objeto === 'PROCEDURE') return { titulo: `${verbo} a PROCEDURE ${c.nome}`, resumo: `Uma procedure é um "programa" guardado no banco, com ${c.parametros && c.parametros.length ? 'parâmetros ' + c.parametros.join(', ') : 'nenhum parâmetro'}. Roda com ${/^@/.test((c.parametros || [])[0] || '') || !c.parametros || !c.parametros.length ? 'EXEC ' + c.nome : 'CALL ' + c.nome + '(…)'}. Ela tem ${c.internos ? c.internos.length : 0} comando(s) dentro.`, internos: (c.internos || []).map(i => explicarComando(sig, i)) };
        if (c.objeto === 'FUNCTION') return { titulo: `${verbo} a FUNCTION ${c.nome}`, resumo: 'Uma função guardada no banco: recebe valores e devolve um resultado, e pode ser usada dentro de um SELECT.', internos: (c.internos || []).map(i => explicarComando(sig, i)) };
        if (c.objeto === 'TRIGGER') return { titulo: `${verbo} o TRIGGER ${c.nome}`, resumo: 'Um gatilho: roda sozinho quando alguém insere, altera ou apaga linhas da tabela.', internos: (c.internos || []).map(i => explicarComando(sig, i)) };
        if (c.objeto === 'TABLE') return { titulo: `${verbo} a TABELA ${c.nome}`, resumo: 'Define as colunas, os tipos e as ligações (chaves). Veja a aba Esquema para o desenho.', partes: [] };
        if (c.objeto === 'INDEX') return { titulo: `${verbo} um ÍNDICE em ${c.tabela}`, resumo: 'Um índice é como o índice de um livro: deixa as buscas por essas colunas muito mais rápidas (e as gravações um pouco mais lentas).', partes: [] };
        return { titulo: `${verbo} ${c.objeto} ${c.nome || ''}`, resumo: '', partes: [] };
      }
      case 'DECLARE': return { titulo: 'Variável (DECLARE)', resumo: 'Cria uma variável para guardar um valor durante a execução.', partes: [] };
      case 'SET': return { titulo: 'SET', resumo: 'Dá um valor a uma variável ou liga/desliga uma opção (ex.: SET NOCOUNT ON não mostra "linhas afetadas").', partes: [] };
      case 'EXEC': case 'EXECUTE': case 'CALL': return { titulo: `Rodar ${c.nome}`, resumo: `Executa a procedure ${c.nome}.`, partes: [] };
      case 'DROP': return { titulo: `Apagar ${c.objeto} ${c.nome}`, resumo: `Apaga ${c.objeto === 'TABLE' ? 'a tabela INTEIRA, com todos os dados' : 'o objeto'} ${c.nome}. Não tem desfazer.`, partes: [] };
      case 'TRUNCATE': return { titulo: `Esvaziar ${c.nome}`, resumo: 'Apaga todas as linhas da tabela de uma vez (bem mais rápido que DELETE, e sem WHERE).', partes: [] };
      case 'IF': return { titulo: 'Condição (IF)', resumo: 'Só roda o que vem a seguir se a condição for verdadeira.', partes: [] };
      default: return { titulo: c.tipo || 'Comando', resumo: '', partes: [] };
    }
  }
  function partesTexto(t) { return descreverCondicao(t); }
  function resumoConsulta(q) {
    const tabs = q.fontes.map(f => f.tabela).filter(Boolean);
    let s = `Busca ${q.itens.length} coluna${q.itens.length > 1 ? 's' : ''}`;
    if (tabs.length) s += ` de ${tabs.join(', ')}`;
    if (q.partes.where) s += ', com filtro';
    if (q.partes.groupBy) s += `, agrupando por ${q.partes.groupBy.itens.map(x => x.texto).join(', ')}`;
    else if (q.itens.some(i => i.agregado)) s += ', resumindo tudo numa linha só';
    if (q.partes.orderBy) s += `, ordenado por ${q.partes.orderBy.itens.map(x => x.texto + (x.desc ? ' (maior primeiro)' : '')).join(', ')}`;
    if (q.top) s += `, só as ${q.top.valor} primeiras`;
    if (q.limite) s += `, no máximo ${q.limite}`;
    return s + '.';
  }

  // ---------- SQL anotado ----------
  function anotar(sql, dialeto, op) {
    const form = F.formatar(sql, op);
    const est = E.analisar(form);
    const sig = est.sig;
    const linhas = form.split('\n');
    const acima = new Map();   // linha → [comentários antes]
    const lado = new Map();    // linha → comentário no fim
    const pc = (linha, txt) => { if (!acima.has(linha)) acima.set(linha, []); acima.get(linha).push(txt); };
    const visitar = (q) => {
      if (!q || q.invalida) return;
      for (const p of explicarConsulta(sig, q, {})) {
        const tk = sig[p.pos]; if (!tk) continue;
        if (p.chave === 'SELECT') {
          pc(tk.linha, p.titulo.replace(/ — /, ': '));
          for (const x of p.itens || []) { const l = sig[x.it.ini].linha; if (!lado.has(l) && !(l === tk.linha && q.itens.length > 1)) lado.set(l, x.frase); else if (l === tk.linha) pc(tk.linha, '  ' + (x.it.alias || x.it.texto) + ': ' + x.frase); }
          for (const f of p.frases.filter(f => /^(DISTINCT|TOP)/.test(f))) pc(tk.linha, '  ' + f);
        } else if (p.chave === 'SUB') {
          // a subconsulta ganha os próprios comentários pelo visitar
        } else {
          pc(tk.linha, p.titulo.replace(/ — /, ': ') + (p.frases.length ? ': ' + p.frases.join(' ') : ''));
        }
      }
      for (const c of q.ctes) visitar(c.q);
      for (const u of q.uniao) visitar(u.q);
      for (const s of q.subconsultas) visitar(s);
    };
    const porCmd = (c) => {
      const tk = sig[c.ini];
      if (c.consulta) visitar(c.consulta);
      if (c.tipo !== 'SELECT' && tk) { const ex = explicarComando(sig, c); pc(tk.linha, ex.titulo + (ex.resumo ? ': ' + ex.resumo : '')); }
      for (const i of c.internos || []) porCmd(i);
    };
    est.comandos.forEach(porCmd);
    const saida = [];
    const quebrar = (txt, rec) => {
      const max = 100, partes = [];
      let s = txt;
      while (s.length > max) { let i = s.lastIndexOf(' ', max); if (i < 40) i = max; partes.push(s.slice(0, i)); s = s.slice(i + 1); }
      partes.push(s);
      return partes.map((p, i) => rec + '-- ' + (i ? '   ' : '') + p);
    };
    linhas.forEach((l, i) => {
      const n = i + 1, rec = (l.match(/^\s*/) || [''])[0];
      for (const c of acima.get(n) || []) saida.push(...quebrar(c, rec));
      saida.push(lado.has(n) ? l + '  -- ' + lado.get(n) : l);
    });
    return saida.join('\n');
  }

  function explicar(sql, dialeto) {
    const est = E.analisar(sql);
    return { comandos: est.comandos.map(c => explicarComando(est.sig, c)), anotado: anotar(sql, dialeto) };
  }

  G.SQLExplicador = { explicar, anotar, descreverCondicao, resumoConsulta };
})(typeof window !== 'undefined' ? window : globalThis);
