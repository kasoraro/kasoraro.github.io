// gera peças com estampa (misturas editáveis) a partir dos padrões e das paletas Sanzo Wada
// uso: node gerar-polos.js [polo|longa|polo-longa]
const fs=require('fs'), vm=require('vm'), path=require('path');
const MODELOS={polo:{seed:20261130,n:16,id:'polo',nome:'polo',v:['polo-frente','polo-costas']},
  longa:{seed:20261131,n:8,id:'longa',nome:'manga longa',v:['longa-frente','longa-costas']},
  'polo-longa':{seed:20261132,n:8,id:'polo-longa',nome:'polo manga longa',v:['polo-longa-frente','polo-longa-costas']}};
const MOD=MODELOS[process.argv[2]||'polo'];
const D=path.join(__dirname,'..','design-room')+'/', SAIDA=path.join(__dirname,'saida',MOD.id==='polo'?'polos':MOD.id);
const ctx={window:{},localStorage:{getItem:()=>null,setItem:()=>{}},console,URL,Blob:function(){}};
ctx.window.localStorage=ctx.localStorage; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(D+'linguagem-dados.js','utf8'),ctx);
vm.runInContext('var localStorage=window.localStorage;'+fs.readFileSync(D+'motor.js','utf8'),ctx);
const Mo=ctx.window.Motor;
let seed=MOD.seed; const rnd=()=>{ seed=(seed*1664525+1013904223)%4294967296; return seed/4294967296; };
const pick=a=>a[Math.floor(rnd()*a.length)];
const S=Mo.BASE.filter(s=>!['camisas','cruzes'].includes(s.name));
const PADS=Mo.PAD_BASE.filter(p=>p.id!=='lacosmao');
const frase=n=>{ const t=[]; for(let i=0;i<n;i++) t.push(rnd()<.14?{sp:1}:{s:pick(S).id}); return t; };
const out=[]; fs.mkdirSync(SAIDA,{recursive:true});
for(let i=0;i<MOD.n;i++){
  const [num,cols]=pick(Mo.PALETAS), c=[...cols], cor=k=>c[k%c.length], layers=[];
  layers.push(Mo.novaCamada({tipo:'padrao',id:pick(PADS).id,cor:cor(1),esc:+(0.3+rnd()*0.8).toFixed(2),tr:+(1.5+rnd()*2.5).toFixed(1),gap:Math.floor(rnd()*30),rot:pick([0,0,0,90,45])}));
  if(i>=MOD.n/2) layers.push(Mo.novaCamada({tipo:'frase',t:frase(80+Math.floor(rnd()*140)),cor:cor(2),esc:+(0.04+rnd()*0.07).toFixed(3),tr:+(2+rnd()*2).toFixed(1),gap:Math.floor(4+rnd()*14),arr:pick(['faixa','meio'])}));
  const m={id:'pr-'+MOD.id+'-'+String(i+1).padStart(2,'0'),name:MOD.nome+' · Wada nº '+num,fundo:c[0],layers,marcas:[]};
  out.push({m,num,cols});
  const dir=path.join(SAIDA,m.id); fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(`${dir}/frente.svg`,Mo.mixSVG(m,MOD.v[0]).svg);
  fs.writeFileSync(`${dir}/costas.svg`,Mo.mixSVG(m,MOD.v[1]).svg);
  fs.writeFileSync(`${dir}/tecido.svg`,Mo.mixSVG(m,'tecido',900,560).svg);
}
fs.writeFileSync(path.join(SAIDA,'polos.json'),JSON.stringify(out));
console.log('ok',out.length);
