// Classificador local de objetivos investigativos. Não executa SQL nem afirma compreender toda a linguagem natural.
'use strict';
(function(G){
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const rules=[
 ['Duplicidades',[[/\b(?:duplic\w*|repet\w*|multiplic\w*|triplic\w*)\b/,4],[/\b(?:mais de uma vez|duas vezes|varias vezes|linhas a mais|registros a mais)\b/,4]]],
 ['Registros ausentes',[[/\b(?:nao (?:aparece\w*|retorna\w*|encontr\w*|veio|vieram|consta\w*|sai\w*)|nao tem cadastro|sem (?:correspondencia|par)|registros? ausentes?|faltando|desaparec\w*|sumiu|sumiram)\b/,5],[/\b(?:faltam|falta de registros|perda de registros)\b/,4]]],
 ['Relacionamentos',[[/\b(?:relacion\w*|ligar|conectar|cardinalidade|chave estrangeira|join entre|como juntar)\b/,4]]],
 ['Divergências',[[/\b(?:compar\w*|divergen\w*|diferenc\w*|discrep\w*)\b/,4],[/\b(?:antes e depois|dois selects|dois resultados)\b/,3]]],
 ['Valores nulos',[[/\b(?:nulos?|null|em branco|campo vazio|campos vazios|sem valor)\b/,4]]],
 ['Temporal',[[/\b(?:vigenc\w*|historic\w*|sobrepos\w*|retroativ\w*|lacunas temporais|ultimo registro|registro mais recente|data de inicio|periodo valido|validade)\b/,4]]],
 ['Regra de negócio',[[/\b(?:regra de negocio|criterio de negocio|classific\w*|significado do status|significado de|por que.*(?:enviado|aprovado)|nao enviad\w*)\b/,4]]],
 ['Performance',[[/\b(?:lent\w*|demor\w*|performance|desempenho|otimiz\w*|plano de execucao|timeout)\b/,4]]],
 ['Engenharia reversa',[[/\b(?:engenharia reversa|metadados|ddl|estrutura do banco|catalogo|esquema do banco|descobrir tabelas|chaves primarias)\b/,4]]],
 ['Rastreabilidade',[[/\b(?:rastre\w*|linhagem|origem (?:da|do|das|dos|de)|de onde (?:vem|veio|sai|surgiu)|fonte da coluna)\b/,4]]],
 ['Evolução de SELECT',[[/\b(?:acrescent\w*|adicion\w*|inclu\w*|inserir)\s+(?:uma?\s+|mais\s+|a\s+|o\s+)?(?:colunas?|campos?|join|tabelas?|filtros?)\b/,5],[/\b(?:evolu\w* (?:o |um )?select|alterar (?:o |um )?select|sem alterar (?:o |os )?resultados?)\b/,4]]]
 ];
 function interpretar(input){
  const text=norm(input).trim();if(!text)return {status:'vazio',candidatos:[],modo:null,explicacao:'Descreva o objetivo.'};
  if(text.length>12000)return {status:'limite',candidatos:[],modo:null,explicacao:'Objetivo muito longo. Resuma em até 12 mil caracteres.'};
  // Exclusions are deliberately narrow: “não aparece” and “não enviado” are positive domain signals.
  const clean=text.replace(/\b(?:nao (?:quero|preciso|desejo)(?:\s+(?:de|investigar|analisar|verificar|saber|descobrir))?\s+|sem (?:investigar|analisar|verificar)\s+)(?:[^,;.!?\n]|\n(?!\n))*?(?=\s+(?:mas|porem|e sim)\b|[,;.!?\n]|$)/g,' ');
  const candidatos=rules.map(([modo,patterns])=>{let pontos=0;const sinais=[];for(const [re,p] of patterns){const m=clean.match(re);if(m){pontos+=p;sinais.push(m[0]);}}return {modo,pontos,sinais};}).filter(x=>x.pontos>0).sort((a,b)=>b.pontos-a.pontos||a.modo.localeCompare(b.modo,'pt-BR'));
  const write=/\b(?:update|delete|drop|truncate|alter table|insert into|apagar (?:os |as )?(?:dados|registros|tabelas)|excluir (?:os |as )?(?:registros|tabelas)|atualizar (?:os |as )?(?:dados|registros) (?:no|na) banco)\b/.test(clean);
  if(write)return {status:'revisao',modo:null,candidatos,explicacao:'Possível pedido de alteração de dados. Este roteador recomenda apenas investigações de leitura.'};
  if(!candidatos.length)return {status:'indeterminado',modo:null,candidatos,explicacao:'Não reconheci um objetivo específico; escolha a modalidade ou reformule.'};
  const ambiguous=candidatos.length>1;return {status:ambiguous?'multiplo':'sugestao',modo:ambiguous?null:candidatos[0].modo,candidatos,explicacao:ambiguous?'Mais de um objetivo identificado. Escolha qual investigar primeiro; os demais são alternativas.':'Sugestão por padrões linguísticos, não interpretação semântica garantida. Confirme a modalidade.'};
 }
 G.SQLIntencao={interpretar};
})(typeof window!=='undefined'?window:globalThis);
