import { render } from '../app.js';
import { ENG_BLOCKS, ENG_PHASES, ENG_TASKS, ENG_THEMES, vacOn } from '../core/plan.js';
import { S, Store, viewDay, viewFuture, viewISO } from '../core/state.js';
import { $, CHECK, copyText, icon } from '../core/ui.js';

const engPhase = wk => wk<=8 ? 1 : wk<=16 ? 2 : 3;
const engDay   = (dow,wk) => ENG_PHASES[engPhase(wk)][dow] || ['anki'];

export function engMinutes(iso){
  const rec=S.eng[iso]||{};
  return Object.keys(rec).filter(k=>rec[k]).reduce((a,k)=>a+((ENG_TASKS[k]||{}).m||0),0);
}

/* El prompt sale armado con el nivel, la gramática y el tema de la semana:
   antes había que rellenar corchetes a mano y era otra excusa para no empezar. */
export const engPrompt = (blk, th) =>
  "You're my English speaking coach. My level is "+blk.lvl+" and I'm working toward C1. "
  +"This week's theme is "+th.t+". Grammar I'm practising: "+blk.g+".\n\n"
  +"1. Ask me these warm-up questions one at a time and let me answer out loud:\n"
  +th.q.map(x=>'- '+x).join('\n')
  +"\n\n2. Then read me this cue card, give me 1 minute to think and let me talk for 2 minutes without interrupting:\n"
  +th.card
  +"\n\n3. Then discuss these questions with me and push back on my opinions:\n"
  +th.d.map(x=>'- '+x).join('\n')
  +"\n\nAfter every 2 answers: (1) point out my grammar and word-choice mistakes, "
  +"(2) give me a more natural way to say one thing I said, (3) keep the conversation going. "
  +"Nudge me to use these phrases: "+th.ch.join('; ')+".\n"
  +"At the end, give me a clean list of my corrected phrases so I can put them in Anki. Don't switch to Spanish.";

export let themeOpen=false;   // render() reconstruye la tarjeta: se recuerda si el tema estaba abierto
export function english(){
  const v = vacOn(viewISO());
  $('english').closest('section').hidden = !!v && !v.eng.includes(viewDay);
  const rec = Store.eng(), tasks = engDay(viewDay, S.engWeek);
  const blk = ENG_BLOCKS.find(x=>S.engWeek<=x.max);
  const th  = ENG_THEMES[(S.engWeek-1) % ENG_THEMES.length];
  const isToday = !viewFuture();   // editable: hoy o un día pasado de esta semana
  const doneN = tasks.filter(t=>rec[t]).length;
  const mins  = tasks.reduce((a,t)=>a+ENG_TASKS[t].m,0);

  /* El inglés se registra por fecha real. Un día futuro solo se consulta:
     se marca como tal en vez de fingir que responde. */
  let h='<div class="card eng'+(isToday?'':' readonly')+'"><div class="head"><div class="ttl">'
    +'<strong>'+icon('eng')+blk.lvl+' \u00b7 '+blk.n+'</strong><span>Semana '+S.engWeek+' \u00b7 tema: '+th.t+'</span></div>'
    +'<div class="dur">'+mins+' min</div></div><div class="body">';
  tasks.forEach(t=>{
    const on=!!rec[t], T=ENG_TASKS[t];
    const cuerpo = '<span class="lbl"><b>'+T.n+'</b><em>'+T.s+'</em></span>'
      +'<span class="min">'+T.m+"'"+'</span></div>';
    h+= isToday
      ? '<div class="subtask" data-e="'+t+'" aria-pressed="'+on+'" role="button" tabindex="0">'
        +'<span class="box">'+(on?CHECK:'')+'</span>'+cuerpo
      : '<div class="subtask"><span class="box" aria-hidden="true"></span>'+cuerpo;
  });
  h+='<p class="note"><b>Gramática del bloque:</b> '+blk.g+'<br>'
    +'<b>Entregable del bloque:</b> '+blk.deliver+'</p>';
  const li = a => '<ul>'+a.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
  h+='<details class="info theme"'+(themeOpen?' open':'')+'><summary>Tema de la semana \u00b7 '+th.t+'</summary>'
    +'<div class="inner">'
    +'<h4>Calentamiento</h4>'+li(th.q)
    +'<h4>Tarjeta \u00b7 2 minutos</h4><p>'+th.card+'</p>'
    +'<h4>Discusión</h4>'+li(th.d)
    +'<h4>Chunks para meter</h4>'+li(th.ch)
    +'<h4>Input</h4><p>'+th.src+'</p>'
    +'<div class="copybar"><button type="button" class="copyPrompt">Copiar prompt para Gemini</button>'
    +'<span>Pégalo en Gemini Live</span></div>'
    +'</div></details>';
  h+='</div></div>';
  $('english').innerHTML=h;
  const det=$('english').querySelector('details.theme');
  det.ontoggle=()=>{ themeOpen=det.open; };
  det.querySelector('.copyPrompt').onclick=e=>copyText(e.currentTarget, engPrompt(blk, th));
  $('engCount').textContent = isToday
    ? doneN+'/'+tasks.length+' hechas'
    : 'plan del día \u00b7 aún no llega';
  if(isToday) $('english').querySelectorAll('.subtask').forEach(el=>{
    const go=()=>{ const r=Store.eng(); r[el.dataset.e]=!r[el.dataset.e]; Store.save(); render(); };
    el.onclick=go;
    el.onkeydown=e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); go(); } };
  });
};
