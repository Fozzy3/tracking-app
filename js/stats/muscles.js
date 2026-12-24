import { routine } from '../core/plan.js';
import { S } from '../core/state.js';
import { $, DAYS, esc } from '../core/ui.js';

/* ---------- mapa muscular ----------
   Intensidad semanal por músculo derivada de la rutina: sets × 1 si el músculo
   es principal, × 0.5 si es secundario. El mapa va aquí (no en plan.json) para
   no tocar el flujo de cifrado; test/muscles.test.mjs avisa si la rutina y el mapa
   se desalinean al renombrar ejercicios. */
export const MUSCLES={trap:'Trapecio',delt:'Hombros',pec:'Pecho',biceps:'Bíceps',triceps:'Tríceps',
  fore:'Antebrazo',abs:'Abdomen',obli:'Oblicuos',serr:'Serrato',lat:'Dorsal',lumb:'Lumbar',
  glut:'Glúteo',quad:'Cuádriceps',ham:'Isquios',calf:'Pantorrilla'};

export const MUSCLE_MAP={
  'Incline dumbbell press':     {pec:1, delt:.5, triceps:.5},
  'T-bar row':                  {lat:1, trap:.5, biceps:.5, lumb:.5},
  'Machine shoulder press':     {delt:1, triceps:.5},
  'Wide-grip lat pulldown':     {lat:1, biceps:.5},
  'Lateral raise':              {delt:1},
  'EZ-bar curl':                {biceps:1, fore:.5},
  'Overhead triceps extension': {triceps:1},
  'Kneeling cable crunch':      {abs:1},
  'Back squat':                 {quad:1, glut:.5, lumb:.5},
  'Romanian deadlift':          {ham:1, glut:.5, lumb:.5},
  'Hip thrust':                 {glut:1, ham:.5},
  'Seated leg curl':            {ham:1},
  'Seated calf raise':          {calf:1},
  'Weighted sit-up':            {abs:1},
  'Machine chest press':        {pec:1, triceps:.5, delt:.5},
  'Seated cable row':           {lat:1, trap:.5, biceps:.5},
  'Low-to-high cable fly':      {pec:1, delt:.5},
  'Cable lateral raise':        {delt:1},
  'Face pull':                  {delt:1, trap:.5},
  'Hammer curl':                {biceps:1, fore:1},
  'Triceps pushdown':           {triceps:1}
};

/* Figuras 200×440, lado derecho dibujado a mano y espejado con scale(-1,1). */
export const BODY_FRONT={
  sil:[
    'M100,9a17,17 0 1,0 .01,0Z',
    'M93,40 L107,40 L108,57 L92,57 Z',
    'M86,174 Q100,186 114,174 L117,199 Q100,208 83,199 Z',
    'M110,311a9,10 0 1,0 18,0a9,10 0 1,0 -18,0Z',
    'M111,321 Q124,317 127,325 L124,369 Q122,383 118,385 Q113,383 112,369 Q109,341 111,321 Z',
    'M112,387 Q121,385 123,391 L125,398 Q118,403 111,399 Z',
    'M149,206 Q156,202 160,208 L162,220 Q158,227 152,223 L149,212 Z',
    'M117,172 Q128,169 132,176 L133,198 Q125,201 117,198 Z'],
  mus:[
    {m:'trap',  d:'M107,49 Q120,52 133,59 L110,64 Q106,56 107,49 Z'},
    {m:'delt',  d:'M133,58 Q146,60 149,75 Q150,87 143,92 Q134,86 132,74 Q131,63 133,58 Z'},
    {m:'pec',   d:'M102,66 Q118,68 130,72 Q135,84 130,97 Q116,106 104,100 Q100,82 102,66 Z'},
    {m:'biceps',d:'M135,93 Q145,95 147,105 L150,131 Q147,139 141,137 L136,110 Q134,99 135,93 Z'},
    {m:'fore',  d:'M140,141 Q148,138 151,145 L157,196 Q155,204 150,202 L141,153 Z'},
    {m:'serr',  d:'M116,102 Q124,105 128,112 Q123,119 116,115 Z'},
    {m:'abs',   d:'M100,103 Q107,101 112,105 L114,168 Q108,181 100,181 Z'},
    {m:'obli',  d:'M116,120 Q124,123 126,131 L128,168 Q121,175 115,169 Z'},
    {m:'quad',  d:'M104,197 Q124,190 131,201 Q135,246 126,299 Q116,305 109,296 Q102,250 104,197 Z'}],
  cuts:[
    'M100,105 L100,179','M89,124 L111,124','M88,143 L112,143','M87,161 L113,161']
};
export const BODY_BACK={
  sil:[
    'M100,9a17,17 0 1,0 .01,0Z',
    'M93,40 L107,40 L108,57 L92,57 Z',
    'M110,308a9,9 0 1,0 18,0a9,9 0 1,0 -18,0Z',
    'M113,371 Q118,368 122,371 L121,387 Q117,390 114,387 Z',
    'M112,387 Q121,385 123,391 L125,398 Q118,403 111,399 Z',
    'M149,206 Q156,202 160,208 L162,220 Q158,227 152,223 L149,212 Z',
    'M109,151 Q120,148 127,153 L130,185 Q118,189 108,185 Z'],
  mus:[
    {m:'trap',   d:'M100,46 Q117,50 134,60 Q120,70 109,85 Q103,100 100,117 Z'},
    {m:'delt',   d:'M133,58 Q146,60 149,75 Q150,87 143,92 Q134,86 132,74 Q131,63 133,58 Z'},
    {m:'triceps',d:'M135,93 Q145,95 147,105 L150,131 Q146,139 140,136 L136,110 Q134,99 135,93 Z'},
    {m:'fore',   d:'M140,141 Q148,138 151,145 L157,196 Q155,204 150,202 L141,153 Z'},
    {m:'lat',    d:'M104,90 Q118,93 130,93 Q133,104 127,118 Q117,139 106,148 Q103,120 104,90 Z'},
    {m:'lumb',   d:'M100,150 L109,150 Q110,167 100,184 Z'},
    {m:'glut',   d:'M102,187 Q124,181 131,193 Q136,212 128,227 Q112,235 103,226 Q99,206 102,187 Z'},
    {m:'ham',    d:'M105,233 Q123,233 129,240 Q131,270 123,301 Q112,300 108,282 Q104,257 105,233 Z'},
    {m:'calf',   d:'M109,318 Q123,314 126,327 Q126,352 122,364 Q117,371 113,364 Q108,342 109,318 Z'}],
  cuts:['M100,60 L100,184']
};

export let muscleSel=null;
export const fmtSets=v=>(Math.round(v*10)/10+'').replace('.',',');

export function muscleWeek(){
  const vol={}, det={};
  [1,2,3,4,5,6,0].forEach(dow=>{
    routine(dow,S.week).filter(s=>s.k==='gym').forEach(s=>{
      (s.ex||[]).forEach(([n,d])=>{
        const mm=MUSCLE_MAP[n];
        if(!mm){ console.warn('Ejercicio sin músculos asignados:',n); return; }
        const sets=parseInt(d)||0;
        for(const k in mm){
          vol[k]=(vol[k]||0)+sets*mm[k];
          (det[k]=det[k]||[]).push({dia:DAYS[dow].slice(0,3), n, sets, pri:mm[k]===1});
        }
      });
    });
  });
  return {vol,det};
}

export function bodySVG(B, vol, mx){
  const M=d=>'<path d="'+d+'"/><path d="'+d+'" transform="translate(200,0) scale(-1,1)"/>';
  const by={};
  B.mus.forEach(s=>{ by[s.m]=(by[s.m]||'')+M(s.d); });
  let h='<svg viewBox="0 0 200 440"><g class="silh">'+B.sil.map(M).join('')+'</g>';
  for(const k in by){
    const v=vol[k]||0, o=v?(.22+.78*v/mx).toFixed(2):0;
    h+='<g class="mus'+(v?'':' zero')+(k===muscleSel?' sel':'')+'" data-m="'+k+'" role="button" '
      +'tabindex="0" aria-pressed="'+(k===muscleSel)+'" style="--o:'+o+'" '
      +'aria-label="'+MUSCLES[k]+': '+fmtSets(v)+' sets por semana">'+by[k]+'</g>';
  }
  return h+'<g class="musCuts">'+B.cuts.map(d=>'<path d="'+d+'"/>').join('')+'</g></svg>';
}

export function musclesHTML(){
  const {vol,det}=muscleWeek();
  const mx=Math.max(1,...Object.values(vol));
  let h='<p class="cap">Sets semanales por músculo según la rutina: los <b>principales</b> cuentan completos '
    +'y los secundarios la mitad. Toca un músculo para ver qué días y ejercicios lo trabajan.</p>'
    +'<div class="musLegend"><span>0</span><i></i><span>'+fmtSets(mx)+' sets</span></div>'
    +'<div class="musBody">'
    +'<figure>'+bodySVG(BODY_FRONT,vol,mx)+'<figcaption>Frente</figcaption></figure>'
    +'<figure>'+bodySVG(BODY_BACK,vol,mx)+'<figcaption>Espalda</figcaption></figure></div>';
  if(muscleSel){
    const rows=det[muscleSel];
    h+='<div class="musDetail"><h4>'+MUSCLES[muscleSel]
      +(rows?' · <b>'+fmtSets(vol[muscleSel])+' sets/semana</b>':'')+'</h4>'
      +(rows ? rows.map(r=>'<div class="musRow"><span class="d">'+r.dia+'</span>'
          +'<span class="n">'+esc(r.n)+'</span>'
          +'<span class="t'+(r.pri?' pri':'')+'">'+(r.pri?'principal':'secundario')+'</span>'
          +'<span class="s">'+r.sets+'×</span></div>').join('')
        : '<p class="cap">Ningún ejercicio de la rutina lo trabaja directamente.</p>')
      +'</div>';
  }
  return h;
}

/* El mapa vive en Plan: describe la rutina, no el progreso. Se repinta solo su caja. */
export function renderMuscles(){
  const box=$('musMap'); if(!box) return;
  box.innerHTML=musclesHTML();
  box.querySelectorAll('.mus').forEach(g=>{
    const go=()=>{
      const k=g.dataset.m;
      muscleSel = muscleSel===k ? null : k;
      renderMuscles();
      const el=box.querySelector('.mus[data-m="'+k+'"]');
      if(el) el.focus({preventScroll:true});
    };
    g.onclick=go;
    g.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } };
  });
}
