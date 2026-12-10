import { SECTIONS } from '../core/plan.js';
import { $, copyText } from '../core/ui.js';
import { renderMuscles } from '../stats/muscles.js';

/* ---------- plan de referencia ---------- */
export function planText(){
  let g=null;
  return 'SISTEMA PERSONAL \u2014 GIMNASIO, NATACIÓN E INGLÉS\n\n' + SECTIONS.map((s,i)=>
    (s.g && s.g!==g ? (g=s.g, '## '+s.g.toUpperCase()+'\n\n') : '')+
    (i+1)+'. '+s.t.toUpperCase()+'\n'+
    s.b.replace(/<\/(p|h4|ul|table|tr)>/g,'\n')
       .replace(/<li>/g,'- ').replace(/<\/li>/g,'\n')
       .replace(/<\/td><td>/g,': ').replace(/<[^>]+>/g,'')
       .replace(/\n{3,}/g,'\n\n').trim()
  ).join('\n\n---\n\n');
}

/* El plan es contenido estático: se construye una vez. Reconstruirlo en cada
   render() cerraba los <details> que el usuario tuviera abiertos. */
export let planBuilt=false;
export function planTab(){
  if(planBuilt) return;
  planBuilt=true;
  let h='<div class="copybar"><button type="button" id="copyPlan">Copiar todo el plan</button>'
    +'<span>Para pegarlo en otro chat</span></div>'
    +'<input id="planFind" type="search" autocomplete="off" '
    +'placeholder="Buscar en el plan…" aria-label="Buscar en el plan">'
    +'<p id="planNone" hidden>Nada coincide.</p>';
  let g=null;
  SECTIONS.forEach(s=>{
    if(s.g && s.g!==g){ g=s.g; h+='<h3 class="grp">'+s.g+'</h3>'; }
    h+='<details class="info"><summary>'+s.t+'</summary>'
      +'<div class="inner">'+s.b+'</div></details>';
    if(s.t==='Gimnasio') h+='<details class="info"><summary>Mapa muscular · sets por semana</summary>'
      +'<div class="inner" id="musMap"></div></details>';
  });
  $('planBody').innerHTML=h;
  renderMuscles();

  /* Buscar sirve poco si "natacion" no encuentra "Natación": se comparan ambos
     lados sin tildes. El texto se aplana una vez, no en cada tecla. */
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const rows  = [...$('planBody').querySelectorAll('details.info')]
                  .map(el=>({el, hay:norm(el.textContent)}));
  const heads = [...$('planBody').querySelectorAll('.grp')];
  $('planFind').oninput = e=>{
    const q = norm(e.target.value.trim());
    let n = 0;
    rows.forEach(r=>{
      const hit = !q || r.hay.includes(q);
      r.el.hidden = !hit;
      r.el.open   = hit && !!q;   // abre lo que coincide; al borrar, todo se cierra
      if(hit) n++;
    });
    /* Un título de grupo sin secciones visibles debajo solo estorba. */
    heads.forEach(hd=>{
      let vis=false;
      for(let x=hd.nextElementSibling; x && !x.classList.contains('grp'); x=x.nextElementSibling)
        if(!x.hidden){ vis=true; break; }
      hd.hidden = !vis;
    });
    $('planNone').hidden = n>0;
  };
  $('copyPlan').onclick=()=>copyText($('copyPlan'), planText());
};
