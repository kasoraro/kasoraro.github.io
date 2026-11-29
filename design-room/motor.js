/* motor do design room: dados e desenho de símbolos, frases, padrões e misturas.
   Usado pelo board (index.html) e pelo arquivo (arquivo.html). Precisa de linguagem-dados.js antes. */
(function(){
'use strict';
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
const BASE=window.SIMBOLOS||[], PAD_BASE=window.PADROES||[], PALETAS=window.PALETAS||[], CAMISETA=window.CAMISETA||{};
const L={};
function carregar(){ const d=store.get('dr.lang',null)||{}; L.custom=d.custom||[]; L.keys=d.keys||null; L.frases=d.frases||[]; L.mixes=d.mixes||[]; L.texto=d.texto||[]; L.favs=d.favs||[];
  if(!L.keys){ L.keys={}; const ks='abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''); BASE.forEach((s,i)=>{ if(ks[i]) L.keys[ks[i]]=s.id; }); salvar(); } }
function salvar(){ return store.set('dr.lang',{custom:L.custom,keys:L.keys,frases:L.frases,mixes:L.mixes,texto:L.texto,favs:L.favs}); }
carregar();
const SW=6;
const ALL=()=>[...BASE,...L.custom];
const byId=id=>ALL().find(s=>s.id===id);
const keyOf=id=>Object.keys(L.keys).find(k=>L.keys[k]===id)||'';

function symInner(s,cor,sw,prof){
  prof=prof||0; if(!s||prof>6) return '';
  if(s.layers) return s.layers.map(l=>{ const t=byId(l.id); if(!t) return '';
    return `<g transform="translate(${l.x} ${l.y}) rotate(${l.r||0}) scale(${(l.fx?-1:1)*l.s} ${(l.fy?-1:1)*l.s}) translate(-50 -50)">${symInner(t,cor,sw/Math.max(.2,l.s),prof+1)}</g>`; }).join('');
  return s.d.map(d=>`<path d="${d}" fill="none" stroke="${cor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
    + s.dots.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`).join('');
}
function vb(s,fit){ if(fit&&s.bb){ const [x,y,w,h]=s.bb, m=Math.max(w,h,24), cx=x+w/2, cy=y+h/2; return `${cx-m/2} ${cy-m/2} ${m} ${m}`; } return '0 0 100 100'; }
function symSVG(s,o){ o=o||{}; let sw=o.sw||SW; if(o.fit&&s.bb){ const m=Math.max(s.bb[2],s.bb[3],24); sw=sw*Math.max(.35,m/100); }
  return `<svg ${o.xmlns?'xmlns="http://www.w3.org/2000/svg" ':''}viewBox="${vb(s,o.fit)}" ${o.attrs||'aria-hidden="true"'}>${symInner(s,o.cor||'#111',sw)}</svg>`; }
function bboxCustom(s){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  s.layers.forEach(l=>{ const t=byId(l.id); if(!t) return; const b=t.bb||[0,0,100,100], k=l.s;
    [[b[0],b[1]],[b[0]+b[2],b[1]],[b[0],b[1]+b[3]],[b[0]+b[2],b[1]+b[3]]].forEach(([x,y])=>{ x=(x-50)*k*(l.fx?-1:1); y=(y-50)*k*(l.fy?-1:1); const a=(l.r||0)*Math.PI/180;
      const X=l.x+x*Math.cos(a)-y*Math.sin(a), Y=l.y+x*Math.sin(a)+y*Math.cos(a); x0=Math.min(x0,X);y0=Math.min(y0,Y);x1=Math.max(x1,X);y1=Math.max(y1,Y); }); });
  return x0<1e9?[x0,y0,x1-x0,y1-y0]:[0,0,100,100]; }

/* frases */
const fraseById=id=>L.frases.find(f=>f.id===id);
function fraseSVG(tokens,o){
  o=Object.assign({tam:100,esp:0,cor:'#111',sw:SW,fundo:'transparent'},o||{});
  const lines=[[]]; tokens.forEach(t=>{ if(t.nl) lines.push([]); else lines[lines.length-1].push(t); });
  const adv=t=>t.sp?o.tam*.5+o.esp:o.tam+o.esp;
  const W=Math.max(o.tam,...lines.map(l=>l.reduce((s,t)=>s+adv(t),0)-o.esp)), H=lines.length*o.tam*1.15;
  let inner=''; lines.forEach((l,li)=>{ let x=0; l.forEach(t=>{ if(!t.sp){ const s=byId(t.s); if(s) inner+=`<g transform="translate(${x} ${li*o.tam*1.15}) scale(${o.tam/100})">${symInner(s,o.cor,o.sw)}</g>`; } x+=adv(t); }); });
  return {W,H,inner,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 ${W+20} ${H+20}" width="${Math.round(W+20)}" height="${Math.round(H+20)}">${o.fundo&&o.fundo!=='transparent'?`<rect x="-10" y="-10" width="${W+20}" height="${H+20}" fill="${o.fundo}"/>`:''}${inner}</svg>`};
}

/* padrões e misturas */
const PRONTAS=window.MISTURAS_PRONTAS||[];
const PAD=()=>[...PAD_BASE,...L.mixes.map(m=>({id:m.id,name:m.name,mix:m,kind:'mistura'})),...PRONTAS.map(m=>({id:m.id,name:m.name,mix:m,kind:'pronta'}))];
const padById=id=>PAD().find(p=>p.id===id);
function padTile(p,cor,sw){ return p.d.map(d=>`<path d="${d}" fill="none" stroke="${cor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')+p.dots.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`).join(''); }
function novaCamada(o){ return Object.assign({tipo:'padrao',id:'bolhas',cor:'#111111',esc:1,tr:3,gap:20,dx:0,dy:0,rot:0,arr:'faixa',op:1},o); }
let uidN=0;
function layerDefs(l,i,uid){
  let W,H,inner;
  if(l.tipo==='padrao'){ const p=padById(l.id); if(!p||p.mix) return null; W=p.w; H=p.h+(p.kind==='textura'?0:l.gap); inner=padTile(p,l.cor,p.mao?l.tr*.5:l.tr); }
  else if(l.tipo==='simbolo'){ const s=byId(l.id); if(!s) return null; const c=100+l.gap; W=c; H=c; const g=`<g transform="translate(${l.gap/2} ${l.gap/2})">${symInner(s,l.cor,l.tr*2)}</g>`;
    if(l.arr==='meio'){ W=c*2; H=c*2; inner=g+`<g transform="translate(${c} ${c})">${g}</g>`; } else if(l.arr==='alterna'){ W=c*2; inner=g+`<g transform="translate(${c*2} 0) scale(-1 1)">${g}</g>`; } else inner=g; }
  else if(l.tipo==='frase'){ const f=l.t?{t:l.t}:fraseById(l.fid); if(!f) return null; const fs=fraseSVG(f.t,{tam:100,esp:6,cor:l.cor,sw:l.tr*2}); W=fs.W+40; H=fs.H+l.gap; inner=`<g transform="translate(20 ${l.gap/2})">${fs.inner}</g>`;
    if(l.arr==='meio'){ inner+=`<g transform="translate(${20-W/2} ${H+l.gap/2})">${fs.inner}</g><g transform="translate(${20+W/2} ${H+l.gap/2})">${fs.inner}</g>`; H*=2; } }
  else if(l.tipo==='imagem'){ W=l.tw||200; H=l.th||200; inner=`<image href="${l.src}" width="${W}" height="${H}"/>`; }
  else return null;
  const id=`L${uid}_${i}`;
  return {def:`<pattern id="${id}" width="${W}" height="${H}" patternUnits="userSpaceOnUse" patternTransform="translate(${l.dx||0} ${l.dy||0}) rotate(${l.rot||0}) scale(${l.esc})">${inner}</pattern>`, fill:`url(#${id})`};
}
function renderMix(m,W,H){ const uid=++uidN; const ds=m.layers.map((l,i)=>layerDefs(l,i,uid));
  return `<defs>${ds.filter(Boolean).map(d=>d.def).join('')}</defs>${m.fundo&&m.fundo!=='transparent'?`<rect width="${W}" height="${H}" fill="${m.fundo}"/>`:''}${ds.map((d,i)=>d?`<rect width="${W}" height="${H}" fill="${d.fill}" opacity="${m.layers[i].op??1}"/>`:'').join('')}`; }
const OUT={frente:'M250,58 L170,80 L72,206 L146,258 L178,214 L172,480 L428,480 L422,214 L454,258 L528,206 L430,80 L350,58 C342,106 258,106 250,58 Z M250,58 Q300,70 350,58 C342,106 258,106 250,58Z',
  costas:'M250,58 L170,80 L72,206 L146,258 L178,214 L172,480 L428,480 L422,214 L454,258 L528,206 L430,80 L350,58 Q300,50 250,58 Z'};
/* vistas de peça: camiseta frente/costas e chapéu lateral/frente */
const CHAPEU=window.CHAPEU||{};
const POLO=window.POLO||{};
const VISTAS={
  frente:{nome:'camiseta frente',vb:[0,30,600,470],clip:OUT.frente,linhas:()=>CAMISETA.frente||''},
  costas:{nome:'camiseta costas',vb:[0,30,600,470],clip:OUT.costas,linhas:()=>CAMISETA.costas||''},
  'chapeu-costas':{nome:'chapéu costas',vb:(CHAPEU['chapeu-costas']||{}).vb||[130,96,240,494],clip:(CHAPEU['chapeu-costas']||{}).clip||'',linhas:()=>(CHAPEU['chapeu-costas']||{}).overlay||''},
  chapeu:{nome:'chapéu lado',vb:(CHAPEU.chapeu||{}).vb||[126,112,262,490],clip:(CHAPEU.chapeu||{}).clip||'',linhas:()=>(CHAPEU.chapeu||{}).overlay||''},
  'chapeu-frente':{nome:'chapéu frente',vb:(CHAPEU['chapeu-frente']||{}).vb||[130,96,240,494],clip:(CHAPEU['chapeu-frente']||{}).clip||'',linhas:()=>(CHAPEU['chapeu-frente']||{}).overlay||''},
  ...Object.fromEntries(Object.keys(POLO).map(k=>[k,{nome:{'polo-frente':'polo frente','polo-costas':'polo costas','polo-longa-frente':'polo manga longa frente','polo-longa-costas':'polo manga longa costas','longa-frente':'manga longa frente','longa-costas':'manga longa costas'}[k]||k,vb:POLO[k].vb,clip:POLO[k].clip,linhas:()=>POLO[k].overlay||''}]))
};
const PRESETS={
  frente:[['peito',50,36],['peito esquerdo',62,30],['centro',50,55],['barra',50,86],['manga',14,48]],
  costas:[['nuca',50,22],['centro',50,50],['barra',50,86]],
  chapeu:[['lateral',52,22],['aba',50,72]],
  'chapeu-frente':[['testa',50,16],['aba esquerda',20,70],['aba direita',80,70]],
  'polo-frente':[['peito esquerdo',64,34],['centro',50,55],['barra',50,86],['manga',14,48]],
  'polo-costas':[['nuca',50,22],['centro',50,50],['barra',50,86]],
  'polo-longa-frente':[['peito esquerdo',64,34],['centro',50,55],['barra',50,86],['manga',12,62]],
  'polo-longa-costas':[['nuca',50,22],['centro',50,50],['barra',50,86]],
  'longa-frente':[['peito',50,36],['peito esquerdo',62,30],['centro',50,55],['barra',50,86],['manga',12,62]],
  'longa-costas':[['nuca',50,22],['centro',50,50],['barra',50,86]],
  'chapeu-costas':[['nuca',50,22],['aba esquerda',20,70],['aba direita',80,70]]
};
function tamVista(v){ if(!v||v==='tecido') return {w:520,h:360}; const b=VISTAS[v].vb, k=(v.startsWith('chapeu')?520:423)/b[3]; return {w:Math.round(b[2]*k),h:Math.round(b[3]*k)}; }
/* textos e estampas posicionados na peça (x,y em % da vista; tam em % da largura) */
function marcaSVG(mc,vb){
  const W=vb[2], H=vb[3], x=vb[0]+W*mc.x/100, y=vb[1]+H*mc.y/100, tam=W*mc.tam/100;
  if(mc.tipo==='frase'||mc.fonte==='simbolos'){
    const toks=mc.t||[...String(mc.txt||'')].map(ch=>ch==='\n'?{nl:1}:ch===' '?{sp:1}:(L.keys[ch]?{s:L.keys[ch]}:null)).filter(Boolean);
    if(!toks.length) return ''; const f=fraseSVG(toks,{cor:mc.cor,sw:mc.sw||7}); const k=tam/Math.max(f.W,1);
    return `<g transform="translate(${x} ${y}) rotate(${mc.rot||0}) scale(${k}) translate(${-f.W/2} ${-f.H/2})">${f.inner}</g>`;
  }
  const fam={'times':"'Times New Roman',Times,'Liberation Serif',serif",'pesada':"'Arial Black','Archivo Black',Arial,sans-serif",'helvetica':"'Helvetica Neue',Helvetica,Arial,sans-serif",'serif':"Georgia,'Times New Roman',serif",'mono':"'Courier New',Courier,monospace"}[mc.fonte||'pesada'];
  const linhas=String(mc.txt||'').split('\n'); const fs=tam/Math.max(...linhas.map(l=>l.length),1)*1.7;
  return `<g transform="translate(${x} ${y}) rotate(${mc.rot||0})"><text text-anchor="middle" font-family="${fam}" font-weight="${mc.fonte==='helvetica'||mc.peso==='bold'?700:400}" font-size="${fs}" fill="${mc.cor}"${mc.contorno?` stroke="${mc.contorno}" stroke-width="${fs*(mc.cw??4)/100}" paint-order="stroke" stroke-linejoin="round"`:''} letter-spacing="${(mc.esp||0)*fs/100}">${linhas.map((l,i)=>`<tspan x="0" y="${(i-(linhas.length-1)/2)*fs*1.05+fs*.35}">${l.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</tspan>`).join('')}</text></g>`;
}
/* devolve {W,H,svg} de uma mistura: vista 'tecido' (retângulo) ou uma peça */
function mixSVG(m,vista,W,H){
  if(!vista||vista==='tecido'||!VISTAS[vista]){ W=W||900; H=H||560; return {W,H,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none">${renderMix(m,W,H)}</svg>`}; }
  const V=VISTAS[vista], vb=V.vb, uid=++uidN, ds=m.layers.map((l,i)=>layerDefs(l,i,uid));
  const marcas=(m.marcas||[]).filter(mc=>mc.vista===vista).map(mc=>marcaSVG(mc,vb)).join('');
  const x0=vb[0]-10,y0=vb[1]-10,x1=vb[0]+vb[2]+10,y1=vb[1]+vb[3]+10;
  return {W:vb[2],H:vb[3],svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vb[2]*1.5}" height="${vb[3]*1.5}"><defs>${ds.filter(Boolean).map(d=>d.def).join('')}<clipPath id="tee${uid}">${(Array.isArray(V.clip)?V.clip:[V.clip]).map(c=>`<path d="${c}"/>`).join("")}</clipPath></defs><g clip-path="url(#tee${uid})"><rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="${m.fundo&&m.fundo!=='transparent'?m.fundo:'#ffffff'}"/>${ds.map((d,i)=>d?`<rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="${d.fill}" opacity="${m.layers[i].op??1}"/>`:'').join('')}${marcas}</g>${V.linhas()}</svg>`};
}
/* mistura ao acaso: troca padrões, frases miúdas e paleta, mas mantém os textos (marcas) e ajusta o contraste deles */
function lum(h){ if(!/^#[0-9a-f]{6}$/i.test(h||'')) return 1; const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4); return .2126*v[0]+.7152*v[1]+.0722*v[2]; }
function misturaAoAcaso(base){
  const r=Math.random, pick=a=>a[Math.floor(r()*a.length)];
  const S=BASE.filter(x=>!['camisas','cruzes'].includes(x.name)), P=PAD_BASE.filter(p=>p.id!=='lacosmao');
  const frase=n=>{ const t=[]; for(let i=0;i<n;i++) t.push(r()<.14?{sp:1}:{s:pick(S).id}); return t; };
  const c=[...paletaAoAcaso()], cor=k=>c[k%c.length];
  const layers=[novaCamada({tipo:'padrao',id:pick(P).id,cor:cor(1),esc:+(0.35+r()*0.9).toFixed(2),tr:+(1.5+r()*2.5).toFixed(1),gap:Math.floor(r()*30),rot:pick([0,0,0,90,45])})];
  const q=r();
  if(q<.75) layers.push(novaCamada({tipo:'frase',t:frase(90+Math.floor(r()*160)),cor:cor(2),esc:+(0.045+r()*0.09).toFixed(3),tr:+(2+r()*2).toFixed(1),gap:Math.floor(4+r()*14),arr:pick(['faixa','meio'])}));
  else layers.push(novaCamada({tipo:'simbolo',id:pick(S).id,cor:cor(2),esc:+(0.25+r()*0.5).toFixed(2),gap:20+Math.floor(r()*100),arr:pick(['faixa','meio','alterna'])}));
  if(r()<.55) layers.push(novaCamada({tipo:'frase',t:frase(60+Math.floor(r()*120)),cor:cor(3),esc:+(0.03+r()*0.05).toFixed(3),tr:2,gap:Math.floor(2+r()*10),rot:pick([0,90,45,-30]),op:.85}));
  const m={fundo:c[0],layers,marcas:JSON.parse(JSON.stringify((base&&base.marcas)||[]))};
  const escuro=lum(m.fundo)<.32;
  m.marcas.forEach(mc=>{ if(mc.tipo==='frase') return; if(mc.contorno||mc.cor==='#000000'||mc.cor==='#ffffff'||mc.cor==='#111111'){ mc.cor=escuro?'#ffffff':'#000000'; if(mc.contorno) mc.contorno=escuro?'#000000':'#ffffff'; } });
  return m;
}
function paletaAoAcaso(){ return PALETAS[Math.floor(Math.random()*PALETAS.length)][1]; }
function aplicarPaleta(m,cols){ m.fundo=cols[0]; m.layers.forEach((l,i)=>l.cor=cols[(i+1)%cols.length]); return m; }
function novoNumero(){ return Math.max(0,...ALL().map(s=>s.n))+1; }

/* imagem */
const cacheImg={};
async function embedImagens(svg){
  const urls=[...new Set([...svg.matchAll(/href="([^"#][^"]*)"/g)].map(m=>m[1]).filter(u=>!u.startsWith('data:')))];
  for(const u of urls){ if(!cacheImg[u]){ try{ const b=await (await fetch(u)).blob(); cacheImg[u]=await new Promise(r=>{ const f=new FileReader(); f.onload=()=>r(f.result); f.readAsDataURL(b); }); }catch(e){ cacheImg[u]=u; } }
    svg=svg.split(`href="${u}"`).join(`href="${cacheImg[u]}"`); }
  return svg;
}
async function svgParaPNG(svg,w,h,max){ svg=await embedImagens(svg); return new Promise((res,rej)=>{ const im=new Image(); const u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  im.onload=()=>{ const c=document.createElement('canvas'); const k=Math.min(1,(max||4000)/Math.max(w,h)); c.width=Math.round(w*k); c.height=Math.round(h*k); c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/png')); };
  im.onerror=e=>{ URL.revokeObjectURL(u); rej(e); }; im.src=u; }); }
function baixar(txt,nome,tipo){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type:tipo})); a.download=nome; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),3000); }

/* um item do board como svg independente: {W,H,svg} */
function itemSVG(it,vista){
  if(it.type==='mix') return mixSVG(it.mix,vista||it.vista,vista&&vista!==it.vista?900:Math.round(it.w),vista&&vista!==it.vista?560:Math.round(it.h));
  if(it.type==='sym'){ const s=byId(it.sid); if(!s) return null; return {W:600,H:600,svg:symSVG(s,{fit:true,cor:it.cor,sw:it.sw,xmlns:true}).replace('<svg ','<svg width="600" height="600" ')}; }
  if(it.type==='frase'){ const f=fraseSVG(it.t,{cor:it.cor,sw:it.sw,esp:it.esp||0}); return {W:f.W+20,H:f.H+20,svg:f.svg}; }
  if(it.type==='img'){ const W=Math.round(it.w*2),H=Math.round(it.h*2); return {W,H,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><image href="${it.src}" width="${W}" height="${H}"/></svg>`,src:it.src}; }
  return null;
}
/* board: colocar um item no board atual (usado pelo arquivo) */
function paraBoard(item){
  const meta=store.get('dr.boards',null)||{list:[{id:'b1',name:'moodboard 1'}],cur:'b1'}; store.set('dr.boards',meta);
  const B=store.get('dr.board.'+meta.cur,{items:[],view:{x:80,y:80,z:.6},seq:1});
  const v=B.view, cx=(700-v.x)/v.z, cy=(420-v.y)/v.z;
  item.x=cx-item.w/2+(Math.random()-.5)*60; item.y=cy-item.h/2+(Math.random()-.5)*60; item.rot=0; item.id='i'+(B.seq++); item.z=B.items.reduce((m,i)=>Math.max(m,i.z||0),0)+1;
  B.items.push(item);
  return store.set('dr.board.'+meta.cur,B) ? ((meta.list.find(b=>b.id===meta.cur)||{}).name||'board') : null;
}

/* imagens grandes do board ficam no IndexedDB (o localStorage só guarda uma referência idb:…) */
const imgs=(()=>{
  const cache=new Map(), salvos=new Set(), porSrc=new Map(); let db=null, pronto=null;
  const abrir=()=>new Promise(res=>{ try{ const r=indexedDB.open('dr-imagens',1); r.onupgradeneeded=()=>r.result.createObjectStore('img'); r.onsuccess=()=>res(r.result); r.onerror=()=>res(null); }catch(e){ res(null); } });
  function init(){ if(pronto) return pronto; pronto=abrir().then(d=>{ db=d; if(!db) return; return new Promise(res=>{ const t=db.transaction('img'), st=t.objectStore('img'), q=st.openCursor();
    q.onsuccess=()=>{ const c=q.result; if(c){ cache.set(c.key,c.value); porSrc.set(c.value,c.key); salvos.add(c.key); c.continue(); } else res(); }; q.onerror=()=>res(); }); })
    .then(()=>{ const N=window.Nuvem; if(db&&N&&N.ativa) return N.imagens(cache,(k,v)=>{ cache.set(k,v); porSrc.set(v,k); salvos.add(k); try{ db.transaction('img','readwrite').objectStore('img').put(v,k); }catch(e){} }); }); return pronto; }  /* nuvem: baixa as imagens que faltam neste aparelho */
  function chave(s){ let h=2166136261; const n=s.length, passo=Math.max(1,Math.floor(n/4000)); for(let i=0;i<n;i+=passo){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return 'k'+n.toString(36)+(h>>>0).toString(36); }
  function guardar(src){ const k=porSrc.get(src)||chave(src); cache.set(k,src); porSrc.set(src,k); if(db&&!salvos.has(k)){ salvos.add(k); try{ db.transaction('img','readwrite').objectStore('img').put(src,k); }catch(e){ salvos.delete(k); } const N=window.Nuvem; if(N&&N.ativa) N.imagemNova(k,src); } return 'idb:'+k; }
  const grande=s=>typeof s==='string'&&s.startsWith('data:')&&s.length>8000;
  function desidratar(B){ if(!db) return B; return Object.assign({},B,{items:(B.items||[]).map(i=>grande(i.src)?Object.assign({},i,{src:guardar(i.src)}):i)}); }
  function hidratarItem(i){ if(typeof i.src==='string'&&i.src.startsWith('idb:')){ const v=cache.get(i.src.slice(4)); if(v) i.src=v; } return i; }
  function hidratar(B){ (B.items||[]).forEach(hidratarItem); return B; }
  return {init,desidratar,hidratar,hidratarItem,get ok(){ return !!db; }};
})();
/* categorias de peça */
const SUBS=['camiseta','polo','camisa','regata','moletom','jaqueta','calça','short','saia','vestido','sapato','touca','boné','chapéu','óculos','anel','colar','brinco','bolsa','cinto','acessório','fit','arte'];
const subNome=k=>k==='arte'?'arte / design':k==='roupa'?'roupa (geral)':k;
/* looks salvos no guarda-roupa (imagem no IndexedDB, resto no localStorage) */
const looks={
  listar(){ return store.get('dr.looks',[]); },
  async salvar(dataURL,estado,vista){ await imgs.init(); const ref=imgs.desidratar({items:[{src:dataURL}]}).items[0].src;
    const L=looks.listar(), n=L.length+1, l={id:'look'+Date.now(),nome:'look '+n,data:Date.now(),vista,img:ref,estado}; L.unshift(l);
    return store.set('dr.looks',L)?l:null; },
  apagar(id){ store.set('dr.looks',looks.listar().filter(l=>l.id!==id)); },
  renomear(id,nome){ const L=looks.listar(), l=L.find(x=>x.id===id); if(l){ l.nome=nome; store.set('dr.looks',L); } },
  src(l){ return imgs.hidratarItem({src:l.img}).src; }
};
/* favoritas */
const isFav=id=>L.favs.includes(id);
function fav(id){ if(isFav(id)) L.favs=L.favs.filter(x=>x!==id); else L.favs.push(id); salvar(); return isFav(id); }
/* divisória arrastável: muda uma variável CSS e lembra o tamanho */
function divisoria(handle,o){
  const alvo=o.alvo||document.documentElement, k='dr.div.'+o.nome;
  const aplicar=v=>{ v=Math.max(o.min,Math.min(o.max(),v)); alvo.style.setProperty(o.var,v+'px'); return v; };
  const salvo=store.get(k,null); if(salvo!=null) aplicar(salvo);
  handle.setAttribute('role','separator'); handle.setAttribute('aria-orientation',o.eixo==='x'?'vertical':'horizontal'); handle.tabIndex=0;
  handle.title=(handle.title||'')+(handle.title?' · ':'')+'arraste para ajustar · duplo clique volta ao padrão';
  let st=null;
  handle.addEventListener('pointerdown',e=>{ e.preventDefault(); handle.setPointerCapture(e.pointerId); st={p:o.eixo==='x'?e.clientX:e.clientY,v:o.atual()}; document.body.classList.add('arrastando-div'); });
  handle.addEventListener('pointermove',e=>{ if(!st) return; const d=(o.eixo==='x'?e.clientX:e.clientY)-st.p; const v=aplicar(st.v+d*(o.inverso?-1:1)); store.set(k,v); o.mudou&&o.mudou(v); });
  const fim=()=>{ st=null; document.body.classList.remove('arrastando-div'); };
  handle.addEventListener('pointerup',fim); handle.addEventListener('pointercancel',fim);
  handle.addEventListener('dblclick',()=>{ alvo.style.removeProperty(o.var); try{ localStorage.removeItem(k); }catch(e){} o.mudou&&o.mudou(); });
  handle.addEventListener('keydown',e=>{ const s=e.shiftKey?40:12; let d=0; if(e.key==='ArrowLeft'||e.key==='ArrowUp') d=-s; if(e.key==='ArrowRight'||e.key==='ArrowDown') d=s; if(!d) return; e.preventDefault(); const v=aplicar(o.atual()+d*(o.inverso?-1:1)); store.set(k,v); o.mudou&&o.mudou(v); });
}
/* vista de uma peça do acervo: camiseta, chapéu ou polo */
function vistaDe(a,lado){ const c=lado==='costas'||lado==='back'; if(a&&a.peca==='chapeu') return c?'chapeu-costas':'chapeu-frente'; if(a&&a.peca==='polo') return c?'polo-costas':'polo-frente'; if(a&&a.peca==='polo-longa') return c?'polo-longa-costas':'polo-longa-frente'; if(a&&a.peca==='manga-longa') return c?'longa-costas':'longa-frente'; return c?'costas':'frente'; }
window.Motor={vistaDe,looks,SUBS,subNome,imgs,isFav,fav,divisoria,misturaAoAcaso,lum,VISTAS,PRESETS,tamVista,marcaSVG,itemSVG,embedImagens,store,L,carregar,salvar,BASE,PAD_BASE,PALETAS,CAMISETA,SW,ALL,byId,keyOf,symInner,vb,symSVG,bboxCustom,fraseById,fraseSVG,PAD,padById,padTile,novaCamada,layerDefs,renderMix,mixSVG,OUT,paletaAoAcaso,aplicarPaleta,novoNumero,svgParaPNG,baixar,paraBoard};
})();
