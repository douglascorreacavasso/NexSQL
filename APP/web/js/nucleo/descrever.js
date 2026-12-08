// SQL · Do português para SQL (Claude, 02/12/2026). Monta um SELECT a partir de um pedido escrito,
// usando o esquema carregado (nomes reais de tabelas, colunas e ligações). É um montador por regras: mostra o que entendeu
// e o que é palpite, para você corrigir. Não usa modelo de fora.
'use strict';
(function (G) {
  const X = G.SQLEsquema, F = G.SQLFormatador;
  const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const PARADAS = new Set('o a os as de do da dos das em no na nos nas por para com que e ou um uma uns umas me quero preciso mostrar mostre liste listar lista traga trazer ver todos todas cada qual quais quantos quantas quanto qual foi tem têm ter mais menos maior menor ao aos à às se sao são é ser este esta isso valor'.split(' '));

  function achaTabela(palavra, esq) {
    const p = semAcento(palavra);
    for (const tb of esq.tabelas.values()) {
      const n = semAcento(tb.nome), s = X.singular(n);
      if (p === n || p === s || X.singular(p) === s || p === n.replace(/^(tb_|tbl_)/, '')) return tb;
    }
    return null;
  }
  function achaColuna(frase, tabs) {
    // procura a coluna cujo nome (ou pedaço) aparece na frase
    const f = ' ' + semAcento(frase).replace(/[^a-z0-9_ ]/g, ' ') + ' ';
    let melhor = null;
    for (const tb of tabs) for (const c of tb.colunas) {
      const n = semAcento(c.nome); const partes = n.split('_').filter(x => x.length > 2 && !/^(id|cod|dt|vl|nr|qt)$/.test(x));
      let nota = 0;
      if (f.includes(' ' + n + ' ')) nota = 10;
      else if (f.includes(' ' + n.replace(/_/g, ' ') + ' ')) nota = 9;
      else for (const pt of partes) if (f.includes(' ' + pt + ' ') || f.includes(' ' + pt + 's ')) nota = Math.max(nota, 5 + pt.length / 10);
      if (nota && (!melhor || nota > melhor.nota)) melhor = { tb, c, nota };
    }
    return melhor;
  }
  const numeroPt = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, vinte: 20, cem: 100 };

  function montar(texto, esq, dialeto) {
    const entendi = [], palpites = [];
    const t = ' ' + semAcento(texto) + ' ';
    if (!esq || !esq.tabelas || !esq.tabelas.size) {
      return { sql: null, entendi, palpites: ['Para montar com os nomes certos, carregue o esquema na aba Esquema (cole os CREATE TABLE ou uma lista "tabela(coluna, coluna)").'], semEsquema: true };
    }
    // tabelas citadas
    const palavras = semAcento(texto).replace(/[^a-z0-9_ ]/g, ' ').split(/\s+/).filter(w => w && !PARADAS.has(w));
    const tabs = [];
    for (const w of palavras) { const tb = achaTabela(w, esq); if (tb && !tabs.includes(tb)) tabs.push(tb); }
    if (!tabs.length) {
      // tenta pelas colunas
      const c = achaColuna(texto, [...esq.tabelas.values()]);
      if (c) { tabs.push(c.tb); palpites.push(`Nenhuma tabela foi citada pelo nome; usei ${c.tb.nome} porque ela tem a coluna ${c.c.nome}.`); }
      else return { sql: null, entendi, palpites: ['Não reconheci nenhuma tabela nem coluna do esquema no pedido. Use os nomes das tabelas (ex.: "clientes", "pedidos").'] };
    }
    const principal = tabs[0];
    entendi.push(`Tabela principal: ${principal.nome}${tabs.length > 1 ? `; também: ${tabs.slice(1).map(x => x.nome).join(', ')}` : ''}.`);
    // ligações (caminho no esquema)
    const apel = new Map(); const usados = new Set();
    const apelido = (tb) => { if (apel.has(tb.nome)) return apel.get(tb.nome); let a = tb.nome.replace(/^(tb_|tbl_)/i, '')[0].toLowerCase(); let k = 2; while (usados.has(a)) a = tb.nome.replace(/^(tb_|tbl_)/i, '').slice(0, 1).toLowerCase() + k++; usados.add(a); apel.set(tb.nome, a); return a; };
    apelido(principal);
    const joins = [];
    const incluidas = new Set([principal.nome.toLowerCase()]);
    for (const tb of tabs.slice(1)) {
      const cam = X.caminho(esq, principal.nome, tb.nome);
      if (!cam) { palpites.push(`Não achei ligação entre ${principal.nome} e ${tb.nome} no esquema. Não vou inventar JOIN.`); return {sql:null,entendi,palpites}; }
      for (const p of cam) {
        if (incluidas.has(p.para)) continue;
        const l = p.l; const destino = esq.tabelas.get(p.para); const origem = esq.tabelas.get(p.de);
        const aD = apelido(destino), aO = apelido(origem);
        const ladoD = l.de.tabela.toLowerCase() === p.para ? l.de : l.para, ladoO = ladoD === l.de ? l.para : l.de;
        const on = ladoD.colunas.map((c, i) => `${aD}.${c} = ${aO}.${ladoO.colunas[i] || ladoO.colunas[0]}`).join(' AND ');
        joins.push(`${l.opcional && ladoO === l.de ? 'LEFT JOIN' : 'JOIN'} ${destino.nome} ${aD} ON ${on}`);
        incluidas.add(p.para);
        if (l.inferida) palpites.push(`A ligação ${l.de.tabela}.${l.de.colunas} → ${l.para.tabela}.${l.para.colunas} foi deduzida pelo nome (não há chave declarada).`);
      }
    }
    const todas = [...incluidas].map(n => esq.tabelas.get(n)).filter(Boolean);
    const ref = (m) => `${apelido(m.tb)}.${m.c.nome}`;
    // intenção
    let agreg = null, alvo = null;
    const mAgr = t.match(/ (quantos|quantas|quantidade de|numero de|contar|conte|total de|soma de|somar|soma do|soma da|media de|media do|media da|maior|menor|mais caro|mais barato|maximo|minimo) /);
    if (/ (quantos|quantas|quantidade de|numero de|contar|conte) /.test(t)) agreg = 'COUNT';
    else if (/ (total de|soma de|somar|soma do|soma da|valor total|faturamento) /.test(t)) agreg = 'SUM';
    else if (/ (media|média) /.test(t)) agreg = 'AVG';
    // por / de cada → agrupar
    let grupo = null;
    const mPor = texto.match(/(?:por|de cada|para cada|agrupad[oa]s? por)\s+([\wÀ-ÿ_]+)/i);
    if (mPor) {
      const pal = mPor[1];
      const tbG = achaTabela(pal, esq);
      if (tbG) {
        const nomeCol = tbG.colunas.find(c => /^(nome|descricao|titulo)$/i.test(c.nome)) || tbG.colunas.find(c => c.pk) || tbG.colunas[0];
        if (!incluidas.has(tbG.nome.toLowerCase())) {
          const cam = X.caminho(esq, principal.nome, tbG.nome);
          if (cam) for (const p of cam) { if (incluidas.has(p.para)) continue; const l = p.l, d = esq.tabelas.get(p.para), o = esq.tabelas.get(p.de); const aD = apelido(d), aO = apelido(o); const ladoD = l.de.tabela.toLowerCase() === p.para ? l.de : l.para, ladoO = ladoD === l.de ? l.para : l.de; joins.push(`JOIN ${d.nome} ${aD} ON ${ladoD.colunas.map((c, i) => `${aD}.${c} = ${aO}.${ladoO.colunas[i] || ladoO.colunas[0]}`).join(' AND ')}`); incluidas.add(p.para); todas.push(d); }
        }
        if(!incluidas.has(tbG.nome.toLowerCase())||!nomeCol){palpites.push('Não há ligação ou coluna confirmada para o agrupamento.');return {sql:null,entendi,palpites};}
        grupo = `${apelido(tbG)}.${nomeCol.nome}`;
      } else {
        const c = achaColuna(pal, todas);
        if (c) grupo = ref(c);
      }
      if (grupo) entendi.push(`Agrupar por ${grupo}.`);
    }
    // coluna da conta (soma/média/maior)
    if (agreg === 'SUM' || agreg === 'AVG' || /mais caro|mais barato|maior|menor/.test(t)) {
      const trecho = (texto.match(/(?:soma|total|média|media|maior|menor|valor)\s+(?:de|do|da|dos|das)?\s*([\wÀ-ÿ_ ]+?)(?:\s+(?:por|de cada|em|no|na|onde|que|com)\b|$)/i) || [])[1] || texto;
      const c = achaColuna(trecho, todas) || todas.flatMap(tb => tb.colunas.filter(c => /preco|valor|total|vlr/i.test(c.nome)).map(c => ({ tb, c })))[0];
      if (c) alvo = c;
      else if (agreg) return {sql:null,entendi,palpites:[...palpites,'Não achei a coluna para a agregação; escreva o nome dela.']};
    }
    // limite (os N primeiros / top N)
    let limite = null; let m;
    if ((m = t.match(/ (?:os|as)?\s*(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|vinte|cem) (?:[a-z_]+ (?:com (?:os? |as? )?)?)?(?:primeir|maior|menor|mais|melhor|ultim|top)/)) || (m = t.match(/ top (\d+) /))) limite = numeroPt[m[1]] || +m[1];
    // filtros
    const where = [];
    for (const mm of texto.matchAll(/(?:de|em|no ano de|do ano de)\s+((?:19|20)\d{2})\b/gi)) {
      const ano = +mm[1];
      const cData = todas.flatMap(tb => tb.colunas.filter(c => /data|dt_|_em$|date|criad|emiss/i.test(c.nome) || /DATE/i.test(c.tipo)).map(c => ({ tb, c })))[0];
      if (cData) { where.push(`${ref(cData)} >= '${ano}-01-01' AND ${ref(cData)} < '${ano + 1}-01-01'`); entendi.push(`Filtro de data: ano ${ano} em ${ref(cData)} (por intervalo, para usar índice).`); }
    }
    // "com mais de 3 pedidos": contagem de outra tabela → HAVING
    for (const mm of texto.matchAll(/(mais de|menos de|pelo menos|no m[ií]nimo|no m[aá]ximo)\s+(\d+)\s+([\wÀ-ÿ_]+)/gi)) {
      const tbC = achaTabela(mm[3], esq);
      if (tbC && tbC !== principal) {
        const op = /mais/i.test(mm[1]) ? '>' : /menos/i.test(mm[1]) ? '<' : /m[aá]x/i.test(mm[1]) ? '<=' : '>=';
        where._having = `COUNT(*) ${op} ${mm[2]}`; agreg = agreg || 'CONTAGEM_FILTRO'; where._contados = true;
        entendi.push(`Só ${principal.nome} com ${mm[1]} ${mm[2]} ${tbC.nome} (HAVING COUNT(*) ${op} ${mm[2]}).`);
      }
    }
    for (const mm of texto.matchAll(/(acima de|maior que|mais de|superior a|abaixo de|menor que|menos de|inferior a)\s+(?:r\$\s*)?([\d.,]+)(?!\s*[\wÀ-ÿ_]*\s*(?:pedidos?|vezes|compras?|itens|registros))/gi)) {
      if (where._contados && /mais de|menos de/i.test(mm[1])) continue;
      const op = /acima|maior|mais|superior/i.test(mm[1]) ? '>' : '<';
      const val = mm[2].replace(/\.(?=\d{3})/g, '').replace(',', '.');
      const antes = texto.slice(0, mm.index);
      const c = achaColuna(antes.split(/\s+/).slice(-4).join(' '), todas) || alvo || todas.flatMap(tb => tb.colunas.filter(c => /preco|valor|total|vlr|qtd|quant/i.test(c.nome)).map(c => ({ tb, c })))[0];
      if (c && !(agreg === 'COUNT' && grupo && /pedidos?|vezes|compras?/.test(semAcento(antes.split(/\s+/).slice(-3).join(' '))))) { where.push(`${ref(c)} ${op} ${val}`); entendi.push(`Filtro: ${ref(c)} ${op} ${val}.`); }
      else if (agreg === 'COUNT' && grupo) { m = { having: `COUNT(*) ${op} ${val}` }; entendi.push(`Filtro depois de contar: COUNT(*) ${op} ${val}.`); where._having = `COUNT(*) ${op} ${val}`; }
    }
    if ((m = texto.match(/(?:que começam?|que comecam?|começando|comecando|iniciando) com\s+["']?([\wÀ-ÿ ]+?)["']?(?:\s|$)/i))) { const c = achaColuna('nome', todas); if (c) { where.push(`${ref(c)} LIKE '${m[1]}%'`); entendi.push(`Filtro: ${ref(c)} começa com "${m[1]}".`); } }
    if ((m = texto.match(/(?:que contém|que contem|contendo|com a palavra)\s+["']?([\wÀ-ÿ ]+?)["']?(?:\s|$)/i))) { const c = achaColuna('nome descricao', todas); if (c) { where.push(`${ref(c)} LIKE '%${m[1]}%'`); entendi.push(`Filtro: ${ref(c)} contém "${m[1]}".`); } }
    if ((m = texto.match(/(?:sem|que não têm|que nao tem|que não tem|sem nenhum)\s+([\wÀ-ÿ_]+)/i))) {
      const tbSem = achaTabela(m[1], esq);
      if (tbSem && tbSem !== principal) {
        const l = esq.ligacoes.find(x => x.tipo !== 'N:N' && x.de.tabela === tbSem.nome && x.para.tabela === principal.nome);
        if (l) { const a = apelido(tbSem); where.push(`NOT EXISTS (SELECT 1 FROM ${tbSem.nome} ${a} WHERE ${a}.${l.de.colunas[0]} = ${apelido(principal)}.${l.para.colunas[0]})`); entendi.push(`Só ${principal.nome} SEM nenhum registro em ${tbSem.nome} (NOT EXISTS).`); const i = joins.findIndex(j => j.includes(' ' + tbSem.nome + ' ')); if (i >= 0) joins.splice(i, 1); }
      } else { const c = achaColuna(m[1], todas); if (c) { where.push(`${ref(c)} IS NULL`); entendi.push(`Filtro: ${ref(c)} vazio (IS NULL).`); } }
    }
    if (/ ativos? | ativas? /.test(t)) { const c = todas.flatMap(tb => tb.colunas.filter(c => /^(ativo|ativa|status|situacao)$/i.test(c.nome)).map(c => ({ tb, c })))[0]; if (c) { where.push(/ativ/i.test(c.c.nome) ? `${ref(c)} = 1` : `${ref(c)} = 'ativo'`); palpites.push(`"ativos" virou ${where[where.length - 1]}: confira o valor que o seu banco usa.`); } }
    // soma/média de outra tabela sem "por": agrupa pela principal
    if ((agreg === 'SUM' || agreg === 'AVG') && !grupo && alvo && alvo.tb !== principal) {
      const nomeCol = principal.colunas.find(c => /^(nome|descricao|titulo)$/i.test(c.nome)) || principal.colunas.find(c => c.pk);
      if (nomeCol) { grupo = `${apelido(principal)}.${nomeCol.nome}`; entendi.push(`Uma linha por ${principal.nome} (${grupo}).`); }
    }
    if (agreg === 'CONTAGEM_FILTRO') {
      const cols0 = principal.colunas.filter(c => c.pk || /^(nome|descricao|titulo)$/i.test(c.nome)).map(c => `${apelido(principal)}.${c.nome}`);
      grupo = cols0.join(', ') || `${apelido(principal)}.*`;
      agreg = 'COUNT';
    }
    // monta o SELECT
    let cols = [];
    if (agreg === 'COUNT') cols = (grupo ? [grupo] : []).concat([`COUNT(*) AS quantidade`]);
    else if (agreg && alvo) cols = (grupo ? [grupo] : []).concat([`${agreg}(${ref(alvo)}) AS ${agreg === 'SUM' ? 'total' : 'media'}_${alvo.c.nome}`]);
    else {
      const pedidas = [];
      for (const tb of todas) for (const c of tb.colunas) { const f = ' ' + semAcento(texto) + ' '; const n = semAcento(c.nome); if (n.length > 2 && (f.includes(' ' + n + ' ') || f.includes(' ' + n.replace(/_/g, ' ') + ' ')) && !c.pk) pedidas.push(`${apelido(tb)}.${c.nome}`); }
      if (alvo && !pedidas.includes(ref(alvo))) pedidas.push(ref(alvo));
      if (!pedidas.length) {
        const nome = principal.colunas.find(c => /^(nome|descricao|titulo)$/i.test(c.nome));
        pedidas.push(...[principal.colunas.find(c => c.pk), nome].filter(Boolean).map(c => `${apelido(principal)}.${c.nome}`));
        if (!pedidas.length) pedidas.push(`${apelido(principal)}.*`);
        palpites.push('Você não disse quais colunas: coloquei a chave e o nome. Acrescente as que precisar.');
      }
      cols = pedidas;
    }
    let ordem = null;
    if (/mais caro|maior|melhor|mais vendid|top/.test(t)) ordem = (agreg ? cols[cols.length - 1].split(' AS ')[1] : (alvo ? ref(alvo) : null)) + ' DESC';
    else if (/mais barato|menor|pior/.test(t)) ordem = (agreg ? cols[cols.length - 1].split(' AS ')[1] : (alvo ? ref(alvo) : null)) + ' ASC';
    else if (agreg && grupo) ordem = cols[cols.length - 1].split(' AS ')[1] + ' DESC';
    if (ordem && ordem.startsWith('null')) ordem = null;
    const top = limite && dialeto !== 'mysql' ? `TOP ${limite} ` : '';
    let sql = `SELECT ${top}${cols.join(', ')}\nFROM ${principal.nome} ${apelido(principal)}`;
    if (joins.length) sql += '\n' + joins.join('\n');
    if (where.length) sql += '\nWHERE ' + where.join('\n  AND ');
    if (grupo && agreg) sql += `\nGROUP BY ${grupo}`;
    if (where._having) sql += `\nHAVING ${where._having}`;
    if (ordem) sql += `\nORDER BY ${ordem}`;
    if (limite && dialeto === 'mysql') sql += `\nLIMIT ${limite}`;
    if (limite) entendi.push(`Só os ${limite} primeiros${ordem ? ' (pela ordem ' + ordem + ')' : ''}.`);
    if (agreg) entendi.push(`Conta: ${agreg === 'COUNT' ? 'contar linhas' : agreg === 'SUM' ? 'somar ' + (alvo ? ref(alvo) : '?') : 'média de ' + (alvo ? ref(alvo) : '?')}.`);
    return { sql: F.formatar(sql + ';'), entendi, palpites };
  }

  // Parece SQL ou pedido em português?
  function ehSQL(texto) {
    const t = texto.trim();
    if (/^(select|with|insert|update|delete|create|alter|drop|exec|execute|call|declare|set|begin|merge|truncate|use|if|--|\/\*)\b/i.test(t)) return true;
    const pal = (t.match(/\b(select|from|where|join|group by|order by|insert|update|values|having)\b/gi) || []).length;
    return pal >= 2;
  }

  G.SQLDescrever = { montar, ehSQL };
})(typeof window !== 'undefined' ? window : globalThis);
