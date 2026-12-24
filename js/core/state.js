import { DAY_MS, bogota, dayISO, dowISO, mondayISO } from './time.js';
import { $ } from './ui.js';
import { moveLift, remapLifts } from '../training/coach.js';

/* Las semanas pasan solas: cada lunes nuevo suma a la del gym. La del inglés solo
   suma por cada semana con 3 días o más de inglés: el tema se repite hasta hacerlo.
   La primera vez solo ancla el lunes actual. Con − y + se sigue corrigiendo a mano
   (regla: si pierdes una semana, vuelve dos atrás). */
export function advanceWeeks(s, mon){
  if(!s.monday){ s.monday = mon; return true; }
  const n = Math.round((Date.parse(mon) - Date.parse(s.monday)) / (7*DAY_MS));
  if(n <= 0) return false;
  const start = Date.parse(s.monday+'T00:00:00Z');
  /* Días de la semana w con al menos una tarea marcada en el registro reg. */
  const days = (reg, w) => [0,1,2,3,4,5,6].filter(d=>{
    const rec = (reg||{})[new Date(start + (w*7+d)*DAY_MS).toISOString().slice(0,10)];
    return rec && Object.values(rec).some(Boolean);
  }).length;
  /* La tesis sigue la misma regla que el inglés, con su propio registro. */
  for(let w=0; w<n; w++){
    if(days(s.eng, w) >= 3) s.engWeek = Math.min(999, s.engWeek + 1);
    if(days(s.tes, w) >= 3) s.tesWeek = Math.min(999, (s.tesWeek||1) + 1);
  }
  s.week = Math.min(999, s.week + n);
  s.monday = mon;
  return true;
}


const KEY = 'sistema-carlos-v4';

export const DEFAULTS = () => ({ week:1, engWeek:1, tesWeek:1, monday:null, log:{}, weights:{}, habits:{}, eng:{}, tes:{},
                          notes:[], chartLift:null, chartView:null, tab:'hoy', mig:0 });
export let S = DEFAULTS();
export let viewDay = bogota().getUTCDay();
export let canSave = true;
export const viewISO = () => dowISO(mondayISO(), viewDay);
export const viewFuture = () => viewISO() > dayISO();
export let chartsDirty = true;   // Store.save() es el único punto de mutación
/* Los módulos que importan una variable no pueden reasignarla: estas sí. */
export const setS = s => { S = s; };
export const setViewDay = d => { viewDay = d; };
export const setChartsDirty = v => { chartsDirty = v; };

/* Frontera de confianza: el JSON importado viene de un archivo del usuario. */
export function sanitize(raw){
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) throw new Error('formato');
  const s = Object.assign(DEFAULTS(), raw);
  s.week = Math.min(999, Math.max(1, Math.floor(+s.week) || 1));
  s.engWeek = Math.min(999, Math.max(1, Math.floor(+s.engWeek) || 1));
  s.tesWeek = Math.min(999, Math.max(1, Math.floor(+s.tesWeek) || 1));
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s.monday)) s.monday = null;
  ['log','weights','habits','eng','tes'].forEach(k=>{
    if(!s[k] || typeof s[k]!=='object' || Array.isArray(s[k])) s[k]={};
  });
  /* Las notas son texto libre del usuario y se pintan con innerHTML: se acotan
     aquí y se escapan al render. Se descarta lo que no tenga forma de nota. */
  s.notes = (Array.isArray(s.notes) ? s.notes : [])
    .filter(n => n && typeof n === 'object' && typeof n.t === 'string' && n.t.trim())
    .slice(0, 500)
    .map(n => ({ d: /^\d{4}-\d{2}-\d{2}$/.test(n.d) ? n.d : dayISO(),
                 w: Math.min(999, Math.max(1, Math.floor(+n.w) || 1)),
                 t: n.t.trim().slice(0, 2000) }));
  if(['hoy','semana','datos','plan'].indexOf(s.tab)<0) s.tab='hoy';
  s.mig = Math.max(0, Math.floor(+s.mig) || 0);
  return s;
}

/* La semana del plan corre de lunes a domingo. El plan arrancó el domingo
   26-jul-2026, que por calendario es el último día de la semana anterior:
   ese día quedó registrado como el domingo de la semana 1 y adelantaba una
   sesión que todavía no tocaba. Se borra una sola vez. */
export const MIGRACIONES = [
  s => { delete s.log['w1d0']; delete s.habits['2026-07-26'];
         delete s.eng['2026-07-26'];
         s.notes = s.notes.filter(n => n.d !== '2026-07-26'); },
  /* El apartado de Enfoque salió de la app: su registro diario queda huérfano. */
  s => { delete s.focus; },
  /* Push-up plus salió de Push: la elevación de rodillas pasó del índice 7 al 6. */
  s => Object.values(s.log).forEach(l=>{
    const L=l.lifts; if(L && L['gym-push-7']){ L['gym-push-6']=L['gym-push-7']; delete L['gym-push-7']; } }),
  /* Split Torso A / Pierna / Torso B (19-nov-2026) y reinicio del inglés en B1. */
  s => { remapLifts(s); s.engWeek = 1; },
  /* 1-dic-2026: el inglés solo avanza con 3 días por semana. Desde el reinicio
     hubo 2 días en total: la semana 1 nunca se cumplió. */
  s => { s.engWeek = 1; },
  /* 2-dic-2026: los 90–120 lb de "Back squat" eran de la prensa sentada, que ocupaba
     esa casilla. Se archivan y la sentadilla arranca de cero con su propio peso. */
  s => moveLift(s.log, 'gym-legs-0', 'x-gym-legs-0-prensa', 15)
];

export function migrar(){
  if(S.mig >= MIGRACIONES.length) return false;
  for(let i=S.mig; i<MIGRACIONES.length; i++) MIGRACIONES[i](S);
  S.mig = MIGRACIONES.length;
  return true;
}

export const Store = {
  save(){
    chartsDirty = true;
    if(!canSave) return;
    try{
      localStorage.setItem(KEY, JSON.stringify(S));
      document.dispatchEvent(new Event('guardado'));   // la nube escucha
      $('status').textContent = 'Guardado ' + new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit',timeZone:'America/Bogota'});
    }catch(e){ canSave=false; Store.warn(); }
  },
  warn(){
    $('warnbar').style.display='block';
    $('warnbar').textContent='Este visor no permite guardar. Abre la app publicada (https) en tu navegador.';
    $('status').textContent='Solo lectura';
  },
  load(){
    try{
      const raw = localStorage.getItem(KEY);
      if(raw) S = sanitize(JSON.parse(raw));
      localStorage.setItem(KEY+'-t','1'); localStorage.removeItem(KEY+'-t');
      $('status').textContent = raw ? 'Cargado' : 'Nuevo';
      if(migrar()) Store.save();
    }catch(e){ canSave=false; Store.warn(); }
  },
  // registro de entrenamiento por semana + día de semana
  train(){
    const k='w'+S.week+'d'+viewDay;
    const l = S.log[k] = S.log[k] || {};
    l.done=l.done||{}; l.lifts=l.lifts||{}; l.swim=l.swim||{}; l.run=l.run||{};
    return l;
  },
  /* Registros por fecha real: la del día que se mira en Hoy, dentro de la semana
     en curso. Así se puede marcar un día que ya pasó; los futuros no se marcan. */
  habits(){ const d=viewISO(); return S.habits[d] = S.habits[d] || {}; },
  eng(){    const d=viewISO(); return S.eng[d]    = S.eng[d]    || {}; },
  tes(){    const d=viewISO(); return S.tes[d]    = S.tes[d]    || {}; }
};
