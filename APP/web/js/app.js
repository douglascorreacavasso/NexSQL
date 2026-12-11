// SQL · Perspectiva — aplicativo (Claude, 02/12/2026). Montagem MODULAR: cada tela chama App.registrar({id, nome, icone, montar(el), aoAbrir()}).
// Para acrescentar uma tela nova: crie js/modulos/minha_tela.js, registre e inclua o <script> no index.html.
'use strict';
(function (G) {
  const telas = [];
  const bloqueadas = new Set(['consulta','comparar','busca','arquivo','conexoes','mysql','sqlserver','padroes','visualsql','otimizacao','alterar','backups','versoes','auditoria','migracao','privacidade','replica']);
  const memoriaSessao = new Map();
  const guardar = (k, v) => { if (['ultimaEntrada','esquemaTexto','posEsquema'].includes(k)) return; try { localStorage.setItem('sqlp_' + k, JSON.stringify(v)); } catch (e) { memoriaSessao.set(k,JSON.stringify(v)); } };
  const ler = (k, padrao) => { if (['ultimaEntrada','esquemaTexto','posEsquema'].includes(k)) return padrao; try { const v = localStorage.getItem('sqlp_' + k); return v === null ? padrao : JSON.parse(v); } catch (e) { return memoriaSessao.has(k)?JSON.parse(memoriaSessao.get(k)):padrao; } };

  const App = {
    estado: { dialeto: 'auto', esquema: null, esquemaTexto: '' },
    guardar, ler,
    registrar(t) { telas.push(t); },
    telas, bloqueadas,
    el(tag, attrs, ...filhos) {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs || {})) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
      }
      for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f.nodeType ? f : document.createTextNode(String(f)));
      return e;
    },
    esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    aviso(msg, ms) {
      const a = document.getElementById('aviso'); a.textContent = msg; a.style.display = 'block';
      clearTimeout(App._tAviso); App._tAviso = setTimeout(() => { a.style.display = 'none'; }, ms || 2600);
    },
    async copiar(texto) {
      try { await navigator.clipboard.writeText(texto); App.aviso('Copiado ✔'); return true; }
      catch (e) {
        const t = document.createElement('textarea'); t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        t.remove(); App.aviso(ok ? 'Copiado ✔' : 'Não consegui copiar sozinho: selecione o texto e use Ctrl+C.'); return ok;
      }
    },
    baixar(nome, texto, tipo) {
      const b = new Blob([texto], { type: tipo || 'text/plain;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; document.body.append(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
    dialeto(sql) {
      if (App.estado.dialeto !== 'auto') return App.estado.dialeto;
      const d = sql ? G.SQLRegras.detectarDialeto(sql).dialeto : null;
      return d || App.ler('ultimoDialeto', 'sqlserver');
    },
    // SQL com cores (só para mostrar)
    colorir(sql) {
      const toks = G.SQLLex.tokenizar(sql);
      return toks.map(t => {
        const v = App.esc(t.v);
        if (t.tipo === 'chave' || t.tipo === 'tipo' || (t.tipo === 'nome' && G.SQLFormatador.FUNCOES.has(t.up))) return `<span class="k">${v}</span>`;
        if (t.tipo === 'texto') return `<span class="s">${v}</span>`;
        if (t.tipo === 'comentario') return `<span class="c">${v}</span>`;
        if (t.tipo === 'numero') return `<span class="n">${v}</span>`;
        return v;
      }).join('');
    },
    blocoCodigo(sql, extra) {
      const pre = App.el('pre', { class: 'codigo sql-cor', html: App.colorir(sql) });
      const bt = App.el('button', { class: 'bt peq', onclick: () => App.copiar(sql), title: 'Copiar este SQL' }, '📋 Copiar');
      return App.el('div', { class: 'bloco-codigo' }, App.el('div', { class: 'linha', style: 'justify-content:flex-end;margin-bottom:4px' }, extra || null, bt), pre);
    },
    tabelaHTML(colunas, linhas, max) {
      max = max || 200;
      const t = App.el('table', { class: 'dados' });
      t.append(App.el('thead', {}, App.el('tr', {}, colunas.map(c => App.el('th', { title: c }, c || '(sem nome)')))));
      const tb = App.el('tbody');
      for (const l of linhas.slice(0, max)) tb.append(App.el('tr', {}, l.map(v => v === null || v === undefined ? App.el('td', { class: 'nulo' }, 'NULL') : App.el('td', { title: String(v) }, String(v)))));
      t.append(tb);
      return App.el('div', { class: 'tabela-rolo' }, t);
    },
    abrir(id, extra) {
      if(bloqueadas.has(id)){App.aviso("Modo manual: gere o SQL e execute no seu sistema.");id="investigacao_direta";}
      if(!telas.some(t=>t.id===id))return;
      const anterior=telas.find(t=>t.id===App.atual);if(anterior && anterior.id!==id && anterior.aoSair)anterior.aoSair();
      for (const t of telas) {
        t._el.classList.toggle('ativa', t.id === id);
        t._bt.classList.toggle('ativa', t.id === id);
      }
      const t = telas.find(x => x.id === id);
      if (t && t.aoAbrir) t.aoAbrir(extra);
      App.atual = id; guardar('tela', id);
      const mode=document.getElementById('modo-atual');if(mode){const m=id==='aula'?'MODO AULA · simulação local em dados fictícios · sem conexão externa':'MODO MANUAL · análise e geração · execute SQL no seu sistema autorizado';mode.textContent=m;mode.dataset.mode=id;}
      if(window.innerWidth<900){document.body.classList.add('nav-closed');document.getElementById('btNav').setAttribute('aria-expanded','false');}
      window.scrollTo(0, 0);
    },
    // Esquema compartilhado entre as telas
    definirEsquema(texto) {
      App.estado.esquemaTexto = texto || '';
      App.estado.esquema = texto && texto.trim() ? G.SQLEsquema.ler(texto) : null;
      guardar('esquemaTexto', App.estado.esquemaTexto);
      return App.estado.esquema;
    },
    iniciar() {
      const abas = document.getElementById('abas'), conteudo = document.getElementById('conteudo');
      const sections=[['Análise e criação',['investigacao_direta','inicio','esquema','replica','clone','novo','investigar','investigacao_dinamica','negocio','glossario','tradutor_contextual','traducao_pt','dialetos','equivalencia','causa_raiz','complexos','planilha','json','massivo','auditoria','migracao']],['Consultas e dados',['consulta','comparar','busca','arquivo','conexoes','mysql','sqlserver','padroes','visualsql','otimizacao']],['Controle e aprendizado',['alterar','backups','versoes','aula','grafo','receitas','auditoria_motores','cofre','conhecimento','config','ajuda','privacidade']]];
      const slots=new Map();for(const [label,ids] of sections){const group=App.el('div',{class:'nav-group'},App.el('div',{class:'nav-label'},label));abas.append(group);for(const id of ids)slots.set(id,group);}
      for (const t of telas) {
        t._el = App.el('section', { class: 'tela', id: 'tela-' + t.id });
        t._bt = App.el('button', { 'data-aba': t.id, onclick: () => App.abrir(t.id) }, `${t.icone} ${t.nome}`);
        if(!bloqueadas.has(t.id))(slots.get(t.id)||abas).append(t._bt); conteudo.append(t._el);
        if(bloqueadas.has(t.id)){t._el.append(App.el('p',{},'Recurso legado indisponível no modo manual.'));continue;}
        try { t.montar(t._el); } catch (e) { t._el.append(App.el('div', { class: 'cartao' }, `Esta tela não abriu: ${e.message}`)); console.error(e); }
      }
      const quick=abas.querySelector('[data-aba=investigacao_direta]');if(quick)quick.parentElement.insertBefore(quick,quick.parentElement.querySelector('button'));
      for(const group of abas.querySelectorAll('.nav-group'))if(!group.querySelector('button'))group.remove();
      // Remove antigas entradas sensíveis gravadas pela V1.
      try { for (const k of ['ultimaEntrada','esquemaTexto','posEsquema']) localStorage.removeItem('sqlp_'+k); } catch(e) {}
      document.getElementById('btNav').addEventListener('click',()=>{const closed=document.body.classList.toggle('nav-closed');document.getElementById('btNav').setAttribute('aria-expanded',String(!closed));});
      const top=document.getElementById('topo');if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>document.documentElement.style.setProperty('--nex-header-height',top.offsetHeight+'px')).observe(top);
      // estado salvo
      App.estado.dialeto = ler('dialeto', 'auto');
      const sel = document.getElementById('selDialeto'); sel.value = App.estado.dialeto;
      sel.addEventListener('change', () => { App.estado.dialeto = sel.value; guardar('dialeto', sel.value); if (sel.value !== 'auto') guardar('ultimoDialeto', sel.value); document.dispatchEvent(new CustomEvent('dialeto')); });
      const txt = ler('esquemaTexto', ''); if (txt) { try { App.definirEsquema(txt); } catch (e) { console.error(e); } }
      // visual
      const tema = ler('tema', 'escuro'), tam = ler('texto', 'normal');
      document.documentElement.dataset.tema = tema; document.documentElement.dataset.texto = tam;
      document.getElementById('btVisual').addEventListener('click', () => {
        const r = document.documentElement;
        const ordem = [['escuro', 'normal'], ['claro', 'normal'], ['escuro', 'grande'], ['claro', 'grande']];
        let i = ordem.findIndex(o => o[0] === r.dataset.tema && o[1] === r.dataset.texto); i = (i + 1) % ordem.length;
        r.dataset.tema = ordem[i][0]; r.dataset.texto = ordem[i][1]; guardar('tema', ordem[i][0]); guardar('texto', ordem[i][1]);
        App.aviso(`Visual: ${ordem[i][0]}, texto ${ordem[i][1]}`);
      });
      document.addEventListener('keydown', e => { if (e.key === 'F1') { e.preventDefault(); if (G.Tour) G.Tour.iniciar('principal'); } });
      App.abrir('investigacao_direta');
      // Tutorial é iniciado somente pelo usuário (F1 ou botão).
    },
  };
  G.App = App;
})(window);
