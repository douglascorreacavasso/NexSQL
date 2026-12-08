// SQL · Análise de planilha (Claude, 02/12/2026). Lê as abas de um resultado e procura: vazios/NULL/0 (como AVISO amigável,
// nunca como regra), padrões de falta, tipos misturados, chaves repetidas, buracos em sequências e em datas,
// buracos lógicos (fim antes do início, negativos, total que não bate…), valores fora da curva, correlações
// e ligações entre abas (órfãos e dados que se contradizem).
'use strict';
(function (G) {
  const I = G.SQLInvestigar;
  const HOJE = new Date();

  function numero(s) {
    if (s === undefined || s === null) return NaN;
    s = String(s).trim(); if (!s) return NaN;
    s = s.replace(/^R\$\s*/, '').replace(/%$/, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return +s.replace(/\./g, '').replace(',', '.');
    if (/^-?\d+,\d+$/.test(s)) return +s.replace(',', '.');
    if (/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(s)) return +s;
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return +s.replace(/,/g, '');
    return NaN;
  }
  function data(s) {
    s = String(s || '').trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/))) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
    return NaN;
  }
  const vazio = v => { const t = String(v === undefined || v === null ? '' : v).trim(); return t === '' || I.NULO_TEXTO.test(t); };
  const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fmt = n => Number(n).toLocaleString('pt-BR');
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 + '%' : '0%';

  function vetorNum(tab, j) { const c = tab.colunas[j]; const nv = c.valores.map(numero); const out = new Float64Array(tab.n); for (let i = 0; i < tab.n; i++) out[i] = nv[c.cod[i]]; return out; }
  function vetorData(tab, j) { const c = tab.colunas[j]; const nv = c.valores.map(data); const out = new Float64Array(tab.n); for (let i = 0; i < tab.n; i++) out[i] = nv[c.cod[i]]; return out; }
  function pearson(x, y) {
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < x.length; i++) { const a = x[i], b = y[i]; if (isNaN(a) || isNaN(b)) continue; n++; sx += a; sy += b; sxx += a * a; syy += b * b; sxy += a * b; }
    if (n < 8) return { r: NaN, n };
    const cov = sxy - sx * sy / n, vx = sxx - sx * sx / n, vy = syy - sy * sy / n;
    if (vx <= 0 || vy <= 0) return { r: NaN, n };
    return { r: cov / Math.sqrt(vx * vy), n };
  }
  const forcaR = r => { const a = Math.abs(r); return a >= 0.8 ? 'muito forte' : a >= 0.6 ? 'forte' : a >= 0.4 ? 'moderada' : 'fraca'; };

  function tiposColunas(tab) {
    return tab.nomes.map((nome, j) => {
      const p = I.perfil(tab, j);
      const c = tab.colunas[j];
      let ehData = 0, ehNum = 0, preench = 0;
      const freq = new Map(); for (let i = 0; i < tab.n; i++) freq.set(c.cod[i], (freq.get(c.cod[i]) || 0) + 1);
      for (const [k, f] of freq) { const v = c.valores[k]; if (vazio(v)) continue; preench += f; if (!isNaN(numero(v))) ehNum += f; else if (!isNaN(data(v))) ehData += f; }
      const tipo = preench && ehNum >= preench * 0.9 ? 'número' : preench && ehData >= preench * 0.9 ? 'data' : 'texto';
      return { j, nome: nome || `(coluna ${j + 1})`, n: norm(nome), perfil: p, tipo, preench, distintos: p.distintos, misturado: preench > 0 && ((tipo === 'número' && ehNum < preench) || (tipo === 'texto' && ehNum > preench * 0.6 && ehNum < preench)) };
    });
  }

  function analisarAba(tab, achados, nomeAba) {
    const cols = tiposColunas(tab);
    tab._cols = cols;
    const A = (tipo, titulo, texto, extra) => achados.push(Object.assign({ tipo, aba: nomeAba, titulo, texto, chave: tipo + '|' + nomeAba + '|' + titulo }, extra || {}));
    if (!tab.n) { A('estrutura', 'Aba sem linhas de dados', 'Só achei o cabeçalho (ou nada) nesta aba.'); return; }
    // 1) vazios, NULL e zero — aviso amigável
    for (const c of cols) {
      const p = c.perfil;
      const semValor = p.vazios + p.nulos;
      if (!semValor && !p.zeros) continue;
      if (!semValor && p.zeros && c.tipo === 'número' && p.zeros / tab.n >= 0.02 && !/^(id|cod)|_(id|cod)$|desconto|frete|saldo|qtd|quant/.test(c.n)) {
        A('vazios', `"${c.nome}": ${fmt(p.zeros)} zero(s)`, `${pct(p.zeros, tab.n)} das linhas têm 0. Em alguns clientes o 0 é usado no lugar de "sem valor"; se for o caso aqui, médias e somas ficam puxadas para baixo.`, { coluna: c.nome, normal: 'Pode ser zero de verdade (ex.: sem renda declarada). Só confira.' });
        continue;
      }
      const partes = [];
      if (p.vazios) partes.push(`${fmt(p.vazios)} vazio(s)`);
      if (p.nulos) partes.push(`${fmt(p.nulos)} escrito(s) "NULL"`);
      if (p.zeros && c.tipo === 'número') partes.push(`${fmt(p.zeros)} zero(s)`);
      const jeitos = (p.vazios ? 1 : 0) + (p.nulos ? 1 : 0) + (p.zeros && c.tipo === 'número' ? 1 : 0);
      if (semValor === tab.n) { A('vazios', `"${c.nome}" está toda sem valor`, `Todas as ${fmt(tab.n)} linhas estão vazias ou com NULL. A coluna pode não ser usada nesta consulta.`, { coluna: c.nome, normal: 'Pode ser normal se o campo não se aplica a este cliente/consulta.' }); continue; }
      if (jeitos >= 2 && semValor) {
        A('vazios', `"${c.nome}": jeitos diferentes de "sem valor"`, `Aparecem ${partes.join(', ')} (de ${fmt(tab.n)} linhas). Às vezes cada um quer dizer uma coisa (ex.: 0 = "não tem", vazio = "não informado"); às vezes vieram de cadastros diferentes.`, { coluna: c.nome, normal: 'Pode ser normal: depende do cliente e da tabela. Só confira se o relatório trata os jeitos do mesmo modo.' });
      } else if (semValor / tab.n >= 0.05) {
        A('vazios', `"${c.nome}": ${pct(semValor, tab.n)} sem valor`, `${partes.join(', ')} em ${fmt(tab.n)} linhas.`, { coluna: c.nome, normal: 'Pode ser normal se o campo é opcional.' });
      }
      // padrão de falta: em qual grupo a falta se concentra?
      if (semValor >= 5 && semValor / tab.n <= 0.95) {
        let melhor = null;
        for (const g of cols) {
          if (g === c || g.distintos < 2 || g.distintos > 30) continue;
          const cg = tab.colunas[g.j], cc = tab.colunas[c.j];
          const tot = new Map(), falta = new Map();
          for (let i = 0; i < tab.n; i++) { const k = cg.cod[i]; tot.set(k, (tot.get(k) || 0) + 1); if (vazio(cc.valores[cc.cod[i]])) falta.set(k, (falta.get(k) || 0) + 1); }
          const base = semValor / tab.n;
          for (const [k, t] of tot) {
            const f = falta.get(k) || 0; if (t < 5 || f < 3) continue;
            const taxa = f / t, lift = taxa / base;
            if (lift >= 1.6 && taxa >= 0.3 && (!melhor || lift > melhor.lift)) melhor = { lift, taxa, g, valor: cg.valores[k], f, t, fora: (semValor - f) / Math.max(1, tab.n - t) };
          }
        }
        if (melhor) A('padrao_falta', `Falta de "${c.nome}" se concentra em ${melhor.g.nome} = "${melhor.valor || '(vazio)'}"`, `Quando ${melhor.g.nome} é "${melhor.valor || '(vazio)'}", ${pct(melhor.f, melhor.t)} das linhas estão sem ${c.nome}; nas outras, só ${pct(melhor.fora * (tab.n - melhor.t), tab.n - melhor.t)}. Foi detectado esse padrão de falta de dados para esse grupo.`, { coluna: c.nome, normal: 'Pode ser a regra do negócio (ex.: pessoa jurídica não tem CPF). Se for, marque como normal.' });
      }
      if (c.misturado) A('tipo', `"${c.nome}" mistura números e textos`, `A maioria é ${c.tipo}, mas há valores de outro tipo. Exemplos: ${p.top.map(t => `"${t.v}"`).slice(0, 4).join(', ')}.`, { coluna: c.nome, normal: 'Pode ser um código com letras. Se for número, há valores digitados errado.' });
    }
    // 2) chave repetida e buracos na sequência
    for (const c of cols) {
      const pareceChave = /^(id|codigo|cod|matricula|cpf|cnpj|chave|numero|num|n_?pedido|pedido)$|^(id|cod)_|_(id|cod|codigo)$/.test(c.n);
      if (!pareceChave) continue;
      const preen = c.preench;
      if (c.distintos < preen && c.j === 0) A('chave', `"${c.nome}" tem valores repetidos`, `${fmt(preen - c.distintos)} repetições em ${fmt(preen)} valores. Se esta coluna deveria identificar a linha, há linhas duplicadas (ou um JOIN multiplicou).`, { coluna: c.nome, normal: 'Normal se a aba é um "detalhe" (ex.: itens de pedido).' });
      if (c.tipo === 'número' && c.distintos === preen && preen > 5) {
        const v = vetorNum(tab, c.j); let mn = Infinity, mx = -Infinity, inteiros = true;
        for (const x of v) { if (isNaN(x)) continue; if (x < mn) mn = x; if (x > mx) mx = x; if (!Number.isInteger(x)) inteiros = false; }
        const faixa = mx - mn + 1;
        if (inteiros && faixa > preen && faixa <= preen * 3 && faixa < 5e6) {
          const tem = new Uint8Array(faixa); for (const x of v) if (!isNaN(x)) tem[x - mn] = 1;
          const faltam = []; for (let k = 0; k < faixa; k++) if (!tem[k]) faltam.push(mn + k);
          if (faltam.length) A('falta', `Números faltando em "${c.nome}"`, `De ${fmt(mn)} a ${fmt(mx)} faltam ${fmt(faltam.length)} número(s): ${faltam.slice(0, 12).join(', ')}${faltam.length > 12 ? '…' : ''}.`, { coluna: c.nome, normal: 'Normal se registros foram apagados/cancelados ou o filtro tirou alguns.' });
        }
      }
    }
    // 3) datas: meses sem nenhum registro; datas no futuro; nascimento estranho
    for (const c of cols.filter(c => c.tipo === 'data')) {
      const v = vetorData(tab, c.j);
      const meses = new Map(); let futuro = 0, muitoAntiga = 0;
      for (const x of v) { if (isNaN(x)) continue; const d = new Date(x); const k = d.getUTCFullYear() * 12 + d.getUTCMonth(); meses.set(k, (meses.get(k) || 0) + 1); if (x > HOJE.getTime() + 86400000) futuro++; if (d.getUTCFullYear() < 1900) muitoAntiga++; }
      const ks = [...meses.keys()].sort((a, b) => a - b);
      if (ks.length >= 3 && c.preench >= 30) {
        const vaz = []; for (let k = ks[0]; k <= ks[ks.length - 1]; k++) if (!meses.has(k)) vaz.push(`${String(k % 12 + 1).padStart(2, '0')}/${Math.floor(k / 12)}`);
        if (vaz.length && vaz.length <= 24) A('falta', `Meses sem registro em "${c.nome}"`, `Entre o primeiro e o último mês há ${vaz.length} mês(es) sem nenhuma linha: ${vaz.slice(0, 10).join(', ')}${vaz.length > 10 ? '…' : ''}.`, { coluna: c.nome, normal: 'Normal se o negócio parou nesse período ou o filtro cortou.' });
      }
      if (futuro && !/venc|prev|prazo|entrega|valid|agend|fim|termino|expir/.test(c.n)) A('logica', `Datas no futuro em "${c.nome}"`, `${fmt(futuro)} data(s) depois de hoje.`, { coluna: c.nome, normal: 'Normal se é uma data prevista.' });
      if (muitoAntiga) A('logica', `Datas muito antigas em "${c.nome}"`, `${fmt(muitoAntiga)} data(s) antes de 1900 (costuma ser data "zerada" como 01/01/1900 ou 0001-01-01).`, { coluna: c.nome });
    }
    // 4) pares início/fim
    const pares = [];
    for (const a of cols.filter(c => c.tipo === 'data')) for (const b of cols.filter(c => c.tipo === 'data')) {
      if (a === b) continue;
      const ra = a.n.replace(/(data_?)?(inicio|ini|abertura|entrada|admissao|emissao|nascimento|pedido|compra|criacao|cadastro)/, '#'), rb = b.n.replace(/(data_?)?(fim|final|termino|fechamento|saida|demissao|vencimento|entrega|pagamento|baixa|obito|alteracao)/, '#');
      if (ra.includes('#') && rb.includes('#') && (ra === rb || ra.replace(/data_?/, '') === rb.replace(/data_?/, '') || ra === '#' || rb === '#')) pares.push([a, b]);
    }
    for (const [a, b] of pares.slice(0, 6)) {
      const va = vetorData(tab, a.j), vb = vetorData(tab, b.j); let ruim = 0, ex = -1;
      for (let i = 0; i < tab.n; i++) if (!isNaN(va[i]) && !isNaN(vb[i]) && vb[i] < va[i]) { ruim++; if (ex < 0) ex = i; }
      if (ruim) A('logica', `"${b.nome}" antes de "${a.nome}"`, `${fmt(ruim)} linha(s) com ${b.nome} anterior a ${a.nome}. Exemplo: linha ${ex + 1 + (tab.linhaCabecalho || 1)} (${tab.colunas[a.j].valor(ex)} → ${tab.colunas[b.j].valor(ex)}).`, { coluna: b.nome, normal: 'Pode ser digitação invertida ou data provisória.' });
    }
    // 5) negativos onde costuma ser positivo; porcentagem > 100; idade estranha
    for (const c of cols.filter(c => c.tipo === 'número')) {
      const v = vetorNum(tab, c.j); let neg = 0, acima = 0, ex = -1;
      const positivo = /(qtd|quant|preco|valor|vlr|total|idade|estoque|peso|altura|salario|frete)/.test(c.n) && !/(saldo|diferenca|ajuste|variacao|lucro|resultado|desconto)/.test(c.n);
      const porcent = /(pct|perc|porcent|taxa|_%|%)/.test(c.n);
      for (let i = 0; i < v.length; i++) { if (isNaN(v[i])) continue; if (positivo && v[i] < 0) { neg++; if (ex < 0) ex = i; } if (porcent && v[i] > 100) acima++; if (/idade/.test(c.n) && (v[i] > 120)) acima++; }
      if (neg) A('logica', `Valores negativos em "${c.nome}"`, `${fmt(neg)} linha(s) com valor menor que zero (ex.: linha ${ex + 1 + (tab.linhaCabecalho || 1)}: ${tab.colunas[c.j].valor(ex)}).`, { coluna: c.nome, normal: 'Normal se for devolução/estorno.' });
      if (acima) A('logica', `Valores altos demais em "${c.nome}"`, `${fmt(acima)} linha(s) passam de ${/idade/.test(c.n) ? '120 anos' : '100%'}.`, { coluna: c.nome });
      // fora da curva (3 × distância interquartil)
      if (/^(id|cod)|_(id|cod)$|^(id|pedido|numero|codigo)$/.test(c.n)) continue;
      const ord = Array.from(v).filter(x => !isNaN(x)).sort((a, b) => a - b);
      if (ord.length >= 30) {
        const q1 = ord[Math.floor(ord.length * 0.25)], q3 = ord[Math.floor(ord.length * 0.75)], iqr = q3 - q1;
        if (iqr > 0) { const lim = q3 + 3 * iqr, limB = q1 - 3 * iqr; const fora = ord.filter(x => x > lim || x < limB); if (fora.length && fora.length <= ord.length * 0.02) A('fora_curva', `Valores fora da curva em "${c.nome}"`, `${fmt(fora.length)} valor(es) muito longe do normal (a maioria fica entre ${fmt(q1)} e ${fmt(q3)}). Maiores: ${fora.slice(-5).map(fmt).join(', ')}.`, { coluna: c.nome, normal: 'Pode ser um cliente grande de verdade. Confira se não é digitação (zero a mais).' }); }
      }
    }
    // 6) total = quantidade × preço
    const qtd = cols.find(c => c.tipo === 'número' && /^(qtd|quant|quantidade|qtde)/.test(c.n));
    const preco = cols.find(c => c.tipo === 'número' && /(preco|valor_unit|vlr_unit|unitario|preco_unit)/.test(c.n));
    const total = cols.find(c => c.tipo === 'número' && /(total|subtotal|valor_total|vlr_total)/.test(c.n) && c !== preco);
    if (qtd && preco && total) {
      const a = vetorNum(tab, qtd.j), b = vetorNum(tab, preco.j), t = vetorNum(tab, total.j); let ruim = 0, ex = -1, conf = 0;
      for (let i = 0; i < tab.n; i++) { if ([a[i], b[i], t[i]].some(isNaN)) continue; conf++; if (Math.abs(a[i] * b[i] - t[i]) > Math.max(0.05, Math.abs(t[i]) * 0.005)) { ruim++; if (ex < 0) ex = i; } }
      if (ruim) A('logica', `"${total.nome}" ≠ ${qtd.nome} × ${preco.nome}`, `Em ${fmt(ruim)} de ${fmt(conf)} linhas a conta não bate. Exemplo linha ${ex + 1 + (tab.linhaCabecalho || 1)}: ${a[ex]} × ${b[ex]} = ${Math.round(a[ex] * b[ex] * 100) / 100}, mas está ${t[ex]}.`, { coluna: total.nome, normal: 'Normal se há desconto, frete ou imposto dentro do total.' });
    }
    // 7) correlações numéricas
    const nums = cols.filter(c => c.tipo === 'número' && c.distintos > 2 && !/^(id|cod)|_(id|cod)$/.test(c.n)).slice(0, 25);
    const vets = new Map(nums.map(c => [c.j, vetorNum(tab, c.j)]));
    for (let x = 0; x < nums.length; x++) for (let y = x + 1; y < nums.length; y++) {
      const { r, n } = pearson(vets.get(nums[x].j), vets.get(nums[y].j));
      if (!isNaN(r) && Math.abs(r) >= 0.5 && Math.abs(r) < 0.9999) A('correlacao', `"${nums[x].nome}" e "${nums[y].nome}" andam juntos`, `Correlação ${forcaR(r)} (r = ${r.toFixed(2)}, ${fmt(n)} linhas): quando um ${r > 0 ? 'sobe' : 'sobe, o outro desce'}${r > 0 ? ', o outro também sobe' : ''}. Correlação não prova causa.`, { forca: Math.abs(r) });
    }
    // 8) categoria × número (diferença de médias)
    const cats = cols.filter(c => c.tipo === 'texto' && c.distintos >= 2 && c.distintos <= 25 && c.preench >= 20);
    for (const g of cats.slice(0, 10)) for (const c of nums.slice(0, 10)) {
      const v = vets.get(c.j), cg = tab.colunas[g.j];
      const soma = new Map(), cont = new Map(); let tot = 0, n = 0;
      for (let i = 0; i < tab.n; i++) { if (isNaN(v[i])) continue; const k = cg.cod[i]; soma.set(k, (soma.get(k) || 0) + v[i]); cont.set(k, (cont.get(k) || 0) + 1); tot += v[i]; n++; }
      if (n < 20) continue;
      const media = tot / n; let ssb = 0, sst = 0;
      for (let i = 0; i < tab.n; i++) if (!isNaN(v[i])) sst += (v[i] - media) ** 2;
      for (const [k, s] of soma) ssb += cont.get(k) * (s / cont.get(k) - media) ** 2;
      const eta = sst ? ssb / sst : 0;
      if (eta >= 0.25) {
        const medias = [...soma.keys()].filter(k => cont.get(k) >= 3).map(k => ({ v: cg.valores[k] || '(vazio)', m: soma.get(k) / cont.get(k) })).sort((a, b) => b.m - a.m);
        if (medias.length >= 2) A('correlacao', `"${c.nome}" muda conforme "${g.nome}"`, `A média de ${c.nome} é bem diferente entre os grupos de ${g.nome} (explica ${Math.round(eta * 100)}% da variação): maior em "${medias[0].v}" (${fmt(Math.round(medias[0].m * 100) / 100)}), menor em "${medias[medias.length - 1].v}" (${fmt(Math.round(medias[medias.length - 1].m * 100) / 100)}).`, { forca: eta });
      }
    }
  }

  // ---------- entre abas ----------
  function entreAbas(tabs, achados) {
    const A = (tipo, titulo, texto, extra) => achados.push(Object.assign({ tipo, aba: '(entre abas)', titulo, texto, chave: tipo + '|entre|' + titulo }, extra || {}));
    for (let a = 0; a < tabs.length; a++) for (let b = 0; b < tabs.length; b++) {
      if (a === b) continue;
      const ta = tabs[a], tb = tabs[b];
      for (const ca of ta._cols) {
        // tb tem a mesma coluna e nela ela é única (cadastro); em ta ela se repete ou não (movimento)
        const cb = tb._cols.find(x => x.n === ca.n || (x.n === 'id' && (ca.n === norm(X1(tb.nomeAba)) + '_id' || ca.n === 'id_' + norm(X1(tb.nomeAba)))));
        if (!cb || !ca.n) continue;
        if (!/(id|cod|codigo|cpf|cnpj|matricula|chave|numero|pedido|cliente|produto)/.test(ca.n) && cb.n !== 'id') continue;
        if (cb.distintos < cb.preench) continue; // em tb não é única
        if (a > b && ca.distintos === ca.preench) continue; // par 1:1: olha só uma vez
        const valoresB = new Set(tb.colunas[cb.j].valores.filter(v => !vazio(v)).map(v => String(v).trim().toLowerCase()));
        const colA = ta.colunas[ca.j];
        let orfaos = 0, ex = []; const usados = new Set();
        for (let i = 0; i < ta.n; i++) { const v = String(colA.valores[colA.cod[i]]).trim().toLowerCase(); if (vazio(v)) continue; if (!valoresB.has(v)) { orfaos++; if (ex.length < 6 && !ex.includes(v)) ex.push(v); } else usados.add(v); }
        const rel = `${ta.nomeAba}.${ca.nome} → ${tb.nomeAba}.${cb.nome}`;
        if (usados.size === 0) continue; // não é ligação de verdade
        A('ligacao', `Ligação entre abas: ${rel}`, `${fmt(usados.size)} valor(es) de ${ca.nome} em "${ta.nomeAba}" existem em "${tb.nomeAba}"${ca.distintos < ca.preench ? ' (1 para N: cada um aparece várias vezes)' : ''}.`, { forca: 0.1 });
        if (orfaos) A('falta', `Valores de "${ca.nome}" sem cadastro em "${tb.nomeAba}"`, `${fmt(orfaos)} linha(s) de "${ta.nomeAba}" apontam para ${ca.nome} que não existe em "${tb.nomeAba}": ${ex.join(', ')}${orfaos > ex.length ? '…' : ''}.`, { normal: 'Normal se a outra aba foi filtrada (ex.: só clientes ativos).' });
        const naoUsados = valoresB.size - usados.size;
        if (naoUsados > 0 && ca.distintos < ca.preench) A('falta', `Cadastros de "${tb.nomeAba}" sem nenhum registro em "${ta.nomeAba}"`, `${fmt(naoUsados)} de ${fmt(valoresB.size)} ${cb.nome} não aparecem em "${ta.nomeAba}".`, { normal: 'Normal: nem todo cadastro tem movimento.' });
        // contradições: mesmas colunas com valor diferente para a mesma chave
        const mapaB = new Map(); const colB = tb.colunas[cb.j];
        for (let i = 0; i < tb.n; i++) mapaB.set(String(colB.valores[colB.cod[i]]).trim().toLowerCase(), i);
        for (const outraA of ta._cols) {
          if (outraA === ca) continue;
          const outraB = tb._cols.find(x => x.n === outraA.n && x !== cb); if (!outraB) continue;
          let dif = 0, conf = 0, exemplo = null;
          for (let i = 0; i < ta.n; i++) {
            const k = String(colA.valores[colA.cod[i]]).trim().toLowerCase(); const ib = mapaB.get(k); if (ib === undefined) continue;
            const va = String(ta.colunas[outraA.j].valor(i)).trim(), vb = String(tb.colunas[outraB.j].valor(ib)).trim();
            if (vazio(va) || vazio(vb)) continue; conf++;
            const na = numero(va), nb = numero(vb);
            const igual = !isNaN(na) && !isNaN(nb) ? Math.abs(na - nb) < 1e-6 : va.toLowerCase() === vb.toLowerCase();
            if (!igual) { dif++; if (!exemplo) exemplo = `${ca.nome} ${k}: "${va}" × "${vb}"`; }
          }
          if (dif) A('logica', `"${outraA.nome}" diferente entre "${ta.nomeAba}" e "${tb.nomeAba}"`, `Para o mesmo ${ca.nome}, ${fmt(dif)} de ${fmt(conf)} comparações não batem. Exemplo — ${exemplo}.`, { normal: 'Normal se um dos lados é histórico (valor da época) e o outro é o atual.' });
        }
        // correlação entre abas: quantas vezes aparece em A × números de B
        if (ca.distintos < ca.preench) {
          const cont = new Map(); for (let i = 0; i < ta.n; i++) { const k = String(colA.valores[colA.cod[i]]).trim().toLowerCase(); cont.set(k, (cont.get(k) || 0) + 1); }
          for (const nb of tb._cols.filter(c => c.tipo === 'número' && c !== cb && c.distintos > 2 && !/(^id|_id$)/.test(c.n))) {
            const vb = vetorNum(tb, nb.j); const x = [], y = [];
            for (let i = 0; i < tb.n; i++) { const k = String(colB.valores[colB.cod[i]]).trim().toLowerCase(); x.push(cont.get(k) || 0); y.push(vb[i]); }
            const { r, n } = pearson(x, y);
            if (!isNaN(r) && Math.abs(r) >= 0.4) A('correlacao', `Quantidade em "${ta.nomeAba}" × "${nb.nome}" de "${tb.nomeAba}"`, `Quem tem ${r > 0 ? 'mais' : 'menos'} linhas em "${ta.nomeAba}" tende a ter ${nb.nome} maior (r = ${r.toFixed(2)}, ${fmt(n)} cadastros). Correlação não prova causa.`, { forca: Math.abs(r) });
          }
        }
      }
    }
  }
  function X1(nomeAba) { return G.SQLEsquema ? G.SQLEsquema.singular(norm(nomeAba)) : norm(nomeAba); }

  function analisar(tabs) {
    const achados = [];
    for (const t of tabs) analisarAba(t, achados, t.nomeAba || 'Aba');
    if (tabs.length > 1) entreAbas(tabs, achados);
    const ordem = { logica: 0, falta: 1, chave: 2, padrao_falta: 3, tipo: 4, fora_curva: 5, vazios: 6, correlacao: 7, ligacao: 8, estrutura: 9 };
    achados.sort((a, b) => (ordem[a.tipo] ?? 9) - (ordem[b.tipo] ?? 9) || (b.forca || 0) - (a.forca || 0));
    return achados;
  }

  G.SQLPlanilha = { analisar, numero, data, pearson };
})(typeof window !== 'undefined' ? window : globalThis);
