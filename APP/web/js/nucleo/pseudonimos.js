'use strict';
(function(G){
 function transformar(data,random){
  if(!Array.isArray(data)||!data.length||!Array.isArray(data[0])||data[0].length<1||data[0].length>200||data.length>50001)throw Error('Informe matriz JSON: cabeçalho e até 50 mil linhas, 200 colunas.');
  const n=data[0].length;if(!data[0].every(x=>typeof x==='string'))throw Error('Cabeçalho deve conter textos.');
  const maps=Array.from({length:n},()=>new Map());const used=new Set();
  const make=()=>{let v;do{v='P_'+Array.from(random(16),x=>x.toString(16).padStart(2,'0')).join('');}while(used.has(v));used.add(v);return v;};
  const rows=data.slice(1).map(row=>{if(!Array.isArray(row)||row.length!==n)throw Error('Matriz irregular.');return row.map((v,i)=>{if(v===null)return null;if(!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))throw Error('Use apenas texto, número finito, booleano ou null. Identificadores grandes devem vir como texto.');if(typeof v==='number'&&Number.isInteger(v)&&!Number.isSafeInteger(v))throw Error('Identificador numérico fora da precisão segura; use texto.');const k=JSON.stringify(v);if(!maps[i].has(k))maps[i].set(k,make());return maps[i].get(k);});});
  return [Array.from({length:n},(_,i)=>'COL_'+(i+1)),...rows];
 }
 G.NexPseudonimos={transformar};
})(typeof window==='undefined'?globalThis:window);
