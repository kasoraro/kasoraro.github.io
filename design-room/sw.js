/* acervo privado do design room.
   Pedidos para design-room/acervo/…, acervo.js e acervo.json são servidos da pasta privada do Supabase
   (bucket design-room), com o login de quem está usando, e guardados no cache do navegador.
   Se a pasta não tiver o arquivo (ou não houver login), cai no arquivo público do site, se existir.
   "?direto=1" pula este atalho (usado para enviar o acervo do site para a pasta). */
'use strict';
const CACHE = 'dr-acervo-1';
const BUCKET = 'design-room';
const ALVO = /\/design-room\/(acervo\/.+|acervo\.js|acervo\.json)$/;
const VELHO = 12 * 3600 * 1000;   // revalida por trás o que estiver no cache há mais de 12 h

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== location.origin) return;
  const m = u.pathname.match(ALVO); if (!m || u.searchParams.has('direto')) return;
  e.respondWith(servir(e, decodeURIComponent(m[1]), u.pathname));
});

/* token guardado pela página (nuvem.js) no IndexedDB dr-nuvem */
function lerCfg(){
  return new Promise(res => { try{ const r = indexedDB.open('dr-nuvem', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { try{ const q = r.result.transaction('kv').objectStore('kv').get('cfg'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }catch(e){ res(null); } };
    r.onerror = () => res(null); }catch(e){ res(null); } });
}
/* pede um token novo à página aberta e espera até 4 s */
let esperando = null;
function pedirToken(){
  if (esperando) return esperando;
  esperando = new Promise(async res => {
    const fim = () => { self.removeEventListener('message', ouvir); esperando = null; res(); };
    const ouvir = e => { if (e.data && e.data.tipo === 'token') fim(); };
    self.addEventListener('message', ouvir); setTimeout(fim, 4000);
    (await self.clients.matchAll({ type:'window' })).forEach(c => c.postMessage({ tipo:'token?' }));
  });
  return esperando;
}

async function daNuvem(caminho){
  for (let tentativa = 0; tentativa < 2; tentativa++){
    const cfg = await lerCfg(); if (!cfg || !cfg.token) return null;
    const vencido = cfg.exp && cfg.exp * 1000 < Date.now() + 30000;
    if (vencido && tentativa === 0){ await pedirToken(); continue; }
    let r;
    try{ r = await fetch(`${cfg.url}/storage/v1/object/authenticated/${BUCKET}/${caminho.split('/').map(encodeURIComponent).join('/')}`,
      { headers:{ Authorization:'Bearer ' + cfg.token, apikey:cfg.chave }, cache:'no-store' }); }
    catch(e){ return null; }
    if (r.ok){
      const b = await r.blob();
      return new Response(b, { headers:{ 'Content-Type': r.headers.get('Content-Type') || b.type || 'application/octet-stream', 'X-DR-Em': String(Date.now()) } });
    }
    if (r.status === 404) return null;
    const corpo = await r.text().catch(() => '');
    if (/not.?found/i.test(corpo)) return null;            // a API às vezes responde 400 para "não existe"
    if (tentativa === 0){ await pedirToken(); continue; }   // token vencido: pede outro e tenta de novo
    return null;
  }
  return null;
}

async function servir(e, caminho, chave){
  const cache = await caches.open(CACHE);
  const guardado = await cache.match(chave);
  const catalogo = !caminho.startsWith('acervo/');
  if (guardado){
    const em = +guardado.headers.get('X-DR-Em') || 0;
    if (catalogo || Date.now() - em > VELHO) e.waitUntil(daNuvem(caminho).then(r => r && cache.put(chave, r)).catch(() => {}));
    return guardado;
  }
  const nuvem = await daNuvem(caminho);
  if (nuvem){ e.waitUntil(cache.put(chave, nuvem.clone())); return nuvem; }
  try{ return await fetch(e.request); }   // ainda no site público (antes de tirar do repositório)
  catch(err){ return new Response('', { status:504 }); }
}
