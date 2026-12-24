import { render } from '../app.js';
import { CIRCUIT, vacOn } from '../core/plan.js';
import { S, Store, viewDay, viewFuture, viewISO } from '../core/state.js';
import { DAY_MS, dayISO } from '../core/time.js';
import { $, CHECK, icon } from '../core/ui.js';

/* Único hábito con casilla desde el 10-dic-2026: Sol y Dormir casi nunca se
   marcaban. Se registra por fecha real en habits.am; la racha cuenta mañanas
   seguidas con el circuito (hoy puede faltar todavía). */
function streak(){
  let n=0;
  for(let i=0;i<90;i++){
    if((S.habits[dayISO(Date.now()-i*DAY_MS)]||{}).am) n++; else if(i>0) break;
  }
  return n;
}

/* El mismo todas las mañanas, salvo los días de circuito largo en vacaciones. */
export function circuit(){
  const v = vacOn(viewISO()), C = v && v.long.includes(viewDay) ? v.circuit : CIRCUIT;
  const on = !!Store.habits().am, fut = viewFuture(), st = streak();
  $('amCount').textContent = (on ? 'hecho' : C.dur) + (st>1 ? ' · '+st+' días seguidos' : '');
  $('circuit').innerHTML =
    '<div class="card am'+(on?' done':'')+'"><div class="head">'
    +'<button type="button" class="tick" aria-pressed="'+on+'" aria-label="Marcar Circuito AM"'+(fut?' disabled':'')+'>'
    +(on?CHECK:'')+'</button>'
    +'<div class="ttl"><strong>'+icon('am')+C.name+'</strong><span>'+C.sub+'</span></div>'
    +'<div class="dur">'+C.dur+'</div></div>'
    + (on ? '' : '<div class="body">'
      + C.ex.map(e=>'<div class="subtask"><span class="lbl"><b>'+e[0]+'</b><em>'+e[1]+'</em></span></div>').join('')
      + '<p class="note">'+C.note+'</p></div>')
    + '</div>';
  $('circuit').querySelector('.tick').onclick=()=>{
    const r=Store.habits(); r.am=!r.am; Store.save(); render(); };
}
