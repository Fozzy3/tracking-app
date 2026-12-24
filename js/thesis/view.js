import { render } from '../app.js';
import { TES_BLOCKS, TES_DAYS, TES_TASKS, vacOn } from '../core/plan.js';
import { S, Store, viewDay, viewFuture, viewISO } from '../core/state.js';
import { $, CHECK, icon } from '../core/ui.js';

/* Tesis · 30 min diarios. Mismo esquema que el inglés: tareas por día de la semana,
   foco por bloque de semanas y registro por fecha real. {A} y {B} son los dos
   textos del bloque; la semana solo avanza con 3 días o más (advanceWeeks). */
export function thesis(){
  /* Un plan cifrado sin la tesis (anterior al 10-dic-2026) no muestra la tarjeta. */
  if(!TES_BLOCKS){ $('thesis').closest('section').hidden=true; return; }
  const rec = Store.tes(), blk = TES_BLOCKS.find(x=>S.tesWeek<=x.max);
  /* Un bloque puede traer sus propios días (el arranque); si no, los de siempre.
     En vacaciones son cuatro días, y los demás la tarjeta no sale. */
  const v = vacOn(viewISO()), days = v ? blk.vac || v.tes : blk.days || TES_DAYS;
  const tasks = days[viewDay] || [], isToday = !viewFuture();
  $('thesis').closest('section').hidden = !!v && !tasks.length;
  const fill = s => s.replace('{A}', blk.a).replace('{B}', blk.b);
  const mins = tasks.reduce((a,t)=>a+TES_TASKS[t].m,0);
  let h='<div class="card eng'+(isToday?'':' readonly')+'"><div class="head"><div class="ttl">'
    +'<strong>'+icon('tes')+blk.n+'</strong><span>Semana '+S.tesWeek+' \u00b7 '+blk.a+' y '+blk.b+'</span></div>'
    +'<div class="dur">'+mins+' min</div></div><div class="body">';
  tasks.forEach(t=>{
    const on=!!rec[t], T=TES_TASKS[t];
    const cuerpo = '<span class="lbl"><b>'+fill(T.n)+'</b><em>'+fill(T.s)+'</em></span>'
      +'<span class="min">'+T.m+"'"+'</span></div>';
    h+= isToday
      ? '<div class="subtask" data-t="'+t+'" aria-pressed="'+on+'" role="button" tabindex="0">'
        +'<span class="box">'+(on?CHECK:'')+'</span>'+cuerpo
      : '<div class="subtask"><span class="box" aria-hidden="true"></span>'+cuerpo;
  });
  h+='<p class="note"><b>Al cerrar el bloque debes poder:</b> '+blk.g+'</p></div></div>';
  $('thesis').innerHTML=h;
  const doneN = tasks.filter(t=>rec[t]).length;
  $('tesCount').textContent = isToday ? doneN+'/'+tasks.length+' hechas' : 'plan del día \u00b7 aún no llega';
  if(isToday) $('thesis').querySelectorAll('.subtask').forEach(el=>{
    const go=()=>{ const r=Store.tes(); r[el.dataset.t]=!r[el.dataset.t]; Store.save(); render(); };
    el.onclick=go;
    el.onkeydown=e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); go(); } };
  });
};
