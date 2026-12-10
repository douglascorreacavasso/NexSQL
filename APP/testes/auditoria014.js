'use strict';
const path=require('path'),fs=require('fs'),vm=require('vm');
const current=require('./carregar');
const source=fs.readFileSync(path.join(__dirname,'../web/js/nucleo/auditoria.js'),'utf8');
(async()=>{const root=process.argv[2];const C=root?require(path.resolve(root,'APP/testes/carregar.js')):current;vm.runInContext(source,C,{filename:'auditoria.js'});const report=await C.SQLAuditoria.run();console.log(JSON.stringify(report,null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
