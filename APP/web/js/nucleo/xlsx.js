// SQL · Leitor de Excel .xlsx (Claude, 02/12/2026). Sem biblioteca de fora: abre o .zip, descompacta com o
// DecompressionStream do navegador e lê as abas (texto, número, data, fórmula com o último valor salvo).
'use strict';
(function (G) {
  const td = new TextDecoder('utf-8');

  async function inflar(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const r = new Blob([bytes]).stream().pipeThrough(ds);
    const reader=r.getReader(),chunks=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>64*1024*1024){await reader.cancel();throw new Error('XML do Excel acima de 64 MB.');}chunks.push(value);}}finally{reader.releaseLock();}const all=new Uint8Array(total);let pos=0;for(const chunk of chunks){all.set(chunk,pos);pos+=chunk.length;}return all;
  }
  async function lerZip(buf) {
    if(buf.byteLength>100*1024*1024)throw new Error('Arquivo Excel acima de 100 MB.');const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let fimCD = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { fimCD = i; break; }
    if (fimCD < 0) throw new Error('Este arquivo não é um .xlsx (não achei a estrutura de zip). Se for .xls antigo, salve como .xlsx no Excel.');
    const n = dv.getUint16(fimCD + 10, true); let p = dv.getUint32(fimCD + 16, true);
    if(n>10000)throw new Error('ZIP com entradas demais.');const arquivos = new Map();let totalExpandido=0;
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const metodo = dv.getUint16(p + 10, true), tamC = dv.getUint32(p + 20, true), tamU=dv.getUint32(p+24,true);totalExpandido+=tamU;if(tamU>64*1024*1024||totalExpandido>256*1024*1024)throw new Error('Excel compactado acima do limite de expansão.');if(metodo!==0&&metodo!==8)throw new Error('Compactação XLSX não suportada.');
      const lenNome = dv.getUint16(p + 28, true), lenExtra = dv.getUint16(p + 30, true), lenCom = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const nome = td.decode(u8.subarray(p + 46, p + 46 + lenNome));
      arquivos.set(nome, { metodo, tamC, tamU, local });
      p += 46 + lenNome + lenExtra + lenCom;
    }
    return {
      nomes: [...arquivos.keys()],
      async ler(nome) {
        const a = arquivos.get(nome); if (!a) return null;
        const ln = dv.getUint16(a.local + 26, true), le = dv.getUint16(a.local + 28, true);
        const ini = a.local + 30 + ln + le;
        const dados = u8.subarray(ini, ini + a.tamC);
        const bytes = a.metodo === 0 ? dados : await inflar(dados);
        if(bytes.length!==a.tamU)throw new Error('Tamanho descompactado divergente.');return td.decode(bytes);
      },
    };
  }
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const desc = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] || m));
  const colNum = ref => { let n = 0; for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };
  const DATAS_FIXAS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);
  function serialParaData(v, comHora) {
    const ms = Math.round((v - 25569) * 86400000);
    const d = new Date(ms); if (isNaN(d)) return String(v);
    const iso = d.toISOString();
    return comHora && (v % 1) ? iso.slice(0, 19).replace('T', ' ') : iso.slice(0, 10);
  }

  async function ler(buf, op) {
    op = op || {};
    const prog = op.progresso || (() => { });
    const zip = await lerZip(buf);
    const wb = await zip.ler('xl/workbook.xml');
    if (!wb) throw new Error('Não achei as abas dentro do arquivo (xl/workbook.xml).');
    const rels = (await zip.ler('xl/_rels/workbook.xml.rels')) || '';
    const relMap = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map(m => [(m[0].match(/Id="([^"]+)"/) || [])[1], (m[0].match(/Target="([^"]+)"/) || [])[1]]));
    const abas = [...wb.matchAll(/<sheet\b[^>]*>/g)].map(m => ({ nome: desc((m[0].match(/name="([^"]*)"/) || [])[1] || 'Aba'), rid: (m[0].match(/r:id="([^"]+)"/) || [])[1], oculta: /state="hidden"/.test(m[0]) }));
    // textos compartilhados
    const ss = (await zip.ler('xl/sharedStrings.xml')) || '';
    const textos = [...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => desc([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
    // estilos de data
    const st = (await zip.ler('xl/styles.xml')) || '';
    const fmtData = new Set(DATAS_FIXAS);
    for (const m of st.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) { const f = desc(m[2]).replace(/"[^"]*"|\[[^\]]*\]/g, ''); if (/[dy]/i.test(f) || /m{1,2}[^a-z]*[dy]/i.test(f)) fmtData.add(+m[1]); }
    const xfs = (st.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/) || [])[1] || '';
    const estiloData = [...xfs.matchAll(/<xf\b[^>]*>/g)].map(m => fmtData.has(+((m[0].match(/numFmtId="(\d+)"/) || [])[1] || 0)));
    const saida = [];
    for (let a = 0; a < abas.length; a++) {
      const ab = abas[a];
      let alvo = relMap.get(ab.rid) || `worksheets/sheet${a + 1}.xml`;
      alvo = alvo.replace(/^\/?xl\//, '').replace(/^\//, '');
      const xml = await zip.ler('xl/' + alvo);
      if (!xml) { saida.push({ nome: ab.nome, linhas: [], aviso: 'Aba sem dados legíveis (pode ser gráfico).' }); continue; }
      const linhas = []; let maxCol = 0; let formulas = 0;
      const reLinha = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g; let m;
      while ((m = reLinha.exec(xml))) {
        const attrs = m[1] || m[3] || ''; const corpo = m[2] || '';
        const r = +((attrs.match(/\br="(\d+)"/) || [])[1] || (linhas.length + 1)) - 1;
        if(r<0||r>=500000)throw new Error('Aba acima de 500 mil linhas.');const linha = [];
        const reCel = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let c, pos = 0;
        while ((c = reCel.exec(corpo))) {
          const at = c[1], dentro = c[2] || '';
          const ref = (at.match(/\br="([A-Z]+)\d+"/) || [])[1];
          const col = ref ? colNum(ref) : pos; if(col<0||col>=500)throw new Error('Aba acima de 500 colunas.');pos = col + 1;
          const t = (at.match(/\bt="(\w+)"/) || [])[1] || 'n';
          const s = +((at.match(/\bs="(\d+)"/) || [])[1] || 0);
          if (/<f\b/.test(dentro)) formulas++;
          let v = (dentro.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
          let val;
          if (t === 's') val = v === undefined ? '' : (textos[+v] ?? '');
          else if (t === 'inlineStr') val = desc([...dentro.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
          else if (t === 'b') val = v === '1' ? 'VERDADEIRO' : 'FALSO';
          else if (t === 'e') val = v ? '#ERRO ' + desc(v) : '#ERRO';
          else if (t === 'str') val = v === undefined ? '' : desc(v);
          else if (v === undefined) val = '';
          else if (estiloData[s]) val = serialParaData(+v, true);
          else { val = v; } 
          linha[col] = val; if (col + 1 > maxCol) maxCol = col + 1;
        }
        linhas[r] = linha;
      }
      // completa buracos
      if(linhas.length*maxCol>25000000)throw new Error('Aba acima de 25 milhões de células.');
      for (let i = 0; i < linhas.length; i++) { if (!linhas[i]) linhas[i] = []; for (let j = 0; j < maxCol; j++) if (linhas[i][j] === undefined) linhas[i][j] = ''; }
      saida.push({ nome: ab.nome, oculta: ab.oculta, linhas, formulas });
      prog((a + 1) / abas.length);
    }
    return saida;
  }

  // Aba crua → Tabela (acha a linha do cabeçalho: a primeira com 2+ textos)
  function abaParaTabela(aba) {
    const L = aba.linhas;
    let h = 0;
    while (h < L.length && L[h].filter(v => String(v).trim() !== '').length < Math.min(2, Math.max(1, L[h].length))) h++;
    if (h >= L.length) return null;
    const cab = L[h].map(v => String(v).trim());
    // corta colunas totalmente vazias no fim
    let ult = cab.length; while (ult > 0 && !cab[ult - 1] && L.slice(h + 1).every(l => !String(l[ult - 1] || '').trim())) ult--;
    const nomes = cab.slice(0, ult);
    const corpo = L.slice(h + 1).filter(l => l.slice(0, ult).some(v => String(v).trim() !== '')).map(l => l.slice(0, ult));
    const tab = G.SQLTabela.Tabela.deMatriz(nomes, corpo);
    tab.temCabecalho = true; tab.linhaCabecalho = h + 1; tab.nomeAba = aba.nome;
    return tab;
  }

  G.SQLXlsx = { ler, abaParaTabela, lerZip, serialParaData };
})(typeof window !== 'undefined' ? window : globalThis);
