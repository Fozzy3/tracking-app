/* Copia en la nube: un archivo cifrado en un repo privado de GitHub. Sin DOM.
   Escribe un solo teléfono; si aparece otro, se pregunta antes de pisar nada.
   El archivo es salt(16) || iv(12) || AES-GCM(gzip(JSON)), con llave derivada de la
   misma frase del plan: GitHub solo ve texto cifrado y la hora de cada guardado. */
import { b64d, b64e, deriveKey } from '../core/plan.js';

const API = 'https://api.github.com/repos/', FILE = 'sistema.enc', CFG = 'sistema-nube';

/* cfg vive en localStorage y nunca entra en la copia: el token no sale del teléfono. */
let cfg = null, busy = false, next = null, paint = () => {};
export const nube = { t:'off', msg:'', at:0 };   // off · ok · sube · pend · err · choque
export const watch = f => { paint = f; };
const set = (t, msg='') => { nube.t = t; nube.msg = msg; nube.at = cfg ? cfg.at : 0; paint(); };
const store = () => localStorage.setItem(CFG, JSON.stringify(cfg));

export function load(){
  try{ cfg = JSON.parse(localStorage.getItem(CFG)); }catch(e){ cfg = null; }
  set(!cfg ? 'off' : cfg.last ? 'ok' : 'pend');
}
export const repo = () => cfg ? cfg.repo : '';
export function disconnect(){ cfg = null; localStorage.removeItem(CFG); set('off'); }

const gh = (path, opt={}) => fetch(API+cfg.repo+path, { ...opt, cache:'no-store',
  headers:{ Authorization:'Bearer '+cfg.token, Accept:'application/vnd.github+json' } })
  .catch(() => { throw Object.assign(new Error('Sin conexión con GitHub.'), { red:true }); });
/* red: fallo pasajero, se reintenta solo. Lo demás lo tiene que arreglar una persona. */
const fail = st => Object.assign(new Error(st===401 ? 'El token venció o no sirve. Crea otro y conecta de nuevo.'
  : st===403 ? 'GitHub no deja escribir con ese token. Revisa el permiso Contents: Read and write.'
  : st===404 ? 'No encuentro ese repo con ese token.' : 'GitHub respondió '+st+'.'), { red:st>=500 || st===429 });

const pipe = async (bytes, T) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('gzip'))).arrayBuffer());
const key = () => crypto.subtle.importKey('raw', b64d(cfg.key), 'AES-GCM', false, ['encrypt','decrypt']);

/* ponytail: b64e pasa los bytes como argumentos; aguanta unos 100 KB ya comprimidos (hoy, 5). */
async function pack(obj){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, await key(),
    await pipe(JSON.stringify(obj), CompressionStream));
  const out = new Uint8Array(28 + ct.byteLength);
  out.set(b64d(cfg.salt)); out.set(iv, 16); out.set(new Uint8Array(ct), 28);
  return b64e(out);
}
async function unpack(blob){
  try{
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:blob.slice(16,28)}, await key(), blob.slice(28));
    return JSON.parse(new TextDecoder().decode(await pipe(plain, DecompressionStream)));
  }catch(e){ throw new Error('Esa copia se cifró con otra frase.'); }
}

/* El archivo tal cual está en GitHub, o null si no hay. */
async function read(ref){
  const r = await gh('/contents/'+FILE+(ref ? '?ref='+ref : ''));
  if(r.status===404) return null;
  if(!r.ok) throw fail(r.status);
  const j = await r.json();
  return { sha:j.sha, blob:b64d(j.content.replace(/\s/g,'')) };
}
/* { dev, at, s, sha }: qué teléfono la subió, cuándo, el registro y su versión. */
export async function fetchCopy(ref){
  const f = await read(ref);
  return f && { ...await unpack(f.blob), sha:f.sha };
}
export async function versions(){
  const r = await gh('/commits?per_page=30&path='+FILE);
  if(!r.ok) throw fail(r.status);
  return (await r.json()).map(c => ({ ref:c.sha, at:Date.parse(c.commit.committer.date) }));
}

/* Conecta y devuelve la copia que ya hubiera en el repo, o null. Con copia ajena no se
   sube nada hasta que se elija keep() o replace(). check lanza si la frase no abre el plan. */
export async function connect({ repo, token, pass, check }){
  repo = repo.trim().replace(/^https:\/\/github\.com\//,'').replace(/(\.git)?\/?$/,'');
  if(!/^[\w-]+\/[\w.-]+$/.test(repo)) throw new Error('Escribe el repo como usuario/repo.');
  await check(pass).catch(() => { throw new Error('Esa frase no abre el plan.'); });
  const before = cfg;
  try{
    /* Renovar el token del mismo repo no convierte a este teléfono en otro. */
    const same = before && before.repo===repo;
    cfg = { repo, token:token.trim(), dev:same ? before.dev : crypto.randomUUID(), sha:null, last:null, at:0 };
    const r = await gh('');
    if(!r.ok) throw fail(r.status);
    const info = await r.json();
    if(!info.private) throw new Error('Ese repo es público. Cámbialo a privado y conecta de nuevo.');
    if(!(info.permissions||{}).push) throw fail(403);
    const f = await read(), salt = f ? f.blob.slice(0,16) : crypto.getRandomValues(new Uint8Array(16));
    cfg.salt = b64e(salt);
    cfg.key = b64e(await crypto.subtle.exportKey('raw', await deriveKey(pass, salt, ['encrypt','decrypt'])));
    const copy = f && { ...await unpack(f.blob), sha:f.sha };
    if(copy && copy.dev===cfg.dev){ await keep(copy); return null; }
    store(); set(copy ? 'choque' : 'pend');
    return copy;
  }catch(e){
    cfg = before; set(cfg ? 'ok' : 'off');
    throw e;
  }
}
/* Quedarse con la copia de la nube: ya está arriba, no hace falta volver a subirla. */
export async function keep(copy){
  cfg.sha = copy.sha; cfg.last = await digest(copy.s); cfg.at = copy.at; store(); set('ok');
}
/* Reemplazarla con lo de este teléfono; la anterior queda en las versiones. */
export function replace(copy){ cfg.sha = copy.sha; store(); set('pend'); }

/* La pestaña abierta y la gráfica elegida cambian a cada rato y no son datos. */
async function digest(s){
  const b = new TextEncoder().encode(JSON.stringify({ ...s, tab:0, chartLift:0, chartView:0 }));
  return b64e(await crypto.subtle.digest('SHA-256', b));
}

/* Sube el registro si cambió. Se puede llamar las veces que sea: una a la vez y, si llega
   otro cambio mientras sube, va detrás. */
export async function sync(s){
  if(!cfg) return;
  if(busy){ next = s; return; }
  busy = true;
  const mine = cfg;   // si se desconecta a mitad de camino, no se revive
  try{
    const last = await digest(s);
    if(last===cfg.last){ set('ok'); return; }
    set('sube');
    const at = Date.now(), content = await pack({ dev:cfg.dev, at, s });
    const put = () => gh('/contents/'+FILE, { method:'PUT', keepalive:true,
      body:JSON.stringify({ message:'Copia automática', content, sha:mine.sha || undefined }) });
    let r = await put();
    /* La versión no cuadra: o se perdió la respuesta de un guardado propio, o hay otro teléfono. */
    if(r.status===409 || r.status===422){
      const c = await fetchCopy();
      if(c && c.dev!==mine.dev){ set('choque','Otro teléfono guardó en la nube.'); return; }
      mine.sha = c && c.sha; r = await put();
    }
    if(!r.ok) throw fail(r.status);
    Object.assign(mine, { sha:(await r.json()).content.sha, last, at });
    if(cfg===mine){ store(); set('ok'); }
  }catch(e){
    if(cfg===mine) e.red ? set('pend', e.message+' Tus cambios se suben después.') : set('err', e.message);
  }finally{
    busy = false;
    if(next){ const n = next; next = null; sync(n); }
  }
}
