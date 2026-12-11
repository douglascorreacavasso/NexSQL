// Roda todos os gabaritos do modo Aula nos dois bancos (Claude, 02/12/2026)
const fs=require('fs'),path=require('path'),vm=require('vm');const C=require('./carregar.js');
for(const f of ['banco_treino','conteudo'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','web','js','aula',f+'.js'),'utf8'),C);
let ok=0,ruim=0;
for(const d of ['sqlserver','mysql'])for(const n of C.SQLAulaConteudo.NIVEIS)n.exercicios.forEach((e,i)=>{
  if(e.tipo!=='escrever')return;
  const g=typeof e.gabarito==='string'?e.gabarito:e.gabarito[d];
  try{const r=C.SQLMotor.rodar(g,C.SQLBancoTreino,{dialeto:d});ok++;if(!r.linhas.length){console.log('VAZIO',d,n.id,i,g);}
   if(process.argv[2]==='v')console.log(n.id,i,d,r.colunas.join('|'),JSON.stringify(r.linhas.slice(0,3)));}
  catch(err){ruim++;console.log('ERRO',d,n.id,i,err.message,'\n   ',g);}
});
console.log('gabaritos ok:',ok,'erros:',ruim);

if(ruim||ok!==68)process.exitCode=1;
