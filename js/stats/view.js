import { GYM, plan } from '../core/plan.js';
import { S, Store, setChartsDirty } from '../core/state.js';
import { bogota, dayISO, mondayISO } from '../core/time.js';
import { $, fecha } from '../core/ui.js';
import { engMinutes } from '../english/view.js';
import { e1rm, liftTrend } from '../training/coach.js';

/* ---------- gráficas ---------- */
export const fmt1 = v => (+v).toLocaleString('es-CO',{maximumFractionDigits:1});
export const pctTxt = v => (v<0?'−':'+')+Math.abs(Math.round(v*100))+' %';
export const f1 = v => v.toFixed(1);

/* Barra con la punta redondeada y la base recta, apoyada en la línea de base. */
export const barPath = (x,y,w,h) => { const r=Math.min(4,h,w/2);
  return 'M'+f1(x)+' '+f1(y+h)+'V'+f1(y+r)+'Q'+f1(x)+' '+f1(y)+' '+f1(x+r)+' '+f1(y)
    +'H'+f1(x+w-r)+'Q'+f1(x+w)+' '+f1(y)+' '+f1(x+w)+' '+f1(y+r)+'V'+f1(y+h)+'Z'; };

export const Draw = {
  /* Minigráfica de una fila: la línea en tono neutro, el punto de hoy en el color del gym.
     Va oculta a lectores de pantalla: la fila ya dice el último valor y el cambio. */
  spark(vals){
    if(vals.length<2) return '<span class="spark"></span>';
    const v=vals.slice(-8), W=72, H=26, P=4;
    let mn=Math.min(...v), mx=Math.max(...v);
    if(mx-mn<1e-6){ mn-=1; mx+=1; }
    const X=i=>P+i*(W-2*P)/(v.length-1), Y=y=>P+(H-2*P)*(1-(y-mn)/(mx-mn));
    return '<svg class="spark" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><path d="'
      +v.map((y,i)=>(i?'L':'M')+f1(X(i))+' '+f1(Y(y))).join(' ')+'"/>'
      +'<circle cx="'+f1(X(v.length-1))+'" cy="'+f1(Y(v[v.length-1]))+'" r="3.5"/></svg>';
  },
  /* Porcentaje del plan cumplido por semana, con la meta de 80 %. */
  weeks(P){
    const W=320,H=136,PL=28,PR=34,PT=14,PB=22, ch=H-PT-PB;
    const slot=(W-PL-PR)/P.length, bw=Math.min(24,slot-4), Y=v=>PT+ch*(1-v/100);
    let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Porcentaje del plan cumplido por semana">';
    [0,50,100].forEach(v=>{ s+='<line class="grid" x1="'+PL+'" x2="'+(W-PR)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/>'
      +'<text x="'+(PL-6)+'" y="'+(Y(v)+3)+'" text-anchor="end">'+v+'</text>'; });
    s+='<line class="goal" x1="'+PL+'" x2="'+(W-PR)+'" y1="'+Y(80)+'" y2="'+Y(80)+'"/>'
      +'<text x="'+(W-PR+5)+'" y="'+(Y(80)+3)+'">meta</text>';
    const every=P.length>8?2:1;
    P.forEach((p,i)=>{
      const x=PL+i*slot+(slot-bw)/2, h=ch*p.y/100;
      if(h>0.5) s+='<path class="bar'+(p.cur?' cur':'')+'" d="'+barPath(x,Y(p.y),bw,h)+'">'
        +'<title>Semana '+p.w+': '+p.y+' %'+(p.cur?' (en curso)':'')+'</title></path>';
      if((P.length-1-i)%every===0)
        s+='<text x="'+f1(x+bw/2)+'" y="'+(H-6)+'" text-anchor="middle">S'+p.w+'</text>';
    });
    const L=P[P.length-1], lx=PL+(P.length-1)*slot+slot/2;
    s+='<text class="v" x="'+f1(lx)+'" y="'+f1(Y(L.y)-6)+'" text-anchor="middle">'+L.y+'%</text>';
    return s+'</svg>';
  },
  /* Calendario de inglés: lunes a domingo, 4 filas, intensidad por minutos. */
  cal(E){
    const today=dayISO();
    let h='<div class="cal" role="img" aria-label="Minutos de inglés por día en las últimas 4 semanas">'
      +['L','M','X','J','V','S','D'].map(d=>'<span class="dh" aria-hidden="true">'+d+'</span>').join('');
    E.forEach(x=>{
      const l = x.fut ? 'fut' : x.m>=40 ? 'l3' : x.m>=20 ? 'l2' : x.m>0 ? 'l1' : '';
      h+='<span class="cd '+l+(x.iso===today?' today':'')+'" title="'+fecha(x.iso)
        +(x.fut?'':': '+x.m+' min')+'">'+(+x.iso.slice(8))+'</span>';
    });
    return h+'</div><div class="calkey"><span><i></i>Nada</span><span><i class="l1"></i>Menos de 30 min</span>'
      +'<span><i class="l2"></i>30 a 59</span><span><i class="l3"></i>Una hora o más</span></div>';
  }
};

export const Series = {
  /* Semanas reales: nada del futuro, y la semana en curso solo cuenta hasta hoy. */
  compliance(){
    const hoy=(bogota().getUTCDay()+6)%7, out=[];
    for(let w=Math.max(1,S.week-11); w<=S.week; w++){
      let tot=0, ok=0;
      [1,2,3,4,5,6,0].forEach((d,i)=>{
        if(w===S.week && i>hoy) return;
        const done=(S.log['w'+w+'d'+d]||{}).done||{};
        plan(d,w).filter(s=>s.k!=='rest' && !s.opt).forEach(s=>{ tot++; if(done[s.id]) ok++; });
      });
      if(tot) out.push({w, y:Math.round(ok/tot*100), cur:w===S.week});
    }
    return out;
  },
  /* Por ejercicio de la rutina actual: la mejor marca de cada semana, en orden. */
  lifts(){
    return [['gym-pull',GYM.pull,'Lunes'],['gym-legs',GYM.legs,'Miércoles'],['gym-push',GYM.push,'Viernes']]
      .map(([id,g,dia])=>({dia, name:g.name.replace('Gimnasio · ',''), rows:g.ex.map((e,i)=>{
        const key=id+'-'+i, by={};
        for(let w=1; w<=S.week; w++) [1,3,5].forEach(d=>{
          const v=((S.log['w'+w+'d'+d]||{}).lifts||{})[key];
          if(!v || !(+v.kg>0)) return;
          const p={w, kg:v.kg, reps:String(v.reps||'').trim()};
          if(!by[w] || e1rm(p.kg,p.reps,e[1]) > e1rm(by[w].kg,by[w].reps,e[1])) by[w]=p;
        });
        return {n:e[0], t:liftTrend(Object.values(by), e[1])};
      })}));
  },
  /* 28 días por fecha real, de lunes a domingo, terminando esta semana. */
  eng(){
    const DAY=864e5, today=dayISO(), start=Date.parse(mondayISO()+'T00:00:00Z')-21*DAY;
    return Array.from({length:28},(_,i)=>{
      const iso=new Date(start+i*DAY).toISOString().slice(0,10);
      return {iso, m:engMinutes(iso), fut:iso>today};
    });
  }
};


/* Datos responde tres preguntas, una por pestaña, y cada pestaña lleva su respuesta
   corta: ¿estoy más fuerte?, ¿el superávit funciona?, ¿estoy cumpliendo? */
export function charts(){
  /* Más de ±50 % en 4 semanas no es progreso natural: es otra máquina en la misma casilla. */
  const odd=t=>t.e.length>1 && Math.abs(t.delta)>0.5;
  const F=Series.lifts(), tr=F.flatMap(g=>g.rows).filter(r=>r.t);
  const rising =tr.filter(r=>r.t.e.length>1 && !odd(r.t) && r.t.delta>=0.02).length;
  const stalled=tr.filter(r=>r.t.stalled>=3).length;
  const ready  =tr.filter(r=>r.t.ready).length;
  const pl=(n,a,b)=>n+' '+(n===1?a:b);
  /* Solo se dice la edad del dato cuando ya es viejo. */
  const ago=w=>{ const n=S.week-w; return n>=2?' · hace '+n+' sem':''; };

  let fz='<div class="chart"><h3>Fuerza estimada por ejercicio</h3><p class="cap">'
    + (tr.length
      ? 'Frente a hace 4 semanas: <b>'+pl(rising,'sube','suben')+'</b>, <b>'+pl(stalled,'lleva','llevan')
        +'</b> 3 semanas o más sin récord y <b>'+pl(ready,'ya llenó','ya llenaron')+'</b> el rango: toca subirles carga.'
      : 'Anota peso y reps en cada sesión y aquí ves si cada ejercicio sube, se queda o ya pide más carga.')
    + '</p>';
  F.forEach(g=>{
    fz+='<h4 class="lgrp">'+g.dia+' · '+g.name+'</h4>';
    g.rows.forEach(r=>{
      const t=r.t;
      if(!t){ fz+='<div class="lrow none"><div class="nm"><b>'+r.n+'</b><span>Sin registro todavía</span></div></div>'; return; }
      const many=t.e.length>1 && !odd(t);
      const [cls,txt] = odd(t) ? ['','¿Otra máquina?']
        : t.ready ? ['go','Sube carga']
        : t.stalled>=3 ? ['warn', t.stalled+' sem igual']
        : !many ? ['','Primera marca']
        : t.delta<=-0.05 ? ['bad','Bajando']
        : t.delta>=0.02 ? ['ok','Subiendo'] : ['','Estable'];
      fz+='<div class="lrow"><div class="nm"><b>'+r.n+'</b><span>'+fmt1(t.last.kg)+' lb'
        +(t.last.reps?' × '+t.last.reps:'')+ago(t.last.w)+'</span></div>'
        +Draw.spark(t.e)
        +'<div class="st">'+(many?'<b>'+pctTxt(t.delta)+'</b>':'')
        +'<span class="tag'+(cls?' '+cls:'')+'">'+txt+'</span></div></div>';
    });
  });
  fz+='<p class="cap foot">La fuerza estimada junta peso y reps (fórmula de Epley): sube si subes peso o si haces '
    +'más reps con el mismo. Un salto raro suele ser otra máquina anotada en la misma casilla.</p></div>';

  const CM=Series.compliance(), last4=CM.slice(-4);
  const cmAvg=last4.length ? Math.round(last4.reduce((a,p)=>a+p.y,0)/last4.length) : null;
  const E=Series.eng(), past=E.filter(x=>!x.fut), did=past.filter(x=>x.m>0);
  const cs='<div class="chart"><h3>Entrenamiento por semana</h3><p class="cap">'
    + (cmAvg===null ? 'Marca tus sesiones y aquí ves cuánto del plan cumples.'
      : 'Últimas 4 semanas: <b>'+cmAvg+' %</b> del plan. Cuentan gimnasio y natación; el trote es '
        +'opcional. La semana en curso cuenta hasta hoy.')
    + '</p>'+(CM.length?Draw.weeks(CM):'')+'</div>'
    + '<div class="chart"><h3>Inglés · últimas 4 semanas</h3><p class="cap">'
    + (did.length
      ? '<b>'+did.length+' de '+past.length+'</b> días con inglés, '
        +Math.round(did.reduce((a,x)=>a+x.m,0)/did.length)+' min de media esos días. La meta: 20 minutos al día, 3 días o más por semana para pasar de tema.'
      : 'Marca las tareas de inglés en Hoy y cada día se pinta aquí. La meta: 20 minutos al día, 3 días o más por semana para pasar de tema.')
    + '</p>'+Draw.cal(E)+'</div>';

  const V=[
    {id:'fuerza',     label:'Fuerza',     val: tr.length ? pl(rising,'sube','suben') : '—', html:fz},
    {id:'constancia', label:'Constancia', val: cmAvg===null ? '—' : cmAvg+' %', html:cs}
  ];
  const cur = V.find(v=>v.id===S.chartView) ? S.chartView : 'fuerza';
  $('chartsBody').innerHTML = '<div class="kpis" role="tablist" aria-label="Datos">'
    + V.map(v=>'<button type="button" class="kpi" role="tab" id="kpi-'+v.id+'" data-c="'+v.id+'" '
        +'aria-selected="'+(v.id===cur)+'"><span>'+v.label+'</span><b>'+v.val+'</b></button>').join('')
    + '</div><div role="tabpanel" aria-labelledby="kpi-'+cur+'">'+V.find(v=>v.id===cur).html+'</div>';
  $('chartsBody').querySelectorAll('.kpi').forEach(b=>b.onclick=()=>{
    S.chartView=b.dataset.c; Store.save(); charts(); setChartsDirty(false); });
};
