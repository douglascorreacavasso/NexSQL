// SQL · Lexer (Claude, 02/12/2026). Quebra o texto em pedaços (tokens) entendendo SQL Server e MySQL.
// Infraestrutura escrita pelo Claude; não é aprendizado do Nerael.
'use strict';
(function (G) {
  const PALAVRAS = new Set((
    'SELECT FROM WHERE GROUP BY HAVING ORDER ASC DESC LIMIT OFFSET TOP PERCENT WITH TIES DISTINCT ALL AS ON USING ' +
    'JOIN INNER LEFT RIGHT FULL OUTER CROSS APPLY NATURAL STRAIGHT_JOIN UNION EXCEPT INTERSECT MINUS ' +
    'AND OR NOT IN IS NULL LIKE BETWEEN EXISTS ANY SOME CASE WHEN THEN ELSE END ' +
    'INSERT INTO VALUES UPDATE SET DELETE MERGE MATCHED OUTPUT ' +
    'CREATE ALTER DROP TABLE VIEW PROCEDURE PROC FUNCTION TRIGGER INDEX UNIQUE PRIMARY KEY FOREIGN REFERENCES CONSTRAINT DEFAULT CHECK ' +
    'IDENTITY AUTO_INCREMENT RETURNS RETURN BEGIN DECLARE IF WHILE EXEC EXECUTE CALL GO DELIMITER ' +
    'OVER PARTITION ROWS RANGE UNBOUNDED PRECEDING FOLLOWING CURRENT ROW FETCH NEXT ONLY ' +
    'CAST CONVERT TRUNCATE GRANT REVOKE COMMIT ROLLBACK TRANSACTION TRAN INOUT OUT OUTPUT REPLACE ' +
    'NOLOCK CASCADE RESTRICT ENGINE CHARSET COLLATE TEMPORARY RECURSIVE ESCAPE REGEXP RLIKE DIV MOD XOR INTERVAL ' +
    'ISNULL IFNULL COALESCE NULLIF IIF'
  ).split(/\s+/));
  // Palavras que podem aparecer como nome de função (seguidas de parêntese) sem deixar de ser palavra-chave.
  const TIPOS = new Set(('INT INTEGER BIGINT SMALLINT TINYINT DECIMAL NUMERIC FLOAT REAL DOUBLE MONEY BIT BOOLEAN BOOL ' +
    'CHAR VARCHAR NCHAR NVARCHAR TEXT NTEXT MEDIUMTEXT LONGTEXT DATE DATETIME DATETIME2 SMALLDATETIME TIME TIMESTAMP YEAR ' +
    'BINARY VARBINARY BLOB JSON UNIQUEIDENTIFIER ENUM UNSIGNED').split(' '));

  function tokenizar(sql) {
    const t = [];
    let i = 0, linha = 1;
    const n = sql.length;
    const add = (tipo, v, ini, extra) => { const tk = { tipo, v, ini, fim: i, linha: linhaIni }; if (extra) Object.assign(tk, extra); t.push(tk); };
    let linhaIni = 1;
    while (i < n) {
      const c = sql[i], c2 = sql[i + 1];
      const ini = i; linhaIni = linha;
      if (c === '\n') { linha++; i++; add('ws', '\n', ini); continue; }
      if (/\s/.test(c)) { while (i < n && sql[i] !== '\n' && /\s/.test(sql[i])) i++; add('ws', sql.slice(ini, i), ini); continue; }
      if ((c === '-' && c2 === '-') || (c === '#' && !/[A-Za-z_#]/.test(c2 || ''))) {
        while (i < n && sql[i] !== '\n') i++; add('comentario', sql.slice(ini, i), ini); continue;
      }
      if (c === '/' && c2 === '*') {
        const f = sql.indexOf('*/', i + 2);
        const fecha = f >= 0;
        i = fecha ? f + 2 : n;
        const txt = sql.slice(ini, i); linha += (txt.match(/\n/g) || []).length;
        add('comentario', txt, ini, fecha ? null : { aberto: true }); continue;
      }
      // Literais ODBC: a unidade léxica inteira não é uma referência de coluna.
      if (c === '{') {
        const m = /^\{[ \t]*(d|t|ts)[ \t]+('(?:[^']|'')*')[ \t]*\}/i.exec(sql.slice(i));
        if (m) { i += m[0].length; linha += (m[0].match(/\n/g) || []).length; add('odbc', m[0], ini, { marcador: m[1], literal: m[2] }); continue; }
      }
      if (c === "'" || ((c === 'N' || c === 'n') && c2 === "'")) {
        if (c !== "'") i++;
        i++; let fechou = false;
        while (i < n) {
          if (sql[i] === '\\' && sql[i + 1]) { i += 2; continue; }
          if (sql[i] === "'") { if (sql[i + 1] === "'") { i += 2; continue; } i++; fechou = true; break; }
          if (sql[i] === '\n') linha++;
          i++;
        }
        add('texto', sql.slice(ini, i), ini, fechou ? null : { aberto: true }); continue;
      }
      if (c === '"' || c === '`' || c === '[') {
        const fim = c === '[' ? ']' : c;
        i++; let fechou = false;
        while (i < n) { if (sql[i] === fim) { if (sql[i + 1] === fim) { i += 2; continue; } i++; fechou = true; break; } if (sql[i] === '\n') linha++; i++; }
        const raw = sql.slice(ini, i);
        add(c === '"' ? 'aspas' : 'nomeq', raw, ini, { nome: raw.slice(1, fechou ? -1 : undefined), delim: c, aberto: !fechou });
        continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(c2 || ''))) {
        while (i < n && /[0-9.]/.test(sql[i])) i++;
        if (/[eE]/.test(sql[i] || '') && /[0-9+-]/.test(sql[i + 1] || '')) { i += 2; while (i < n && /[0-9]/.test(sql[i])) i++; }
        if (/[A-Za-z_]/.test(sql[i] || '')) { while (i < n && /[A-Za-z0-9_]/.test(sql[i])) i++; add('nome', sql.slice(ini, i), ini); continue; }
        add('numero', sql.slice(ini, i), ini); continue;
      }
      if (c === '@' || (c === '#' && /[A-Za-z_#]/.test(c2 || ''))) {
        i++; if (sql[i] === '@' || sql[i] === '#') i++;
        while (i < n && /[A-Za-z0-9_$]/.test(sql[i])) i++;
        add(c === '@' ? 'variavel' : 'nome', sql.slice(ini, i), ini); continue;
      }
      if (/[A-Za-z_À-ɏ]/.test(c)) {
        while (i < n && /[A-Za-z0-9_$À-ɏ]/.test(sql[i])) i++;
        const v = sql.slice(ini, i), up = v.toUpperCase();
        add(PALAVRAS.has(up) ? 'chave' : (TIPOS.has(up) ? 'tipo' : 'nome'), v, ini, { up });
        continue;
      }
      const tres = sql.substr(i, 3), dois = sql.substr(i, 2);
      if (['<=>', '->>'].includes(tres)) { i += 3; add('op', tres, ini); continue; }
      if (['<=', '>=', '<>', '!=', '||', '&&', '::', ':=', '->', '+=', '-=', '*=', '/='].includes(dois)) { i += 2; add('op', dois, ini); continue; }
      i++;
      if ('(),;.'.includes(c)) { add('pont', c, ini); continue; }
      add('op', c, ini);
    }
    t.forEach((tk, k) => { tk.k = k; if (!tk.up) tk.up = tk.v.toUpperCase(); });
    return t;
  }

  // Só os pedaços com significado (sem espaço e sem comentário), com o índice original guardado.
  function significativos(t) { return t.filter(x => x.tipo !== 'ws' && x.tipo !== 'comentario'); }

  // Nome "limpo" de um token de nome ([x], `x`, "x" ou x).
  function nomeDe(tk) { if (!tk) return ''; if (tk.tipo === 'nomeq' || tk.tipo === 'aspas') return tk.nome; return tk.v; }
  function ehNome(tk) { return !!tk && (tk.tipo === 'nome' || tk.tipo === 'nomeq' || tk.tipo === 'tipo' || (tk.tipo === 'aspas')); }

  G.SQLLex = { tokenizar, significativos, nomeDe, ehNome, PALAVRAS, TIPOS };
})(typeof window !== 'undefined' ? window : globalThis);
