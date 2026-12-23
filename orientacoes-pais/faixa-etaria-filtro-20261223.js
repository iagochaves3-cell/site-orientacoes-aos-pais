/* Filtro por faixa etária — 23/12/2026.
   Quando a faixa etária é informada, retira do texto as frases escritas só para
   bebês mais novos (menor de 3 meses, 3 a 6 meses, menor de 6 meses, recém-nascido).
   Não mexe em nada quando a idade não é informada ou é menor de 3 meses. */
(function(){'use strict';
const g=window.PaisGuide;if(!g||typeof g.build!=='function'||g.__faixaEtaria20261223)return;
const MIN={u3m:0,'3a5m':3,'6a11m':6,'1a':12,'2a5':24,'6a11':72,'12a17':144};
const SUJ='(?:(?:o|a|um|uma)\\s+)?(?:(?:recém-nascidos?|lactentes?|bebês?)(?:\\s+(?:ou|e)\\s+(?:recém-nascidos?|lactentes?|bebês?))?\\s+(?:com\\s+)?)?';
const INI='^(?:(?:em|no|na|para|todo|toda|qualquer)\\s+)?';
const REGRAS=[
 {ate:3,re:new RegExp(INI+SUJ+'(?:com\\s+)?menor(?:es)?\\s+de\\s+3\\s+meses','i')},
 {ate:3,re:/^antes\s+dos\s+3\s+meses/i},
 {ate:3,re:new RegExp(INI+'(?:o\\s+|um\\s+)?recém-nascidos?\\b','i')},
 {ate:6,re:/^(?:entre|dos|de)\s+3\s+(?:e|aos|a)\s+[56]\s+meses/i},
 {ate:6,re:/^aos\s+3\s+a\s+5\s+meses/i},
 {ate:6,re:/^antes\s+dos\s+6\s+meses/i},
 {ate:6,re:/^nos\s+primeiros\s+meses\b/i},
 {ate:6,re:new RegExp(INI+SUJ+'(?:com\\s+)?menor(?:es)?\\s+de\\s+6\\s+meses','i')}
];
const ANAFORA=/^(?:abaixo|acima|nesse|nessa|neste|nesta|nessa|isso|esse|essa|esses|essas|também|mesmo assim|nessa idade|nesta idade)\b/i;
function frases(t){return String(t).split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])/)}
function soMaisNovo(f,min){f=f.trim().replace(/^[\-•]\s*/,'');return REGRAS.some(r=>min>=r.ate&&r.re.test(f))}
function filtraItem(item,min){const fs=frases(item);if(!fs.length)return item;
 const out=[];let cortou=false;for(const f of fs){if(soMaisNovo(f,min)){cortou=true;continue}if(cortou&&ANAFORA.test(f.trim()))continue;cortou=false;out.push(f)}
 return out.length?out.join(' '):null}
function filtraTexto(texto,min){const blocos=String(texto).split('\n\n');let n=0;const saida=[];
 for(const b of blocos){const linhas=b.split('\n');const cab=/^(\d+)\.\s+(.*)$/.exec(linhas[0]);
  if(!cab||!linhas.slice(1).some(l=>l.startsWith('- '))){saida.push(b);continue}
  const itens=[];for(const l of linhas.slice(1)){if(!l.startsWith('- ')){itens.push(l);continue}const x=filtraItem(l.slice(2),min);if(x)itens.push('- '+x)}
  if(!itens.some(l=>l.startsWith('- ')))continue;n++;saida.push(n+'. '+cab[2]+'\n'+itens.join('\n'))}
 return saida.join('\n\n')}
const original=g.build;
function build(p){const r=original.apply(this,arguments);try{
 const age=p&&p.age;const min=MIN[age];if(!r||!r.ok||min===undefined||min===0||typeof r.text!=='string')return r;
 const text=filtraTexto(r.text,min);if(!/\n- /.test(text))return r;const sections=Array.isArray(r.sections)?r.sections.map(s=>({...s,items:(s.items||[]).map(i=>typeof i==='string'?filtraItem(i,min):i).filter(Boolean)})).filter(s=>s.items.length):r.sections;
 return {...r,text,sections,ageFiltered:text!==r.text}}catch(e){return r}}
g.build=build;g.__faixaEtaria20261223={filtraTexto,filtraItem,soMaisNovo,original};
})();
