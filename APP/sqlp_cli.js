// Standalone CLI for external programs. Read one JSON request from stdin, never writes user data.
'use strict';
const C=require('./testes/carregar.js');
const fs=require('fs');
try{
 const req=JSON.parse(fs.readFileSync(0,'utf8'));
 const schema=req.schema?C.SQLEsquema.ler(req.schema):null;
 const dialect=['mysql','sqlserver','auto'].includes(req.dialect)?req.dialect:'auto';
 let result;
 if(req.action==='perguntar') result=C.SQLDescrever.montar(req.text,schema,dialect==='auto'?'sqlserver':dialect);
 else if(['explicar','corrigir'].includes(req.action)){
  const v=C.SQLRegras.verificar(req.sql,{dialeto:dialect,esquema:schema});
  const c=C.SQLRegras.aplicarTrocas(req.sql,v.achados);
  result={dialect:v.dialeto,original:req.sql,formatted:C.SQLFormatador.formatar(req.sql,{estilo:req.style==='alinhado'?'alinhado':'convencional'}),findings:v.achados,explanation:C.SQLExplicador.explicar(req.sql,v.dialeto),annotated:C.SQLExplicador.anotar(req.sql,v.dialeto),proposed_correction:req.action==='corrigir'?c.sql:null,requires_review:true};
 }else throw Error('Ação: perguntar, explicar ou corrigir');
 console.log(JSON.stringify({ok:true,result}));
}catch(e){console.log(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;}
