/* Lógica pura del entrenamiento: sin DOM ni estado. test/logic.test.mjs la prueba. */
/* Fase de natación (1–6) para la semana wk: se recorre el registro de las semanas
   anteriores y se sube una fase cada vez que el máximo seguido llega a la meta de
   la fase actual. Una por sesión, así un dato raro no salta tres fases. */
export function swimStage(log, wk, goals){
  const sw = Object.keys(log).map(k=>{ const m=k.match(/^w(\d+)d(\d)$/); return m && [+m[1], (+m[2]+6)%7, log[k]]; })
    .filter(x=>x && x[0]<wk).sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  let st = 1;
  for(const [, , l] of sw) for(const v of Object.values(l.swim||{}))
    if(st < goals.length && +v.cont >= goals[st-1]) st++;
  return st;
}

/* Tope de reps totales del esquema: "4 × 8–10" → 40; "por pierna" cuenta doble.
   El campo reps guarda la suma de todas las series. */
export const repTop = d => {
  const m = /^(\d+)\s*×\s*(?:\d+–)?(\d+)/.exec(d);
  return m ? m[1]*m[2]*(/por pierna/.test(d) ? 2 : 1) : 0;
};

/* Pull/Piernas/Push → Torso A/Pierna/Torso B. Las claves del registro son
   sesión + índice, así que se remapean de una pasada. Lo que sale de la rutina
   queda archivado como x-… (sigue en la copia, ya no sale en las gráficas). */
export const REMAP_LIFTS = {
  'gym-pull-0':'gym-pull-1', 'gym-pull-1':'gym-push-0', 'gym-pull-2':'x-gym-pull-2',
  'gym-pull-3':'gym-push-5', 'gym-pull-4':'gym-pull-5', 'gym-pull-5':'gym-push-6',
  'gym-pull-6':'gym-pull-7',
  'gym-legs-0':'gym-legs-0', 'gym-legs-1':'x-gym-legs-1', 'gym-legs-2':'gym-legs-2',
  'gym-legs-3':'gym-legs-3', 'gym-legs-4':'gym-legs-4', 'gym-legs-5':'x-gym-legs-5',
  'gym-legs-6':'gym-legs-6',
  'gym-push-0':'gym-pull-0', 'gym-push-1':'gym-pull-2', 'gym-push-2':'x-gym-push-2',
  'gym-push-3':'x-gym-push-3', 'gym-push-4':'gym-pull-4', 'gym-push-5':'gym-pull-6',
  'gym-push-6':'x-gym-push-6'
};
export function remapLifts(s){
  Object.values(s.log).forEach(l=>{
    if(!l || !l.lifts) return;
    const n = {};
    for(const k in l.lifts) n[REMAP_LIFTS[k] || k] = l.lifts[k];
    l.lifts = n;
  });
  if(s.chartLift) s.chartLift = REMAP_LIFTS[s.chartLift] || s.chartLift;
}

/* Archiva un ejercicio cuando la casilla cambió de máquina: lo de antes de la
   semana beforeW pasa a la clave to (sigue en la copia, sale de gráficas y entrenador). */
export function moveLift(log, from, to, beforeW){
  for(const k in log){
    const m = /^w(\d+)d\d$/.exec(k), L = log[k] && log[k].lifts;
    if(m && +m[1] < beforeW && L && L[from]){ L[to] = L[from]; delete L[from]; }
  }
}

/* Fuerza estimada (Epley): peso × (1 + reps de una serie / 30). Junta las dos vías
   de la doble progresión: sube si subes peso o si haces más reps con el mismo.
   Las reps guardadas son el total, así que se reparten entre las series. */
export const setsOf = d => { const m = /^(\d+)\s*×/.exec(d||''); return m ? m[1]*(/por pierna/.test(d) ? 2 : 1) : 1; };
/* Reps: "36" es el total; "10 10 9 7" (o con puntos o comas, lo que dé el teclado
   numérico) son las series y se suman. */
export const parseReps = r => {
  const a = String(r ?? '').trim().split(/[\s,.;+\/-]+/).filter(Boolean).map(Number).filter(n => n >= 0);
  return { tot: a.reduce((x,y) => x+y, 0), sets: a.length > 1 ? a : null };
};
export const e1rm = (kg, reps, d) => +kg * (1 + Math.min(parseReps(reps).tot/setsOf(d), 20)/30);

/* pts: una entrada por semana {w, kg, reps}, en orden. delta es la mejor marca de las
   últimas 4 semanas contra la mejor de las 4 anteriores (o de todo lo anterior): así una
   semana ligera o con otra máquina no infla el cambio. stalled son las semanas desde el
   último récord. */
export function liftTrend(pts, d){
  if(!pts.length) return null;
  const e = pts.map(p => e1rm(p.kg, p.reps, d));
  const last = pts[pts.length-1], cut = last.w-4;
  const best = f => Math.max(...e.filter((_,i) => f(pts[i].w)));
  const prev = pts.some(p => p.w <= cut && p.w > cut-4) ? w => w <= cut && w > cut-4 : w => w <= cut;
  const delta = pts.some(p => p.w <= cut) ? best(w => w > cut)/best(prev) - 1 : e[e.length-1]/e[0] - 1;
  let top = 0, prW = pts[0].w;
  e.forEach((v,i) => { if(v > top*1.005){ top = v; prW = pts[i].w; } });
  const cap = repTop(d);
  return { last, e, delta, stalled: last.w - prW, ready: cap > 0 && parseReps(last.reps).tot >= cap };
}

/* Ritmo del superávit en % del peso por semana → [tono, consejo]. */
export const weightVerdict = pct =>
  pct < 0     ? ['warn', 'bajando: suma unas 200 kcal'] :
  pct < 0.25  ? ['',     'por debajo del ritmo: si se repite, suma 150–200 kcal'] :
  pct <= 0.5  ? ['ok',   'en rango'] :
                ['warn', 'rápido: quita unas 150 kcal'];

/* ---------- Entrenador ----------
   Un mensaje por ejercicio, calculado solo con lo anterior al día que se mira:
   así el objetivo no cambia mientras anotas. Reglas en Plan → Cómo decide el
   entrenador. */

/* Registros anteriores a (wk, dow), de lunes a domingo; pick saca el dato o null. */
export function entries(log, wk, dow, pick){
  const at = (w, d) => w*7 + (d+6)%7, end = at(wk, dow);
  return Object.keys(log).map(k => {
    const m = /^w(\d+)d(\d)$/.exec(k), v = m && log[k] && pick(log[k]);
    return v ? { w: +m[1], o: at(+m[1], +m[2]), v } : null;
  }).filter(x => x && x.o < end).sort((a,b) => a.o - b.o);
}
export const RIR = { '0': 0, '1-2': 1.5, '3+': 3 };
/* Cada sexta semana es de descarga: medias series a propósito. No entra al historial
   de pesas; si no, el entrenador la lee como fallo y manda bajar todo. */
export const isDeload = w => w % 6 === 0;
export const liftHistory = (log, key, wk, dow) => entries(log, wk, dow, l => l.lifts && l.lifts[key])
  .filter(({w}) => !isDeload(w))
  .map(({w, v}) => ({ w, kg: +v.kg, ...parseReps(v.reps), rir: RIR[v.rir] ?? null }))
  .filter(h => h.kg > 0 && h.tot > 0);

/* Escalón de carga según el peso: mancuernas y poleas suben poco, la barra mucho. */
export const stepOf = kg => kg < 30 ? 2.5 : kg < 100 ? 5 : 10;
export const lb = x => String(Math.round(x*10)/10).replace('.', ',') + ' lb';

/* Doble progresión con reps en reserva (RIR): llenar el rango sube la carga; quedar
   bajo el piso la baja; en medio se suman reps. Estancado escala: +1 rep, −10 %,
   variante. wk es la semana que se mira (para detectar pausas largas).
   Devuelve {t, kg, reps, head, why}. */
export function coachLift(hist, d, deload, wk){
  const m = /^(\d+)\s*×\s*(\d+)(?:–(\d+))?/.exec(d||'');
  const n = setsOf(d), lo = m ? +m[2] : 0, hi = m ? +(m[3]||m[2]) : 0;
  const floor = n*lo, top = n*hi;
  if(!hist.length) return { t:'new', head:'Primera vez',
    why:'elige un peso con el que llegues a '+hi+' reps por serie dejando 1–2 en reserva. Esa es tu base.' };
  const L = hist[hist.length-1], kg = L.kg, st = stepOf(kg), r = L.rir;
  const down10 = kg - Math.max(1, Math.round(kg*0.1/st))*st;
  /* Bajada con la fuerza estimada (Epley): el peso con el que saldría el piso del rango. */
  const fit = (kg*(1 + L.tot/n/30)) / (1 + lo/30), toFit = kg - Math.max(1, Math.ceil((kg - fit)/st - 1e-9))*st;
  const near = ' (o el más cercano que haya)';
  if(deload) return { t:'deload', kg, head:'Descarga · '+lb(kg)+', '+Math.ceil(n/2)+' series',
    why:'3 o más en reserva. Se va la fatiga acumulada; la semana que viene retomas donde ibas.' };
  if(!top) return { t:'hold', kg, head:'= '+lb(kg), why:'repite y suma reps.' };
  if(wk - L.w >= 3) return { t:'hold', kg, reps:Math.min(L.tot, top), head:'= '+lb(kg)+' · retoma '+Math.min(L.tot, top),
    why:'llevas '+(wk - L.w)+' semanas sin una sesión completa: mismo peso y las mismas reps de la última vez antes de volver a subir.' };
  if(L.tot >= top){ const up = kg + (L.tot >= top + n ? 2 : 1)*st;
    return { t:'up', kg:up, head:'↑ Sube a '+lb(up)+near,
      why:(L.tot >= top + n ? 'te pasaste del tope ('+L.tot+'/'+top+'): dos escalones.' : 'llenaste el rango ('+L.tot+'/'+top+').')
        +' Vas a bajar a unas '+lo+' por serie: desde ahí vuelves a subir reps.' }; }
  if(r >= 3 && L.tot >= floor) return { t:'up', kg:kg+st, head:'↑ Sube a '+lb(kg+st)+near,
    why:'te sobraban 3 o más reps: el peso se quedó corto aunque no llenaste el rango.' };
  if(L.tot < floor){
    if(L.sets && L.sets.length < n && L.tot >= lo*L.sets.length) return { t:'hold', kg, reps:floor, head:'= '+lb(kg)+' · busca '+floor,
      why:'hiciste '+L.sets.length+' de '+n+' series y todas dieron el rango: no es el peso, completa las que faltan.' };
    const prev = hist[hist.length-2];
    if(r >= 3) return { t:'hold', kg, reps:floor, head:'= '+lb(kg)+' · busca '+floor,
      why:'hiciste '+L.tot+' (piso '+floor+') pero te sobraban 3+: no es el peso, lleva cada serie a 1–2 en reserva.' };
    if(prev && prev.kg < kg && L.tot >= floor - n) return { t:'hold', kg, reps:floor, head:'= '+lb(kg)+' · busca '+floor,
      why:'recién subiste y quedaste cerca del piso: es lo normal. Repite hasta pasar de '+floor+'.' };
    return { t:'down', kg:toFit, head:'↓ Baja a '+lb(toFit)+near,
      why:'hiciste '+L.tot+' y el rango pide al menos '+floor+' ('+lo+' por serie); con tu fuerza estimada, ese peso te deja en el rango. El estímulo está en las reps cerca del fallo, no en el número del disco.' };
  }
  /* Estancamiento: sesiones seguidas con este peso desde la última mejor marca. */
  let i = hist.length; while(i > 0 && hist[i-1].kg === kg) i--;
  let best = 0, stall = 0;
  for(const h of hist.slice(i)){ if(h.tot > best){ best = h.tot; stall = 0; } else stall++; }
  if(stall >= 3){
    const reset = hist.slice(Math.max(0, i-12), i).some((h,j,a) => j && a[j-1].kg >= kg && h.kg <= a[j-1].kg*0.93);
    if(reset) return { t:'swap', kg, head:'⟳ Cambia de variante',
      why:'ya bajaste 10 % y se volvió a frenar en '+lb(kg)+'. Un ciclo con otra máquina, agarre o ángulo, y después vuelves.' };
    return { t:'reset', kg:down10, head:'↓ Baja a '+lb(down10)+' y reconstruye',
      why:(stall+1)+' sesiones sin mejorar con '+lb(kg)+'. Con 10 % menos subes reps rápido y sueles pasar la marca en 2–3 semanas.' };
  }
  if(stall === 2) return { t:'hold', kg, reps:Math.min(top, best+1), head:'= '+lb(kg)+' · busca '+Math.min(top, best+1),
    why:'3 sesiones en '+best+': esta vez solo 1 rep más. Revisa sueño y comida; si no sale, toca bajar 10 %.' };
  const goal = Math.min(top, (r === 0 ? 1 : 2) + L.tot);
  const weak = L.sets ? ' Empieza por la serie más floja ('+Math.min(...L.sets)+').' : '';
  return { t:'hold', kg, reps:goal, head:'= '+lb(kg)+' · busca '+goal,
    why:(r === 0 ? 'llegaste al fallo: 1 rep más y deja la última serie en 0–1.' : (goal - L.tot)+' reps más que la vez pasada.')+weak };
}

/* Natación: primero baja el descanso entre tramos (libre → 30 → 20 → 15 s), después
   alarga el tramo 25 m y el descanso vuelve a 30. Volumen +10 % hasta la meta de la fase. */
export function swimCoach(hist, ph){
  if(!hist.length) return { t:'new', head:'Anota los tres números',
    why:'metros totales, máximo seguido y descanso entre tramos: con eso te digo qué toca cada martes.' };
  const L = hist[hist.length-1], cont = Math.max(25, Math.floor((+L.cont||25)/25)*25), rest = +L.rest;
  const r50 = x => Math.round(x/50)*50;
  const tot = Math.min(ph.vol, Math.max(+L.tot||0, r50((+L.tot||0)*1.1))) || ph.vol;
  let unit = cont, next;
  if(!(rest > 0) || rest > 30) next = 30; else if(rest > 20) next = 20; else if(rest > 15) next = 15;
  else { unit = cont + 25; next = 30; }
  const how = next === 30 && unit > cont ? '15 s ya salió: tramo de '+unit+' m y el descanso vuelve a 30.'
    : 'mismo tramo, menos pausa'+(rest > 0 ? ' (la vez pasada '+rest+' s)' : '')+'. Primero baja el descanso, después alarga.';
  return { t: (+L.cont >= ph.goal ? 'goal' : 'hold'), tot, unit, rest:next,
    head:tot+' m en tramos de '+unit+' m · '+next+' s de pausa',
    why:(+L.cont >= ph.goal ? 'llegaste a la meta de la fase ('+ph.goal+' m): la semana que viene sube. ' : '')+how };
}

/* Trote: dosis mínima de 5 km en Z2. Sube +10 % por salida hasta 5; tras 4+ semanas
   sin salir vuelve al 70 %. El ritmo al mismo esfuerzo es el marcador de progreso. */
export function runCoach(hist, wk){
  if(!hist.length) return { t:'new', head:'5 km o 35 min, lo que llegue primero',
    why:'hablando en frases completas. Anota km y minutos.' };
  const L = hist[hist.length-1], r5 = x => Math.round(x*2)/2, gap = wk - L.w;
  if(gap >= 4){ const km = Math.max(2, r5(L.km*0.7));
    return { t:'down', km, head:'Vuelve con '+String(km).replace('.',',')+' km',
      why:gap+' semanas sin trotar: el tendón se adapta más lento que el pulmón.' }; }
  if(L.km < 5){ const km = Math.min(5, r5(L.km*1.1));
    return { t:'up', km, head:'Sube a '+String(km).replace('.',',')+' km', why:'+10 % como máximo por salida.' }; }
  const pace = h => h.min/h.km, P = hist[hist.length-2];
  const mmss = x => Math.floor(x)+':'+String(Math.round((x%1)*60)).padStart(2,'0');
  const cmp = P && P.km >= 4 ? (pace(L) < pace(P)*0.99 ? 'más rápido que la vez anterior al mismo esfuerzo: eso es progreso aeróbico.'
    : pace(L) > pace(P)*1.01 ? 'más lento que la vez anterior: normal si venías cansado; no lo fuerces.' : 'igual que la vez anterior.') : 'en Z2, sin mirar el reloj.';
  return { t:'hold', km:5, head:'5 km · la última a '+mmss(pace(L))+'/km', why:cmp };
}
