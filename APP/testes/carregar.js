// Carrega os módulos do núcleo no Node para testar (Claude, 02/12/2026)
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx={console,TextDecoder,TextEncoder,setTimeout,Map,Set,DecompressionStream,Blob,Response};ctx.globalThis=ctx;vm.createContext(ctx);
const ordem=['lexer','estrutura','formatador','regras','explicador','esquema_parser','descrever','motor','tabela','investigar','planilha','xlsx'];
for(const n of ordem){const f=path.join(__dirname,'..','web','js','nucleo',n+'.js');if(fs.existsSync(f))vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});}
module.exports=ctx;
