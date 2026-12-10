// Tela INVESTIGAR (Claude, 02/12/2026): cola um resultado enorme (até 500 mil linhas × 50 colunas), confere os nomes das colunas,
// acha duplicados e diz qual parte do SELECT os causou; e ajusta um SELECT para ligar a uma tabela nova.
'use strict';
(function () {
  const { el } = App;
  let texto = '', nomeArq = '', tab = null, raiz;

  function zona() {
    const z = el('div', { class: 'zona-colar', id: 'invZona', tabindex: '0', title: 'Clique aqui e cole (Ctrl+V), ou arraste um arquivo' },
      el('div', { style: 'font-size:1.6em' }, '📋'), el('div', {}, el('b', {}, 'Clique aqui e cole o resultado (Ctrl+V)')),
      el('div', { class: 'nota' }, 'Copie do SSMS, Workbench, DBeaver ou Excel. Ou arraste/abra um arquivo .csv, .txt, .tsv ou .xlsx.'));
    z.addEventListener('paste', ev => { ev.preventDefault(); const t = ev.clipboardData.getData('text/plain'); receber(t, 'colado'); });
    z.addEventListener('dragover', ev => { ev.preventDefault(); z.classList.add('arrasto'); });
    z.addEventListener('dragleave', () => z.classList.remove('arrasto'));
    z.addEventListener('drop', ev => { ev.preventDefault(); z.classList.remove('arrasto'); const f = ev.dataTransfer.files[0]; if (f) arquivo(f); });
    return z;
  }
  function receber(t, nome) {
    texto = t || ''; nomeArq = nome; tab = null;
    const z = raiz.querySelector('#invZona');
    const linhas = (texto.match(/\n/g) || []).length + (texto ? 1 : 0);
    z.classList.toggle('cheia', !!texto);
    z.querySelector('b').textContent = texto ? `Recebido (${nome}): ${(texto.length / 1e6).toFixed(1)} MB, cerca de ${linhas.toLocaleString('pt-BR')} linhas. Cole de novo para trocar.` : 'Clique aqui e cole o resultado (Ctrl+V)';
  }
  async function arquivo(f) {
    if (/\.xlsx$/i.test(f.name)) {
      App.aviso('Lendo a planilha…');
      try {
        const abas = await SQLXlsx.ler(await f.arrayBuffer());
        const t = abas.map(a => SQLXlsx.abaParaTabela(a)).filter(Boolean)[0];
        if (!t) throw new Error('A planilha está vazia.');
        texto = ''; tab = t; nomeArq = f.name + ' (aba ' + t.nomeAba + ')';
        receber('[planilha]', nomeArq); texto = ''; tab = t;
      } catch (e) { App.aviso('Não consegui abrir: ' + e.message, 5000); }
      return;
    }
    receber(await f.text(), f.name);
  }

  async function investigar() {
    const res = raiz.querySelector('#invResultado'); res.innerHTML = '';
    const prog = raiz.querySelector('#invProg div'), progTxt = raiz.querySelector('#invProgTxt');
    const prep = SQLFormatador.prepararSelect(raiz.querySelector('#invSQL').value);
    const sql = prep.sql;
    if (prep.completado) App.aviso('SELECT inicial inferido para análise; confira a consulta.');
    const cab = raiz.querySelector('#invCab').value;
    if (!texto && !tab) { App.aviso('Cole o resultado primeiro.'); return; }
    const t0 = performance.now();
    try {
      if (texto) tab = await SQLTabela.lerTexto(texto, { cabecalho: cab === 'auto' ? undefined : cab === 'sim', progresso: (p, n) => { prog.style.width = Math.round(p * 70) + '%'; progTxt.textContent = `Lendo… ${n.toLocaleString('pt-BR')} linhas`; } });
    } catch (e) { res.append(el('div', { class: 'cartao' }, 'Não consegui ler: ' + e.message)); return; }
    progTxt.textContent = 'Procurando repetidos…';
    const nomes = SQLInvestigar.conferirNomes(tab, sql);
    const exatos = await SQLInvestigar.duplicadosExatos(tab, p => { prog.style.width = (70 + p * 15) + '%'; });
    const chaveSel = raiz.querySelector('#invChave');
    let chave = chaveSel && chaveSel.dataset.tabela === String(tab.n) + tab.nomes.join('|') && chaveSel.value !== '' ? chaveSel.value.split(',').map(Number) : [SQLInvestigar.chaveCandidata(tab)];
    const porChave = await SQLInvestigar.duplicadosPorChave(tab, chave, p => { prog.style.width = (85 + p * 10) + '%'; });
    const causa = SQLInvestigar.causaNoSelect(sql, porChave.grupos ? porChave : exatos, tab, App.estado.esquema);
    prog.style.width = '100%'; progTxt.textContent = `Pronto em ${((performance.now() - t0) / 1000).toFixed(1)} s.`;
    const nomeCol = j => tab.nomes[j] || `(coluna ${j + 1})`;

    // resumo
    res.append(el('div', { class: 'cartao', id: 'invResumo' }, el('h2', { style: 'margin-top:0' }, '📊 Resumo'),
      el('div', { class: 'contagens' },
        el('span', { class: 'contagem' }, `${tab.n.toLocaleString('pt-BR')} linhas`), el('span', { class: 'contagem' }, `${tab.nomes.length} colunas`),
        el('span', { class: 'contagem' }, exatos.linhasExtras ? el('span', { class: 'selo atencao' }, `${exatos.linhasExtras.toLocaleString('pt-BR')} linhas 100% repetidas`) : el('span', { class: 'selo ok' }, 'nenhuma linha 100% repetida')),
        el('span', { class: 'contagem' }, porChave.linhasExtras ? el('span', { class: 'selo atencao' }, `${porChave.linhasExtras.toLocaleString('pt-BR')} repetições de ${chave.map(nomeCol).join(' + ')}`) : el('span', { class: 'selo ok' }, `${chave.map(nomeCol).join(' + ')} não se repete`))),
      tab.avisos.map(a => el('div', { class: 'achado atencao' }, a))));

    // nomes das colunas
    const cartNomes = el('div', { class: 'cartao', id: 'invNomes' }, el('h2', { style: 'margin-top:0' }, '🏷️ Nomes das colunas'));
    if (!nomes.length) cartNomes.append(el('p', {}, '👍 Todas as colunas têm nome, sem repetição.'));
    for (const a of nomes) cartNomes.append(el('div', { class: 'achado ' + (a.nivel === 'melhoria' ? 'melhoria' : 'atencao') }, a.msg));
    cartNomes.append(el('p', { class: 'nota' }, 'É só um aviso: se você não precisa dos nomes, pode seguir assim.'));
    res.append(cartNomes);

    // duplicados por chave + causa
    const sel = el('select', { class: 'seletor', id: 'invChave', 'data-tabela': String(tab.n) + tab.nomes.join('|'), multiple: false });
    tab.nomes.forEach((n, j) => sel.append(el('option', { value: j, selected: chave.length === 1 && chave[0] === j }, `${j + 1}. ${n || '(sem nome)'}`)));
    sel.addEventListener('change', investigar);
    const cartDup = el('div', { class: 'cartao', id: 'invDuplicados' }, el('h2', { style: 'margin-top:0' }, '🔁 Duplicados'),
      el('div', { class: 'linha' }, 'Coluna que deveria ser única (a "chave"):', sel, el('span', { class: 'nota' }, 'escolhi sozinho pelo nome; troque se não for ela')));
    if (porChave.grupos) {
      cartDup.append(el('p', {}, `${porChave.grupos.toLocaleString('pt-BR')} valores de ${chave.map(nomeCol).join(' + ')} aparecem mais de uma vez (o pior aparece ${porChave.maiorGrupo} vezes). `,
        porChave.identicos ? `${porChave.identicos.toLocaleString('pt-BR')} desses grupos são cópias idênticas. ` : ''));
      if (porChave.colunasQueMudam.length) cartDup.append(el('div', {}, el('b', {}, 'O que muda de uma cópia para outra: '), porChave.colunasQueMudam.slice(0, 12).map(c => el('span', { class: 'chip' }, `${c.nome} (${c.pct}% dos grupos)`))));
      // exemplo
      const ex = porChave.exemplos[0];
      if (ex) cartDup.append(el('h3', {}, 'Exemplo de repetição'), App.tabelaHTML(tab.nomes, ex.slice(0, 15).map(i => tab.linha(i)), 15));
    } else cartDup.append(el('p', {}, '👍 Nenhuma repetição nessa coluna.'));
    if (exatos.grupos && !porChave.grupos) cartDup.append(el('p', {}, `Há ${exatos.grupos} grupo(s) de linhas 100% iguais.`), App.tabelaHTML(tab.nomes, exatos.exemplos[0].slice(0, 5).map(i => tab.linha(i)), 5));
    if (porChave.grupos || exatos.grupos) {
      cartDup.append(el('h3', {}, '🧭 Qual parte do SELECT causou'));
      if (!sql.trim()) cartDup.append(el('p', { class: 'nota' }, 'Cole o SELECT que gerou este resultado (campo 2) e clique de novo em Investigar: eu aponto o JOIN que multiplicou as linhas.'));
      for (const p of causa.pistas) cartDup.append(el('div', { class: 'achado atencao' }, p));
      for (const c of causa.correcoes) cartDup.append(el('h3', {}, '✔ ', c.titulo), App.blocoCodigo(c.sql));
    }
    res.append(cartDup);

    // perfil das colunas
    const perfis = tab.nomes.map((_, j) => SQLInvestigar.perfil(tab, j));
    res.append(el('div', { class: 'cartao', id: 'invPerfil' }, el('h2', { style: 'margin-top:0' }, '🔬 Cada coluna'),
      el('p', { class: 'nota' }, 'Vazio, "NULL" escrito e 0 aparecem separados: em cada cliente um deles pode ser o "sem valor". Não é erro, é para você saber.'),
      App.tabelaHTML(['coluna', 'tipo', 'diferentes', 'vazios', '"NULL" escrito', 'zeros', 'mais comuns'], perfis.map(p => [p.nome, p.tipo + (p.misturado ? ' (misturado!)' : ''), p.distintos.toLocaleString('pt-BR'), p.vazios.toLocaleString('pt-BR'), p.nulos.toLocaleString('pt-BR'), p.zeros.toLocaleString('pt-BR'), p.top.slice(0, 3).map(t => `${t.v === '' ? '(vazio)' : t.v} ×${t.n}`).join(' · ')]), 60)));
    res.append(el('div', { class: 'cartao' }, el('h2', { style: 'margin-top:0' }, '👀 Primeiras linhas'), App.tabelaHTML(tab.nomes, Array.from({ length: Math.min(100, tab.n) }, (_, i) => tab.linha(i)), 100)));
  }

  function ligarNova() {
    const sql = raiz.querySelector('#invSQL').value;
    const out = raiz.querySelector('#invLigarSaida'); out.innerHTML = '';
    const tabela = raiz.querySelector('#invNovaTabela').value.trim();
    if (!sql.trim()) { App.aviso('Cole o SELECT atual no campo 2.'); return; }
    if (!tabela) { App.aviso('Escreva o nome da tabela nova.'); return; }
    try {
      const r = SQLInvestigar.ligarTabelaNova(sql, {
        tabela, apelido: raiz.querySelector('#invNovaApelido').value, colunas: raiz.querySelector('#invNovaColunas').value.split(','),
        ligacao: raiz.querySelector('#invNovaLigacao').value, exemplo: raiz.querySelector('#invNovaExemplo').value,
        esquema: App.estado.esquema, tipo: raiz.querySelector('#invNovaTipo').value,
      });
      out.append(el('h3', {}, '✔ SELECT ajustado'), App.blocoCodigo(r.sql), el('ul', {}, r.notas.map(n => el('li', {}, n))));
      const ver = SQLRegras.verificar(r.sql, { dialeto: App.estado.dialeto, esquema: App.estado.esquema }).achados.filter(a => a.nivel === 'erro');
      for (const a of ver) out.append(el('div', { class: 'achado erro' }, a.msg, el('div', { class: 'porque' }, a.sugestao)));
      out.append(el('button', { class: 'bt', onclick: () => App.analisarNoInicio(r.sql) }, '✨ Abrir no Início (comentar e conferir)'));
    } catch (e) { out.append(el('div', { class: 'achado erro' }, e.message)); }
  }

  App.registrar({
    id: 'investigar', nome: 'Investigar', icone: '🕵️',
    montar(r) {
      raiz = r;
      const inpArq = el('input', { type: 'file', accept: '.csv,.txt,.tsv,.xlsx', style: 'display:none', onchange: ev => ev.target.files[0] && arquivo(ev.target.files[0]) });
      r.append(el('h1', {}, 'Investigar um resultado'),
        el('p', { class: 'sub' }, 'Cole um resultado grande (até 500 mil linhas × 50 colunas). Eu confiro os nomes das colunas, acho as linhas repetidas e, com o SELECT, aponto qual JOIN causou.'),
        el('div', { class: 'grade2' },
          el('div', { class: 'cartao' }, el('h3', { style: 'margin-top:0' }, '1. O resultado'), zona(),
            el('div', { class: 'linha', style: 'margin-top:8px' }, el('button', { class: 'bt', onclick: () => inpArq.click() }, '📂 Abrir arquivo'), inpArq,
              el('label', { class: 'nota' }, 'A 1ª linha tem os nomes? ', el('select', { class: 'seletor', id: 'invCab' }, el('option', { value: 'auto' }, 'descobrir'), el('option', { value: 'sim' }, 'sim'), el('option', { value: 'nao' }, 'não'))))),
          el('div', { class: 'cartao' }, el('h3', { style: 'margin-top:0' }, '2. O SELECT que gerou (opcional)'), el('textarea', { class: 'codigo', id: 'invSQL', spellcheck: 'false', placeholder: 'Cole aqui o SELECT. Com ele eu acho a parte que duplicou e confiro os nomes das colunas.' }))),
        el('div', { class: 'linha' }, el('button', { class: 'bt prim', id: 'btInvestigar', onclick: investigar }, '🕵️ Investigar'), el('button',{class:'bt',onclick:()=>App.abrir('investigacao_dinamica',{sql:raiz.querySelector('#invSQL').value,texto})},'🧭 Continuar em Casos e memória'), el('button',{class:'bt',onclick:()=>{receber('','limpo');raiz.querySelector('#invSQL').value='';raiz.querySelector('#invResultado').replaceChildren();inpArq.value='';}},'Limpar sessão'), el('div', { style: 'flex:1;min-width:200px' }, el('div', { class: 'barra-prog', id: 'invProg' }, el('div')), el('div', { class: 'nota', id: 'invProgTxt' }))),
        el('div', { id: 'invResultado' }),
        el('div', { class: 'cartao', id: 'invLigar' }, el('h2', { style: 'margin-top:0' }, '🔗 Ligar o SELECT a uma tabela nova'),
          el('p', { class: 'sub' }, 'Usa o SELECT do campo 2. Diga a tabela nova; a ligação eu tiro do esquema, de um exemplo que você colar, ou deduzo pelo nome.'),
          el('div', { class: 'linha' }, el('input', { class: 'campo', id: 'invNovaTabela', placeholder: 'tabela nova (ex.: cidades)' }), el('input', { class: 'campo', id: 'invNovaApelido', placeholder: 'apelido (opcional)', style: 'width:150px' }),
            el('input', { class: 'campo', id: 'invNovaColunas', placeholder: 'colunas que quer trazer (ex.: nome, uf)', style: 'min-width:260px' }),
            el('select', { class: 'seletor', id: 'invNovaTipo' }, el('option', { value: 'LEFT' }, 'LEFT JOIN (não perde linhas)'), el('option', { value: 'INNER' }, 'INNER JOIN (só quem tem par)'))),
          el('div', { class: 'grade2', style: 'margin-top:8px' },
            el('div', {}, el('div', { class: 'nota' }, 'Ligação, se você já sabe (opcional):'), el('input', { class: 'campo', id: 'invNovaLigacao', placeholder: 'ex.: ci.id = c.cidade_id', style: 'width:100%' })),
            el('div', {}, el('div', { class: 'nota' }, 'Ou um exemplo de consulta que já liga essa tabela (opcional):'), el('textarea', { class: 'codigo', id: 'invNovaExemplo', style: 'min-height:70px', placeholder: 'SELECT … FROM clientes x JOIN cidades y ON y.id = x.cidade_id' }))),
          el('button', { class: 'bt prim', id: 'btLigarNova', style: 'margin-top:8px', onclick: ligarNova }, '🔗 Gerar o SELECT ajustado'),
          el('div', { id: 'invLigarSaida' })));
      const zonaEl = r.querySelector('#invZona'); zonaEl.addEventListener('click', () => zonaEl.focus());
    },
    aoAbrir(extra) { if (extra && extra.sql) raiz.querySelector('#invSQL').value = extra.sql; },
  });
  App.investigarReceber = (t) => receber(t, 'teste');
})();
