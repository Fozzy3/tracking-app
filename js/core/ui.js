export const $ = id => document.getElementById(id);
export const DAYS  = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
export const SHORT = ['D','L','M','X','J','V','S'];

/* Iconos del entrenador: trazo único de 1,75 sobre caja de 12, color por estado. */
export const ICO = {
  up:'<path d="M6 10V2.5M2.5 6 6 2.5 9.5 6"/>',  down:'<path d="M6 2v7.5M2.5 6 6 9.5 9.5 6"/>',
  hold:'<path d="M2.5 4.5h7M2.5 7.5h7"/>',          deload:'<path d="M2.5 6h7"/>',
  swap:'<path d="M2 4.5h7.5l-2-2M10 7.5H2.5l2 2"/>', new:'<circle cx="6" cy="6" r="3.25"/>',
  goal:'<path d="M2.5 6.5 5 9l4.5-6"/>'
};
ICO.reset = ICO.down;
export const ico  = t => '<svg class="i" viewBox="0 0 12 12" aria-hidden="true">'+(ICO[t]||ICO.hold)+'</svg>';
export const CHECK = '<svg class="ck" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.5 5 9l4.5-6"/></svg>';
export const CHEV = '<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>';
/* Iconos de la app: viven una sola vez en index.html como <symbol id="i-…">. */
export const icon = (n, cls='') => '<svg class="ic'+(cls ? ' '+cls : '')+'" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
/* Botón que borra o reemplaza: el primer toque pregunta y el segundo lo hace. */
export function twice(b, ask, run){
  const t = b.querySelector('span') || b, label = t.textContent; let timer = 0;
  const off = ()=>{ clearTimeout(timer); timer = 0; t.textContent = label; b.classList.remove('armed'); };
  b.onclick = ()=>{
    if(timer){ off(); run(b); return; }
    t.textContent = ask; b.classList.add('armed'); timer = setTimeout(off, 4000);
  };
}
export const cap  = t => t.charAt(0).toUpperCase()+t.slice(1);

/* Copia al portapapeles y avisa en el mismo botón. Sin la API (file:, http)
   cae a execCommand. */
export function copyText(btn, txt){
  const label = btn.dataset.label || (btn.dataset.label = btn.textContent);
  const done = ()=>{ btn.textContent='Copiado'; setTimeout(()=>btn.textContent=label,2000); };
  const fallback = ()=>{
    const ta=document.createElement('textarea');
    ta.value=txt; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand('copy'); done(); }catch(e){}
    document.body.removeChild(ta);
  };
  if(navigator.clipboard) navigator.clipboard.writeText(txt).then(done).catch(fallback);
  else fallback();
}


/* El texto de la nota lo escribe el usuario y viaja por innerHTML. */
export const esc = t => t.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const MES  = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
export const fecha = iso => { const p=iso.split('-'); return +p[2]+' '+MES[+p[1]-1]; };
