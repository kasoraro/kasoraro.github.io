const fs=require('fs'), vm=require('vm');
const path=require('path'); const D=path.join(__dirname,'..','design-room')+'/'; const SAIDA=path.join(__dirname,'saida');
const ctx={window:{},localStorage:{getItem:()=>null,setItem:()=>{}},console,URL,Blob:function(){}};
ctx.window.localStorage=ctx.localStorage; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(D+'linguagem-dados.js','utf8').replace(/window\./g,'window.'),ctx);
vm.runInContext('var localStorage=window.localStorage;'+fs.readFileSync(D+'motor.js','utf8'),ctx);
const Mo=ctx.window.Motor;
let seed=20261129; const rnd=()=>{ seed=(seed*1664525+1013904223)%4294967296; return seed/4294967296; };
const pick=a=>a[Math.floor(rnd()*a.length)];
const lum=h=>{ const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4); return .2126*v[0]+.7152*v[1]+.0722*v[2]; };
const S=Mo.BASE.filter(s=>!['camisas','cruzes'].includes(s.name));
const PADS=Mo.PAD_BASE.filter(p=>p.id!=='lacosmao');
function frase(n){ const t=[]; for(let i=0;i<n;i++){ t.push(rnd()<.14?{sp:1}:{s:pick(S).id}); } return t; }
const letras=['TT','Tt','tt','obg']; const out=[];
for(let i=0;i<30;i++){
  const [num,cols]=pick(Mo.PALETAS); const c=[...cols];
  const fundo=c[0], cor=k=>c[k%c.length];
  const layers=[];
  layers.push(Mo.novaCamada({tipo:'padrao',id:pick(PADS).id,cor:cor(1),esc:+(0.35+rnd()*0.9).toFixed(2),tr:+(1.5+rnd()*2.5).toFixed(1),gap:Math.floor(rnd()*30),rot:pick([0,0,0,90,45])}));
  layers.push(Mo.novaCamada({tipo:'frase',t:frase(90+Math.floor(rnd()*160)),cor:cor(2),esc:+(0.045+rnd()*0.09).toFixed(3),tr:+(2+rnd()*2).toFixed(1),gap:Math.floor(4+rnd()*14),arr:pick(['faixa','meio'])}));
  if(rnd()<.6) layers.push(Mo.novaCamada({tipo:'frase',t:frase(60+Math.floor(rnd()*120)),cor:cor(3),esc:+(0.03+rnd()*0.05).toFixed(3),tr:2,gap:Math.floor(2+rnd()*10),rot:pick([0,90,45,-30]),op:.85}));
  const escuro=lum(fundo)<.32, txt=letras[i%4];
  const marca={vista:'frente',tipo:'texto',txt,fonte:'times',cor:escuro?'#ffffff':'#000000',contorno:escuro?'#000000':'#ffffff',cw:5,tam:txt.length===3?40:36,x:50,y:42,rot:0};
  const m={id:'pr-tt-'+String(i+1).padStart(2,'0'),name:txt+' · Wada nº '+num,fundo,layers,marcas:[marca]};
  out.push({m,num,cols});
  const dir=path.join(SAIDA,m.id); fs.mkdirSync(dir,{recursive:true});
  for(const v of ['frente','costas']) fs.writeFileSync(`${dir}/${v}.svg`,Mo.mixSVG(m,v).svg);
  fs.writeFileSync(`${dir}/tecido.svg`,Mo.mixSVG(m,'tecido',900,560).svg);
}
// chapéu original (xadrez laranja/cinza) como mistura editável
const ck='<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"><rect width="18" height="18" fill="#E8492A"/><rect width="9" height="9" fill="#B8BEC6"/><rect x="9" y="9" width="9" height="9" fill="#B8BEC6"/></svg>';
const hat={id:'pr-chapeu',name:'chapéu xadrez laranja',fundo:'#E8492A',layers:[Mo.novaCamada({tipo:'imagem',src:'data:image/svg+xml;base64,'+Buffer.from(ck).toString('base64'),tw:18,th:18,esc:1})],marcas:[]};
const hd=path.join(SAIDA,'pr-chapeu'); fs.mkdirSync(hd,{recursive:true});
for(const v of ['chapeu-frente','chapeu','chapeu-costas']) fs.writeFileSync(`${hd}/${v}.svg`,Mo.mixSVG(hat,v).svg);
fs.writeFileSync(`${hd}/tecido.svg`,Mo.mixSVG(hat,'tecido',900,560).svg);
fs.writeFileSync(path.join(SAIDA,'prontas.json'),JSON.stringify({tt:out,hat}));
console.log('ok',out.map(o=>o.m.marcas[0].txt+':'+o.m.marcas[0].cor).join(' '));
