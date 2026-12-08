// SQL · Formatador (Claude, 02/12/2026). Arruma o SQL em linhas e recuos, palavras-chave em maiúsculas, sem mudar o sentido.
'use strict';
(function (G) {
  const L = G.SQLLex;
  const FUNCOES = new Set(('COUNT SUM AVG MIN MAX ROUND FLOOR CEILING CEIL ABS UPPER LOWER TRIM LTRIM RTRIM LEN LENGTH CHAR_LENGTH SUBSTRING SUBSTR LEFT RIGHT ' +
    'REPLACE CONCAT CONCAT_WS COALESCE ISNULL IFNULL NULLIF IIF CAST CONVERT GETDATE NOW CURDATE CURRENT_DATE SYSDATETIME DATEADD DATE_ADD DATEDIFF DATE_SUB ' +
    'YEAR MONTH DAY FORMAT DATE_FORMAT ROW_NUMBER RANK DENSE_RANK NTILE LAG LEAD FIRST_VALUE LAST_VALUE STRING_AGG GROUP_CONCAT EXTRACT POWER SQRT ' +
    'CHARINDEX LOCATE INSTR STUFF REVERSE EOMONTH LAST_DAY DATENAME DATEPART TRY_CAST TRY_CONVERT ROUND STR LPAD RPAD MOD').split(' '));
  const PRINCIPAIS = new Set(['SELECT', 'FROM', 'WHERE', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET', 'RETURNS', 'OUTPUT', 'OPTION', 'WINDOW']);
  const JUNTA = new Set(['INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'JOIN', 'NATURAL', 'STRAIGHT_JOIN', 'OUTER']);

  function formatar(sql, op) {
    op = Object.assign({ recuo: '    ', maiusculas: true }, op || {});
    const R = op.recuo;
    const toks = L.tokenizar(sql);
    const sig = toks.filter(t => t.tipo !== 'ws');
    const linhas = [];
    let atual = '', recAtual = 0;
    const pilha = [{ tipo: 'raiz', base: 0, clausula: null }];
    const topo = () => pilha[pilha.length - 1];
    let entre = false; // BETWEEN ... AND
    const casos = [];
    let ultimo = null; // último token emitido (significativo ou comentário)
    let ultimoReal = null; // último token não-comentário (para o contexto da linha)
    let blocos = 0;

    const novaLinha = (rec) => {
      if (atual.trim() !== '') linhas.push(R.repeat(recAtual) + atual.trim());
      atual = ''; recAtual = Math.max(0, rec);
      ultimo = null;
    };
    const linhaEmBranco = () => { novaLinha(recAtual); if (linhas.length && linhas[linhas.length - 1] !== '') linhas.push(''); };
    const texto = (t) => {
      if (t.tipo === 'chave' && op.maiusculas) return t.up;
      if (t.tipo === 'tipo' && op.maiusculas) return t.up;
      if (t.tipo === 'nome' && op.maiusculas && FUNCOES.has(t.up) && t._func) return t.up;
      return t.v;
    };
    const emitir = (t, s) => {
      s = s === undefined ? texto(t) : s;
      const ant = ultimo;
      let espaco = atual !== '';
      if (ant) {
        if (ant.v === '(' || ant.v === '.' || ant.v === '@' ) espaco = false;
        if (t && (t.v === ',' || t.v === ')' || t.v === '.' || t.v === ';')) espaco = false;
        if (t && t.v === '(' && (ant._func || (L.ehNome(ant) && !ant._apelido) || (ant.tipo === 'chave' && /^(COUNT|SUM|AVG|MIN|MAX|COALESCE|ISNULL|IFNULL|NULLIF|IIF|CAST|CONVERT|OVER|REPLACE|LEFT|RIGHT|IN|EXISTS|CHAR|VARCHAR|NVARCHAR|DECIMAL|NUMERIC)$/.test(ant.up) && ant.up !== 'IN' && ant.up !== 'EXISTS') || ant.tipo === 'tipo')) espaco = false;
        if (t && t.v === '(' && ant && L.ehNome(ant) && !ant._func && (ant._tabelaCmd)) espaco = true;
        if (t && t.tipo === 'op' && t.v === '::') espaco = false;
        if (ant.tipo === 'op' && ant.v === '::') espaco = false;
      }
      atual += (espaco ? ' ' : '') + s;
      ultimo = t || { v: s };
      if (t && t.tipo !== 'comentario') ultimoReal = t;
    };

    for (let k = 0; k < sig.length; k++) {
      const t = sig[k], prox = sig[k + 1], up = t.up;
      const tp = topo();
      const inline = tp.tipo === 'func';
      if (t.tipo === 'nome' && prox && prox.v === '(') t._func = true;
      if (L.ehNome(t) && prox && prox.v === '(' && sig[k - 1] && (/^(INTO|TABLE|EXISTS)$/.test(sig[k - 1].up) || (sig[k - 2] && /^(INTO|TABLE)$/.test(sig[k - 2].up) && sig[k - 1].v === '.'))) { t._func = false; t._tabelaCmd = true; }
      if (t.tipo === 'comentario') {
        const sozinho = !ultimoReal || (sig[k - 1] && sig[k - 1].linha < t.linha);
        if (sozinho && atual.trim() !== '') novaLinha(recAtual);
        emitir(t, t.v.replace(/\s+$/, ''));
        if (t.v.startsWith('--') || t.v.startsWith('#')) novaLinha(recAtual);
        continue;
      }
      if (up === 'GO' && (!sig[k - 1] || sig[k - 1].linha < t.linha)) { novaLinha(0); emitir(t, 'GO'); novaLinha(0); linhas.push(''); tp.clausula = null; continue; }
      if (t.v === ';') { emitir(t); novaLinha(blocos); if (linhas[linhas.length - 1] !== '' && !(prox && prox.up === 'END')) linhas.push(''); tp.clausula = null; tp.selectCurto = false; continue; }
      if (inline) {
        if (t.v === '(') { pilha.push({ tipo: (prox && (prox.up === 'SELECT' || prox.up === 'WITH')) ? 'sub' : 'func', base: tp.base, clausula: null }); if (topo().tipo === 'sub') { emitir(t); topo().base = recAtual + 1; novaLinha(topo().base); } else emitir(t); continue; }
        if (t.v === ')') { pilha.pop(); emitir(t); continue; }
        if (up === 'BETWEEN') entre = true;
        if (up === 'AND' && entre) entre = false;
        emitir(t); continue;
      }
      // ------ parênteses ------
      if (t.v === '(') {
        const ehSub = prox && (prox.up === 'SELECT' || prox.up === 'WITH');
        const antU = ultimoReal ? ultimoReal.up : '';
        const ehListaCreate = !ehSub && tp.clausula === 'create_table' && !tp.abriuLista;
        if (ehSub) {
          emitir(t);
          pilha.push({ tipo: 'sub', base: recAtual + 1, clausula: null });
          novaLinha(recAtual + 1);
        } else if (ehListaCreate) {
          tp.abriuLista = true;
          emitir(t);
          pilha.push({ tipo: 'lista', base: recAtual + 1, clausula: 'lista' });
          novaLinha(recAtual + 1);
        } else {
          emitir(t);
          pilha.push({ tipo: 'func', base: tp.base, clausula: null, antes: antU });
        }
        continue;
      }
      if (t.v === ')') {
        if (tp.tipo === 'sub' || tp.tipo === 'lista') {
          pilha.pop();
          novaLinha(tp.base - 1);
          emitir(t);
          continue;
        }
        if (pilha.length > 1) pilha.pop();
        emitir(t); continue;
      }
      // ------ blocos BEGIN/END ------
      if (up === 'BEGIN' && !(prox && /^(TRAN|TRANSACTION|TRY|CATCH)$/.test(prox.up))) {
        novaLinha(tp.base); emitir(t); blocos++; tp.base++; novaLinha(tp.base); tp.clausula = null; continue;
      }
      if (up === 'END' && casos.length === 0 && blocos > 0) {
        blocos--; tp.base = Math.max(0, tp.base - 1); novaLinha(tp.base); emitir(t); tp.clausula = null;
        if (!(prox && (prox.v === ';' || /^(TRY|CATCH|IF|WHILE)$/.test(prox.up)))) novaLinha(tp.base);
        continue;
      }
      // ------ CASE ------
      if (up === 'CASE') { emitir(t); casos.push({ rec: recAtual + 1, base: tp.base }); continue; }
      if (casos.length && (up === 'WHEN' || up === 'ELSE')) { const c = casos[casos.length - 1]; novaLinha(c.rec); emitir(t); continue; }
      if (casos.length && up === 'END') { const c = casos.pop(); novaLinha(c.rec - 1); emitir(t); continue; }
      // ------ cláusulas ------
      if (up === 'CREATE' || up === 'ALTER') {
        novaLinha(tp.base); emitir(t);
        const mais = sig.slice(k + 1, k + 4).map(x => x.up);
        if (mais.includes('TABLE')) tp.clausula = 'create_table', tp.abriuLista = false;
        else tp.clausula = 'create';
        continue;
      }
      if (up === 'WITH' && (k === 0 || (sig[k - 1] && (sig[k - 1].v === ';' || sig[k - 1].v === '(' || sig[k - 1].up === 'AS' || sig[k - 1].up === 'GO'))) && prox && prox.tipo !== 'pont') { novaLinha(tp.base); emitir(t); tp.clausula = 'with'; continue; }
      if (PRINCIPAIS.has(up) && !(up === 'SET' && tp.clausula !== 'update' && tp.clausula !== 'update_join') && !(up === 'VALUES' && ultimoReal && ultimoReal.up === 'DEFAULT')) {
        if (up === 'SET' && /^(DECLARE)$/.test(tp.clausula)) { emitir(t); continue; }
        novaLinha(tp.base); emitir(t);
        if (up === 'SELECT') tp.selectCurto = false;
        tp.clausula = up === 'SELECT' ? 'select' : up === 'SET' ? 'set' : up.toLowerCase();
        if (up === 'SELECT') {
          // DISTINCT / TOP n ficam na mesma linha
          let j = k + 1;
          while (sig[j] && (sig[j].up === 'DISTINCT' || sig[j].up === 'ALL')) { emitir(sig[j]); j++; }
          if (sig[j] && sig[j].up === 'TOP') {
            emitir(sig[j]); j++;
            if (sig[j] && sig[j].v === '(') { const f = G.SQLEstrutura ? G.SQLEstrutura.fechaParen(sig, j, sig.length) : j; for (let q = j; q <= f; q++) emitir(sig[q]); j = f + 1; }
            else if (sig[j]) { emitir(sig[j]); j++; }
            while (sig[j] && /^(PERCENT|WITH|TIES)$/.test(sig[j].up)) { emitir(sig[j]); j++; }
          }
          k = j - 1;
          const nItens = contarItens(sig, k + 1);
          if (nItens > 1) novaLinha(tp.base + 1);
          else tp.selectCurto = true;
        } else if (up === 'SET' || up === 'VALUES') {
          // um por linha quando houver vários
        }
        continue;
      }
      if (up === 'UPDATE') { novaLinha(tp.base); emitir(t); tp.clausula = 'update'; continue; }
      if ((up === 'INSERT' || up === 'DELETE' || up === 'MERGE' || up === 'DECLARE' || up === 'EXEC' || up === 'EXECUTE' || up === 'CALL' || up === 'PRINT' || up === 'RETURN' || up === 'TRUNCATE' || up === 'DROP') && !(up === 'DELETE' && ultimoReal && ultimoReal.up === 'ON')) {
        novaLinha(tp.base); emitir(t); tp.clausula = up.toLowerCase(); continue;
      }
      if (up === 'IF' && !(prox && /^(EXISTS|NOT)$/.test(prox.up) && ultimoReal && /^(DROP|TABLE|VIEW|PROCEDURE)$/.test(ultimoReal.up))) {
        if (!(ultimoReal && /^(DROP|TABLE|VIEW|PROCEDURE|PROC|FUNCTION|EXISTS)$/.test(ultimoReal.up))) { novaLinha(tp.base); emitir(t); tp.clausula = 'if'; continue; }
      }
      if ((up === 'GROUP' || up === 'ORDER') && prox && prox.up === 'BY') {
        novaLinha(tp.base); emitir(t); emitir(prox); k++; tp.clausula = up === 'GROUP' ? 'groupBy' : 'orderBy'; continue;
      }
      if (/^(UNION|EXCEPT|INTERSECT|MINUS)$/.test(up)) {
        novaLinha(tp.base); linhas.push(''); emitir(t);
        if (prox && prox.up === 'ALL') { emitir(prox); k++; }
        novaLinha(tp.base); if (linhas[linhas.length - 1] !== '') linhas.push(''); tp.clausula = null; continue;
      }
      if (JUNTA.has(up) && tp.clausula !== 'create_table' && !(ultimoReal && JUNTA.has(ultimoReal.up)) && !(up === 'LEFT' || up === 'RIGHT') || ((up === 'LEFT' || up === 'RIGHT') && prox && (prox.up === 'JOIN' || prox.up === 'OUTER'))) {
        if (!(prox && prox.v === '(' && (up === 'LEFT' || up === 'RIGHT'))) {
          if (!(ultimoReal && JUNTA.has(ultimoReal.up))) novaLinha(tp.base);
          emitir(t);
          if (tp.clausula === 'update') tp.clausula = 'update_join'; else tp.clausula = 'from';
          continue;
        }
      }
      if ((up === 'CROSS' || up === 'OUTER') && prox && prox.up === 'APPLY') { novaLinha(tp.base); emitir(t); emitir(prox); k++; continue; }
      if (up === 'ON' && (tp.clausula === 'from' || tp.clausula === 'update_join')) { emitir(t); tp.clausula = tp.clausula === 'update_join' ? 'update_join' : 'on'; tp.emOn = true; continue; }
      if (up === 'BETWEEN') { entre = true; emitir(t); continue; }
      if ((up === 'AND' || up === 'OR')) {
        if (up === 'AND' && entre) { entre = false; emitir(t); continue; }
        if (tp.clausula === 'where' || tp.clausula === 'having' || tp.clausula === 'on' || tp.emOn) { novaLinha(tp.base + 1); emitir(t); continue; }
        emitir(t); continue;
      }
      if (t.v === ',') {
        emitir(t);
        if (tp.tipo === 'lista') novaLinha(tp.base);
        else if ((tp.clausula === 'select' && !tp.selectCurto) || tp.clausula === 'set') novaLinha(tp.base + 1);
        else if (tp.clausula === 'values' && sig[k + 1] && sig[k + 1].v === '(') novaLinha(tp.base + 1);
        else if (tp.clausula === 'with') novaLinha(tp.base);
        continue;
      }
      if (up === 'AS' && (tp.clausula === 'create') && prox && /^(SELECT|BEGIN|WITH)$/.test(prox.up)) { emitir(t); continue; }
      if (tp.emOn && (up === 'WHERE')) tp.emOn = false;
      if (tp.clausula !== 'on' && tp.clausula !== 'update_join') tp.emOn = false;
      emitir(t);
    }
    novaLinha(0);
    while (linhas.length && linhas[linhas.length - 1] === '') linhas.pop();
    // Junta linhas em branco seguidas
    const saida = [];
    for (const l of linhas) { if (l === '' && saida[saida.length - 1] === '') continue; saida.push(l); }
    return saida.join('\n');
  }

  function contarItens(sig, k) {
    let p = 0, n = 1, caso = 0;
    for (let j = k; j < sig.length; j++) {
      const t = sig[j];
      if (t.tipo === 'comentario') continue;
      if (t.v === '(') p++; else if (t.v === ')') { if (p === 0) break; p--; }
      else if (t.up === 'CASE') caso++; else if (t.up === 'END' && caso) caso--;
      else if (p === 0 && caso === 0 && (t.v === ',')) n++;
      else if (p === 0 && caso === 0 && (/^(FROM|WHERE|GROUP|ORDER|HAVING|UNION|LIMIT|INTO)$/.test(t.up) || t.v === ';')) break;
    }
    return n;
  }

  G.SQLFormatador = { formatar, FUNCOES };
})(typeof window !== 'undefined' ? window : globalThis);
