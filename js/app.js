/* Arranque: pestañas, menú, candado del plan y repintado. Cada vista vive en su área. */
import { unlock, unlockCached } from './core/plan.js';
import { DEFAULTS, S, Store, advanceWeeks, chartsDirty, migrar, sanitize, setChartsDirty, setS, setViewDay } from './core/state.js';
import { $, twice } from './core/ui.js';
import { bogota, dayISO, mondayISO } from './core/time.js';
import { english } from './english/view.js';
import { circuit } from './circuit/view.js';
import { disconnect } from './cloud/sync.js';
import { initCloud } from './cloud/view.js';
import { planTab } from './reference/view.js';
import { charts } from './stats/view.js';
import { thesis } from './thesis/view.js';
import { header, notes, sessions, week } from './training/view.js';

/* Manifest e ícono son archivos reales (manifest.webmanifest, icon.svg) enlazados
   en <head> — un manifest sobre blob: URL no siempre pasa el chequeo de instalación
   en Chrome/Android. Solo cuentan para instalar de verdad si esto corre por https;
   abierto como archivo local (offline) ningún navegador dispara beforeinstallprompt. */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); deferredInstall=e; });

/* No-op sobre file:// (falla por contexto inseguro, se ignora). Sirve solo si
   esto termina servido por https, ahí sí cuenta para el criterio de instalación. */
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});


const TABS = ['hoy','semana','datos','plan'];
let activeTab = 'hoy';

export function render(){
  header(); sessions(); english(); thesis(); circuit();
  week(); notes(); planTab();
  /* Las 6 gráficas sólo se recalculan cuando la pestaña Datos está a la vista. */
  if(activeTab==='datos'){ charts(); setChartsDirty(false); }
}

export function show(t){
  activeTab = t; S.tab = t;
  TABS.forEach(x=>$('tab-'+x).classList.toggle('hide', x!==t));
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected', b.dataset.tab===t));
  Store.save();                                    // marca chartsDirty
  if(t==='datos' && chartsDirty){ charts(); setChartsDirty(false); }
  window.scrollTo(0,0);
}

export const tabBtns = [...document.querySelectorAll('.tabs button')];
tabBtns.forEach(b=>b.onclick=()=>show(b.dataset.tab));
document.querySelector('.tabs').onkeydown=e=>{
  const d = e.key==='ArrowRight' ? 1 : e.key==='ArrowLeft' ? -1 : 0;
  if(!d) return;
  e.preventDefault();
  const next = tabBtns[(tabBtns.indexOf(document.activeElement)+d+tabBtns.length)%tabBtns.length];
  next.focus(); show(next.dataset.tab);
};

$('prevW').onclick=()=>{ if(S.week>1){ S.week--; Store.save(); render(); } };
$('nextW').onclick=()=>{ S.week++; Store.save(); render(); };

$('exportBtn').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));
  a.download='sistema-'+dayISO()+'.json'; a.click(); URL.revokeObjectURL(a.href);
};
$('importBtn').onclick=()=>$('fileIn').click();
if(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone){
  $('installBtn').style.display='none';   // ya está instalada, no ofrecerlo de nuevo
}
$('installBtn').onclick=async()=>{
  if(deferredInstall){
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall=null;
    return;
  }
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const local = location.protocol === 'file:';
  $('warnbar').style.display='block';
  $('warnbar').textContent = local
    ? 'Desde el archivo local no se puede instalar. Abre la versión publicada (https) y vuelve a intentar.'
    : ios
      ? 'Toca el ícono de Compartir y luego "Agregar a inicio".'
      : 'Chrome exige medio minuto de uso antes de ofrecer la instalación. Sigue usando la app y vuelve a '
        +'intentar, o entra por ⋮ → "Agregar a pantalla de inicio", que funciona de una.';
};

/* Si el evento llega después de que el usuario tocó el botón, el aviso ya no aplica. */
window.addEventListener('beforeinstallprompt', ()=>{ $('warnbar').style.display='none'; });
/* Reemplaza el registro por una copia, de archivo o de la nube. Lanza si no tiene esa forma. */
export function loadCopy(raw){
  setS(sanitize(raw));
  migrar();   // una copia vieja trae el registro de antes de la corrección
  advanceWeeks(S, mondayISO());
  setViewDay(bogota().getUTCDay());
  Store.save(); render(); show(S.tab||'hoy');
  $('status').textContent='Copia restaurada';
}
$('fileIn').onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{
    try{ loadCopy(JSON.parse(r.result)); }
    catch(err){ $('status').textContent='Ese archivo no es una copia válida'; }
  };
  r.readAsText(f);
  e.target.value='';   // permite reimportar el mismo archivo
};
$('menu').querySelectorAll('button').forEach(b=>{
  if(b.id!=='resetBtn') b.addEventListener('click',()=>{ $('menu').open=false; });
});
twice($('resetBtn'), 'Confirmar borrado', ()=>{
  disconnect();   // el borrado es de este teléfono: la copia de la nube no se toca
  setS(DEFAULTS());
  setViewDay(bogota().getUTCDay());
  Store.save(); render(); show('semana');
});

/* La app es una PWA que se queda abierta en segundo plano durante días, y
   render() solo corría al arrancar o al tocar algo. Sin esto, al volver al día
   siguiente seguías viendo —y marcando— el día anterior. */
export let renderedDay = dayISO();
export function newDay(){
  if(document.visibilityState!=='visible' || dayISO()===renderedDay) return;
  renderedDay = dayISO();
  setViewDay(bogota().getUTCDay());
  if(advanceWeeks(S, mondayISO())) Store.save();
  render();
}
document.addEventListener('visibilitychange', newDay);
window.addEventListener('focus', newDay);
window.addEventListener('pageshow', newDay);

export function boot(){
  $('lock').style.display='none';
  if(navigator.storage && navigator.storage.persist) navigator.storage.persist();   // que el navegador no borre los registros por espacio
  Store.load();
  initCloud();
  if(advanceWeeks(S, mondayISO())) Store.save();
  renderedDay = dayISO();
  render();
  show(S.tab || 'hoy');   // vuelve a la pestaña donde estabas
}

$('lockBtn').onclick = async ()=>{
  const b=$('lockBtn');
  b.disabled=true; b.textContent='Abriendo…'; $('lockErr').textContent='';
  try{
    await unlock($('lockPass').value, $('lockRemember').checked);
    boot();
  }catch(err){
    $('lockErr').textContent='Esa frase no abre el plan.';
    b.disabled=false; b.textContent='Abrir';
    $('lockPass').select();
  }
};
$('lockPass').addEventListener('keydown', e=>{ if(e.key==='Enter') $('lockBtn').click(); });

/* Con la llave recordada entra directo. */
unlockCached().then(ok=>{ if(ok) boot(); else $('lockPass').focus(); });
