// Tela ESQUEMA (Claude, 02/12/2026): desenha as tabelas e TODOS os tipos de ligação.
// 1:N = seta para o lado "muitos"; N:N = seta dos DOIS lados (via tabela de ligação); 1:1 = traço sem seta com "1" nos dois lados;
// auto-relacionamento = laço; opcional = tracejada; deduzida pelo nome (sem chave declarada) = pontilhada.
// Clicar em DUAS tabelas (ou numa linha) abre o QUADRO DA LIGAÇÃO, destacado entre as duas.
'use strict';
(function () {
  const { el } = App;
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, ...filhos) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) e.setAttribute(k, v); for (const f of filhos) if (f) e.append(f.nodeType ? f : document.createTextNode(String(f))); return e; };
  const EXEMPLO = `-- Exemplo: loja (SQL Server e MySQL entendem do mesmo jeito)
CREATE TABLE cidades (id INT PRIMARY KEY, nome VARCHAR(80), uf CHAR(2));
CREATE TABLE clientes (id INT PRIMARY KEY, nome VARCHAR(100), email VARCHAR(120), cidade_id INT NULL, indicado_por INT NULL REFERENCES clientes(id));
CREATE TABLE perfis (cliente_id INT PRIMARY KEY REFERENCES clientes(id), bio TEXT);
CREATE TABLE vendedores (id INT PRIMARY KEY, nome VARCHAR(80));
CREATE TABLE pedidos (id INT PRIMARY KEY, cliente_id INT NOT NULL, vendedor_id INT NULL, data DATETIME,
  CONSTRAINT fk_ped_cli FOREIGN KEY (cliente_id) REFERENCES clientes(id),
  CONSTRAINT fk_ped_ven FOREIGN KEY (vendedor_id) REFERENCES vendedores(id));
CREATE TABLE categorias (id INT PRIMARY KEY, nome VARCHAR(60));
CREATE TABLE produtos (id INT PRIMARY KEY, nome VARCHAR(80), categoria_id INT NOT NULL REFERENCES categorias(id), preco DECIMAL(10,2));
CREATE TABLE itens_pedido (pedido_id INT NOT NULL, produto_id INT NOT NULL, quantidade INT, preco_unit DECIMAL(10,2),
  PRIMARY KEY (pedido_id, produto_id),
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  FOREIGN KEY (produto_id) REFERENCES produtos(id));`;
  const LARG = 210, CAB = 28, LIN = 19;
  let raiz, svg, camada, canvas, quadro, ta, info;
  let pos = {}, vb = { x: -20, y: -20, w: 1200, h: 800 }, sel = [], ligSel = null;

  function esq() { return App.estado.esquema; }
  function altura(tb) { return CAB + Math.max(1, tb.colunas.length) * LIN + 8; }
  function layout(e) {
    const tabs = [...e.tabelas.values()];
    const grau = new Map(tabs.map(t => [t.nome, 0]));
    for (const l of e.ligacoes) { if (l.tipo === 'N:N') continue; grau.set(l.de.tabela, (grau.get(l.de.tabela) || 0) + 1); grau.set(l.para.tabela, (grau.get(l.para.tabela) || 0) + 1); }
    // ordem: busca em largura a partir da mais ligada, para vizinhos ficarem perto
    const ordem = []; const visto = new Set();
    const viz = (n) => e.ligacoes.filter(l => l.tipo !== 'N:N' && (l.de.tabela === n || l.para.tabela === n)).map(l => l.de.tabela === n ? l.para.tabela : l.de.tabela);
    for (const t of [...tabs].sort((a, b) => grau.get(b.nome) - grau.get(a.nome))) {
      if (visto.has(t.nome)) continue; const fila = [t.nome]; visto.add(t.nome);
      while (fila.length) { const x = fila.shift(); ordem.push(x); for (const y of viz(x)) if (!visto.has(y) && e.tabelas.has(y.toLowerCase())) { visto.add(y); fila.push(y); } }
    }
    const cols = Math.max(2, Math.ceil(Math.sqrt(ordem.length * 1.5)));
    const salvas = App.ler('posEsquema', {});
    let x = 0, y = 0, maxH = 0, c = 0;
    for (const n of ordem) {
      const tb = e.tabelas.get(n.toLowerCase());
      if (salvas[n]) { pos[n] = salvas[n]; continue; }
      pos[n] = { x: x, y: y };
      maxH = Math.max(maxH, altura(tb)); c++; x += LARG + 110;
      if (c % cols === 0) { x = 0; y += maxH + 90; maxH = 0; }
    }
  }
  function centro(n) { const tb = esq().tabelas.get(n.toLowerCase()); const p = pos[tb.nome]; return { x: p.x + LARG / 2, y: p.y + altura(tb) / 2, w: LARG, h: altura(tb) }; }
  function borda(a, b) { // ponto na borda do retângulo a em direção a b
    const dx = b.x - a.x, dy = b.y - a.y; if (!dx && !dy) return { x: a.x, y: a.y };
    const sx = (a.w / 2) / Math.abs(dx || 1e-9), sy = (a.h / 2) / Math.abs(dy || 1e-9); const s = Math.min(sx, sy);
    return { x: a.x + dx * s, y: a.y + dy * s };
  }

  function desenhar() {
    const e = esq();
    camada.innerHTML = '';
    if (!e || !e.tabelas.size) { info.textContent = 'Nenhuma tabela ainda: cole o esquema ao lado ou use o exemplo.'; return; }
    for (const tb of e.tabelas.values()) if (!pos[tb.nome]) { layout(e); break; }
    const linhas = sv('g', {}), caixas = sv('g', {});
    camada.append(linhas, caixas);
    const nomeSel = new Set(sel.map(s => s.toLowerCase()));
    // ligações
    for (const l of e.ligacoes) {
      if (!e.tabelas.has(l.de.tabela.toLowerCase()) || !e.tabelas.has(l.para.tabela.toLowerCase())) continue;
      const classe = ['lig', l.tipo === 'N:N' ? 'nn' : '', l.tipo === '1:1' ? 'um' : '', l.tipo === 'auto' ? 'auto' : '', l.opcional && l.tipo !== 'N:N' ? 'opc' : '', l.inferida ? 'inf' : '', ligSel === l.id ? 'sel' : ''].filter(Boolean).join(' ');
      let d, meio, pa, pb;
      if (l.tipo === 'auto') {
        const c = centro(l.de.tabela); const x = c.x + c.w / 2, y = c.y - 10;
        d = `M ${x} ${y} C ${x + 70} ${y - 50}, ${x + 70} ${y + 60}, ${x} ${y + 24}`; meio = { x: x + 55, y: y + 8 };
        pa = { x, y }; pb = { x, y: y + 24 };
      } else {
        // 1:N desenha do lado "1" (para) até o lado "N" (de); a seta fica no "N"
        const A = centro(l.para.tabela), B = centro(l.de.tabela);
        pa = borda(A, B); pb = borda(B, A);
        // várias ligações entre as mesmas tabelas: curva um pouco
        const irmas = e.ligacoes.filter(x => x.tipo !== 'auto' && ((x.de.tabela === l.de.tabela && x.para.tabela === l.para.tabela) || (x.de.tabela === l.para.tabela && x.para.tabela === l.de.tabela)));
        const k = irmas.indexOf(l), curva = (k - (irmas.length - 1) / 2) * 40;
        const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2, nx = -(pb.y - pa.y), ny = pb.x - pa.x, nn = Math.hypot(nx, ny) || 1;
        const cx = mx + nx / nn * curva, cy = my + ny / nn * curva;
        d = `M ${pa.x} ${pa.y} Q ${cx} ${cy} ${pb.x} ${pb.y}`; meio = { x: (pa.x + 2 * cx + pb.x) / 4, y: (pa.y + 2 * cy + pb.y) / 4 };
      }
      const mi = l.tipo === 'N:N' ? 'url(#setaIni)' : (l.tipo === '1:1' ? 'url(#barra)' : null);
      const mf = l.tipo === '1:1' ? 'url(#barra)' : 'url(#seta)';
      const g = sv('g', { 'data-lig': l.id });
      g.append(sv('path', { d, class: classe, 'marker-start': mi, 'marker-end': mf }));
      g.append(sv('path', { d, class: 'lig-toque' }));
      // rótulo no meio
      const rot = l.tipo === 'N:N' ? `N:N via ${l.via}` : (l.tipo === 'auto' ? '1:N (ela mesma)' : l.tipo) + (l.opcional && l.tipo !== 'N:N' ? ' · opcional' : '') + (l.inferida ? ' · deduzida' : '') + (l.composta ? ' · composta' : '');
      const larg = rot.length * 6.4 + 12;
      g.append(sv('rect', { x: meio.x - larg / 2, y: meio.y - 10, width: larg, height: 19, rx: 9, class: 'card-lab' }), sv('text', { x: meio.x, y: meio.y + 4, 'text-anchor': 'middle', class: 'card-txt' }, rot));
      // números nas pontas
      if (l.tipo !== 'auto') {
        const ladoUm = l.tipo === 'N:N' ? 'N' : (l.opcional ? '0..1' : '1'), ladoN = l.tipo === '1:1' ? '1' : 'N';
        const off = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
        const p1 = off(pa, pb, 0.1), p2 = off(pb, pa, 0.1);
        g.append(sv('text', { x: p1.x + 8, y: p1.y - 6, class: 'card-txt' }, ladoUm), sv('text', { x: p2.x + 8, y: p2.y - 6, class: 'card-txt' }, ladoN));
      }
      g.addEventListener('click', ev => { ev.stopPropagation(); ligSel = l.id; sel = l.tipo === 'auto' ? [l.de.tabela] : [l.para.tabela, l.de.tabela]; desenhar(); abrirQuadro(); });
      linhas.append(g);
    }
    // tabelas
    for (const tb of e.tabelas.values()) {
      const p = pos[tb.nome], h = altura(tb);
      const apagada = sel.length === 2 && !nomeSel.has(tb.nome.toLowerCase()) && !e.ligacoes.some(l => l.tipo === 'N:N' && l.via === tb.nome && nomeSel.has(l.de.tabela.toLowerCase()) && nomeSel.has(l.para.tabela.toLowerCase()));
      const g = sv('g', { class: 'tb-caixa' + (nomeSel.has(tb.nome.toLowerCase()) ? ' sel' : '') + (apagada ? ' apagada' : ''), transform: `translate(${p.x},${p.y})`, 'data-tabela': tb.nome });
      g.append(sv('rect', { class: 'corpo', width: LARG, height: h, rx: 10 }), sv('rect', { class: 'cab', width: LARG, height: CAB, rx: 10 }), sv('rect', { class: 'cab', y: CAB - 10, width: LARG, height: 10 }));
      g.append(sv('text', { class: 'nome', x: 10, y: 19 }, tb.nome.length > 24 ? tb.nome.slice(0, 23) + '…' : tb.nome));
      const fks = new Set(e.ligacoes.filter(l => l.de.tabela === tb.nome && l.tipo !== 'N:N').flatMap(l => l.de.colunas.map(c => c.toLowerCase())));
      tb.colunas.forEach((c, i) => {
        const pk = c.pk, fk = fks.has(c.nome.toLowerCase());
        const t = sv('text', { x: 10, y: CAB + 15 + i * LIN, class: pk ? 'pk' : (fk ? 'fk' : '') }, (pk ? '🔑 ' : fk ? '🔗 ' : '   ') + c.nome);
        const tipo = sv('text', { x: LARG - 8, y: CAB + 15 + i * LIN, 'text-anchor': 'end', style: 'fill:var(--fraco);font-size:11px' }, (c.tipo || '').slice(0, 14) + (c.nulo ? '' : ' •'));
        g.append(t, tipo);
      });
      g.addEventListener('pointerdown', ev => arrastarTabela(ev, tb.nome));
      caixas.append(g);
    }
    info.textContent = `${e.tabelas.size} tabela(s), ${e.ligacoes.length} ligação(ões). Clique em duas tabelas (ou numa linha) para ver o quadro da ligação.`;
  }

  // ---------- arrastar, mover a tela e zoom ----------
  function pontoSVG(ev) { const r = svg.getBoundingClientRect(); return { x: vb.x + (ev.clientX - r.left) / r.width * vb.w, y: vb.y + (ev.clientY - r.top) / r.height * vb.h }; }
  function arrastarTabela(ev, nome) {
    ev.stopPropagation();
    const ini = pontoSVG(ev), p0 = { ...pos[nome] }; let moveu = false;
    const mover = e2 => { const p = pontoSVG(e2); if (Math.abs(p.x - ini.x) + Math.abs(p.y - ini.y) > 4) moveu = true; pos[nome] = { x: p0.x + p.x - ini.x, y: p0.y + p.y - ini.y }; desenhar(); posicionarQuadro(); };
    const soltar = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar);
      if (moveu) { App.guardar('posEsquema', pos); return; }
      // clique: seleciona
      ligSel = null;
      if (sel.includes(nome)) sel = sel.filter(x => x !== nome);
      else { sel.push(nome); if (sel.length > 2) sel = sel.slice(-2); }
      desenhar();
      if (sel.length === 2) abrirQuadro(); else fecharQuadro(sel.length === 1 ? `Agora clique na segunda tabela para ver a ligação com "${sel[0]}".` : '');
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar);
  }
  function aplicarVB() { svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); posicionarQuadro(); }
  function enquadrar() {
    const e = esq(); if (!e || !e.tabelas.size) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const tb of e.tabelas.values()) { const p = pos[tb.nome]; if (!p) continue; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + LARG); y1 = Math.max(y1, p.y + altura(tb)); }
    const r = svg.getBoundingClientRect(), asp = (r.width || 1000) / (r.height || 600);
    let w = x1 - x0 + 160, h = y1 - y0 + 160; if (w / h > asp) h = w / asp; else w = h * asp;
    vb = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h }; aplicarVB();
  }

  // ---------- quadro da ligação ----------
  function fraseLigacao(l, d) {
    const S = SQLEsquema.singular;
    const um = l.para.tabela, muitos = l.de.tabela;
    const join = (aT, aA, aC, bT, bA, bC, tipo) => `${tipo} JOIN ${bT} ${bA} ON ${bC.map((c, i) => `${bA}.${c} = ${aA}.${aC[i] || aC[0]}`).join(' AND ')}`;
    const ap = (n, outro) => { let a = n.replace(/^(tb_|tbl_)/i, '')[0].toLowerCase(); if (outro && a === outro) a = n.replace(/^(tb_|tbl_)/i, '').slice(0, 2).toLowerCase(); return a; };
    if (l.tipo === 'N:N') {
      const a1 = ap(l.de.tabela), a2 = ap(l.para.tabela, a1); let av = ap(l.via, a2); if (av === a1) av = 'lg';
      return {
        grande: 'N : N', titulo: `Muitos para muitos, pela tabela "${l.via}"`,
        frases: [`Cada ${S(l.de.tabela)} pode ter vários ${l.para.tabela}, e cada ${S(l.para.tabela)} pode estar em vários ${l.de.tabela}.`, `Quem guarda os pares é "${l.via}" (${l.viaCols.map(c => c.join('+')).join(' e ')}).`, l.garantida ? 'A chave da tabela de ligação impede o mesmo par repetido.' : 'Atenção: a tabela de ligação não tem chave nas duas colunas; o mesmo par pode se repetir.'],
        sql: `SELECT ${a1}.*, ${a2}.*\nFROM ${l.de.tabela} ${a1}\nJOIN ${l.via} ${av} ON ${av}.${l.viaCols[0][0]} = ${a1}.${l.de.colunas[0]}\nJOIN ${l.para.tabela} ${a2} ON ${a2}.${l.para.colunas[0]} = ${av}.${l.viaCols[1][0]}`,
        cuidado: 'Ao juntar as três, cada linha se repete para cada par: some com cuidado (use COUNT(DISTINCT …) ou agrupe antes).',
      };
    }
    const aU = ap(um), aM = ap(muitos, aU);
    const tipoJ = l.opcional ? 'LEFT' : 'INNER';
    const base = {
      '1:1': { grande: '1 : 1', titulo: 'Um para um', frases: [`Cada ${S(muitos)} corresponde a no máximo um ${S(um)} e vice-versa (a coluna ${l.de.colunas.join('+')} é única em ${muitos}).`] },
      '1:N': { grande: l.opcional ? '0..1 : N' : '1 : N', titulo: 'Um para muitos', frases: [`Cada ${S(um)} pode ter vários ${muitos}; cada ${S(muitos)} tem ${l.opcional ? 'no máximo um (pode não ter nenhum)' : 'exatamente um'} ${S(um)}.`] },
      'auto': { grande: '1 : N ↺', titulo: 'Auto-relacionamento (a tabela liga nela mesma)', frases: [`Uma linha de ${muitos} aponta para outra linha de ${muitos} (ex.: gerente, pai, indicado por).`] },
    }[l.tipo] || { grande: l.tipo, titulo: '', frases: [] };
    const fr = base.frases.concat([
      `Coluna de ligação: ${muitos}.${l.de.colunas.join(' + ')} → ${um}.${l.para.colunas.join(' + ')}${l.composta ? ' (chave composta: as colunas vão juntas)' : ''}.`,
      l.opcional ? `É OPCIONAL: ${muitos}.${l.de.colunas[0]} aceita vazio (NULL). Com INNER JOIN as linhas sem par somem; use LEFT JOIN para manter.` : 'É OBRIGATÓRIA: a coluna não aceita vazio.',
      l.inferida ? 'DEDUZIDA PELO NOME: não há chave estrangeira declarada no banco. Confira se a ligação é real.' : 'Declarada no banco (chave estrangeira).',
      l.cascata ? 'ON DELETE CASCADE: apagar o "1" apaga junto os "muitos".' : null,
    ].filter(Boolean));
    const sql = l.tipo === 'auto'
      ? `SELECT f.*, s.*\nFROM ${muitos} f\nLEFT JOIN ${muitos} s ON s.${l.para.colunas[0]} = f.${l.de.colunas[0]}`
      : `SELECT ${aU}.*, ${aM}.*\nFROM ${um} ${aU}\n${join(um, aU, l.para.colunas, muitos, aM, l.de.colunas, l.tipo === '1:1' ? 'LEFT' : (l.opcional ? 'LEFT' : 'INNER'))}`;
    return { ...base, frases: fr, sql, cuidado: l.tipo === '1:N' ? `Partindo de ${um}, o JOIN com ${muitos} REPETE cada ${S(um)} uma vez para cada ${S(muitos)}. Somas de colunas de ${um} ficam multiplicadas.` : null, tipoJ };
  }
  function abrirQuadro() {
    const e = esq(); if (!e || !sel.length) return;
    const d = App.dialeto();
    quadro.innerHTML = '';
    const [a, b] = sel; const al = a.toLowerCase(), bl = (b || a).toLowerCase();
    let ligs = ligSel ? e.ligacoes.filter(l => l.id === ligSel) : e.ligacoes.filter(l => (l.de.tabela.toLowerCase() === al && l.para.tabela.toLowerCase() === bl) || (l.de.tabela.toLowerCase() === bl && l.para.tabela.toLowerCase() === al));
    quadro.append(el('div', { class: 'linha', style: 'justify-content:space-between' }, el('h3', {}, `🔗 ${a}  ⇄  ${b || a}`), el('button', { class: 'bt peq', onclick: () => { sel = []; ligSel = null; fecharQuadro(); desenhar(); } }, '✕')));
    if (ligs.length) {
      for (const l of ligs) {
        const f = fraseLigacao(l, d);
        quadro.append(el('div', { class: 'tipo-grande' }, f.grande), el('div', { style: 'font-weight:600' }, f.titulo), el('ul', {}, f.frases.map(x => el('li', {}, x))),
          f.cuidado ? el('div', { class: 'achado atencao' }, '⚠ ', f.cuidado) : null,
          el('div', { class: 'nota' }, 'Como juntar:'), App.blocoCodigo(SQLFormatador.formatar(f.sql)));
      }
    } else if (b) {
      const cam = SQLEsquema.caminho(e, a, b);
      if (!cam) quadro.append(el('p', {}, `Não há ligação, nem direta nem passando por outras tabelas, entre "${a}" e "${b}" no esquema carregado.`));
      else {
        const nomes = [a, ...cam.map(p => e.tabelas.get(p.para).nome)];
        quadro.append(el('div', { class: 'tipo-grande' }, 'indireta'), el('div', { style: 'font-weight:600' }, `Passa por ${cam.length - 1} tabela(s): ${nomes.join(' → ')}`),
          el('ul', {}, cam.map(p => { const l = p.l; return el('li', {}, `${e.tabelas.get(p.de).nome} → ${e.tabelas.get(p.para).nome}: ${l.tipo}${l.opcional ? ' (opcional)' : ''}, ${l.de.tabela}.${l.de.colunas.join('+')} = ${l.para.tabela}.${l.para.colunas.join('+')}`); })));
        const usados = new Set(); const ap = (n) => { let x = n.replace(/^(tb_|tbl_)/i, '')[0].toLowerCase(), k = 2; while (usados.has(x)) x = n.replace(/^(tb_|tbl_)/i, '').slice(0, k++).toLowerCase(); usados.add(x); return x; };
        const apel = new Map(nomes.map(n => [n.toLowerCase(), ap(n)]));
        let sql = `SELECT *\nFROM ${nomes[0]} ${apel.get(nomes[0].toLowerCase())}`;
        for (const p of cam) { const l = p.l; const dest = e.tabelas.get(p.para).nome; const ladoD = l.de.tabela.toLowerCase() === p.para ? l.de : l.para, ladoO = ladoD === l.de ? l.para : l.de; sql += `\n${l.opcional ? 'LEFT ' : ''}JOIN ${dest} ${apel.get(p.para)} ON ${ladoD.colunas.map((c, i) => `${apel.get(p.para)}.${c} = ${apel.get(p.de)}.${ladoO.colunas[i] || ladoO.colunas[0]}`).join(' AND ')}`; }
        const multiplica = cam.some(p => p.l.tipo === '1:N' && p.l.de.tabela.toLowerCase() === p.para);
        quadro.append(multiplica ? el('div', { class: 'achado atencao' }, '⚠ No caminho há passagem para o lado "muitos": as linhas vão se multiplicar.') : null, el('div', { class: 'nota' }, 'Como juntar:'), App.blocoCodigo(SQLFormatador.formatar(sql)));
      }
    } else quadro.append(el('p', {}, 'Clique em outra tabela.'));
    quadro.classList.remove('oculto');
    posicionarQuadro();
  }
  function fecharQuadro(msg) { quadro.classList.add('oculto'); if (msg) App.aviso(msg); }
  function posicionarQuadro() {
    if (!quadro || quadro.classList.contains('oculto') || !sel.length || !esq()) return;
    const r = svg.getBoundingClientRect(); const pts = sel.map(n => esq().tabelas.get(n.toLowerCase())).filter(Boolean).map(tb => centro(tb.nome));
    if (!pts.length) return;
    const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const sx = (mx - vb.x) / vb.w * r.width, sy = (my - vb.y) / vb.h * r.height;
    const qw = quadro.offsetWidth || 400, qh = quadro.offsetHeight || 300;
    quadro.style.left = Math.max(8, Math.min(r.width - qw - 8, sx - qw / 2)) + 'px';
    quadro.style.top = Math.max(8, Math.min(r.height - qh - 8, sy - qh / 2)) + 'px';
  }

  function carregar(texto, avisar) {
    let e;
    try { e = App.definirEsquema(texto); } catch (err) { App.aviso('Não consegui ler o esquema: ' + err.message, 5000); return; }
    pos = {}; sel = []; ligSel = null; fecharQuadro();
    if (e && e.tabelas.size) { layout(e); desenhar(); enquadrar(); }
    else desenhar();
    resumo();
    if (avisar && e) App.aviso(`${e.tabelas.size} tabela(s) e ${e.ligacoes.length} ligação(ões).`);
  }
  function resumo() {
    const e = esq(); const caixa = raiz.querySelector('#esqResumo'); caixa.innerHTML = '';
    if (!e) return;
    const cont = {}; for (const l of e.ligacoes) { const k = l.tipo + (l.inferida ? ' deduzida' : ''); cont[k] = (cont[k] || 0) + 1; }
    caixa.append(el('div', { class: 'nota' }, Object.entries(cont).map(([k, v]) => `${v}× ${k}`).join(' · ') || 'Nenhuma ligação.'));
    for (const a of e.avisos) caixa.append(el('div', { class: 'achado atencao' }, a));
  }

  App.registrar({
    id: 'esquema', nome: 'Esquema', icone: '🧩',
    montar(r) {
      raiz = r;
      ta = el('textarea', { class: 'codigo', id: 'esqTexto', spellcheck: 'false', style: 'min-height:260px', placeholder: 'Cole os CREATE TABLE (SQL Server ou MySQL)\n\nou uma tabela por linha:\nclientes(id*, nome, cidade_id -> cidades.id)\ncidades(id*, nome)' });
      ta.value = App.estado.esquemaTexto || '';
      info = el('div', { class: 'nota', id: 'esqInfo' });
      canvas = el('div', { id: 'esqCanvas' });
      svg = sv('svg', { viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`, role: 'img', 'aria-label': 'Desenho das tabelas e ligações' });
      const defs = sv('defs', {},
        sv('marker', { id: 'seta', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse' }, sv('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'context-stroke' })),
        sv('marker', { id: 'setaIni', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse' }, sv('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'context-stroke' })),
        sv('marker', { id: 'barra', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 9, markerHeight: 9, orient: 'auto' }, sv('path', { d: 'M5,0 L5,10', stroke: 'context-stroke', 'stroke-width': 2.2 })));
      camada = sv('g', {});
      svg.append(defs, camada);
      quadro = el('div', { id: 'quadroLigacao', class: 'oculto' });
      canvas.append(svg, quadro);
      // mover a tela e zoom
      svg.addEventListener('pointerdown', ev => {
        if (ev.target.closest('.tb-caixa') || ev.target.closest('[data-lig]')) return;
        const r0 = svg.getBoundingClientRect(), ini = { x: ev.clientX, y: ev.clientY }, v0 = { ...vb }; let moveu = false;
        const mv = e2 => { const dx = (e2.clientX - ini.x) / r0.width * vb.w, dy = (e2.clientY - ini.y) / r0.height * vb.h; if (Math.abs(e2.clientX - ini.x) + Math.abs(e2.clientY - ini.y) > 3) moveu = true; vb.x = v0.x - dx; vb.y = v0.y - dy; aplicarVB(); };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (!moveu && (sel.length || ligSel)) { sel = []; ligSel = null; fecharQuadro(); desenhar(); } };
        addEventListener('pointermove', mv); addEventListener('pointerup', up);
      });
      svg.addEventListener('wheel', ev => { ev.preventDefault(); const p = pontoSVG(ev); const f = ev.deltaY > 0 ? 1.12 : 1 / 1.12; vb.x = p.x - (p.x - vb.x) * f; vb.y = p.y - (p.y - vb.y) * f; vb.w *= f; vb.h *= f; aplicarVB(); }, { passive: false });
      const legenda = el('div', { class: 'legenda', id: 'esqLegenda', html:
        `<span><svg width="54" height="12"><line x1="2" y1="6" x2="44" y2="6" stroke="currentColor" stroke-width="2"/><path d="M42,1 L52,6 L42,11z" fill="currentColor"/></svg> 1:N (seta no lado "muitos")</span>
         <span style="color:var(--roxo)"><svg width="54" height="12"><path d="M12,1 L2,6 L12,11z" fill="currentColor"/><line x1="10" y1="6" x2="44" y2="6" stroke="currentColor" stroke-width="2.4"/><path d="M42,1 L52,6 L42,11z" fill="currentColor"/></svg> N:N (seta dos dois lados)</span>
         <span style="color:var(--ok)"><svg width="54" height="12"><line x1="4" y1="1" x2="4" y2="11" stroke="currentColor" stroke-width="2"/><line x1="4" y1="6" x2="50" y2="6" stroke="currentColor" stroke-width="2"/><line x1="50" y1="1" x2="50" y2="11" stroke="currentColor" stroke-width="2"/></svg> 1:1</span>
         <span><svg width="54" height="12"><line x1="2" y1="6" x2="52" y2="6" stroke="currentColor" stroke-width="2" stroke-dasharray="7 5"/></svg> opcional (aceita vazio)</span>
         <span style="color:var(--fraco)"><svg width="54" height="12"><line x1="2" y1="6" x2="52" y2="6" stroke="currentColor" stroke-width="2" stroke-dasharray="2 5"/></svg> deduzida pelo nome</span>
         <span style="color:var(--atencao)">↺ auto-relacionamento</span><span>🔑 chave · 🔗 coluna de ligação · • obrigatória</span>` });
      r.append(el('h1', {}, 'Esquema: tabelas e ligações'),
        el('p', { class: 'sub' }, 'Cole os CREATE TABLE (ou uma lista simples). Clique em DUAS tabelas para ver o quadro da ligação entre elas. Arraste as tabelas; a roda do mouse dá zoom.'),
        el('div', { class: 'esq-lados' },
          el('div', {}, ta,
            el('div', { class: 'linha', style: 'margin-top:8px' },
              el('button', { class: 'bt prim', id: 'btDesenhar', onclick: () => carregar(ta.value, true) }, '🧩 Desenhar'),
              el('button', { class: 'bt', id: 'btEsqExemplo', onclick: () => { ta.value = EXEMPLO; App.guardar('posEsquema', {}); carregar(EXEMPLO, true); } }, 'Exemplo'),
              el('button', { class: 'bt', onclick: () => { App.guardar('posEsquema', {}); pos = {}; const e = esq(); if (e) { layout(e); desenhar(); enquadrar(); } } }, '↻ Arrumar posições'),
              el('button', { class: 'bt', onclick: enquadrar }, '⤢ Caber na tela')),
            el('div', { id: 'esqResumo' }),
            el('p', { class: 'nota' }, 'O esquema carregado também é usado pelo Início (para montar SQL a partir do português e apontar coluna que não existe) e pelo Investigar.')),
          el('div', {}, canvas, info, legenda)));
      App.esquemaExemplo = () => { ta.value = EXEMPLO; carregar(EXEMPLO, false); };
      document.addEventListener('dialeto', () => { if (!quadro.classList.contains('oculto')) abrirQuadro(); });
      addEventListener('resize', () => { if (App.atual === 'esquema') posicionarQuadro(); });
    },
    aoAbrir(extra) {
      if (extra && extra.consultas) {
        const e = SQLEsquema.deConsultas(extra.consultas);
        const texto = [...e.tabelas.values()].map(tb => `${tb.nome}(${tb.colunas.map(c => c.nome + (c.pk ? '*' : '') + (e.ligacoes.find(l => l.de.tabela === tb.nome && l.de.colunas[0] === c.nome) ? ' -> ' + (l => l.para.tabela + '.' + l.para.colunas[0])(e.ligacoes.find(l => l.de.tabela === tb.nome && l.de.colunas[0] === c.nome)) : '')).join(', ')})`).join('\n');
        ta.value = '-- Montado a partir da consulta (palpite: confira as ligações)\n' + texto;
        App.guardar('posEsquema', {}); carregar(ta.value, true);
        return;
      }
      if (esq() && !camada.childNodes.length) { const e = esq(); layout(e); desenhar(); requestAnimationFrame(enquadrar); resumo(); }
      else requestAnimationFrame(() => { if (esq() && esq().tabelas.size) enquadrar(); });
    },
  });
})();
