// SQL · Investigar (Claude, 02/12/2026). Olha um resultado grande: nomes de coluna, duplicados (exatos e por chave),
// descobre qual parte do SELECT multiplicou as linhas e ajusta um SELECT para ligar a uma tabela nova.
'use strict';
(function (G) {
  const E = G.SQLEstrutura, X = G.SQLEsquema, F = G.SQLFormatador;
  const espera = () => new Promise(r => setTimeout(r, 0));

  // ---------- nomes das colunas ----------
  function conferirNomes(tab, sql) {
    const av = [];
    const vistos = new Map();
    tab.nomes.forEach((n, j) => {
      const t = (n || '').trim();
      const ref = `coluna ${j + 1}`;
      if (!t) av.push({ j, msg: `A ${ref} está sem nome.`, nivel: 'atencao' });
      else if (/^\(no column name\)$|^\(sem nome de coluna\)$/i.test(t)) av.push({ j, msg: `A ${ref} veio como "${t}": é uma conta sem AS no SELECT.`, nivel: 'atencao' });
      else if (/^(column|coluna|expr|field|campo)\s*\d+$|^\?column\?$|^f\d+$/i.test(t)) av.push({ j, msg: `A ${ref} tem nome genérico "${t}" (o programa de origem inventou).`, nivel: 'atencao' });
      else if (/[()]/.test(t)) av.push({ j, msg: `A ${ref} tem a fórmula como nome: "${t.slice(0, 50)}". Dê um nome com AS.`, nivel: 'melhoria' });
      const k = t.toLowerCase();
      if (t && vistos.has(k)) av.push({ j, msg: `O nome "${t}" aparece duas vezes (colunas ${vistos.get(k) + 1} e ${j + 1}). Normalmente é SELECT * com JOIN, ou a mesma coluna de duas tabelas: use apelidos (AS).`, nivel: 'atencao' });
      vistos.set(k, j);
    });
    if (!tab.temCabecalho) av.unshift({ j: -1, msg: 'A primeira linha parece ser dado, não título: o resultado veio SEM os nomes das colunas. Se precisar, cole de novo com os nomes (no SSMS: botão direito → "Copiar com cabeçalhos"; no Workbench: "Copy Row (with names)").', nivel: 'atencao' });
    // compara com o SELECT colado
    if (sql && sql.trim()) {
      try {
        const est = E.analisar(sql);
        const cmd = est.comandos.find(c => c.consulta);
        if (cmd) {
          const q = cmd.consulta;
          const semNome = q.itens.filter(i => !i.alias && !i.simples && !i.estrela);
          for (const it of semNome) av.push({ j: q.itens.indexOf(it), msg: `No SELECT, "${it.texto}" não tem nome (AS). Sugestão: ${it.texto} AS ${G.SQLRegras.sugerirNome(it, q.itens.indexOf(it))}.`, nivel: 'atencao' });
          if (!q.itens.some(i => i.estrela) && q.itens.length !== tab.nomes.length) av.push({ j: -1, msg: `O SELECT tem ${q.itens.length} colunas e o resultado colado tem ${tab.nomes.length}. Confira se é o mesmo SELECT.`, nivel: 'atencao' });
        }
      } catch (e) { av.push({ j: -1, msg: 'Não consegui ler o SELECT para comparar: ' + e.message, nivel: 'interno' }); }
    }
    return av;
  }

  // ---------- perfil de cada coluna ----------
  const NULO_TEXTO = /^(null|nulo|\(null\)|<null>|nil|none|n\/a|na|#n\/a)$/i;
  function perfil(tab, j) {
    const c = tab.colunas[j];
    const freq = new Int32Array(c.valores.length);
    for (let i = 0; i < tab.n; i++) freq[c.cod[i]]++;
    let vazios = 0, nulos = 0, zeros = 0, numeros = 0, datas = 0, textos = 0;
    for (let k = 0; k < c.valores.length; k++) {
      const v = c.valores[k].trim(), f = freq[k]; if (!f) continue;
      if (v === '') vazios += f;
      else if (NULO_TEXTO.test(v)) nulos += f;
      else if (/^-?0+([.,]0+)?$/.test(v)) { zeros += f; numeros += f; }
      else if (G.SQLTabela.pareceNumero(v)) numeros += f;
      else if (G.SQLTabela.pareceData(v)) datas += f;
      else textos += f;
    }
    const preenchidos = tab.n - vazios - nulos;
    const tipo = numeros >= preenchidos * 0.9 && preenchidos ? 'número' : datas >= preenchidos * 0.9 && preenchidos ? 'data' : 'texto';
    let distintos = 0; for (let k = 0; k < freq.length; k++) if (freq[k]) distintos++;
    const top = [...freq.keys()].filter(k => freq[k]).sort((a, b) => freq[b] - freq[a]).slice(0, 5).map(k => ({ v: c.valores[k], n: freq[k] }));
    return { j, nome: c.nome || `(coluna ${j + 1})`, n: tab.n, vazios, nulos, zeros, distintos, tipo, numeros, textos, datas, top, misturado: tipo !== 'texto' && textos > 0 && textos < preenchidos * 0.1 };
  }

  // ---------- duplicados ----------
  function hashLinhas(tab, cols) {
    const h1 = new Uint32Array(tab.n), h2 = new Uint32Array(tab.n);
    const cods = cols.map(j => tab.colunas[j].cod), nc = cods.length;
    for (let i = 0; i < tab.n; i++) {
      let a = 2166136261, b = 5381;
      for (let k = 0; k < nc; k++) { const v = cods[k][i]; a = Math.imul(a ^ v, 16777619); b = (Math.imul(b, 33) + v + k) | 0; }
      h1[i] = a >>> 0; h2[i] = b >>> 0;
    }
    return { h1, h2 };
  }
  async function agrupar(tab, cols, prog) {
    const { h1, h2 } = hashLinhas(tab, cols);
    const mapa = new Map();
    for (let i = 0; i < tab.n; i++) {
      const k = (h1[i] & 0x1FFFFF) * 4294967296 + h2[i];
      const g = mapa.get(k);
      if (g === undefined) mapa.set(k, i);
      else if (typeof g === 'number') mapa.set(k, [g, i]);
      else g.push(i);
      if (prog && i % 100000 === 0) { prog(i / tab.n); await espera(); }
    }
    const grupos = [];
    for (const g of mapa.values()) if (typeof g !== 'number') grupos.push(g);
    return grupos;
  }
  async function duplicadosExatos(tab, prog) {
    const cols = tab.nomes.map((_, j) => j);
    const grupos = await agrupar(tab, cols, prog);
    const extras = grupos.reduce((s, g) => s + g.length - 1, 0);
    grupos.sort((a, b) => b.length - a.length);
    return { grupos: grupos.length, linhasExtras: extras, exemplos: grupos.slice(0, 5) };
  }
  function chaveCandidata(tab) {
    const cands = [];
    tab.nomes.forEach((n, j) => {
      const nome = (n || '').toLowerCase();
      const c = tab.colunas[j];
      const forte = /^(id|codigo|cod|chave|pk|numero|num)$/.test(nome) ? 3 : /^(id_?|cod_?|codigo_?|num_?)|(_?id|_?cod|_?codigo)$/.test(nome) ? 2 : 0;
      if (!forte) return;
      cands.push({ j, nome: n, forte, distintos: c.valores.length });
    });
    cands.sort((a, b) => b.forte - a.forte || (a.j - b.j));
    if (cands.length) return cands[0].j;
    // senão, a coluna com mais valores diferentes entre as 3 primeiras
    let melhor = 0; for (let j = 0; j < Math.min(3, tab.nomes.length); j++) if (tab.colunas[j].valores.length > tab.colunas[melhor].valores.length) melhor = j;
    return melhor;
  }
  async function duplicadosPorChave(tab, colsChave, prog) {
    const grupos = await agrupar(tab, colsChave, prog);
    const muda = new Int32Array(tab.nomes.length);
    let identicos = 0;
    for (const g of grupos) {
      let algum = false;
      for (let j = 0; j < tab.nomes.length; j++) {
        if (colsChave.includes(j)) continue;
        const c = tab.colunas[j].cod; const v0 = c[g[0]];
        for (let k = 1; k < g.length; k++) if (c[g[k]] !== v0) { muda[j]++; algum = true; break; }
      }
      if (!algum) identicos++;
    }
    const colunasQueMudam = [...muda.keys()].filter(j => muda[j] > 0).map(j => ({ j, nome: tab.nomes[j] || `(coluna ${j + 1})`, grupos: muda[j], pct: Math.round(100 * muda[j] / grupos.length) })).sort((a, b) => b.grupos - a.grupos);
    grupos.sort((a, b) => b.length - a.length);
    return { chave: colsChave, grupos: grupos.length, linhasExtras: grupos.reduce((s, g) => s + g.length - 1, 0), maiorGrupo: grupos[0] ? grupos[0].length : 0, colunasQueMudam, identicos, exemplos: grupos.slice(0, 5) };
  }

  // ---------- qual parte do SELECT duplicou ----------
  function causaNoSelect(sql, dup, tab, esquema) {
    const r = { pistas: [], correcoes: [] };
    if (!sql || !sql.trim()) return r;
    let est; try { est = E.analisar(sql); } catch (e) { r.pistas.push('Não consegui ler o SELECT: ' + e.message); return r; }
    const cmd = est.comandos.find(c => c.consulta); if (!cmd) { r.pistas.push('O texto colado não tem um SELECT.'); return r; }
    const q = cmd.consulta;
    const ap = E.apelidos(q);
    const juncoes = q.fontes.slice(1);
    // mapa coluna do resultado → tabela de origem
    const origem = (j) => {
      const it = q.itens[j]; if (!it || it.estrela) return null;
      const refs = it.refs.filter(x => x.qual);
      if (!refs.length) { if (q.fontes.length === 1) return q.fontes[0]; return null; }
      return ap.get(refs[0].qual.toLowerCase()) || null;
    };
    const temEstrela = q.itens.some(i => i.estrela);
    const nomeF = f => f ? `${f.tabela}${f.alias ? ' (' + f.alias + ')' : ''}` : '?';
    if (dup && dup.colunasQueMudam && dup.colunasQueMudam.length && !temEstrela) {
      const porFonte = new Map();
      for (const c of dup.colunasQueMudam) {
        let f = origem(c.j);
        if (!f && tab.nomes[c.j]) { const nome = tab.nomes[c.j].toLowerCase(); const it = q.itens.find(i => (i.nomeSaida || '').toLowerCase() === nome); if (it) f = origem(q.itens.indexOf(it)); }
        if (!f) continue;
        if (!porFonte.has(f)) porFonte.set(f, []); porFonte.get(f).push(c.nome);
      }
      // Quem multiplica é a junção pelo lado "N": a tabela entra pela coluna de ligação que NÃO é o id dela.
      // As tabelas que entram depois (ligadas pelo id) só mudam junto.
      const entraPeloId = (f) => (f.onRefs || []).some(r => r.qual && r.qual.toLowerCase() === (f.alias || f.tabela || '').toLowerCase() && (/^id$/i.test(r.col) || (esquema && esquema.tabelas && ((esquema.tabelas.get((f.tabela || '').toLowerCase()) || {}).pk || []).some(c => c.toLowerCase() === r.col.toLowerCase()))));
      const fontesOrdem = [...porFonte.keys()].sort((a, b) => q.fontes.indexOf(a) - q.fontes.indexOf(b));
      const causadoras = fontesOrdem.filter(f => f !== q.fontes[0] && !entraPeloId(f));
      const principal = causadoras[0] || fontesOrdem.find(f => f !== q.fontes[0]);
      for (const f of fontesOrdem) {
        const cols = porFonte.get(f);
        if (f !== q.fontes[0] && f !== principal) { r.pistas.push(`As colunas de ${nomeF(f)} (${cols.join(', ')}) também mudam, mas só porque ${nomeF(f)} entra depois, ligada pelo próprio id: ela acompanha a repetição de ${principal ? principal.tabela : 'outra tabela'}, não é a causa.`); continue; }
        if (f === q.fontes[0]) { r.pistas.push(`As colunas que mudam dentro do repetido (${cols.join(', ')}) vêm da tabela principal ${nomeF(f)}: a "chave" escolhida não é única nessa tabela (pode ser histórico, versões ou cadastro repetido).`); continue; }
        r.pistas.push(`A repetição vem do ${f.tipoJuncao} JOIN com ${nomeF(f)} (ON ${f.onTexto || '?'}): para cada linha da principal há várias em ${f.tabela} — as colunas ${cols.join(', ')} mudam de uma cópia para outra. É uma ligação 1 para N.`);
        sugerirCorrecoes(q, f, cols, r, sql);
      }
    }
    if (dup && dup.identicos > 0) {
      const usadas = new Set(q.itens.flatMap(i => i.refs.filter(x => x.qual).map(x => x.qual.toLowerCase())));
      const mudas = juncoes.filter(f => !usadas.has((f.alias || f.tabela || '').toLowerCase()) && !temEstrela);
      for (const f of mudas) r.pistas.push(`O JOIN com ${nomeF(f)} não traz nenhuma coluna para o resultado, mas multiplica as linhas quando há mais de um par: é a causa provável das linhas 100% iguais. Se ele só serve de filtro, troque por EXISTS.`);
      if (mudas.length) { const f = mudas[0]; r.correcoes.push({ titulo: `Trocar o JOIN com ${f.tabela} por EXISTS`, sql: trocarPorExists(sql, q, f, est) }); }
      if (!mudas.length) r.pistas.push('Há linhas 100% iguais. Se o SELECT não junta tabelas, a própria tabela tem registros repetidos (falta chave única?). Para só esconder, DISTINCT; para achar a causa, agrupe com COUNT(*) > 1.');
    }
    if (q.virgulaJoin) r.pistas.push('Há tabelas ligadas por vírgula no FROM: se faltar uma ligação no WHERE, cada linha se combina com todas (produto cartesiano).');
    for (const f of juncoes) if (!f.on && !f.using && f.tipoJuncao !== 'CROSS APPLY' && f.tipoJuncao !== 'OUTER APPLY') r.pistas.push(`O JOIN com ${nomeF(f)} não tem ON: junta tudo com tudo.`);
    if (esquema && esquema.ligacoes) for (const f of juncoes) {
      const l = esquema.ligacoes.find(x => x.tipo === '1:N' && x.de.tabela.toLowerCase() === (f.tabela || '').toLowerCase());
      if (l) r.pistas.push(`Pelo esquema, ${l.de.tabela} é o lado "N" da ligação com ${l.para.tabela}: cada ${X.singular(l.para.tabela)} pode ter vários ${l.de.tabela}.`);
    }
    if (!r.pistas.length) r.pistas.push('Não achei a causa só pelo SELECT. Escolha a coluna que deveria ser única (a "chave") e rode de novo: eu mostro quais colunas mudam dentro de cada repetição.');
    return r;
  }
  function sugerirCorrecoes(q, f, cols, r, sql) {
    const ap = f.alias || f.tabela;
    const outras = q.itens.filter(i => !i.agregado && !i.refs.some(x => x.qual && x.qual.toLowerCase() === ap.toLowerCase()));
    const agregadas = q.itens.filter(i => i.agregado && !i.refs.some(x => x.qual && x.qual.toLowerCase() === ap.toLowerCase()));
    const daqui = q.itens.filter(i => i.refs.some(x => x.qual && x.qual.toLowerCase() === ap.toLowerCase()));
    // 1) Agrupar: mantém uma linha por item da principal, resumindo as colunas de f
    if (outras.length && daqui.length && !q.partes.groupBy) {
      const sel = outras.map(i => i.texto + (i.alias ? ' AS ' + i.alias : '')).concat(agregadas.map(i => i.texto + (i.alias ? ' AS ' + i.alias : ''))).concat(daqui.map(i => {
        const nome = i.alias || i.nomeSaida || 'valor';
        return /^(SUM|COUNT|AVG|MIN|MAX)\(/i.test(i.texto) ? i.texto + ' AS ' + nome : `MAX(${i.texto}) AS ${nome}`;
      }));
      r.correcoes.push({ titulo: `Uma linha só por registro, resumindo ${f.tabela} (MAX/SUM)`, sql: F.formatar(colocarGroupBy(sql, q, sel, outras)) });
    }
    // 2) Pegar só uma linha de f (a mais recente/maior) com ROW_NUMBER
    const ordem = daqui[0] ? daqui[0].texto : ap + '.id';
    r.correcoes.push({ titulo: `Pegar só UMA linha de ${f.tabela} para cada registro (ROW_NUMBER)`, sql: F.formatar(versaoRowNumber(sql, q, f, ordem)) });
  }
  function trocarListaSelect(sql, q, lista) {
    const sig = E.analisar(sql).sig;
    const a = sig[q.listaIni], b = sig[q.listaFim - 1];
    return sql.slice(0, a.ini) + lista.join(', ') + sql.slice(b.fim);
  }
  function colocarGroupBy(sql, q, lista, outras) {
    const sig = E.analisar(sql).sig;
    const a = sig[q.listaIni], b = sig[q.listaFim - 1];
    let s = sql.slice(0, a.ini) + lista.join(', ') + sql.slice(b.fim);
    // GROUP BY entra antes do ORDER BY / LIMIT, ou no fim
    const est2 = E.analisar(s); const q2 = est2.comandos.find(c => c.consulta).consulta;
    const ancora = q2.partes.having || q2.partes.orderBy || q2.partes.limit;
    const gb = ' GROUP BY ' + outras.map(i => i.texto).join(', ') + ' ';
    if (ancora) { const t = est2.sig[ancora.pos]; s = s.slice(0, t.ini) + gb + s.slice(t.ini); }
    else s = s.replace(/;?\s*$/, '') + gb;
    return s;
  }
  function versaoRowNumber(sql, q, f, ordem) {
    const sig = E.analisar(sql).sig;
    const ap = f.alias || f.tabela;
    // a coluna do ON que aponta para a tabela principal vira a partição
    const ref = (f.onRefs || []).find(x => x.qual && x.qual.toLowerCase() === ap.toLowerCase());
    const part = ref ? ref.col : 'id';
    const ini = sig[f.posJuncao].ini, fimFonte = sig[f.on ? f.on[0] - 2 : f.fim - 1].fim;
    const sub = `(SELECT x.*, ROW_NUMBER() OVER (PARTITION BY x.${part} ORDER BY x.${(ordem.split('.').pop() || 'id')} DESC) AS rn FROM ${f.nomeCompleto || f.tabela} x)`;
    let s = sql.slice(0, ini) + `${f.tipoJuncao === 'VÍRGULA' ? 'JOIN' : f.tipoJuncao + ' JOIN'} ${sub} ${ap}` + sql.slice(fimFonte);
    // acrescenta AND ap.rn = 1 no ON
    const est2 = E.analisar(s); const q2 = est2.comandos.find(c => c.consulta).consulta;
    const f2 = q2.fontes.find(x => (x.alias || '').toLowerCase() === ap.toLowerCase());
    if (f2 && f2.on) { const t = est2.sig[f2.on[1] - 1]; s = s.slice(0, t.fim) + ` AND ${ap}.rn = 1` + s.slice(t.fim); }
    return s;
  }
  function trocarPorExists(sql, q, f, est) {
    const sig = est.sig;
    const ini = sig[f.posJuncao].ini, fim = sig[(f.on ? f.on[1] : f.fim) - 1].fim;
    let s = sql.slice(0, ini) + sql.slice(fim);
    const cond = `EXISTS (SELECT 1 FROM ${f.nomeCompleto || f.tabela} ${f.alias || ''} WHERE ${f.onTexto || '1 = 1'})`;
    const est2 = E.analisar(s); const q2 = est2.comandos.find(c => c.consulta).consulta;
    if (q2.partes.where) { const t = est2.sig[q2.partes.where.fim - 1]; s = s.slice(0, t.fim) + ` AND ${cond}` + s.slice(t.fim); }
    else {
      const ancora = q2.partes.groupBy || q2.partes.orderBy || q2.partes.limit;
      if (ancora) { const t = est2.sig[ancora.pos]; s = s.slice(0, t.ini) + `WHERE ${cond} ` + s.slice(t.ini); }
      else s = s.replace(/;?\s*$/, '') + ` WHERE ${cond}`;
    }
    return F.formatar(s);
  }

  // ---------- ajustar um SELECT para ligar a uma tabela nova ----------
  // op: {tabela, apelido, colunas:[...], ligacao: 'x.a = y.b' (opcional), exemplo: SQL com um JOIN que já liga (opcional), esquema, tipo: 'LEFT'|'INNER'}
  function ligarTabelaNova(sql, op) {
    const est = E.analisar(sql);
    const cmd = est.comandos.find(c => c.consulta); if (!cmd) throw new Error('Cole um SELECT para eu ajustar.');
    const q = cmd.consulta; const sig = est.sig;
    const ap = E.apelidos(q);
    const nova = op.tabela.trim();
    let apelido = (op.apelido || '').trim();
    if (!apelido) { apelido = nova.replace(/^.*\./, '').slice(0, 2).toLowerCase(); let n = 2; while (ap.has(apelido)) apelido = nova.slice(0, 1).toLowerCase() + (n++); }
    const notas = [];
    let on = (op.ligacao || '').trim();
    // 1) do exemplo colado
    if (!on && op.exemplo && op.exemplo.trim()) {
      try {
        const e2 = E.analisar(op.exemplo); const c2 = e2.comandos.find(c => c.consulta);
        if (c2) {
          const q2 = c2.consulta; const ap2 = E.apelidos(q2);
          const fNova = q2.fontes.find(f => (f.tabela || '').toLowerCase() === nova.toLowerCase().split('.').pop());
          if (fNova && fNova.on) {
            const outraRef = (fNova.onRefs || []).find(r => r.qual && r.qual.toLowerCase() !== (fNova.alias || fNova.tabela).toLowerCase());
            const outraTab = outraRef ? (ap2.get(outraRef.qual.toLowerCase()) || {}).tabela : null;
            const minha = outraTab ? [...ap.values()].find(f => (f.tabela || '').toLowerCase() === outraTab.toLowerCase()) : null;
            on = fNova.onTexto;
            // troca os apelidos do exemplo pelos desta consulta
            on = on.replace(/([\wÀ-ɏ]+)\.([\wÀ-ɏ]+)/g, (m, a, c) => {
              if (a.toLowerCase() === (fNova.alias || fNova.tabela).toLowerCase()) return apelido + '.' + c;
              const f = ap2.get(a.toLowerCase());
              const meu = f ? [...ap.values()].find(x => (x.tabela || '').toLowerCase() === (f.tabela || '').toLowerCase()) : null;
              return (meu ? (meu.alias || meu.tabela) : a) + '.' + c;
            });
            notas.push(`Usei a ligação do exemplo que você colou${minha ? ` (com ${minha.tabela})` : ''}: ON ${on}.`);
            if (outraTab && !minha) notas.push(`Atenção: no exemplo a tabela nova liga com "${outraTab}", que não está no seu SELECT. Pode ser preciso juntar ${outraTab} antes.`);
          }
        }
      } catch (e) { notas.push('Não consegui ler o exemplo: ' + e.message); }
    }
    // 2) do esquema
    if (!on && op.esquema && op.esquema.ligacoes) {
      for (const f of q.fontes) {
        if (!f.tabela) continue;
        const l = op.esquema.ligacoes.find(x => x.tipo !== 'N:N' && ((x.de.tabela.toLowerCase() === nova.toLowerCase() && x.para.tabela.toLowerCase() === f.tabela.toLowerCase()) || (x.para.tabela.toLowerCase() === nova.toLowerCase() && x.de.tabela.toLowerCase() === f.tabela.toLowerCase())));
        if (l) {
          const ladoNovo = l.de.tabela.toLowerCase() === nova.toLowerCase() ? l.de : l.para, ladoVelho = ladoNovo === l.de ? l.para : l.de;
          on = ladoNovo.colunas.map((c, i) => `${apelido}.${c} = ${f.alias || f.tabela}.${ladoVelho.colunas[i] || ladoVelho.colunas[0]}`).join(' AND ');
          notas.push(`Achei no esquema: ${l.de.tabela}.${l.de.colunas.join('+')} → ${l.para.tabela}.${l.para.colunas.join('+')} (${l.tipo}${l.inferida ? ', deduzida pelo nome' : ''}).`);
          if (l.tipo === '1:N' && ladoNovo === l.de) notas.push(`Cuidado: ${nova} é o lado "N" — cada ${X.singular(f.tabela)} pode ter vários. O resultado vai multiplicar as linhas. Se quer só uma, use a versão com ROW_NUMBER abaixo.`);
          break;
        }
      }
    }
    // 3) pelo nome (cliente_id ↔ clientes.id)
    if (!on) {
      const sing = X.singular(nova.split('.').pop());
      for (const f of q.fontes) {
        if (!f.tabela) continue;
        const a = f.alias || f.tabela;
        const colsUsadas = new Set(q.itens.flatMap(i => i.refs).concat(q.fontes.flatMap(x => x.onRefs || [])).filter(r => r.qual && r.qual.toLowerCase() === a.toLowerCase()).map(r => r.col.toLowerCase()));
        if (colsUsadas.has(sing + '_id') || colsUsadas.has('id_' + sing) || true) {
          on = `${apelido}.id = ${a}.${sing}_id`;
          notas.push(`Não achei a ligação no esquema nem num exemplo: deduzi pelo nome (${a}.${sing}_id → ${nova}.id). CONFIRA os nomes das colunas.`);
          break;
        }
      }
    }
    const tipo = (op.tipo || 'LEFT').toUpperCase();
    const ultimaFonte = q.fontes[q.fontes.length - 1];
    if (!ultimaFonte) throw new Error('O SELECT não tem FROM.');
    const fimFontes = sig[(ultimaFonte.on ? ultimaFonte.on[1] : ultimaFonte.fim) - 1].fim;
    const join = `\n${tipo} JOIN ${nova} ${apelido} ON ${on}`;
    let s = sql.slice(0, fimFontes) + join + sql.slice(fimFontes);
    const cols = (op.colunas || []).map(c => c.trim()).filter(Boolean);
    if (cols.length) {
      const est2 = E.analisar(s); const q2 = est2.comandos.find(c => c.consulta).consulta;
      const t = est2.sig[q2.listaFim - 1];
      const nomesExistentes = new Set(q2.itens.map(i => (i.nomeSaida || '').toLowerCase()));
      const add = cols.map(c => /[.(]/.test(c) ? c : `${apelido}.${c}` + (nomesExistentes.has(c.toLowerCase()) ? ` AS ${nova.split('.').pop()}_${c}` : ''));
      s = s.slice(0, t.fim) + ', ' + add.join(', ') + s.slice(t.fim);
    }
    if (tipo === 'LEFT') notas.push(`Usei LEFT JOIN para não perder linhas de quem não tem par em ${nova}. Troque por INNER JOIN se só quer quem tem.`);
    return { sql: F.formatar(s), notas, on, apelido };
  }

  G.SQLInvestigar = { conferirNomes, perfil, duplicadosExatos, duplicadosPorChave, chaveCandidata, causaNoSelect, ligarTabelaNova, NULO_TEXTO };
})(typeof window !== 'undefined' ? window : globalThis);
