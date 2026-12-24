/* La nube en pantalla: el icono de Hoy, la hoja para conectar y cuándo se sube. */
import { loadCopy } from '../app.js';
import { unlock } from '../core/plan.js';
import { S, canSave } from '../core/state.js';
import { bogota, dayISO } from '../core/time.js';
import { $, fecha, icon, twice } from '../core/ui.js';
import { connect, disconnect, fetchCopy, keep, load, nube, replace, repo, sync, versions, watch } from './sync.js';

const ICO = { off:'cloud-off', ok:'cloud-ok', sube:'cloud-up', pend:'cloud-up', err:'cloud-alert', choque:'cloud-alert' };
let copia = null;   // la copia ajena que espera decisión

const cuando = at => { const d = bogota(at).toISOString(), f = d.slice(0,10);
  return (f===dayISO() ? 'hoy' : fecha(f))+' a las '+d.slice(11,16); };

const texto = () => ({
  off:'Sin conectar. Tus registros solo están en este teléfono.',
  ok:nube.at ? 'Guardado '+cuando(nube.at)+'.' : 'Conectada.',
  sube:'Guardando…',
  pend:nube.msg || 'Hay cambios por subir.',
  err:nube.msg,
  choque:'En la nube hay una copia'+(copia ? ' del '+cuando(copia.at).replace('hoy','día de hoy') : '')+'. Elige con cuál te quedas.'
})[nube.t];

function paint(){
  const t = texto(), b = $('cloudBtn'), form = nube.t==='off' || nube.t==='err';
  b.className = 'cloud '+nube.t;
  b.innerHTML = icon(ICO[nube.t]);
  b.setAttribute('aria-label', 'Copia en la nube. '+t);
  $('nubeMsg').textContent = t;
  $('nubeForm').hidden = !form;
  $('nubePick').hidden = nube.t!=='choque' || !copia;
  $('nubeOn').hidden = form || nube.t==='choque';
  $('nubeOff').hidden = nube.t==='off';
}

/* Corre una acción de la hoja: el botón se bloquea y el error queda escrito. */
async function run(b, f){
  b.disabled = true; $('nubeErr').textContent = '';
  try{ await f(); }catch(e){ $('nubeErr').textContent = e.message; }
  b.disabled = false; paint();
}

async function open(){
  $('nubeErr').textContent = ''; $('nubeRepo').value = repo();
  paint(); $('nube').showModal();
  await run($('nubeOld'), async ()=>{
    if(nube.t==='choque' && !copia) copia = await fetchCopy();
    else if(nube.t!=='off' && nube.t!=='err'){
      const v = await versions();
      $('nubeVer').innerHTML = v.map(x=>'<option value="'+x.ref+'">'+cuando(x.at)+'</option>').join('');
      $('nubeHist').hidden = !v.length;
    }
  });
}

export function initCloud(){
  watch(paint); load();
  $('cloudBtn').onclick = $('nubeMenu').onclick = open;
  $('nubeX').onclick = ()=>$('nube').close();
  $('nube').onclick = e=>{ if(e.target===$('nube')) $('nube').close(); };   // tocar fuera

  $('nubeForm').onsubmit = e=>{
    e.preventDefault();
    run($('nubeGo'), async ()=>{
      copia = await connect({ repo:$('nubeRepo').value, token:$('nubeTok').value,
        pass:$('nubePass').value, check:p=>unlock(p,false) });
      $('nubeTok').value = $('nubePass').value = '';
      if(!copia) await sync(S);
    });
  };
  $('nubeGet').onclick = e=>run(e.currentTarget, async ()=>{
    const c = copia; await keep(c); copia = null; loadCopy(c.s); $('nube').close(); });
  twice($('nubePut'), 'Confirmar reemplazo', b=>run(b, async ()=>{
    replace(copia); copia = null; await sync(S); }));
  /* Antes de volver a una versión vieja se sube la actual: así siempre se puede deshacer. */
  twice($('nubeOld'), 'Confirmar: reemplaza lo de hoy', b=>run(b, async ()=>{
    await sync(S);
    if(nube.t!=='ok') throw new Error('Primero hay que subir lo actual, y no se pudo.');
    loadCopy((await fetchCopy($('nubeVer').value)).s); $('nube').close(); }));
  twice($('nubeOff'), 'Confirmar desconexión', ()=>{ disconnect(); copia = null; });

  /* Se sube 4 s después del último cambio, y de una vez al abrir, al salir y al volver la red.
     Si el registro no cargó bien, S está vacío: no se sube. */
  let timer; const now = ()=>{ clearTimeout(timer); if(canSave) sync(S); };
  document.addEventListener('guardado', ()=>{ clearTimeout(timer); timer = setTimeout(now, 4000); });
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden') now(); });
  window.addEventListener('online', now);
  now();
}
