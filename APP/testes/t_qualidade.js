const assert=require('node:assert/strict');require('../web/js/nucleo/qualidade.js');require('../web/js/nucleo/planejador.js');const Q=globalThis.SQLQualidade,P=globalThis.SQLPlanejador;
const d='2026-11-23',p={testes:[{id:'final',titulo:'Referência'},{id:'fonte0',titulo:'Fonte A'},{id:'fonte1',titulo:'Fonte B'},{id:'cruza_fonte0',titulo:'Cruzamento',depends:['final','fonte0']}]};
const tree={branches:[{id:'a',title:'A',ids:['final','fonte0','cruza_fonte0'],missing:[]},{id:'b',title:'B',ids:['final','fonte1'],missing:[]}]};
const e=(id,state='mesma fotografia e completa',status='indício',linhas=1)=>({id,status,linhas,qualidade:Q.metadata(state,d)});
const assess=(ev,review={blocked:false})=>Q.assess(p,ev,review,P.agenda(p,ev,{modo:'Duplicidades'}),tree,d);const row=(r,id)=>r.rows.find(x=>x.id===id);
let r=assess([]);assert.equal(r.blocked,false);assert.equal(r.next.id,'final');
r=assess([e('final','parcial'),e('fonte0'),e('cruza_fonte0')]);assert.equal(row(r,'final').state,'incompleta');assert.equal(row(r,'cruza_fonte0').state,'dependência inválida');assert.equal(r.next.id,'final');assert(r.blocked);
r=assess([e('final'),e('fonte0','outra fotografia'),e('fonte1')]);assert.equal(row(r,'fonte0').state,'desatualizada');assert.equal(r.branches[0].state,'revisar evidências');assert.equal(r.branches[1].state,'documentação conferida');
r=assess([{id:'final',status:'sem indício',linhas:0}]);assert.equal(row(r,'final').state,'não conferida');assert(!r.blocked);
r=assess([e('final','mesma fotografia e completa','sem indício',2)]);assert.equal(row(r,'final').state,'contraditória');
r=assess([e('final'),e('final')]);assert.equal(row(r,'final').state,'contraditória');
r=assess([e('final','não conferida','erro',0)]);assert.equal(row(r,'final').state,'inconclusiva');assert(!r.blocked);
r=assess([{...e('final'),qualidade:{estado:'mesma fotografia e completa',observado:'2026-11-22'}}]);assert.equal(row(r,'final').state,'desatualizada');
r=assess([e('final')],{blocked:true});assert(r.blocked);assert.equal(r.next.id,null);
assert.throws(()=>Q.metadata('inventado',d));
let n=0;for(const a of Q.states)for(const b of Q.states)for(const c of Q.states){const es=[e('final',a),e('fonte0',b),e('fonte1',c),e('cruza_fonte0')];const x=assess(es),y=assess(es.slice().reverse());assert.deepEqual(x,y);const invalid=[a,b,c].some(s=>['parcial','outra fotografia'].includes(s));assert.equal(x.blocked,invalid);assert.equal(row(x,'cruza_fonte0').state,['parcial','outra fotografia'].includes(a)||['parcial','outra fotografia'].includes(b)?'dependência inválida':'conferida');n++;}
console.log('Qualidade: verificações de estados, conflitos, fotografia, dependências, legado e '+n+' combinações/permutacões OK.');
