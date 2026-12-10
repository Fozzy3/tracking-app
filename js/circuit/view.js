import { render } from '../app.js';
import { CIRCUIT } from '../core/plan.js';
import { S, Store, viewFuture } from '../core/state.js';
import { DAY_MS, dayISO } from '../core/time.js';
import { $, CHECK } from '../core/ui.js';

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

/* El circuito no depende del día del plan: es el mismo todas las mañanas. */
export function circuit(){
  const on = !!Store.habits().am, fut = viewFuture(), st = streak();
  $('amCount').textContent = (on ? 'hecho' : CIRCUIT.dur) + (st>1 ? ' · '+st+' días seguidos' : '');
  $('circuit').innerHTML =
    '<div class="card am'+(on?' done':'')+'"><div class="head">'
    +'<button type="button" class="tick" aria-pressed="'+on+'" aria-label="Marcar Circuito AM"'+(fut?' disabled':'')+'>'
    +(on?CHECK:'')+'</button>'
    +'<div class="ttl"><strong>'+CIRCUIT.name+'</strong><span>'+CIRCUIT.sub+'</span></div>'
    +'<div class="dur">'+CIRCUIT.dur+'</div></div>'
    + (on ? '' : '<div class="body">'
      + CIRCUIT.ex.map(e=>'<div class="subtask"><span class="lbl"><b>'+e[0]+'</b><em>'+e[1]+'</em></span></div>').join('')
      + '<p class="note">'+CIRCUIT.note+'</p></div>')
    + '</div>';
  $('circuit').querySelector('.tick').onclick=()=>{
    const r=Store.habits(); r.am=!r.am; Store.save(); render(); };
}
