// SQL · Leitor de esquema (Claude, 02/12/2026). Lê CREATE TABLE (SQL Server e MySQL), ALTER TABLE … FOREIGN KEY,
// ou uma lista simples "tabela(col1, col2)", e descobre as ligações: 1:1, 1:N, N:N (tabela de ligação), auto-relacionamento,
// opcional (chave que aceita vazio), composta (várias colunas) e inferida pelo nome (sem chave declarada).
'use strict';
(function (G) {
  const L = G.SQLLex, E = G.SQLEstrutura;

  function singular(n) {
    n = n.toLowerCase();
    if (n.endsWith('oes')) return n.slice(0, -3) + 'ao';
    if (n.endsWith('aes')) return n.slice(0, -3) + 'ao';
    if (n.endsWith('ies')) return n.slice(0, -3) + 'y';
    if (/(r|s|z)es$/.test(n)) return n.slice(0, -2);
    if (n.endsWith('is')) return n.slice(0, -2) + 'l';
    if (n.endsWith('s')) return n.slice(0, -1);
    return n;
  }
  const limpo = n => n.toLowerCase().replace(/^(tb_|tbl_|t_|tab_)/, '').replace(/^(dbo|db)\./, '');

  function novaTabela(nome) { return { nome, colunas: [], pk: [], unicos: [], fks: [] }; }

  function lerCreate(sig, a, b, tabelas, avisos) {
    // CREATE TABLE nome ( ... )
    let k = a + 1;
    while (sig[k] && sig[k].up !== 'TABLE') k++;
    k++;
    if (sig[k] && sig[k].up === 'IF') k += 3;
    const partes = [L.nomeDe(sig[k])]; k++;
    while (sig[k] && sig[k].v === '.') { partes.push(L.nomeDe(sig[k + 1])); k += 2; }
    const nome = partes[partes.length - 1];
    const tb = novaTabela(nome);
    if (!(sig[k] && sig[k].v === '(')) { avisos.push(`CREATE TABLE ${nome}: não achei a lista de colunas.`); return; }
    const f = E.fechaParen(sig, k, b);
    if (f < 0) { avisos.push(`CREATE TABLE ${nome}: parêntese sem fechar.`); }
    const fim = f < 0 ? b : f;
    for (const [x, y] of E.porVirgula(sig, k + 1, fim)) {
      const t0 = sig[x]; if (!t0) continue;
      const ups = sig.slice(x, y).map(t => t.up);
      const listaCols = (from) => { const i = sig.slice(from, y).findIndex(t => t.v === '('); if (i < 0) return []; const a2 = from + i; const f2 = E.fechaParen(sig, a2, y); return E.porVirgula(sig, a2 + 1, f2).map(([p, q]) => L.nomeDe(sig[p])); };
      if (/^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|KEY|INDEX|CHECK)$/.test(t0.up)) {
        let j = x; if (t0.up === 'CONSTRAINT') j += 2;
        const u = sig[j] ? sig[j].up : '';
        if (u === 'PRIMARY') tb.pk = listaCols(j);
        else if (u === 'UNIQUE') tb.unicos.push(listaCols(j));
        else if (u === 'FOREIGN') {
          const cols = listaCols(j);
          const r = ups.indexOf('REFERENCES', j - x);
          if (r >= 0) {
            const rk = x + r + 1; const ref = []; let q = rk; ref.push(L.nomeDe(sig[q])); q++;
            while (sig[q] && sig[q].v === '.') { ref.push(L.nomeDe(sig[q + 1])); q += 2; }
            tb.fks.push({ colunas: cols, tabela: ref[ref.length - 1], refColunas: listaCols(q - 0), acao: /ON DELETE CASCADE/.test(ups.join(' ')) ? 'cascata' : null });
          }
        }
        continue;
      }
      // coluna
      const col = { nome: L.nomeDe(t0), tipo: '', pk: false, unico: false, nulo: true, auto: false };
      let j = x + 1; const tipo = [];
      while (j < y && !/^(NOT|NULL|PRIMARY|UNIQUE|DEFAULT|IDENTITY|AUTO_INCREMENT|REFERENCES|CONSTRAINT|CHECK|COLLATE|COMMENT|CHARACTER|GENERATED|AS)$/.test(sig[j].up)) {
        if (sig[j].v === '(') { const f3 = E.fechaParen(sig, j, y); tipo.push(E.semEspacoAntesParen(sig, j, f3 + 1)); j = f3 + 1; continue; }
        tipo.push(sig[j].v); j++;
      }
      col.tipo = tipo.join(' ').replace(/ \(/, '(').toUpperCase();
      const resto = ups.slice(j - x).join(' ');
      if (/NOT NULL/.test(resto)) col.nulo = false;
      if (/PRIMARY KEY/.test(resto)) { col.pk = true; col.nulo = false; tb.pk = [col.nome]; }
      if (/\bUNIQUE\b/.test(resto)) { col.unico = true; tb.unicos.push([col.nome]); }
      if (/IDENTITY|AUTO_INCREMENT/.test(resto)) col.auto = true;
      const r = ups.indexOf('REFERENCES', j - x);
      if (r >= 0) {
        const rk = x + r + 1; const ref = [L.nomeDe(sig[rk])]; let q = rk + 1;
        while (sig[q] && sig[q].v === '.') { ref.push(L.nomeDe(sig[q + 1])); q += 2; }
        let refCol = null; if (sig[q] && sig[q].v === '(') refCol = L.nomeDe(sig[q + 1]);
        tb.fks.push({ colunas: [col.nome], tabela: ref[ref.length - 1], refColunas: refCol ? [refCol] : [], acao: /ON DELETE CASCADE/.test(resto) ? 'cascata' : null });
      }
      tb.colunas.push(col);
    }
    for (const c of tb.colunas) if (tb.pk.map(x => x.toLowerCase()).includes(c.nome.toLowerCase())) { c.pk = true; c.nulo = false; }
    tabelas.set(nome.toLowerCase(), tb);
  }

  function lerAlter(sig, a, b, tabelas) {
    // ALTER TABLE x ADD [CONSTRAINT n] FOREIGN KEY (c) REFERENCES y(c)
    const ups = sig.slice(a, b).map(t => t.up);
    const ti = ups.indexOf('TABLE'); if (ti < 0) return;
    let k = a + ti + 1; const partes = [L.nomeDe(sig[k])]; k++;
    while (sig[k] && sig[k].v === '.') { partes.push(L.nomeDe(sig[k + 1])); k += 2; }
    const tb = tabelas.get(partes[partes.length - 1].toLowerCase()); if (!tb) return;
    const fi = ups.indexOf('FOREIGN'), ri = ups.indexOf('REFERENCES'), pi = ups.indexOf('PRIMARY');
    const lista = (from) => { let q = from; while (q < b && sig[q].v !== '(') q++; const f = E.fechaParen(sig, q, b); return { cols: E.porVirgula(sig, q + 1, f).map(([p]) => L.nomeDe(sig[p])), fim: f }; };
    if (fi >= 0 && ri >= 0) {
      const c = lista(a + fi); let q = a + ri + 1; const ref = [L.nomeDe(sig[q])]; q++;
      while (sig[q] && sig[q].v === '.') { ref.push(L.nomeDe(sig[q + 1])); q += 2; }
      tb.fks.push({ colunas: c.cols, tabela: ref[ref.length - 1], refColunas: lista(q).cols });
    } else if (pi >= 0) { tb.pk = lista(a + pi).cols; for (const c of tb.colunas) c.pk = tb.pk.includes(c.nome); }
  }

  // Formato simples: "clientes(id, nome, cidade_id)" ou "clientes: id, nome" (uma tabela por linha)
  function lerSimples(texto, tabelas) {
    for (const linha of texto.split(/\n/)) {
      const m = linha.trim().match(/^([A-Za-z_À-ɏ][\wÀ-ɏ.]*)\s*(?:\(|:)\s*(.+?)\)?\s*;?$/);
      if (!m) continue;
      const nome = m[1].split('.').pop();
      const tb = novaTabela(nome);
      for (let c of m[2].split(',')) {
        c = c.trim(); if (!c) continue;
        const pk = /\b(pk|\*)\b|^\*|\bchave\b/i.test(c);
        const fk = c.match(/->\s*([\w.]+)/);
        const nomeCol = c.replace(/\*|\(pk\)|\bpk\b|->.*$/gi, '').trim().split(/\s+/)[0];
        const col = { nome: nomeCol, tipo: (c.split(/\s+/)[1] || '').replace(/->.*/, '').toUpperCase(), pk, unico: false, nulo: !pk, auto: false };
        tb.colunas.push(col);
        if (pk) tb.pk.push(nomeCol);
        if (fk) { const [t2, c2] = fk[1].split('.'); tb.fks.push({ colunas: [nomeCol], tabela: t2, refColunas: c2 ? [c2] : [] }); }
      }
      if (!tb.pk.length) { const id = tb.colunas.find(c => /^id$/i.test(c.nome)); if (id) { id.pk = true; id.nulo = false; tb.pk = [id.nome]; } }
      if (tb.colunas.length) tabelas.set(nome.toLowerCase(), tb);
    }
  }

  function ehUnico(tb, cols) {
    const s = cols.map(c => c.toLowerCase()).sort().join(',');
    if (tb.pk.length && tb.pk.map(c => c.toLowerCase()).sort().join(',') === s) return true;
    return tb.unicos.some(u => u.map(c => c.toLowerCase()).sort().join(',') === s);
  }

  function montarLigacoes(tabelas) {
    const lig = [];
    let n = 0;
    const achaTabela = (nome) => tabelas.get((nome || '').toLowerCase());
    for (const tb of tabelas.values()) {
      for (const fk of tb.fks) {
        const alvo = achaTabela(fk.tabela);
        const refCols = fk.refColunas && fk.refColunas.length ? fk.refColunas : (alvo ? alvo.pk : ['id']);
        const unico = ehUnico(tb, fk.colunas);
        const opcional = fk.colunas.some(c => { const col = tb.colunas.find(x => x.nome.toLowerCase() === c.toLowerCase()); return col ? col.nulo : true; });
        lig.push({
          id: 'L' + (++n), de: { tabela: tb.nome, colunas: fk.colunas }, para: { tabela: alvo ? alvo.nome : fk.tabela, colunas: refCols },
          tipo: tb.nome.toLowerCase() === (fk.tabela || '').toLowerCase() ? 'auto' : (unico ? '1:1' : '1:N'),
          opcional, composta: fk.colunas.length > 1, inferida: false, alvoExiste: !!alvo, cascata: fk.acao === 'cascata',
        });
      }
    }
    // Inferidas pelo nome (cliente_id → clientes.id) quando não há chave declarada
    const declaradas = new Set(lig.map(l => (l.de.tabela + '.' + l.de.colunas.join('+')).toLowerCase()));
    const porSingular = new Map();
    for (const tb of tabelas.values()) { porSingular.set(singular(limpo(tb.nome)), tb); porSingular.set(limpo(tb.nome), tb); }
    for (const tb of tabelas.values()) for (const col of tb.colunas) {
      if (col.pk && tb.pk.length === 1) continue;
      const m = col.nome.toLowerCase().match(/^(?:id_?|cod_?|codigo_?|fk_)([a-z0-9_à-ÿ]+)$|^([a-z0-9_à-ÿ]+?)_?(?:id|cod|codigo)$/);
      if (!m) continue;
      const base = (m[1] || m[2] || '').replace(/_$/, '');
      if (!base) continue;
      const alvo = porSingular.get(base) || porSingular.get(singular(base));
      if (!alvo) continue;
      if (declaradas.has((tb.nome + '.' + col.nome).toLowerCase())) continue;
      if (alvo === tb && !/pai|superior|chefe|parent|gerente|anterior/.test(col.nome.toLowerCase())) continue;
      const refCol = alvo.pk[0] || (alvo.colunas.find(c => /^id$/i.test(c.nome)) || {}).nome || 'id';
      lig.push({ id: 'L' + (++n), de: { tabela: tb.nome, colunas: [col.nome] }, para: { tabela: alvo.nome, colunas: [refCol] }, tipo: alvo === tb ? 'auto' : (ehUnico(tb, [col.nome]) ? '1:1' : '1:N'), opcional: col.nulo, composta: false, inferida: true, alvoExiste: true });
    }
    // Auto-relacionamento (gerente_id → funcionarios.id) também por nome
    // N:N: tabela de ligação com 2+ ligações para tabelas diferentes cujas colunas formam a chave (ou quase só tem as chaves)
    const nn = [];
    for (const tb of tabelas.values()) {
      const saem = lig.filter(l => l.de.tabela === tb.nome && l.tipo !== 'auto');
      const alvos = [...new Set(saem.map(l => l.para.tabela))];
      if (alvos.length < 2) continue;
      const colsFk = new Set(saem.flatMap(l => l.de.colunas.map(c => c.toLowerCase())));
      const pkCobre = tb.pk.length >= 2 && tb.pk.every(c => colsFk.has(c.toLowerCase()));
      const unicoCobre = tb.unicos.some(u => u.length >= 2 && u.every(c => colsFk.has(c.toLowerCase())));
      const extras = tb.colunas.filter(c => !colsFk.has(c.nome.toLowerCase()) && !(c.pk && tb.pk.length === 1)).length;
      const pareceLigacao = pkCobre || unicoCobre || (extras <= 3 && tb.colunas.length - colsFk.size <= 4 && /_|x|rel|liga|assoc|has|tem|por/i.test(tb.nome)) || (extras <= 2);
      if (!pareceLigacao) continue;
      for (let i = 0; i < alvos.length; i++) for (let j = i + 1; j < alvos.length; j++) {
        const la = saem.find(l => l.para.tabela === alvos[i]), lb = saem.find(l => l.para.tabela === alvos[j]);
        nn.push({ id: 'L' + (++n), de: { tabela: alvos[i], colunas: la.para.colunas }, para: { tabela: alvos[j], colunas: lb.para.colunas }, tipo: 'N:N', via: tb.nome, viaCols: [la.de.colunas, lb.de.colunas], inferida: la.inferida || lb.inferida, opcional: true, composta: false, alvoExiste: true, garantida: pkCobre || unicoCobre });
        la.parteDe = tb.nome; lb.parteDe = tb.nome;
      }
    }
    return lig.concat(nn);
  }

  function ler(texto) {
    const tabelas = new Map(); const avisos = [];
    const est = E.analisar(texto || '');
    const sig = est.sig;
    let achouCreate = false;
    for (const c of est.comandos) {
      const ups = sig.slice(c.ini, c.ini + 6).map(t => t.up);
      if (ups[0] === 'CREATE' && ups.includes('TABLE')) { lerCreate(sig, c.ini, c.fim, tabelas, avisos); achouCreate = true; }
    }
    for (const c of est.comandos) { const ups = sig.slice(c.ini, c.ini + 3).map(t => t.up); if (ups[0] === 'ALTER' && ups[1] === 'TABLE') lerAlter(sig, c.ini, c.fim, tabelas); }
    if (!achouCreate) lerSimples(texto || '', tabelas);
    const ligacoes = montarLigacoes(tabelas);
    for (const l of ligacoes) if (!l.alvoExiste) avisos.push(`${l.de.tabela}.${l.de.colunas.join(', ')} aponta para "${l.para.tabela}", que não está no texto colado.`);
    return { tabelas, ligacoes, avisos };
  }

  // Esquema tirado das próprias consultas (JOIN … ON a.x = b.y), quando não há CREATE TABLE
  function deConsultas(sql) {
    const est = E.analisar(sql);
    const tabelas = new Map(); const lig = []; let n = 0;
    const garante = (nome) => { const k = nome.toLowerCase(); if (!tabelas.has(k)) tabelas.set(k, novaTabela(nome)); return tabelas.get(k); };
    const addCol = (tb, c) => { if (c !== '*' && !tb.colunas.some(x => x.nome.toLowerCase() === c.toLowerCase())) tb.colunas.push({ nome: c, tipo: '', pk: /^id$/i.test(c), nulo: true }); };
    G.SQLRegras.percorrer(est, (q, todos) => {
      for (const f of q.fontes) if (f.tabela && f.tabela !== '(subconsulta)') garante(f.tabela);
      const refs = [...q.itens.flatMap(i => i.refs), ...q.fontes.flatMap(f => f.onRefs || []), ...(q.partes.where ? q.partes.where.refs : [])];
      for (const r of refs) if (r.qual) { const f = todos.get(r.qual.toLowerCase()); if (f && f.tabela && f.tabela !== '(subconsulta)') addCol(garante(f.tabela), r.col); }
      for (const f of q.fontes) if (f.on) {
        const txt = f.onTexto;
        for (const m of txt.matchAll(/([\wÀ-ɏ]+)\.([\wÀ-ɏ]+)\s*=\s*([\wÀ-ɏ]+)\.([\wÀ-ɏ]+)/g)) {
          const fa = todos.get(m[1].toLowerCase()), fb = todos.get(m[3].toLowerCase());
          if (!fa || !fb || !fa.tabela || !fb.tabela) continue;
          // o lado "id" é o 1
          let [ladoN, ladoUm] = /^id$/i.test(m[2]) ? [[fb, m[4]], [fa, m[2]]] : [[fa, m[2]], [fb, m[4]]];
          lig.push({ id: 'C' + (++n), de: { tabela: ladoN[0].tabela, colunas: [ladoN[1]] }, para: { tabela: ladoUm[0].tabela, colunas: [ladoUm[1]] }, tipo: ladoN[0].tabela === ladoUm[0].tabela ? 'auto' : '1:N', opcional: f.tipoJuncao === 'LEFT', inferida: true, composta: false, alvoExiste: true, daConsulta: true });
        }
      }
    });
    for (const tb of tabelas.values()) { const id = tb.colunas.find(c => /^id$/i.test(c.nome)); if (id) tb.pk = [id.nome]; }
    return { tabelas, ligacoes: lig, avisos: ['Esquema montado só a partir das consultas: as ligações vêm dos ON dos JOINs e o tipo (1:N) é um palpite.'] };
  }

  // Caminho entre duas tabelas (BFS pelas ligações, ida e volta)
  function caminho(esq, a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    const viz = new Map();
    const add = (x, y, l) => { if (!viz.has(x)) viz.set(x, []); viz.get(x).push({ y, l }); };
    for (const l of esq.ligacoes) { if (l.tipo === 'N:N') continue; add(l.de.tabela.toLowerCase(), l.para.tabela.toLowerCase(), l); add(l.para.tabela.toLowerCase(), l.de.tabela.toLowerCase(), l); }
    const ant = new Map([[a, null]]); const fila = [a];
    while (fila.length) { const x = fila.shift(); if (x === b) break; for (const { y, l } of viz.get(x) || []) if (!ant.has(y)) { ant.set(y, { x, l }); fila.push(y); } }
    if (!ant.has(b)) return null;
    const passos = []; let cur = b;
    while (ant.get(cur)) { const { x, l } = ant.get(cur); passos.unshift({ de: x, para: cur, l }); cur = x; }
    return passos;
  }

  G.SQLEsquema = { ler, deConsultas, caminho, singular };
})(typeof window !== 'undefined' ? window : globalThis);
