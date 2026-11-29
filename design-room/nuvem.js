/* nuvem do design room: login com Google (Supabase), dados e imagens iguais em todos os aparelhos,
   e acervo numa pasta privada (servido pelo sw.js). Precisa de nuvem-config.js e do supabase-js antes.
   Sem configuração, window.Nuvem.ativa = false e as páginas seguem com a senha antiga.

   Como funciona:
   - toda gravação no localStorage de uma chave sincronizada (dr.boards, dr.board.*, dr.lang, dr.guarda,
     dr.autoral) continua instantânea no navegador e entra numa fila (dr.nuvem.pend) que sobe ~2 s depois;
   - ao abrir, a página primeiro sobe a fila e depois baixa o que mudou em outro aparelho (vale o último
     que salvou; o que está na fila deste aparelho ganha);
   - na primeira vez num aparelho, a nuvem ganha; o que só existe aqui sobe;
   - imagens do IndexedDB (idb:<chave>) vão para design-room/img/<chave> e descem quando faltam. */
(function(){
'use strict';
const C = window.NUVEM_CONFIG || {};
const ativa = !!(C.url && C.chave && window.supabase && window.localStorage);
const BUCKET = 'design-room';
/* sobe toda chave dr.* menos as que são do aparelho (login, tamanhos de painel, área de transferência, aba aberta) */
const LOCAIS = /^dr\.(ok|nuvem\..*|div\..*|mini|nav|ver|lang\.ver|mix\.editar|clip.*)$/;
const SINC = k => typeof k==='string' && k.startsWith('dr.') && !LOCAIS.test(k);

if (!ativa){ window.Nuvem = { ativa:false }; return; }

const LS = window.localStorage;
const origSet = Storage.prototype.setItem, origRem = Storage.prototype.removeItem;
const raw = {
  get(k){ try{ return LS.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ origSet.call(LS,k,v); return true; }catch(e){ return false; } },
  rem(k){ try{ origRem.call(LS,k); }catch(e){} },
};
const J = { get(k,d){ const v=raw.get(k); if(v==null) return d; try{ return JSON.parse(v); }catch(e){ return d; } }, set(k,v){ return raw.set(k,JSON.stringify(v)); } };
const chavesSinc = () => { const r=[]; for(let i=0;i<LS.length;i++){ const k=LS.key(i); if(SINC(k)) r.push(k); } return r; };

const sb = window.supabase.createClient(C.url, C.chave, { auth:{ flowType:'pkce', persistSession:true, autoRefreshToken:true, detectSessionInUrl:true } });

let user = null, dono = false, ligado = false;   // ligado = já pode marcar mudanças para subir
let resolverPronto; const pronto = new Promise(r => resolverPronto = r);   // resolve com true quando login + 1ª descida terminaram

/* ---------- fila do que mudou neste aparelho ---------- */
const pend = new Set(J.get('dr.nuvem.pend', []));
const gravarPend = () => J.set('dr.nuvem.pend', [...pend]);
let tSubir = null;
function marcar(k){ pend.add(k); gravarPend(); clearTimeout(tSubir); tSubir = setTimeout(subir, 2000); }
Storage.prototype.setItem = function(k, v){ origSet.call(this, k, v); if (this===LS && ligado && SINC(k)) marcar(k); };
Storage.prototype.removeItem = function(k){ origRem.call(this, k); if (this===LS && ligado && SINC(k)) marcar(k); };

/* ---------- aviso discreto (só quando algo pede atenção) ---------- */
let avisoEl = null;
function aviso(txt, acao){
  if (!document.body) return;
  if (!avisoEl){ avisoEl = document.createElement('button'); avisoEl.type='button'; avisoEl.id='nuvemAviso';
    avisoEl.style.cssText='position:fixed;left:12px;bottom:12px;z-index:9999;font:11px/1 Helvetica,Arial,sans-serif;padding:8px 12px;border-radius:999px;border:1px solid #111;background:#fff;color:#111;cursor:pointer';
    document.body.appendChild(avisoEl); }
  if (!txt){ avisoEl.hidden = true; return; }
  avisoEl.hidden = false; avisoEl.textContent = txt; avisoEl.onclick = acao || (() => { avisoEl.hidden = true; });
}

/* ---------- subir ---------- */
let subindo = false, falhas = 0;
async function subir(){
  if (!user || !dono || subindo || !pend.size) return;
  subindo = true; clearTimeout(tSubir); tSubir = null;
  try{
    const ks = [...pend];
    for (let i=0; i<ks.length; i+=10){
      const lote = ks.slice(i, i+10).map(k => ({ user_id:user.id, chave:k, valor:raw.get(k) }));
      const { error } = await sb.from('dados').upsert(lote, { onConflict:'user_id,chave' });
      if (error) throw error;
      lote.forEach(r => { if (raw.get(r.chave) === r.valor) pend.delete(r.chave); });
      gravarPend();
    }
    falhas = 0; if (avisoEl && avisoEl.dataset.tipo==='erro') aviso('');
  }catch(e){
    falhas++; console.warn('[nuvem] não subiu', e);
    if (falhas >= 3){ aviso('sem nuvem · salvo neste aparelho', () => { aviso(''); subir(); }); if (avisoEl) avisoEl.dataset.tipo='erro'; }
  }finally{
    subindo = false; clearTimeout(tSubir);
    if (pend.size) tSubir = setTimeout(subir, falhas ? Math.min(60000, 5000 * falhas) : 2000);
  }
}
/* ao fechar a aba: tenta mandar o que faltou num pedido que sobrevive ao fechamento */
let tokenAtual = null;
addEventListener('pagehide', () => {
  if (!user || !dono || !pend.size || !tokenAtual) return;
  const corpo = JSON.stringify([...pend].map(k => ({ user_id:user.id, chave:k, valor:raw.get(k) })));
  if (corpo.length > 60000) return;   // grande demais para keepalive: sobe na próxima abertura
  try{ fetch(C.url + '/rest/v1/dados?on_conflict=user_id,chave', { method:'POST', keepalive:true, body:corpo,
    headers:{ apikey:C.chave, Authorization:'Bearer '+tokenAtual, 'Content-Type':'application/json', Prefer:'resolution=merge-duplicates,return=minimal' } }); }catch(e){}
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState==='hidden') subir(); else if (dono) verNovidades(); });

/* ---------- descer ---------- */
async function descer(primeira){
  const desde = primeira ? null : J.get('dr.nuvem.desde', null);
  const mudou = new Set(), remotas = new Set();
  let maior = desde, de = 0;
  for(;;){
    let q = sb.from('dados').select('chave,valor,atualizado').order('atualizado', { ascending:true }).range(de, de+199);
    if (desde) q = q.gte('atualizado', desde);
    const { data, error } = await q; if (error) throw error;
    data.forEach(r => {
      remotas.add(r.chave);
      if (!maior || r.atualizado > maior) maior = r.atualizado;
      if (pend.has(r.chave)) return;                       // mudou aqui e ainda não subiu: o daqui ganha
      const local = raw.get(r.chave);
      if (r.valor == null){ if (local != null){ raw.rem(r.chave); mudou.add(r.chave); } }
      else if (local !== r.valor){ if (raw.set(r.chave, r.valor)) mudou.add(r.chave); }
    });
    if (data.length < 200) break; de += 200;
  }
  if (maior) J.set('dr.nuvem.desde', maior);
  return { mudou, remotas };
}

/* ao voltar para a aba: se outro aparelho mexeu, oferece atualizar (não troca nada embaixo de você) */
let vendo = false;
async function verNovidades(){
  if (vendo || !dono) return; vendo = true;
  try{
    const desde = J.get('dr.nuvem.desde', null); if (!desde) return;
    const { data } = await sb.from('dados').select('chave,valor').gt('atualizado', desde).limit(200);
    const novas = (data||[]).filter(r => !pend.has(r.chave) && raw.get(r.chave) !== r.valor);
    if (novas.length) aviso('mudanças de outro aparelho · atualizar', async () => { aviso(''); await subir(); await descer(false); location.reload(); });
  }catch(e){} finally{ vendo = false; }
}

/* ---------- login ---------- */
async function guardarToken(sess){
  tokenAtual = sess ? sess.access_token : null;
  await idbKV('set', 'cfg', sess ? { url:C.url, chave:C.chave, token:sess.access_token, exp:sess.expires_at } : null);
  if (sess && navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({ tipo:'token' });
}
sb.auth.onAuthStateChange((ev, sess) => { guardarToken(sess); });

/* o sw.js pede um token novo quando o que tem venceu */
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', async e => {
  if (!e.data || e.data.tipo !== 'token?') return;
  const { data } = await sb.auth.getSession(); await guardarToken(data.session);
  if (e.source) e.source.postMessage({ tipo:'token' });
});

let regSW = null;
function registrarSW(){
  if (regSW) return regSW;
  if (!navigator.serviceWorker || location.protocol === 'file:') return regSW = Promise.resolve(null);
  return regSW = navigator.serviceWorker.register('sw.js').then(r => r, e => { console.warn('[nuvem] sw', e); return null; });
}

async function entrarGoogle(){
  const volta = location.href.split('#')[0].split('?')[0];
  const { error } = await sb.auth.signInWithOAuth({ provider:'google', options:{ redirectTo: volta } });
  if (error) throw error;
}
async function sair(){
  await subir();
  if (pend.size && !confirm('Ainda há mudanças que não subiram. Sair mesmo assim? Elas continuam neste aparelho.')) return;
  await sb.auth.signOut(); await guardarToken(null);
  try{ await caches.delete('dr-acervo-1'); }catch(e){}   // o acervo privado não fica guardado depois de sair
  try{ sessionStorage.removeItem('dr.ok'); origRem.call(LS, 'dr.ok'); }catch(e){}
  location.href = location.href.split('#')[0];
}

/* liga tudo depois do login. Devolve {ok, mudou} */
async function ligar(){
  const { data:{ session } } = await sb.auth.getSession();
  if (!session) return { ok:false, motivo:'sem-login' };
  user = session.user; await guardarToken(session);
  const { data:d, error:ed } = await sb.from('donos').select('user_id').eq('user_id', user.id).maybeSingle();
  if (ed) return { ok:false, motivo:'rede', erro:ed };
  if (!d) return { ok:false, motivo:'nao-dono' };
  dono = true;
  try{ sessionStorage.setItem('dr.ok','1'); origSet.call(LS, 'dr.ok', '1'); }catch(e){}
  const primeira = raw.get('dr.nuvem.uid') !== user.id;
  let mudou = new Set();
  try{
    if (primeira){
      pend.clear(); gravarPend();
      const antes = {}; chavesSinc().forEach(k => antes[k] = raw.get(k));
      const r = await descer(true); mudou = r.mudou;
      /* se a nuvem trocou algo que tinha conteúdo de verdade aqui, guarda uma cópia e oferece baixar */
      const perdidas = [...mudou].filter(k => temConteudo(k, antes[k]));
      if (perdidas.length){
        const copia = { tipo:'design-room-backup', versao:1, em:new Date().toISOString(), dados:antes };
        await idbKV('set', 'antes', copia);
        setTimeout(() => aviso('havia outra versão neste aparelho · baixar cópia', async () => {
          aviso(''); baixarJSON(Object.assign({}, copia, { imagens: await lerIDBImagens() }), 'design-room-antes-da-nuvem.json'); }), 1500);
      }
      chavesSinc().forEach(k => { if (!r.remotas.has(k)) pend.add(k); });   // o que só existe aqui sobe
      gravarPend(); raw.set('dr.nuvem.uid', user.id);
    } else {
      await subir();
      mudou = (await descer(false)).mudou;
    }
  }catch(e){ console.warn('[nuvem] sem rede, seguindo com o que está aqui', e); aviso('sem nuvem · salvo neste aparelho'); }
  ligado = true;
  if (pend.size) subir();
  return { ok:true, mudou };
}

/* portão de entrada (index e arquivo): mostra "entrar com Google" até ter login, depois abre o app */
async function portao(abrir, o){
  o = o || {};
  const gate = document.querySelector(o.gate || '#gate');
  const form = gate && gate.querySelector('form');
  const msg = t => { const e = gate && gate.querySelector('#gateErr'); if (e) e.textContent = t || ''; };
  if (form){
    const marca = form.querySelector('.marca');
    form.innerHTML = ''; if (marca) form.appendChild(marca);
    form.insertAdjacentHTML('beforeend', '<p>design room</p><div id="gateErr" role="status"></div><button class="botao cheio" type="submit">entrar com Google</button>');
    form.onsubmit = async e => { e.preventDefault(); msg('abrindo o Google…'); try{ await entrarGoogle(); }catch(err){ msg('não deu para abrir o login. Tente de novo.'); } };
    form.querySelector('button').hidden = true; msg('…');
  }
  registrarSW();
  const r = await ligar();
  if (!r.ok){
    resolverPronto(false);
    if (form){ form.querySelector('button').hidden = false; msg(/error_description=/.test(location.search + location.hash) ? 'esta conta do Google não tem acesso.' : ''); }
    if (r.motivo === 'nao-dono'){ msg('esta conta do Google não tem acesso.');
      if (form){ const b=document.createElement('button'); b.type='button'; b.className='botao'; b.textContent='usar outra conta'; b.onclick=sair; form.appendChild(b); } }
    if (r.motivo === 'rede'){
      msg('sem conexão com a nuvem.');
      if (raw.get('dr.ok') === '1' && form){ const b=document.createElement('button'); b.type='button'; b.className='botao'; b.textContent='abrir com o que está neste aparelho'; b.onclick=()=>abrir(); form.appendChild(b); }
    }
    return;
  }
  /* acervo privado: se a página carregou sem acervo (o sw.js ainda não estava ativo), recarrega uma vez */
  if ((!window.ACERVO || !window.ACERVO.length) && !sessionStorage.getItem('dr.nuvem.recarregou') && await registrarSW()){
    if (navigator.serviceWorker.controller || await esperarControle()){ sessionStorage.setItem('dr.nuvem.recarregou','1'); location.reload(); return; }
  }
  sessionStorage.removeItem('dr.nuvem.recarregou');
  if (r.mudou.has('dr.lang') && window.Motor && Motor.carregar) Motor.carregar();
  resolverPronto(true);
  abrir();
  depoisDeAbrir();
}
function esperarControle(){ return new Promise(res => { if (navigator.serviceWorker.controller) return res(true);
  navigator.serviceWorker.addEventListener('controllerchange', () => res(true), { once:true }); setTimeout(() => res(false), 6000); }); }

/* páginas sem portão (guarda-roupa): sincroniza por trás e recarrega se chegou algo novo */
async function fundo(){
  registrarSW();
  const r = await ligar();
  if (!r.ok){ resolverPronto(false); if (r.motivo !== 'rede') location.replace('index.html'); return; }
  resolverPronto(true);
  if (r.mudou.size){ location.reload(); return; }
  depoisDeAbrir();
}

/* ---------- imagens (chamado pelo Motor.imgs) ---------- */
let remotasImg = null;
async function listarImgs(){
  if (remotasImg) return remotasImg;
  const s = new Set(); let de = 0;
  for(;;){
    const { data, error } = await sb.storage.from(BUCKET).list('img', { limit:1000, offset:de });
    if (error) throw error;
    data.forEach(f => s.add(f.name)); if (data.length < 1000) break; de += 1000;
  }
  return remotasImg = s;
}
function referenciadas(){
  const s = new Set();
  chavesSinc().forEach(k => { const v = raw.get(k) || ''; for (const m of v.matchAll(/"idb:(k[0-9a-z]+)"/g)) s.add(m[1]); });
  return s;
}
const paraDataURL = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(b); });
async function paraBlob(src){
  const b = await (await fetch(src)).blob();
  if (!/^image\/(png|jpe?g|bmp)$/.test(b.type)) return b;    // webp, gif, svg: sobem como estão
  try{
    const im = await createImageBitmap(b); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    cv.getContext('2d').drawImage(im, 0, 0);
    const w = await new Promise(r => cv.toBlob(r, 'image/webp', .86));
    return w && w.size < b.size ? w : b;
  }catch(e){ return b; }
}
const filaImg = []; let subindoImg = 0;
function imagemNova(k, src){ if (!dono || (remotasImg && remotasImg.has(k))) return; filaImg.push([k, src]); puxarFilaImg(); }
async function puxarFilaImg(){
  while (subindoImg < 3 && filaImg.length){
    const [k, src] = filaImg.shift(); subindoImg++;
    (async () => {
      try{ const b = await paraBlob(src);
        const { error } = await sb.storage.from(BUCKET).upload('img/'+k, b, { upsert:true, contentType:b.type || 'image/webp' });
        if (error) throw error; if (remotasImg) remotasImg.add(k);
      }catch(e){ console.warn('[nuvem] imagem não subiu', k, e); }
      finally{ subindoImg--; puxarFilaImg(); }
    })();
  }
}
/* chamado pelo Motor.imgs.init depois de ler o IndexedDB: baixa o que falta e sobe o que só existe aqui */
async function imagens(cache, guardarLocal){
  if (!(await pronto)) return;
  let remotas; try{ remotas = await listarImgs(); }catch(e){ return; }
  const refs = referenciadas();
  const faltam = [...refs].filter(k => !cache.has(k) && remotas.has(k));
  [...refs].filter(k => cache.has(k) && !remotas.has(k)).forEach(k => imagemNova(k, cache.get(k)));
  let i = 0;
  const trabalhador = async () => { while (i < faltam.length){ const k = faltam[i++];
    try{ const { data, error } = await sb.storage.from(BUCKET).download('img/'+k); if (error) throw error; guardarLocal(k, await paraDataURL(data)); }
    catch(e){ console.warn('[nuvem] imagem não desceu', k, e); } } };
  await Promise.all([trabalhador(), trabalhador(), trabalhador(), trabalhador()]);
}

/* ---------- backup ---------- */
function temConteudo(k, v){
  if (v == null) return false;
  try{ const o = JSON.parse(v);
    if (k.startsWith('dr.board.')) return !!(o && o.items && o.items.length);
    if (k === 'dr.lang') return !!o && ['custom','frases','mixes','texto','favs'].some(c => o[c] && o[c].length);
    if (k === 'dr.boards') return !!(o && o.list && o.list.length > 1);
    return !!o && Object.keys(o).length > 0;
  }catch(e){ return true; }
}
function baixarJSON(obj, nome){
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type:'application/json' }));
  a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function lerIDBImagens(){
  return new Promise(res => { try{ const r = indexedDB.open('dr-imagens', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onsuccess = () => { const db = r.result, out = {}; const q = db.transaction('img').objectStore('img').openCursor();
      q.onsuccess = () => { const c = q.result; if (c){ out[c.key] = c.value; c.continue(); } else res(out); }; q.onerror = () => res(out); };
    r.onerror = () => res({}); }catch(e){ res({}); } });
}
async function backup(){
  const dados = {}; chavesSinc().forEach(k => dados[k] = raw.get(k));
  baixarJSON({ tipo:'design-room-backup', versao:1, em:new Date().toISOString(), dados, imagens: await lerIDBImagens() },
    'design-room-backup-' + new Date().toISOString().slice(0,10) + '.json');
}
async function restaurar(arquivo){
  const b = JSON.parse(await arquivo.text());
  if (!b || b.tipo !== 'design-room-backup') throw new Error('não é um backup do design room');
  Object.entries(b.dados || {}).forEach(([k, v]) => { if (SINC(k) && v != null) localStorage.setItem(k, v); });   // passa pela fila e sobe
  const imgs = Object.entries(b.imagens || {});
  if (imgs.length) await new Promise(res => { const r = indexedDB.open('dr-imagens', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onsuccess = () => { const t = r.result.transaction('img', 'readwrite'); imgs.forEach(([k, v]) => t.objectStore('img').put(v, k)); t.oncomplete = res; t.onerror = res; };
    r.onerror = res; });
  imgs.forEach(([k, v]) => imagemNova(k, v));
  await subir();
}

/* ---------- acervo para a pasta privada ---------- */
const TIPOS = { webp:'image/webp', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', svg:'image/svg+xml', gif:'image/gif', js:'text/javascript', json:'application/json' };
async function acervoNaNuvem(){
  const { data, error } = await sb.storage.from(BUCKET).list('', { search:'acervo.json' });
  if (error) throw error; return (data || []).some(f => f.name === 'acervo.json');
}
async function enviarAcervo(progresso){
  const lista = await (await fetch('acervo.json?direto=1', { cache:'no-store' })).json();
  const arqs = new Set();
  JSON.stringify(lista).replace(/"(acervo\/[^"]+)"/g, (_, p) => { arqs.add(p); return _; });
  const todos = [...arqs, 'acervo.js', 'acervo.json'];   // os dois catálogos por último
  let feitos = 0, erros = 0;
  for (const p of todos){
    try{
      const r = await fetch(p.split('/').map(encodeURIComponent).join('/') + '?direto=1', { cache:'no-store' });
      if (!r.ok) throw new Error(r.status);
      const ext = p.split('.').pop().toLowerCase();
      const { error } = await sb.storage.from(BUCKET).upload(p, await r.blob(), { upsert:true, contentType:TIPOS[ext] || 'application/octet-stream' });
      if (error) throw error;
    }catch(e){ erros++; console.warn('[nuvem] acervo', p, e); }
    feitos++; progresso && progresso(feitos, todos.length, erros);
  }
  return { total:todos.length, erros };
}

/* ---------- itens do menu ⋯ (se a página tiver os botões) ---------- */
function depoisDeAbrir(){
  const $ = id => document.getElementById(id);
  const toast = t => { const el = $('toast'); if (el){ el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 3200); } else aviso(t); };
  [ 'nBackup', 'nRestaurar', 'nSair' ].forEach(id => { const b = $(id); if (b) b.classList.remove('hide'); });
  const bB = $('nBackup'); if (bB) bB.onclick = () => backup().catch(() => toast('não deu para gerar o backup'));
  const bS = $('nSair'); if (bS) bS.onclick = sair;
  const bR = $('nRestaurar'); if (bR) bR.onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => { const f = inp.files[0]; if (!f) return; toast('restaurando…');
      try{ await restaurar(f); location.reload(); }catch(e){ toast('esse arquivo não é um backup do design room'); } };
    inp.click(); };
  const bA = $('nAcervo');
  if (bA) acervoNaNuvem().then(ja => {
    if (ja) return;
    bA.classList.remove('hide');
    bA.onclick = async () => {
      bA.disabled = true;
      try{ const r = await enviarAcervo((n, t, e) => toast(`enviando acervo ${n}/${t}` + (e ? ` · ${e} com erro` : '')));
        toast(r.erros ? `acervo enviado com ${r.erros} erro(s): tente de novo` : 'acervo na pasta privada');
        if (!r.erros) bA.classList.add('hide');
      }catch(e){ toast('não deu para enviar o acervo'); }
      bA.disabled = false;
    };
  }).catch(() => {});
}

/* ---------- IndexedDB pequeno para o sw.js ler o token ---------- */
function idbKV(op, k, v){
  return new Promise(res => { try{ const r = indexedDB.open('dr-nuvem', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { const t = r.result.transaction('kv', op === 'get' ? 'readonly' : 'readwrite'), st = t.objectStore('kv');
      if (op === 'get'){ const q = st.get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }
      else { v == null ? st.delete(k) : st.put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); } };
    r.onerror = () => res(null); }catch(e){ res(null); } });
}

window.Nuvem = { ativa:true, sb, portao, fundo, pronto, imagens, imagemNova, backup, restaurar, enviarAcervo, acervoNaNuvem, sair, subir,
  get usuario(){ return user; }, get pendentes(){ return [...pend]; } };
})();
