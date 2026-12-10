// SQL · Estrutura (Claude, 02/12/2026). Separa os comandos e as partes de cada consulta (SELECT, FROM, JOIN, WHERE...).
// Não é um parser completo de gramática: é tolerante a erro, para conseguir apontar o erro em vez de travar.
'use strict';
(function (G) {
  const L = G.SQLLex;
  const FIM_CLAUSULA = new Set(['FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET', 'FETCH', 'UNION', 'EXCEPT', 'INTERSECT', 'MINUS', 'INTO', 'OPTION', 'FOR', 'WINDOW']);
  const INICIO_JOIN = new Set(['JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'NATURAL', 'STRAIGHT_JOIN', 'OUTER']);
  const AGREGADAS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'STDEV', 'STDDEV', 'VAR', 'VARIANCE', 'GROUP_CONCAT', 'STRING_AGG', 'COUNT_BIG', 'LISTAGG', 'BIT_AND', 'BIT_OR']);

  // ---------- separar comandos ----------
  function separarComandos(sig) {
    const cmds = [];
    let ini = 0, prof = 0, bloco = 0, caso = 0, corpo = false;
    const fechar = (fim) => { if (fim > ini) cmds.push({ ini, fim }); ini = fim; };
    for (let k = 0; k < sig.length; k++) {
      const tk = sig[k];
      if (k === ini) {
        // Comando que tem corpo com BEGIN...END (procedure, function, trigger, bloco)
        const ups = sig.slice(k, k + 5).map(x => x.up).join(' ');
        corpo = /^(CREATE|ALTER)( OR (ALTER|REPLACE))?( DEFINER\S*)? (PROCEDURE|PROC|FUNCTION|TRIGGER)/.test(ups) || tk.up === 'BEGIN';
      }
      if (tk.v === '(') prof++;
      else if (tk.v === ')') prof = Math.max(0, prof - 1);
      else if (tk.up === 'CASE') caso++;
      else if (tk.up === 'BEGIN' && !(sig[k + 1] && /^(TRAN|TRANSACTION|TRY|CATCH)$/.test(sig[k + 1].up))) bloco++;
      else if (tk.up === 'END') {
        if (caso > 0) caso--;
        else if (bloco > 0) { bloco--; if (bloco === 0 && corpo) { /* fim do corpo */ } }
      }
      if (tk.up === 'DELIMITER') { // MySQL: DELIMITER $$ ... $$ : ignora a linha do DELIMITER
        fechar(k); let j = k + 1; while (j < sig.length && sig[j].linha === tk.linha) j++; ini = j; k = j - 1; continue;
      }
      if (tk.up === 'GO' && prof === 0 && (k === 0 || sig[k - 1].linha < tk.linha)) { fechar(k); ini = k + 1; continue; }
      const fimDeCorpo = corpo && bloco === 0 && tk.up === 'END';
      if (prof === 0 && bloco === 0 && (tk.v === ';' || (tk.tipo === 'op' && /^\$\$|\/\/$/.test(tk.v)))) { fechar(k); ini = k + 1; continue; }
      if (fimDeCorpo) { fechar(k + 1); corpo = false; }
    }
    if (ini < sig.length) cmds.push({ ini, fim: sig.length });
    return cmds.filter(c => sig.slice(c.ini, c.fim).some(t => !(t.tipo === 'op' && /^[$\/]+$/.test(t.v))));
  }

  // ---------- utilidades ----------
  function semEspacoAntesParen(sig, a, b) {
    // Texto curto e legível de um pedaço: junta tokens respeitando nome(…) e a.b
    let s = '';
    for (let k = a; k < b; k++) {
      const t = sig[k], ant = sig[k - 1];
      const cola = k > a && (t.v === ',' || t.v === ')' || t.v === '.' || (ant && (ant.v === '(' || ant.v === '.')) ||
        (t.v === '(' && ant && (L.ehNome(ant) || (ant.tipo === 'chave' && !/^(IN|AND|OR|NOT|ON|AS|EXISTS|FROM|JOIN|WHERE|SELECT|THEN|ELSE|WHEN|BY)$/.test(ant.up)))));
      if (k > a && !cola) s += ' ';
      if (t.v === ',') s += ',';
      else s += t.v;
    }
    return s.replace(/,(?! )/g, ', ').replace(/ ,/g, ',');
  }

  function fechaParen(sig, k, lim) { // k aponta para '('; devolve índice do ')' correspondente (ou lim-1)
    let p = 0;
    for (let j = k; j < lim; j++) { if (sig[j].v === '(') p++; else if (sig[j].v === ')') { p--; if (p === 0) return j; } }
    return -1;
  }

  // Divide [a,b) por vírgulas no nível 0
  function porVirgula(sig, a, b) {
    const partes = []; let p = 0, ini = a, caso = 0;
    for (let k = a; k < b; k++) {
      const v = sig[k].v;
      if (v === '(') p++; else if (v === ')') p--;
      else if (sig[k].up === 'CASE') caso++; else if (sig[k].up === 'END' && caso) caso--;
      else if (v === ',' && p === 0 && caso === 0) { partes.push([ini, k]); ini = k + 1; }
    }
    partes.push([ini, b]);
    return partes;
  }

  // Referências de coluna dentro de [a,b): {qual, col, k}
  function referencias(sig, a, b) {
    const refs = [];
    for (let k = a; k < b; k++) {
      const t = sig[k];
      // Uma consulta interna tem escopo próprio; será analisada separadamente.
      if (t.v === '(' && sig[k + 1] && /^(SELECT|WITH)$/.test(sig[k + 1].up)) {
        const f = fechaParen(sig, k, b); if (f > k) { k = f; continue; }
      }
      if (!L.ehNome(t) && !(t.tipo === 'chave' && sig[k + 1] && sig[k + 1].v === '.')) continue;
      if (sig[k - 1] && sig[k - 1].v === '.') continue;
      if (sig[k + 1] && sig[k + 1].v === '(') continue; // função
      if (sig[k - 1] && sig[k - 1].up === 'AS') continue; // apelido
      if (t.tipo === 'tipo' && sig[k - 1] && sig[k - 1].up === 'AS') continue;
      if (t.tipo === 'tipo' && !(sig[k + 1] && sig[k + 1].v === '.')) {
        // tipos como YEAR, DATE podem ser nome de coluna: só conta se não estiver depois de CAST(... AS
        if (sig[k - 1] && (sig[k - 1].up === 'AS')) continue;
      }
      if (sig[k + 1] && sig[k + 1].v === '.' && sig[k + 2]) {
        if (sig[k + 3] && sig[k + 3].v === '.' && sig[k + 4]) { refs.push({ qual: L.nomeDe(sig[k + 2]), col: L.nomeDe(sig[k + 4]), k }); k += 4; continue; }
        refs.push({ qual: L.nomeDe(t), col: sig[k + 2].v === '*' ? '*' : L.nomeDe(sig[k + 2]), k }); k += 2; continue;
      }
      refs.push({ qual: null, col: L.nomeDe(t), k });
    }
    return refs;
  }

  function temAgregada(sig, a, b) {
    for (let k = a; k < b; k++) {
      if (sig[k].v === '(' && sig[k + 1] && /^(SELECT|WITH)$/.test(sig[k + 1].up)) {
        const f = fechaParen(sig, k, b); if (f > k) { k = f; continue; }
      }
      if (!(AGREGADAS.has(sig[k].up) && sig[k + 1] && sig[k + 1].v === '(')) continue;
      // Função de janela (OVER) não conta como agregação do GROUP BY
      const f = fechaParen(sig, k + 1, b);
      if (f > 0 && sig[f + 1] && sig[f + 1].up === 'OVER') { k = f; continue; }
      return true;
    }
    return false;
  }

  // ---------- item do SELECT ----------
  function itemSelect(sig, a, b) {
    let alias = null, aliasExplicito = false, fimExpr = b;
    const ult = sig[b - 1], penult = sig[b - 2];
    if (b - a >= 3 && penult && penult.up === 'AS' && (L.ehNome(ult) || ult.tipo === 'texto' || ult.tipo === 'chave')) {
      alias = ult.tipo === 'texto' ? ult.v.replace(/^N?'|'$/g, '') : L.nomeDe(ult); aliasExplicito = true; fimExpr = b - 2;
    } else if (b - a >= 2 && (L.ehNome(ult) || ult.tipo === 'texto') && penult && (penult.v === ')' || L.ehNome(penult) || penult.tipo === 'numero' || penult.tipo === 'texto' || penult.up === 'END' || penult.v === '*') && !(penult.v === '.')) {
      alias = ult.tipo === 'texto' ? ult.v.replace(/^N?'|'$/g, '') : L.nomeDe(ult); fimExpr = b - 1;
    } else if (b - a >= 3 && sig[a + 1] && sig[a + 1].v === '=' && (L.ehNome(sig[a]) || sig[a].tipo === 'texto')) {
      // SQL Server: SELECT total = a + b
      alias = L.nomeDe(sig[a]).replace(/^N?'|'$/g, ''); aliasExplicito = true; a = a + 2;
    }
    const texto = semEspacoAntesParen(sig, a, fimExpr);
    const refs = referencias(sig, a, fimExpr);
    const simples = refs.length === 1 && (fimExpr - a === 1 || (fimExpr - a === 3 && sig[a + 1].v === '.'));
    const estrela = sig[fimExpr - 1] && sig[fimExpr - 1].v === '*' && (fimExpr - a === 1 || (sig[fimExpr - 2] && sig[fimExpr - 2].v === '.'));
    let nomeSaida = alias;
    if (!nomeSaida && simples) nomeSaida = refs[0].col;
    return {
      ini: a, fimExpr, fim: b, texto, alias, aliasExplicito, refs, simples, estrela,
      agregado: temAgregada(sig, a, fimExpr), nomeSaida,
      temCase: sig.slice(a, fimExpr).some(t => t.up === 'CASE'),
      janela: sig.slice(a, fimExpr).some(t => t.up === 'OVER'),
      sub: sig.slice(a, fimExpr).some(t => t.up === 'SELECT'),
    };
  }

  // ---------- fonte de dados (tabela ou subconsulta) ----------
  function fonte(sig, a, b) {
    const r = { ini: a, fim: b, tabela: null, alias: null, sub: null, dicas: [] };
    if (a >= b) return r;
    let k = a;
    if (sig[k].v === '(') {
      const f = fechaParen(sig, k, b);
      if (f > 0 && sig[k + 1] && (sig[k + 1].up === 'SELECT' || sig[k + 1].up === 'WITH')) r.sub = consulta(sig, k + 1, f);
      r.tabela = '(subconsulta)';
      k = (f > 0 ? f : b - 1) + 1;
    } else if (L.ehNome(sig[k]) || sig[k].tipo === 'chave' || sig[k].tipo === 'variavel') {
      const partes = [L.nomeDe(sig[k])]; k++;
      while (sig[k] && sig[k].v === '.' && k + 1 < b) { partes.push(L.nomeDe(sig[k + 1])); k += 2; }
      r.tabela = partes[partes.length - 1]; r.nomeCompleto = partes.join('.');
      if (sig[k] && sig[k].v === '(') { const f = fechaParen(sig, k, b); r.funcao = true; k = (f > 0 ? f : b - 1) + 1; }
    }
    if (sig[k] && sig[k].up === 'AS') k++;
    if (sig[k] && (L.ehNome(sig[k])) && k < b) { r.alias = L.nomeDe(sig[k]); k++; }
    if (sig[k] && sig[k].up === 'WITH' && sig[k + 1] && sig[k + 1].v === '(') {
      const f = fechaParen(sig, k + 1, b);
      const dentro = sig.slice(k + 2, f).map(x => x.up);
      if (dentro.includes('NOLOCK')) r.dicas.push('NOLOCK');
      k = f + 1;
    }
    r.resto = [k, b];
    return r;
  }

  // ---------- FROM com JOINs ----------
  function partirFrom(sig, a, b) {
    const fontes = []; let k = a, virgula = false;
    // Acha começos de JOIN e vírgulas no nível 0
    const cortes = []; let p = 0;
    for (let j = a; j < b; j++) {
      const v = sig[j].v;
      if (v === '(') p++; else if (v === ')') p--;
      if (p !== 0) continue;
      if (v === ',') { cortes.push({ j, tipo: 'VIRGULA', ini: j, depois: j + 1 }); virgula = true; continue; }
      const up = sig[j].up;
      if (INICIO_JOIN.has(up) && !(j > a && INICIO_JOIN.has(sig[j - 1].up))) {
        // acha o JOIN/APPLY que encerra o modificador
        let m = j, mods = [];
        while (m < b && sig[m].up !== 'JOIN' && sig[m].up !== 'APPLY' && INICIO_JOIN.has(sig[m].up)) { mods.push(sig[m].up); m++; }
        if (m < b && (sig[m].up === 'JOIN' || sig[m].up === 'APPLY')) {
          let tipo = mods.filter(x => x !== 'OUTER').join(' ') || 'INNER';
          if (sig[m].up === 'APPLY') tipo = (mods.includes('OUTER') ? 'OUTER' : 'CROSS') + ' APPLY';
          if (sig[m].up === 'JOIN' && mods.length === 0) tipo = 'INNER';
          cortes.push({ j, tipo, ini: j, depois: m + 1, explicitoInner: mods.includes('INNER') });
          j = m;
        }
      }
    }
    const limites = [{ tipo: 'FROM', depois: a }].concat(cortes);
    for (let c = 0; c < limites.length; c++) {
      const ini = limites[c].depois, fim = c + 1 < limites.length ? limites[c + 1].ini : b;
      // ON / USING no nível 0
      let on = -1, using = -1, pp = 0;
      for (let j = ini; j < fim; j++) { const v = sig[j].v; if (v === '(') pp++; else if (v === ')') pp--; else if (pp === 0 && sig[j].up === 'ON' && on < 0) on = j; else if (pp === 0 && sig[j].up === 'USING' && using < 0) using = j; }
      const fimFonte = on >= 0 ? on : (using >= 0 ? using : fim);
      const f = fonte(sig, ini, fimFonte);
      f.tipoJuncao = limites[c].tipo === 'VIRGULA' ? 'VÍRGULA' : limites[c].tipo;
      f.posJuncao = limites[c].ini;
      if (on >= 0) { f.on = [on + 1, fim]; f.onTexto = semEspacoAntesParen(sig, on + 1, fim); f.onRefs = referencias(sig, on + 1, fim); }
      if (using >= 0) { f.using = [using + 1, fim]; f.onTexto = 'USING ' + semEspacoAntesParen(sig, using + 1, fim); f.onRefs = referencias(sig, using + 1, fim); }
      fontes.push(f);
    }
    return { fontes, virgula };
  }

  // ---------- consulta SELECT (com WITH, UNION) ----------
  function consulta(sig, a, b) {
    const q = { ini: a, fim: b, ctes: [], itens: [], fontes: [], uniao: [], subconsultas: [], partes: {} };
    let k = a;
    if (sig[k] && sig[k].up === 'WITH') {
      k++; if (sig[k] && sig[k].up === 'RECURSIVE') k++;
      while (k < b) {
        const nome = L.nomeDe(sig[k]); let j = k + 1;
        if (sig[j] && sig[j].v === '(' && !(sig[j + 1] && sig[j + 1].up === 'SELECT')) j = fechaParen(sig, j, b) + 1;
        if (sig[j] && sig[j].up === 'AS') j++;
        if (!(sig[j] && sig[j].v === '(')) break;
        const f = fechaParen(sig, j, b);
        if (f < 0) break;
        q.ctes.push({ nome, q: consulta(sig, j + 1, f), ini: k, fim: f + 1 });
        k = f + 1;
        if (sig[k] && sig[k].v === ',') { k++; continue; }
        break;
      }
    }
    // Acha UNION no nível 0 primeiro
    let p = 0;
    for (let j = k; j < b; j++) {
      const v = sig[j].v; if (v === '(') p++; else if (v === ')') p--;
      if (p === 0 && /^(UNION|EXCEPT|INTERSECT|MINUS)$/.test(sig[j].up)) {
        const all = sig[j + 1] && sig[j + 1].up === 'ALL';
        const ini2 = j + (all ? 2 : 1);
        q.uniao.push({ tipo: sig[j].up + (all ? ' ALL' : ''), pos: j, q: consulta(sig, ini2, b) });
        b = j; break;
      }
    }
    q.fim = b;
    if (!(sig[k] && sig[k].up === 'SELECT')) { q.invalida = true; return q; }
    q.partes.select = k;
    // Fronteiras das cláusulas no nível 0
    const marcas = [];
    p = 0;
    for (let j = k + 1; j < b; j++) {
      const v = sig[j].v; if (v === '(') p++; else if (v === ')') p--;
      if (p !== 0) continue;
      const up = sig[j].up;
      if (up === 'GROUP' && sig[j + 1] && sig[j + 1].up === 'BY') { marcas.push(['groupBy', j, j + 2]); j++; continue; }
      if (up === 'ORDER' && sig[j + 1] && sig[j + 1].up === 'BY') { marcas.push(['orderBy', j, j + 2]); j++; continue; }
      if (up === 'FROM') marcas.push(['from', j, j + 1]);
      else if (up === 'WHERE') marcas.push(['where', j, j + 1]);
      else if (up === 'HAVING') marcas.push(['having', j, j + 1]);
      else if (up === 'LIMIT') marcas.push(['limit', j, j + 1]);
      else if (up === 'OFFSET') marcas.push(['offset', j, j + 1]);
      else if (up === 'FETCH') marcas.push(['fetch', j, j + 1]);
      else if (up === 'INTO' && !marcas.some(m => m[0] === 'from')) marcas.push(['into', j, j + 1]);
      else if (up === 'OPTION') marcas.push(['option', j, j + 1]);
      else if (up === 'WINDOW') marcas.push(['window', j, j + 1]);
      else if (up === 'FOR' && sig[j + 1] && /^(UPDATE|XML|JSON|SHARE)$/.test(sig[j + 1].up)) marcas.push(['for', j, j + 1]);
    }
    const fimSelect = marcas.length ? marcas[0][1] : b;
    for (let m = 0; m < marcas.length; m++) {
      const [nome, pos, dentro] = marcas[m];
      const fim = m + 1 < marcas.length ? marcas[m + 1][1] : b;
      if (q.partes[nome]) { q.repetidas = (q.repetidas || []).concat(nome); continue; }
      q.partes[nome] = { pos, ini: dentro, fim };
    }
    // SELECT [DISTINCT] [TOP n]
    let s = k + 1;
    if (sig[s] && (sig[s].up === 'DISTINCT' || sig[s].up === 'ALL')) { q.distinct = sig[s].up === 'DISTINCT'; s++; }
    if (sig[s] && sig[s].up === 'TOP') {
      q.top = { pos: s };
      s++;
      if (sig[s] && sig[s].v === '(') { const f = fechaParen(sig, s, b); q.top.valor = semEspacoAntesParen(sig, s + 1, f); s = f + 1; }
      else if (sig[s]) { q.top.valor = sig[s].v; s++; }
      if (sig[s] && sig[s].up === 'PERCENT') { q.top.percent = true; s++; }
      if (sig[s] && sig[s].up === 'WITH' && sig[s + 1] && sig[s + 1].up === 'TIES') s += 2;
    }
    if (sig[s] && sig[s].up === 'DISTINCT') { q.distinct = true; s++; }
    q.listaIni = s; q.listaFim = fimSelect;
    q.virgulas = [];
    for (const [x, y] of porVirgula(sig, s, fimSelect)) q.itens.push(itemSelect(sig, x, y));
    if (q.partes.from) {
      const pf = partirFrom(sig, q.partes.from.ini, q.partes.from.fim);
      q.fontes = pf.fontes; q.virgulaJoin = pf.virgula;
    }
    for (const nome of ['where', 'having']) if (q.partes[nome]) {
      const pt = q.partes[nome];
      pt.texto = semEspacoAntesParen(sig, pt.ini, pt.fim);
      pt.refs = referencias(sig, pt.ini, pt.fim);
      pt.agregado = temAgregada(sig, pt.ini, pt.fim);
    }
    for (const nome of ['groupBy', 'orderBy']) if (q.partes[nome]) {
      const pt = q.partes[nome];
      pt.itens = porVirgula(sig, pt.ini, pt.fim).map(([x, y]) => {
        let desc = false, fy = y;
        if (sig[y - 1] && /^(ASC|DESC)$/.test(sig[y - 1].up)) { desc = sig[y - 1].up === 'DESC'; fy = y - 1; }
        return { ini: x, fim: fy, texto: semEspacoAntesParen(sig, x, fy), desc, refs: referencias(sig, x, fy), numero: fy - x === 1 && sig[x].tipo === 'numero' };
      });
    }
    if (q.partes.limit) q.limite = semEspacoAntesParen(sig, q.partes.limit.ini, q.partes.limit.fim);
    // Subconsultas em qualquer parte (para analisar também)
    for (let j = k; j < b; j++) {
      if (sig[j].v === '(' && sig[j + 1] && (sig[j + 1].up === 'SELECT' || sig[j + 1].up === 'WITH')) {
        const f = fechaParen(sig, j, b);
        if (f > 0) {
          const ehFonte = q.fontes.some(fo => fo.ini === j);
          const sq = consulta(sig, j + 1, f);
          sq.onde = ehFonte ? 'from' : (q.partes.where && j > q.partes.where.ini && j < q.partes.where.fim ? 'where' : (j < fimSelect ? 'select' : 'outro'));
          sq.antes = sig[j - 1] ? sig[j - 1].up : '';
          sq.antes2 = sig[j - 2] ? sig[j - 2].up : '';
          q.subconsultas.push(sq);
          j = f;
        }
      }
    }
    return q;
  }

  // Mapa apelido → tabela (inclui o próprio nome da tabela)
  function apelidos(q) {
    const m = new Map();
    for (const f of q.fontes || []) {
      if (f.tabela) m.set(f.tabela.toLowerCase(), f);
      if (f.alias) m.set(f.alias.toLowerCase(), f);
    }
    return m;
  }

  function comando(sig, c) {
    const a = c.ini, b = c.fim;
    const t0 = sig[a], up = t0 ? t0.up : '';
    const r = { ini: a, fim: b, tipo: up, texto: semEspacoAntesParen(sig, a, Math.min(b, a + 12)) };
    if (up === 'SELECT' || up === 'WITH' || (up === '(' && sig[a + 1] && sig[a + 1].up === 'SELECT')) {
      // WITH pode vir antes de UPDATE/DELETE/INSERT no SQL Server
      if (up === 'WITH') {
        const q = consulta(sig, a, b);
        if (q.invalida) {
          // procura o comando depois dos CTEs
          let j = q.ctes.length ? q.ctes[q.ctes.length - 1].fim : a + 1;
          r.tipo = sig[j] ? sig[j].up : 'WITH';
          r.ctes = q.ctes;
          if (r.tipo === 'SELECT') { r.consulta = consulta(sig, a, b); r.tipo = 'SELECT'; }
          else Object.assign(r, comando(sig, { ini: j, fim: b }), { ctes: q.ctes });
          return r;
        }
        r.tipo = 'SELECT'; r.consulta = q; return r;
      }
      r.tipo = 'SELECT'; r.consulta = consulta(sig, up === '(' ? a + 1 : a, b); return r;
    }
    if (up === 'INSERT' || up === 'REPLACE') {
      let k = a + 1; if (sig[k] && sig[k].up === 'IGNORE') k++; if (sig[k] && sig[k].up === 'INTO') k++;
      const f = fonte(sig, k, b); r.tabela = f.tabela;
      let j = f.resto ? f.resto[0] : k + 1;
      if (sig[j] && sig[j].v === '(') { const fe = fechaParen(sig, j, b); r.colunas = porVirgula(sig, j + 1, fe).map(([x, y]) => semEspacoAntesParen(sig, x, y)); j = fe + 1; }
      // f.alias pode ter "comido" o VALUES; corrige
      for (let q = k; q < b; q++) if (sig[q].up === 'VALUES' || sig[q].up === 'SELECT' || sig[q].up === 'VALUE') { r.origem = sig[q].up; if (sig[q].up === 'SELECT') r.consulta = consulta(sig, q, b); else r.valores = contarTuplas(sig, q + 1, b); break; }
      return r;
    }
    if (up === 'UPDATE') {
      const f = fonte(sig, a + 1, b); r.tabela = f.tabela; r.alias = f.alias;
      let set = -1, where = -1, from = -1, p = 0;
      for (let j = a + 1; j < b; j++) { const v = sig[j].v; if (v === '(') p++; else if (v === ')') p--; if (p) continue; if (sig[j].up === 'SET' && set < 0) set = j; else if (sig[j].up === 'WHERE') where = j; else if (sig[j].up === 'FROM' && set >= 0) from = j; }
      r.set = set; r.where = where >= 0 ? { ini: where + 1, fim: b, texto: semEspacoAntesParen(sig, where + 1, b) } : null;
      if (set >= 0) r.atribuicoes = porVirgula(sig, set + 1, from >= 0 ? from : (where >= 0 ? where : b)).map(([x, y]) => semEspacoAntesParen(sig, x, y));
      if (from >= 0) r.from = partirFrom(sig, from + 1, where >= 0 ? where : b).fontes;
      // MySQL: UPDATE a JOIN b ON ... SET
      if (!r.from) { const pf = partirFrom(sig, a + 1, set >= 0 ? set : b); if (pf.fontes.length > 1) r.from = pf.fontes; }
      return r;
    }
    if (up === 'DELETE') {
      let k = a + 1; if (sig[k] && sig[k].up === 'TOP') { k++; if (sig[k] && sig[k].v === '(') k = fechaParen(sig, k, b) + 1; else k++; }
      let where = -1, p = 0;
      for (let j = k; j < b; j++) { const v = sig[j].v; if (v === '(') p++; else if (v === ')') p--; if (!p && sig[j].up === 'WHERE') { where = j; break; } }
      if (sig[k] && sig[k].up === 'FROM') k++;
      const f = fonte(sig, k, where >= 0 ? where : b); r.tabela = f.tabela;
      r.where = where >= 0 ? { ini: where + 1, fim: b, texto: semEspacoAntesParen(sig, where + 1, b) } : null;
      return r;
    }
    if (up === 'CREATE' || up === 'ALTER') {
      let k = a + 1;
      while (sig[k] && /^(OR|REPLACE|ALTER|DEFINER|TEMPORARY|UNIQUE|CLUSTERED|NONCLUSTERED|ALGORITHM|SQL|SECURITY|=|INVOKER)$/.test(sig[k].up)) k++;
      if (sig[k] && sig[k].v === '=') k += 2;
      r.objeto = sig[k] ? sig[k].up : '';
      if (r.objeto === 'PROC') r.objeto = 'PROCEDURE';
      const f = fonte(sig, k + 1, Math.min(b, k + 6)); r.nome = f.nomeCompleto || f.tabela;
      if (r.objeto === 'VIEW') {
        for (let j = k; j < b; j++) if (sig[j].up === 'AS') { r.consulta = consulta(sig, j + 1, b); r.corpo = [j + 1, b]; break; }
      } else if (r.objeto === 'PROCEDURE' || r.objeto === 'FUNCTION' || r.objeto === 'TRIGGER') {
        // parâmetros
        let j = k + 2; r.parametros = [];
        while (j < b && !/^(AS|BEGIN|RETURNS)$/.test(sig[j].up)) { if (sig[j].tipo === 'variavel') r.parametros.push(sig[j].v); else if (/^(IN|OUT|INOUT)$/.test(sig[j].up) && sig[j + 1]) r.parametros.push(sig[j + 1].v); j++; }
        let ini = j; while (ini < b && sig[ini].up !== 'BEGIN' && sig[ini].up !== 'AS') ini++;
        if (sig[ini] && sig[ini].up === 'AS') ini++;
        if (sig[ini] && sig[ini].up === 'BEGIN') ini++;
        let fim = b; if (sig[fim - 1] && sig[fim - 1].up === 'END') fim--;
        r.corpo = [ini, fim];
        r.internos = separarComandos(sig.slice(ini, fim)).map(c2 => comando(sig, { ini: c2.ini + ini, fim: c2.fim + ini }));
        r.temBegin = sig.slice(k, b).some(x => x.up === 'BEGIN');
      } else if (r.objeto === 'TABLE') r.tabela = r.nome;
      else if (r.objeto === 'INDEX') { for (let j = k; j < b; j++) if (sig[j].up === 'ON') { r.tabela = L.nomeDe(sig[j + 1]); break; } }
      return r;
    }
    if (up === 'DECLARE' || up === 'SET' || up === 'IF' || up === 'WHILE' || up === 'RETURN' || up === 'PRINT') { return r; }
    if (up === 'EXEC' || up === 'EXECUTE' || up === 'CALL') { r.nome = L.nomeDe(sig[a + 1]); return r; }
    if (up === 'DROP' || up === 'TRUNCATE') { r.objeto = sig[a + 1] ? sig[a + 1].up : ''; r.nome = L.nomeDe(sig[a + 2]); return r; }
    return r;
  }
  function contarTuplas(sig, a, b) { let n = 0, p = 0; for (let j = a; j < b; j++) { if (sig[j].v === '(') { if (p === 0) n++; p++; } else if (sig[j].v === ')') p--; } return n; }

  function analisar(sql) {
    const tokens = L.tokenizar(sql);
    const sig = L.significativos(tokens);
    const cmds = separarComandos(sig).map(c => comando(sig, c));
    return { sql, tokens, sig, comandos: cmds };
  }

  // Percorre todas as consultas (principal, CTEs, uniões, subconsultas, corpo de procedure/view)
  function cadaConsulta(est, fn) {
    const visitar = (q, ctx) => {
      if (!q || q.invalida) return;
      fn(q, ctx);
      for (const c of q.ctes || []) visitar(c.q, { ...ctx, cte: c.nome });
      for (const u of q.uniao || []) visitar(u.q, { ...ctx, uniao: u.tipo });
      for (const s of q.subconsultas || []) visitar(s, { ...ctx, sub: true });
      for (const f of q.fontes || []) if (f.sub && !(q.subconsultas || []).some(s => s.ini === f.sub.ini)) visitar(f.sub, { ...ctx, sub: true });
    };
    const porCmd = (c, ctx) => {
      if (c.consulta) visitar(c.consulta, { ...ctx, cmd: c });
      for (const cte of c.ctes || []) if (!c.consulta || !c.consulta.ctes.includes(cte)) visitar(cte.q, { ...ctx, cmd: c, cte: cte.nome });
      for (const i of c.internos || []) porCmd(i, { ...ctx, dentro: c });
    };
    for (const c of est.comandos) porCmd(c, {});
  }

  G.SQLEstrutura = { analisar, cadaConsulta, apelidos, porVirgula, fechaParen, referencias, semEspacoAntesParen, AGREGADAS, consulta, separarComandos };
})(typeof window !== 'undefined' ? window : globalThis);
