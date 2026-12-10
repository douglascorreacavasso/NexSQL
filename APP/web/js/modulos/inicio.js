// Tela INÍCIO (Claude, 02/12/2026): um campo só. Cola o SQL (ou escreve o que quer) e um clique arruma, aponta erros,
// sugere melhorias e comenta cada parte. Botão de copiar o resultado. "Opções detalhadas" abre o painel de ajustes.
'use strict';
(function () {
  const { el } = App;
  const EXEMPLOS = [
    ['SQL com erros', "selct c.nome, count(*), sum(p.valor)\nform clientes c\nleft join pedidos p on p.cliente_id = c.id\nwhere p.status = 'pago' and c.ativo = 1 or c.vip = 1\nand c.email = null\nlimit 10"],
    ['Procedure', "CREATE PROCEDURE sp_pedidos_do_cliente @cliente_id INT AS BEGIN SET NOCOUNT ON; SELECT p.id, p.data, SUM(i.quantidade * i.preco_unit) total FROM pedidos p JOIN itens_pedido i ON i.pedido_id = p.id WHERE p.cliente_id = @cliente_id GROUP BY p.id, p.data ORDER BY p.data DESC; END"],
    ['View', "create view vw_vendas as select * from pedidos p join clientes c on c.id = p.cliente_id order by p.data"],
    ['Descrever em português', 'quantos pedidos por cliente em 2025'],
  ];
  const op = () => App.ler('opcoesInicio', { corrigir: false, comentar: true, maiusculas: true, recuo: 4, desligadas: [] });

  App.registrar({
    id: 'inicio', nome: 'Início', icone: '🏠',
    montar(raiz) {
      const ta = el('textarea', { class: 'codigo', id: 'inEntrada', spellcheck: 'false', placeholder: 'Cole aqui o seu SQL…\n\nou escreva o que você precisa, por exemplo:\n"quantos pedidos por cliente em 2025"\n"os 10 produtos mais vendidos"\n"clientes sem pedidos"' });
      ta.value = App.estado.entradaSQL || ''; 
      ta.addEventListener('input', () => {App.estado.entradaSQL=ta.value;});
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); analisar(); } });
      const btIr = el('button', { class: 'bt prim', id: 'btAnalisar', onclick: () => analisar(), title: 'Ctrl+Enter' }, '✨ Arrumar e explicar');
      const exemplos = el('div', { class: 'linha nota', id: 'inExemplos' }, 'Exemplos:', EXEMPLOS.map(([n, s]) => el('span', { class: 'chip', onclick: () => { ta.value = s; App.guardar('ultimaEntrada', s); analisar(); } }, n)));
      const painelOp = montarOpcoes();
      const btOp = el('button', { class: 'bt', id: 'btOpcoes', onclick: () => painelOp.classList.toggle('oculto') }, '⚙️ Opções detalhadas');
      const btLimpar = el('button', { class: 'bt', onclick: () => { ta.value = ''; App.estado.entradaSQL=''; saida.innerHTML = ''; ta.focus(); } }, 'Limpar');
      const saida = el('div', { class: 'resultado-inicio', id: 'inSaida' });
      raiz.append(
        el('div', { class: 'entrada-inicio' },
          el('h1', {}, 'Cole o SQL ou diga o que precisa'),
          el('p', { class: 'sub' }, 'Um clique: arruma a formatação, aponta os erros, sugere melhorias e comenta o que cada parte faz. Depois é só copiar.'),
          ta,
          el('div', { class: 'botoes-grandes' }, btIr, el('button',{class:'bt',onclick:()=>{App.abrir('investigacao_direta');const q=document.getElementById('nq-sql');if(q){q.value=ta.value;q.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('tela-investigacao_direta').querySelector('[data-organizar-select]')?.click();}}},'Organizar SELECT'), el('button',{class:'bt',onclick:()=>{App.abrir('investigacao_direta');const q=document.getElementById('nq-sql');if(q){q.value=ta.value;q.dispatchEvent(new Event('input',{bubbles:true}));q.focus();}}},'🔎 Investigar SELECT'), btOp, btLimpar, el('span', { class: 'nota' }, 'Ctrl+Enter também funciona')),
          painelOp, exemplos),
        saida);

      function analisar() {
        const texto = ta.value.trim();
        saida.innerHTML = '';
        if (!texto) { App.aviso('Cole um SQL ou escreva o que precisa.'); ta.focus(); return; }
        try {
          const prep = SQLFormatador.prepararSelect(texto);
          if (prep.completado || SQLDescrever.ehSQL(texto)) mostrarAnalise(prep.sql, saida, { original: texto, completado: prep.completado });
          else mostrarDescricao(texto, saida);
        } catch (e) { console.error(e); saida.append(el('div', { class: 'cartao' }, 'Algo deu errado ao ler: ' + e.message + '. Isto é defeito do programa; o resto das telas continua funcionando.')); }
        saida.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      App.analisarNoInicio = (sql) => { ta.value = sql; App.estado.entradaSQL=sql; App.abrir('inicio'); analisar(); };
      document.addEventListener('dialeto', () => { if (saida.childNodes.length && ta.value.trim()) analisar(); });
    },
  });

  function montarOpcoes() {
    const o = op();
    const salvar = () => App.guardar('opcoesInicio', o);
    const caixa = (chave, txt) => { const c = el('input', { type: 'checkbox' }); c.checked = !!o[chave]; c.addEventListener('change', () => { o[chave] = c.checked; salvar(); }); return el('label', {}, c, ' ', txt); };
    const recuo = el('select', { class: 'seletor' }, el('option', { value: 2 }, '2 espaços'), el('option', { value: 4 }, '4 espaços'));
    recuo.value = o.recuo; recuo.addEventListener('change', () => { o.recuo = +recuo.value; salvar(); });
    const estilo = el('select', { class: 'seletor', id: 'inEstiloSQL' }, el('option', { value: 'alinhado' }, 'Corporativo (vírgula inicial)'), el('option', { value: 'convencional' }, 'Convencional'));
    estilo.value = o.estilo || 'alinhado'; estilo.addEventListener('change', () => { o.estilo = estilo.value; salvar(); });
    const regras = el('div', { class: 'opcoes-det' });
    const vistos = new Set();
    for (const r of SQLRegras.REGRAS) {
      if (vistos.has(r.titulo + r.nivel)) continue; vistos.add(r.titulo + r.nivel);
      const c = el('input', { type: 'checkbox' }); c.checked = !o.desligadas.includes(r.id);
      c.addEventListener('change', () => { const ids = SQLRegras.REGRAS.filter(x => x.titulo === r.titulo && x.nivel === r.nivel).map(x => x.id); o.desligadas = o.desligadas.filter(x => !ids.includes(x)); if (!c.checked) o.desligadas.push(...ids); salvar(); });
      regras.append(el('label', {}, c, ' ', el('span', { class: 'selo ' + r.nivel }, r.nivel === 'atencao' ? 'atenção' : r.nivel), ' ', r.titulo));
    }
    return el('div', { class: 'cartao oculto', id: 'painelOpcoes' },
      el('h3', {}, 'Opções detalhadas'),
      el('div', { class: 'linha' }, caixa('corrigir', 'Prévia de correções propostas (podem mudar o sentido; revise antes de usar)'), caixa('comentar', 'Comentar cada parte no SQL copiado'), caixa('maiusculas', 'Palavras do SQL em MAIÚSCULAS'), el('label', {}, 'Recuo convencional ', recuo), el('label', {}, 'Estilo ', estilo)),
      el('h3', {}, 'Regras que o programa confere (desmarque as que não quer)'), regras);
  }

  function mostrarDescricao(texto, saida) {
    const d = App.dialeto();
    const esq = App.estado.esquema;
    const r = SQLDescrever.montar(texto, esq, d);
    const cart = el('div', { class: 'cartao' }, el('h2', {}, '🗣️ Pedido em português'));
    if (!r.sql) {
      cart.append(el('p', {}, r.palpites.join(' ')));
      if (r.semEsquema) cart.append(el('p', {}, 'Sem o esquema eu não sei os nomes das suas tabelas e colunas. ', el('button', { class: 'bt', onclick: () => App.abrir('esquema') }, '🧩 Carregar o esquema'), ' ou ', el('button', { class: 'bt', onclick: () => { App.abrir('esquema'); App.esquemaExemplo && App.esquemaExemplo(); App.abrir('inicio'); mostrarDescricaoNovamente(texto, saida); } }, 'usar o esquema de exemplo')));
      saida.append(cart); return;
    }
    cart.append(el('p', { class: 'sub' }, 'Montei este SELECT com as tabelas do esquema carregado. Confira o que entendi:'),
      el('ul', {}, r.entendi.map(x => el('li', {}, x))),
      r.palpites.length ? el('div', { class: 'achado atencao' }, el('b', {}, 'Palpites (confira): '), r.palpites.join(' ')) : null);
    saida.append(cart);
    mostrarAnalise(r.sql.replace(/;\s*$/, ''), saida, { gerado: true });
  }
  function mostrarDescricaoNovamente(texto, saida) { saida.innerHTML = ''; mostrarDescricao(texto, saida); }

  function mostrarAnalise(sql, saida, extra) {
    const original = extra && extra.original !== undefined ? extra.original : sql;
    App.estado.entradaSQL=original;
    const o = op();
    const dialetoEscolhido = App.estado.dialeto;
    const ver = SQLRegras.verificar(sql, { dialeto: dialetoEscolhido, esquema: App.estado.esquema, desligadas: o.desligadas });
    const d = ver.dialeto;
    if (dialetoEscolhido === 'auto' && ver.detectado.dialeto) App.guardar('ultimoDialeto', ver.detectado.dialeto);
    const corr = o.corrigir ? SQLRegras.aplicarTrocas(sql, ver.achados) : { sql, aplicadas: [] };
    const fmtOp = { recuo: ' '.repeat(o.recuo || 4), maiusculas: o.maiusculas !== false, estilo: o.estilo || 'alinhado' };
    const formatado = SQLFormatador.formatar(corr.sql, fmtOp);
    // depois de corrigir, confere de novo (o que sobrou é o que precisa de você)
    const depois = corr.aplicadas.length ? SQLRegras.verificar(corr.sql, { dialeto: d, esquema: App.estado.esquema, desligadas: o.desligadas }) : ver;
    let anotado = formatado;
    try { anotado = o.comentar ? SQLExplicador.anotar(corr.sql, d, fmtOp) : formatado; } catch (e) { console.error(e); }
    const n = (lista, nv) => lista.filter(a => a.nivel === nv).length;
    const origem = dialetoEscolhido === 'auto' ? (ver.detectado.dialeto ? `descobri pelo texto: ${SQLRegras.NOME_DIALETO[d]}` : `não deu para saber pelo texto; usei ${SQLRegras.NOME_DIALETO[d]}`) : SQLRegras.NOME_DIALETO[d];

    // 1) pronto para copiar
    const pre = el('pre', { class: 'codigo sql-cor', id: 'inPronto' });
    let modo = o.comentar ? 'comentado' : 'corrigido';
    const textos = { comentado: anotado, corrigido: formatado, original };
    const pintar = () => { pre.innerHTML = App.colorir(textos[modo]); for (const b of botoesModo) b.classList.toggle('on', b.dataset.m === modo); };
    const botoesModo = [['comentado', '💬 Corrigido + comentários'], ['corrigido', o.corrigir ? '✔ Só corrigido' : '✔ Só formatado'], ['original', '↩ Original exato']].map(([m, t]) => el('span', { class: 'chip', 'data-m': m, onclick: () => { modo = m; pintar(); } }, t));
    const btCopiar = el('button', { class: 'bt prim', id: 'btCopiar', onclick: () => App.copiar(textos[modo]) }, '📋 Copiar');
    saida.append(el('div', { class: 'cartao' },
      el('div', { class: 'saida-topo' }, el('h2', { style: 'margin:0' }, 'Prévia para revisar e copiar'), el('div', { class: 'linha' }, btCopiar, el('button', { class: 'bt', onclick: () => App.baixar('consulta.sql', textos[modo]) }, '💾 Baixar .sql'))),
      el('div', { class: 'linha', style: 'margin-bottom:8px' }, botoesModo, el('span', { class: 'nota' }, `Banco: ${origem}.`)),
      corr.aplicadas.length ? el('div', { class: 'achado melhoria' }, `Proposta de ${corr.aplicadas.length} tipo(s) de alteração: ${[...new Set(ver.achados.filter(a => corr.aplicadas.includes(a.regra)).map(a => a.titulo))].join(', ')}. Pode mudar o sentido. Compare com "Original exato" antes de usar.`) : null,
      pre));
    if (extra && extra.completado) saida.prepend(el('div', { class: 'achado atencao' }, 'O trecho começa com uma lista de colunas, sem SELECT. Acrescentei SELECT somente à prévia; o original continua intacto. Confira antes de executar.'));
    pintar();

    // 2) erros, atenção, melhorias
    const lista = depois.achados.filter(a => a.nivel !== 'interno');
    const internos = depois.achados.filter(a => a.nivel === 'interno');
    const cartAch = el('div', { class: 'cartao', id: 'inAchados' },
      el('h2', {}, '🔎 O que eu achei'),
      el('div', { class: 'contagens' },
        el('span', { class: 'contagem' }, el('span', { class: 'selo erro' }, n(lista, 'erro')), ' erros'),
        el('span', { class: 'contagem' }, el('span', { class: 'selo atencao' }, n(lista, 'atencao')), ' pontos de atenção'),
        el('span', { class: 'contagem' }, el('span', { class: 'selo melhoria' }, n(lista, 'melhoria')), ' melhorias'),
        corr.aplicadas.length ? el('span', { class: 'contagem' }, el('span', { class: 'selo ok' }, ver.achados.filter(a => corr.aplicadas.includes(a.regra)).length), ' já corrigidos') : null));
    if (!lista.length) cartAch.append(el('p', {}, '👍 Não achei erro nem melhoria a sugerir' + (corr.aplicadas.length ? ' depois das correções.' : '.')));
    const nomes = { erro: 'Erro', atencao: 'Atenção', melhoria: 'Melhoria' };
    for (const a of lista) cartAch.append(el('div', { class: 'achado ' + a.nivel },
      el('div', {}, el('span', { class: 'selo ' + a.nivel }, nomes[a.nivel]), ' ', el('b', {}, a.titulo), ' — ', a.msg),
      a.porque ? el('div', { class: 'porque' }, 'Por quê: ', a.porque) : null,
      a.sugestao ? el('div', { class: 'sug' }, '👉 ', a.sugestao) : null, App.feedbackRegra ? el('div',{class:'linha'},el('button',{class:'bt peq',onclick:()=>App.feedbackRegra(a.regra,'positive')},'Regra útil'),el('button',{class:'bt peq',onclick:()=>App.feedbackRegra(a.regra,'negative')},'Rever regra')) : null));
    if (corr.aplicadas.length) {
      const feitos = ver.achados.filter(a => corr.aplicadas.includes(a.regra));
      cartAch.append(el('details', {}, el('summary', {}, `Ver os ${feitos.length} que eu já corrigi`), feitos.map(a => el('div', { class: 'achado ' + a.nivel }, el('span', { class: 'selo ok' }, 'corrigido'), ' ', a.msg, el('div', { class: 'porque' }, a.porque)))));
    }
    for (const a of internos) cartAch.append(el('div', { class: 'nota' }, '⚠ ', a.msg));
    saida.append(cartAch);

    // 3) o que cada parte faz
    let exp; try { exp = SQLExplicador.explicar(corr.sql, d); } catch (e) { exp = null; console.error(e); }
    if (exp) {
      const cart = el('div', { class: 'cartao', id: 'inPartes' }, el('h2', {}, '📖 O que cada parte faz'));
      const desenhar = (partes, alvo) => {
        for (const p of partes || []) {
          const bloco = el('div', { class: 'parte' }, el('div', { class: 'tit' }, p.titulo), el('ul', {}, (p.frases || []).map(f => el('li', {}, f))));
          if (p.filhos && p.filhos.length) { const f = el('div', { class: 'filhos' }); desenhar(p.filhos, f); bloco.append(f); }
          alvo.append(bloco);
        }
      };
      const cmdDesenhar = (c, alvo) => {
        alvo.append(el('h3', {}, c.titulo), c.resumo ? el('p', {}, c.resumo) : null);
        if (c.ordem) alvo.append(el('div', { class: 'ordem-exec' }, el('span', { class: 'nota', style: 'border:0;background:none' }, 'Ordem em que o banco faz:'), ['FROM/JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT', 'ORDER BY', 'TOP/LIMIT'].map((x, i) => [i ? '→' : null, el('span', {}, x)])));
        desenhar(c.partes, alvo);
        for (const i of c.internos || []) { const f = el('div', { class: 'filhos' }); cmdDesenhar(i, f); alvo.append(f); }
      };
      for (const c of exp.comandos) cmdDesenhar(c, cart);
      cart.append(el('div', { class: 'linha', style: 'margin-top:10px' },
        el('button', { class: 'bt', onclick: () => App.abrir('aula', { explicar: corr.sql }) }, '🎓 Explicar passo a passo (modo aula)'),
        el('button', { class: 'bt', onclick: () => App.abrir('investigar', { sql: corr.sql }) }, '🕵️ Levar para Investigar'),
        el('button', { class: 'bt', onclick: () => App.abrir('esquema', { consultas: corr.sql }) }, '🧩 Desenhar as tabelas desta consulta')));
      saida.append(cart);
    }
  }
})();
