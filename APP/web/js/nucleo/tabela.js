// SQL · Tabela em colunas (Claude, 02/12/2026). Guarda resultados grandes (500 mil linhas × 50 colunas) sem estourar a memória:
// cada coluna vira um dicionário de valores + um vetor de códigos (Int32Array). Lê em pedaços, devolvendo o progresso.
'use strict';
(function (G) {
  const espera = () => new Promise(r => setTimeout(r, 0));

  class Coluna {
    constructor(nome, cap) { this.nome = nome; this.dic = new Map(); this.valores = []; this.cod = new Int32Array(Math.max(16, cap)); }
    add(i, v) {
      let c = this.dic.get(v);
      if (c === undefined) { c = this.valores.length; this.valores.push(v); this.dic.set(v, c); }
      if (i >= this.cod.length) { const n = new Int32Array(this.cod.length * 2); n.set(this.cod); this.cod = n; }
      this.cod[i] = c;
    }
    valor(i) { return this.valores[this.cod[i]]; }
  }
  class Tabela {
    constructor(nomes, cap) { this.nomes = nomes; this.colunas = nomes.map(n => new Coluna(n, cap)); this.n = 0; this.avisos = []; }
    linha(i) { return this.colunas.map(c => c.valor(i)); }
    static deMatriz(nomes, linhas) { const t = new Tabela(nomes, linhas.length); for (const l of linhas) { for (let j = 0; j < nomes.length; j++) t.colunas[j].add(t.n, l[j] === undefined || l[j] === null ? '' : String(l[j])); t.n++; } return t; }
  }

  function detectarSeparador(amostra) {
    const linhas = amostra.split('\n').slice(0, 20).filter(l => l.trim());
    const cand = ['\t', ';', ',', '|'];
    let melhor = '\t', nota = -1;
    for (const s of cand) {
      const cont = linhas.map(l => partirCSV(l,s).length - 1);
      if (!cont.length || cont[0] === 0) continue;
      const igual = cont.filter(c => c === cont[0]).length / cont.length;
      const n = igual * 10 + Math.min(cont[0], 60) / 60;
      if (n > nota) { nota = n; melhor = s; }
    }
    return melhor;
  }
  function partirCSV(linha, sep) {
    if (linha.indexOf('"') < 0) return linha.split(sep);
    const out = []; let cur = '', aspas = false;
    for (let i = 0; i < linha.length; i++) {
      const c = linha[i];
      if (aspas) { if (c === '"') { if (linha[i + 1] === '"') { cur += '"'; i++; } else aspas = false; } else cur += c; }
      else if (c === '"' && cur === '') aspas = true;
      else if (c === sep) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur); return out;
  }
  const pareceNumero = v => /^-?\d+([.,]\d+)?$/.test(v.trim());
  const pareceData = v => /^\d{4}-\d{2}-\d{2}/.test(v) || /^\d{2}\/\d{2}\/\d{4}/.test(v);
  // A primeira linha é cabeçalho?
  function pareceCabecalho(l1, l2) {
    if (!l2) return true;
    let pontos = 0;
    for (let j = 0; j < l1.length; j++) {
      const a = (l1[j] || '').trim(), b = (l2[j] || '').trim();
      if (!a) continue;
      if (!pareceNumero(a) && (pareceNumero(b) || pareceData(b))) pontos += 2;
      if (pareceNumero(a) || pareceData(a)) pontos -= 2;
      if (/^[A-Za-z_À-ɏ][\w À-ɏ().-]*$/.test(a)) pontos += 0.5;
    }
    return pontos > 0;
  }

  async function lerTexto(texto, op) {
    op = op || {};
    const prog = op.progresso || (() => { });
    const t0 = Date.now();
    // conta as linhas para reservar memória
    let total = 0; for (let p = texto.indexOf('\n'); p >= 0; p = texto.indexOf('\n', p + 1)) total++;
    total++;
    const sep = op.separador || detectarSeparador(texto.slice(0, 20000));
    let pos = 0;
    const proxima = () => {
      if (pos >= texto.length) return null;
      let f = texto.indexOf('\n', pos); if (f < 0) f = texto.length;
      // Fast path for large TSV; a quoted field can contain physical newlines.
      if (texto.slice(pos,f).includes('"')) {
        let quoted=false,fieldStart=true; f=pos;
        for (;f<texto.length;f++){const c=texto[f];if(quoted){if(c==='"'){if(texto[f+1]==='"')f++;else quoted=false;}}else if(c==='"'&&fieldStart){quoted=true;fieldStart=false;}else if(c==='\n')break;else if(c===sep)fieldStart=true;else fieldStart=false;}
        if(quoted)throw new Error('Campo CSV entre aspas não foi fechado.');
      }
      let l = texto.slice(pos, f); pos = f + 1;
      if (l.endsWith('\r')) l = l.slice(0, -1);
      return l;
    };
    let primeira = proxima();
    while (primeira !== null && !primeira.trim()) primeira = proxima();
    if (primeira === null) throw new Error('Não há dados para ler.');
    const p1 = partirCSV(primeira, sep);
    const guardaPos = pos; const segunda = proxima(); pos = guardaPos;
    const p2 = segunda ? partirCSV(segunda, sep) : null;
    const temCab = op.cabecalho === undefined ? pareceCabecalho(p1, p2) : op.cabecalho;
    let nCols = Math.max(p1.length, p2 ? p2.length : 0); if(nCols>500)throw new Error('Limite de 500 colunas.');
    const nomes = temCab ? p1.map(s => s.trim()) : p1.map((_, j) => '');
    while (nomes.length < nCols) nomes.push('');
    const tab = new Tabela(nomes, total);
    tab.separador = sep; tab.temCabecalho = temCab;
    let tortas = 0;
    const add = (partes) => {
      if (partes.length !== nCols) tortas++;
      if(partes.length>500)throw new Error('Limite de 500 colunas.');
      while(partes.length>nCols){tab.nomes.push('');const c=new Coluna('',total);for(let i=0;i<tab.n;i++)c.add(i,'');tab.colunas.push(c);nCols++;}
      for (let j = 0; j < nCols; j++) tab.colunas[j].add(tab.n, partes[j] === undefined ? '' : partes[j]);
      tab.n++;
    };
    if (!temCab) add(p1);
    let k = 0, l;
    while ((l = proxima()) !== null) {
      if (!l && pos >= texto.length) break;
      add(partirCSV(l, sep));
      if (++k % 20000 === 0) { prog(pos / texto.length, tab.n); await espera(); }
    }
    // tira linhas vazias do fim
    if (!op.preservarVazias) while (tab.n > 0 && tab.colunas.every(c => c.valor(tab.n - 1) === '')) tab.n--;
    if (tortas) tab.avisos.push(`${tortas.toLocaleString('pt-BR')} linha(s) têm um número de colunas diferente do cabeçalho (${nCols}). Campos extras foram preservados e campos ausentes preenchidos; confira o separador.`);
    tab.ms = Date.now() - t0;
    prog(1, tab.n);
    return tab;
  }

  G.SQLTabela = { Tabela, Coluna, lerTexto, detectarSeparador, partirCSV, pareceNumero, pareceData };
})(typeof window !== 'undefined' ? window : globalThis);
