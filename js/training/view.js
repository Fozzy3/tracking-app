import { render, show } from '../app.js';
import { BLOCKS, isDone, plan, vacOn } from '../core/plan.js';
import { S, Store, setViewDay, viewDay, viewISO } from '../core/state.js';
import { bogota, dayISO } from '../core/time.js';
import { $, CHECK, CHEV, DAYS, SHORT, cap, esc, fecha, ico, icon } from '../core/ui.js';
import { coachLift, entries, isDeload, lb, liftHistory, parseReps, runCoach, swimCoach, weightVerdict } from './coach.js';

export function header(){
  /* Ciclos de 6 semanas que se repiten: 5 de progresión y 1 de descarga. */
  const b = vacOn(viewISO()) || BLOCKS[(S.week-1) % BLOCKS.length];
  $('bibNum').textContent   = S.week;
  $('blockName').textContent = b.n;
  $('blockDesc').textContent = b.d;
  const at = (S.week-1) % BLOCKS.length;
  $('cyc').innerHTML = BLOCKS.map((_,i)=>'<i class="'+(i<at?'past':i===at?'now':'')
    +(i===BLOCKS.length-1?' dl':'')+'"></i>').join('');
  $('todayLabel').textContent = (viewDay===bogota().getUTCDay()?'Hoy · ':'')+DAYS[viewDay];
};


/* La etiqueta corta del objetivo; la frase entera va en el panel. */
export const tagOf = c => c.t==='hold' ? lb(c.kg)+(c.reps ? ' · '+c.reps+' reps' : '')
  : c.t==='deload' ? lb(c.kg)+' · mitad de series' : c.t==='swap' ? 'Cambia de variante'
  : c.t==='new' ? 'Calibra el peso' : lb(c.kg);
export const openEx = new Set();   // filas abiertas: render() reconstruye y las respeta

export function sessions(){
  const log = Store.train(), wrap = $('sessions');
  const list = plan(viewDay,S.week);
  wrap.innerHTML='';
  const real = list.filter(s=>s.k!=='rest');
  const count = ()=>{ $('sesCount').textContent = real.length
    ? real.filter(s=>log.done[s.id]).length+'/'+real.length+' hechas' : 'Descanso'; };
  count();
  list.forEach(s=>{
    /* El descanso no se marca: sin casilla y sin tachar. */
    const rest=s.k==='rest', done=!rest && isDone(log,s);
    const c=document.createElement('div');
    c.className='card '+s.k+(done?' done':'');
    let h='<div class="head">'+(rest?'':'<button type="button" class="tick" aria-pressed="'+done+'" aria-label="Marcar '+s.name+'">'
      +(done?CHECK:'')+'</button>')+'<div class="ttl"><strong>'+icon(s.k)+s.name+'</strong><span>'+s.sub+'</span></div>'
      +(rest?'':'<div class="dur">'+s.dur+'</div>')+'</div>';

    if(s.ex){
      /* Las cargas se anotan en libras (los discos del gimnasio vienen en lb).
         La clave interna sigue llamándose "kg" para no romper los registros ya
         guardados en localStorage: es solo el nombre del campo, no la unidad. */
      h+='<div class="body"><div class="ex hdr"><span></span><span class="hd">lb</span><span class="hd">reps</span></div>';
      const deload = isDeload(S.week);
      s.ex.forEach((e,i)=>{
        const key=s.id+'-'+i, v=log.lifts[key]||{kg:'',reps:''}, p=lastLift(key);
        const pv=p ? parseReps(p.reps) : null, open=openEx.has(key);
        const [sch, ...nota]=e[1].split(' \u00b7 ');
        /* El entrenador mira solo lo anterior a hoy: el objetivo no se mueve mientras anotas.
           Lo de la última vez va como placeholder: se ve hasta que escribes encima. */
        const c=coachLift(liftHistory(S.log, key, S.week, viewDay), e[1], deload, S.week);
        h+='<div class="ex'+(open?' open':'')+'"><div class="ex-n"><span class="nm">'+e[0]+'</span>'
          +'<button type="button" class="tgt '+c.t+'" data-x="'+key+'" aria-expanded="'+open+'" aria-controls="w-'+key+'">'
          +'<span>'+sch+'</span><b>'+ico(c.t)+tagOf(c)+CHEV+'</b></button></div>'
          +'<input data-l="'+key+'" data-f="kg" value="'+esc(String(v.kg??''))+'" placeholder="'+(p?esc(String(p.kg)):'')+'" inputmode="decimal" aria-label="Peso en libras">'
          +'<input data-l="'+key+'" data-f="reps" value="'+esc(String(v.reps??''))+'" placeholder="'+(pv?pv.tot:'')+'" inputmode="decimal" aria-label="Reps: total o por serie, 10.10.9.8">'
          +'<div class="why" id="w-'+key+'"'+(open?'':' inert')+'><div class="why-in">'
          +'<p class="why-h">'+c.head.replace(/^[\u2191\u2193=\u27f3]\s*/,'')+'</p><p>'+cap(c.why)+'</p>'
          +'<p class="why-m">'+(p?'La vez pasada: '+lb(+p.kg)+' \u00d7 '+pv.tot+' reps. ':'')
          +(nota.length?cap(nota.join(' \u00b7 '))+'.':'')+'</p>'
          +'<div class="rir" role="group" aria-label="Reps en reserva en la última serie"><span>Te sobraban</span><div class="seg">'
          +['0','1-2','3+'].map(r=>'<button type="button" data-r="'+key+'" data-v="'+r+'" aria-pressed="'+(v.rir===r)+'">'
            +r.replace('-','\u2013')+'</button>').join('')+'</div></div></div></div></div>';
      });
      h+='</div>';
    } else if(s.k==='swim'){
      /* Dos números, no uno: se nada por largos de 25 m, así que el volumen
         sube mucho antes que el tramo seguido. Con un solo campo el registro
         se quedaba clavado en 25 durante semanas y parecía que no avanzaba. */
      const sw=log.swim[s.id]||{};
      const c=swimCoach(entries(S.log, S.week, viewDay, l=>l.swim&&l.swim[s.id])
        .map(x=>x.v).filter(v=>+v.tot||+v.cont), s);
      h+='<div class="body"><p class="cue '+c.t+'"><b>'+ico(c.t)+c.head+'</b>'+cap(c.why)+'</p>'
        +'<div class="ex" style="grid-template-columns:1fr 80px">'
        +'<div class="ex-n">Metros totales<em>Suma de los largos · meta de la fase: '+s.vol+' m</em></div>'
        +'<input data-s="'+s.id+'" data-sf="tot" value="'+(sw.tot||'')+'" inputmode="numeric" placeholder="m" aria-label="Metros totales">'
        +'</div>'
        +'<div class="ex" style="grid-template-columns:1fr 80px">'
        +'<div class="ex-n">Máximo seguido<em>Tramo más largo sin parar · meta de la fase: '+s.goal+' m</em></div>'
        +'<input data-s="'+s.id+'" data-sf="cont" value="'+(sw.cont||'')+'" inputmode="numeric" placeholder="m" aria-label="Metros seguidos">'
        +'</div>'
        +'<div class="ex" style="grid-template-columns:1fr 80px">'
        +'<div class="ex-n">Descanso entre tramos<em>Segundos en la pared · vacío si fue libre</em></div>'
        +'<input data-s="'+s.id+'" data-sf="rest" value="'+(sw.rest||'')+'" inputmode="numeric" placeholder="s" aria-label="Segundos de descanso">'
        +'</div></div>';
    } else if(s.k==='run'){
      const rn=log.run[s.id]||{};
      const c=runCoach(entries(S.log, S.week, viewDay, l=>l.run&&l.run[s.id])
        .map(x=>({w:x.w, km:+x.v.km, min:+x.v.min})).filter(x=>x.km>0&&x.min>0), S.week);
      h+='<div class="body"><p class="cue '+c.t+'"><b>'+ico(c.t)+c.head+'</b>'+cap(c.why)+'</p>'
        +'<div class="ex" style="grid-template-columns:1fr 80px">'
        +'<div class="ex-n">Distancia<em>Kilómetros</em></div>'
        +'<input data-run="'+s.id+'" data-rf="km" value="'+(rn.km||'')+'" inputmode="decimal" placeholder="km" aria-label="Kilómetros">'
        +'</div>'
        +'<div class="ex" style="grid-template-columns:1fr 80px">'
        +'<div class="ex-n">Tiempo<em>Minutos totales</em></div>'
        +'<input data-run="'+s.id+'" data-rf="min" value="'+(rn.min||'')+'" inputmode="decimal" placeholder="min" aria-label="Minutos">'
        +'</div></div>';
    }
    c.innerHTML=h;
    if(!rest) c.querySelector('.tick').onclick=()=>{ log.done[s.id]=!log.done[s.id]; Store.save(); render(); };
    /* Anotar algo en la sesión la da por hecha. Se pinta en sitio, sin render():
       reconstruir mataba el input al saltar de kg a reps. */
    const autoDone = v=>{
      if(!String(v).trim() || log.done[s.id]) return;
      log.done[s.id]=true; Store.save();
      c.classList.add('done');
      const t=c.querySelector('.tick'); t.setAttribute('aria-pressed','true'); t.innerHTML=CHECK;
      count();
    };
    /* Se guarda en sitio, sin render(): en móvil el rebuild mataba el input
       al saltar de kg a reps. */
    c.querySelectorAll('input[data-l]').forEach(i=>i.onchange=()=>{
      const k=i.dataset.l; log.lifts[k]=log.lifts[k]||{kg:'',reps:''};
      log.lifts[k][i.dataset.f]=i.value; Store.save(); autoDone(i.value);
    });
    /* Abrir el porqué en sitio, sin render(): no se pierde lo que estás escribiendo. */
    c.querySelectorAll('.tgt').forEach(b=>b.onclick=()=>{
      const row=b.closest('.ex'), on=!row.classList.contains('open');
      row.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
      row.querySelector('.why').inert=!on;
      if(on) openEx.add(b.dataset.x); else openEx.delete(b.dataset.x);
    });
    c.querySelectorAll('button[data-r]').forEach(b=>b.onclick=()=>{
      const k=b.dataset.r, l=log.lifts[k]=log.lifts[k]||{kg:'',reps:''};
      l.rir = l.rir===b.dataset.v ? '' : b.dataset.v; Store.save(); autoDone(l.rir);
      b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed', x.dataset.v===l.rir));
    });
    c.querySelectorAll('input[data-run]').forEach(i=>i.onchange=()=>{
      const r=log.run[i.dataset.run]=log.run[i.dataset.run]||{};
      r[i.dataset.rf]=i.value; Store.save(); autoDone(i.value); });
    c.querySelectorAll('input[data-s]').forEach(i=>i.onchange=()=>{
      const r=log.swim[i.dataset.s]=log.swim[i.dataset.s]||{};
      r[i.dataset.sf]=i.value; Store.save(); autoDone(i.value); });
    wrap.appendChild(c);
  });
};


export function lastLift(key){
  for(let w=S.week; w>=1; w--) for(const d of [5,3,1]){
    if(w===S.week && d===viewDay) continue;
    const l=S.log['w'+w+'d'+d];
    const v = l && l.lifts && l.lifts[key];
    if(v && v.kg) return v;
  }
  return null;
}


export function week(){
  const wk=$('week'); wk.innerHTML='';
  [1,2,3,4,5,6,0].forEach(d=>{
    const el=document.createElement('button');
    el.type='button';
    el.className='day'+(d===viewDay?' today':'');
    const dd=S.log['w'+S.week+'d'+d]||{};
    /* Color de la disciplina = hecho; gris = pendiente. */
    const hoy = plan(d,S.week).map(s=>({s, ok:s.k!=='rest' && isDone({done:dd.done||{}},s)}));
    el.setAttribute('aria-label', DAYS[d]+': '+hoy.map(x=>x.s.name+(x.ok?', hecho':'')).join('; '));
    if(d===viewDay) el.setAttribute('aria-current','date');
    el.innerHTML='<span class="day-l">'+SHORT[d]+'</span>'+hoy.map(x=>icon(x.s.k, x.ok?'on '+x.s.k:'')).join('');
    el.onclick=()=>{ setViewDay(d); render(); show('hoy'); };
    wk.appendChild(el);
  });

  /* El peso también se pide en Hoy los lunes: en Semana casi nunca se anotaba,
     y sin él no hay cómo saber si el superávit está funcionando.
     Meta: +0,25–0,5% del peso por semana (Iraki y Helms, 2019). */
  $('bwHoy').hidden = viewDay!==1;
  const cur=+S.weights[S.week], prev=+S.weights[S.week-1];
  let cls='fb', msg;
  if(cur&&prev){
    const d=+(cur-prev).toFixed(1), [tone,txt]=weightVerdict(d/prev*100);
    cls='fb'+(tone?' '+tone:'');
    msg=(d>=0?'+':'')+d+' kg \u00b7 '+txt+'. Una semana sola es ruido: decide con dos seguidas.';
  } else msg = cur ? 'Anota otra semana para ver la tendencia.' : 'Los lunes, en ayunas, después del baño.';
  document.querySelectorAll('.bwIn').forEach(i=>{
    i.value=S.weights[S.week]||'';
    i.onchange=()=>{ S.weights[S.week]=i.value; Store.save(); render(); };
  });
  document.querySelectorAll('.bwFb').forEach(f=>{ f.className=cls+' bwFb'; f.textContent=msg; });
};


/* ---------- notas de la rutina ---------- */


export function notes(){
  const ta=$('noteIn'), list=$('noteList'), n=S.notes.length;
  $('noteCount').textContent = n ? n+(n===1?' nota':' notas') : '';

  /* Más nuevas arriba: lo último que pensaste de la rutina es lo que importa. */
  list.innerHTML = n
    ? S.notes.map((o,i)=>'<div class="rnote"><div><b>Semana '+o.w+' · '+fecha(o.d)+'</b>'
        +'<p>'+esc(o.t)+'</p></div>'
        +'<button type="button" data-n="'+i+'" aria-label="Borrar nota">'+icon('x')+'</button></div>')
        .reverse().join('')
    : '<p class="empty">Aquí anotas qué te sirvió y qué no. Es lo que se usa después para corregir la rutina.</p>';

  list.querySelectorAll('button[data-n]').forEach(b=>b.onclick=()=>{
    S.notes.splice(+b.dataset.n,1); Store.save(); notes(); });

  $('noteAdd').onclick=()=>{
    const t=ta.value.trim(); if(!t) return;
    S.notes.push({ d:dayISO(), w:S.week, t:t.slice(0,2000) });
    ta.value=''; Store.save(); notes();
  };
};
