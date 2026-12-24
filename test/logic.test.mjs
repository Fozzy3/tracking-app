/* Lógica pura de la app: lunes de la semana en Bogotá, avance automático de
   semanas, tope de reps, migraciones del registro, entrenador y peso.
   Uso: node --test */
import assert from 'node:assert/strict';
import { mondayISO, dowISO } from '../js/core/time.js';
import { advanceWeeks } from '../js/core/state.js';
import { vacOn } from '../js/core/plan.js';
import { repTop, REMAP_LIFTS, remapLifts, setsOf, e1rm, liftTrend, weightVerdict, swimStage,
         parseReps, entries, liftHistory, coachLift, swimCoach, runCoach, moveLift } from '../js/training/coach.js';
// Lunes de la semana, en hora de Bogotá (UTC-5).
assert.equal(mondayISO(Date.parse('2026-11-19T17:00:00Z')), '2026-11-16');   // jueves mediodía
assert.equal(mondayISO(Date.parse('2026-11-23T04:30:00Z')), '2026-11-16');   // domingo 23:30
assert.equal(mondayISO(Date.parse('2026-11-23T05:30:00Z')), '2026-11-23');   // lunes 00:30

// Fecha real del día que se mira en Hoy: lunes a domingo de la semana en curso.
assert.equal(dowISO('2026-11-16', 1), '2026-11-16');   // lunes
assert.equal(dowISO('2026-11-16', 5), '2026-11-20');   // viernes
assert.equal(dowISO('2026-11-16', 0), '2026-11-22');   // domingo cierra la semana
assert.equal(dowISO('2026-12-28', 0), '2027-01-03');   // cruza de año

// Vacaciones: los dos extremos cuentan; fuera de las fechas, o sin ellas en el plan, rutina normal.
const VC = { from: '2026-12-28', to: '2027-01-10' };
assert.deepEqual(['2026-12-27', '2026-12-28', '2027-01-01', '2027-01-10', '2027-01-11'].map(d => !!vacOn(d, VC)),
  [false, true, true, true, false]);
assert.equal(vacOn('2026-12-28'), null);

// Avance de semanas: la primera vez solo ancla; después suma semanas enteras.
// El inglés solo pasa de semana si esa semana tuvo 3 días o más con alguna tarea.
const eng = { '2026-11-16': { convo: true }, '2026-11-18': { shadow: true }, '2026-11-22': { light: true },
              '2026-11-24': { write: true }, '2026-11-25': { mono: false },          // semana 2: un solo día real
              '2026-11-30': { a: true }, '2026-12-01': { a: true }, '2026-12-06': { a: true } };
const s = { week: 13, engWeek: 1, monday: null, eng };
assert.equal(advanceWeeks(s, '2026-11-16'), true);
assert.deepEqual([s.week, s.engWeek, s.monday], [13, 1, '2026-11-16']);
assert.equal(advanceWeeks(s, '2026-11-16'), false);
assert.equal(advanceWeeks(s, '2026-11-23'), true);
assert.deepEqual([s.week, s.engWeek, s.monday], [14, 2, '2026-11-23']);   // 3 días: avanza
assert.equal(advanceWeeks(s, '2026-12-07'), true);
assert.deepEqual([s.week, s.engWeek, s.monday], [16, 3, '2026-12-07']);   // 1 día no, 3 días sí
const bare = { week: 1, engWeek: 1, monday: '2026-11-16' };                // sin registro de inglés
advanceWeeks(bare, '2026-11-23');
assert.deepEqual([bare.week, bare.engWeek], [2, 1]);
assert.equal(advanceWeeks(s, '2026-11-30'), false);           // reloj atrás: no retrocede
assert.equal(s.week, 16);
// La tesis usa la misma regla de 3 días, con su propio registro y su propia semana.
const t = { week: 1, engWeek: 1, tesWeek: 1, monday: '2026-12-07', eng: {},
            tes: { '2026-12-07': { readA: true }, '2026-12-09': { noteA: true }, '2026-12-13': { quiz: true },
                   '2026-12-15': { readA: true }, '2026-12-16': { noteA: false } } };   // semana 2: un solo día real
advanceWeeks(t, '2026-12-14');
assert.deepEqual([t.week, t.engWeek, t.tesWeek], [2, 1, 2]);
advanceWeeks(t, '2026-12-21');
assert.deepEqual([t.week, t.engWeek, t.tesWeek], [3, 1, 2]);

// Fase de natación: se reproduce el registro en orden y sube una fase cada vez que
// el máximo seguido llega a la meta de la fase actual. Solo cuentan semanas anteriores.
const G = [25, 50, 100, 200, 400, 800];
const sl = { w1d2: { swim: { 'swim-class': { cont: '25' } } }, w2d2: { swim: { 'swim-class': { cont: '25' } } },
             w9d2: { swim: { 'swim-class': { cont: '200' } } },                     // salto raro: sube solo una
             w14d2: { swim: { 'swim-class': { cont: '50' } } }, w15d2: { swim: { 'swim-class': { cont: '100' } } },
             w10d1: { lifts: {} } };
assert.equal(swimStage({}, 5, G), 1);
assert.equal(swimStage(sl, 2, G), 2);     // 25 cumple la fase 1
assert.equal(swimStage(sl, 9, G), 2);     // el 25 de la semana 2 no cumple la fase 2
assert.equal(swimStage(sl, 15, G), 3);    // 200 cumple la 2; 50 no cumple la 3
assert.equal(swimStage(sl, 16, G), 4);    // 100 cumple la 3
const top = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(w => ['w' + w + 'd2', { swim: { x: { cont: '900' } } }]));
assert.equal(swimStage(top, 20, G), 6);   // tope en la última fase

// Tope de reps totales de un esquema.
assert.equal(repTop('4 × 8–10 · 2–3 min'), 40);
assert.equal(repTop('3 × 8–10 por pierna'), 60);
assert.equal(repTop('3 × 20 · superserie'), 60);
assert.equal(repTop('3 × 12–15 · 60 s'), 45);
assert.equal(repTop('sin esquema'), 0);

// Migración: las 21 claves viejas, ningún valor perdido, sin colisiones.
const old = [];
for (const d of ['pull', 'legs', 'push']) for (let i = 0; i < 7; i++) old.push(`gym-${d}-${i}`);
assert.deepEqual(Object.keys(REMAP_LIFTS).sort(), old.sort());
const targets = Object.values(REMAP_LIFTS);
assert.equal(new Set(targets).size, targets.length, 'dos claves viejas caen en la misma nueva');

const lifts = Object.fromEntries(old.map((k, i) => [k, { kg: String(i), reps: '36' }]));
const st = { log: { w12d1: { lifts: { ...lifts, otra: { kg: '1', reps: '1' } } }, w12d6: { done: {} } },
             chartLift: 'gym-push-0' };
remapLifts(st);
const after = st.log.w12d1.lifts;
assert.equal(Object.keys(after).length, old.length + 1);
for (const k of old) assert.deepEqual(after[REMAP_LIFTS[k]], lifts[k], k);
assert.deepEqual(after.otra, { kg: '1', reps: '1' });          // fuera de la tabla: intacta
assert.equal(after['gym-pull-0'].kg, lifts['gym-push-0'].kg);  // incline pasa al lunes
assert.equal(after['gym-push-0'].kg, lifts['gym-pull-1'].kg);  // jalón pasa al viernes
assert.ok(after['x-gym-pull-2']);                               // pullover archivado
assert.equal(st.chartLift, 'gym-pull-0');

// Fuerza estimada: peso y reps juntos (Epley sobre las reps de una serie).
assert.equal(setsOf('4 × 8–10 · 2 min'), 4);
assert.equal(setsOf('3 × 8–10 por pierna'), 6);
assert.equal(setsOf('sin esquema'), 1);
assert.ok(Math.abs(e1rm(100, 40, '4 × 8–10') - 400 / 3) < 1e-9);       // 100 × (1 + 10/30)
assert.ok(e1rm(100, 40, '4 × 8–10') > e1rm(100, 36, '4 × 8–10'));     // más reps, mismo peso: sube
assert.equal(e1rm(50, '', '3 × 10–12'), 50);                            // sin reps: solo el peso

// Tendencia por ejercicio.
const flat = liftTrend([1, 2, 3, 4, 5, 6].map(w => ({ w, kg: '100', reps: '36' })), '4 × 8–10');
assert.equal(flat.delta, 0);
assert.equal(flat.stalled, 5);                // el último récord fue en la semana 1
assert.equal(flat.ready, false);              // 36 < 40
const up = liftTrend([{ w: 1, kg: '20', reps: '36' }, { w: 5, kg: '24', reps: '36' }], '4 × 8–10');
assert.ok(up.delta > 0.19 && up.delta < 0.21);
assert.equal(up.stalled, 0);
const ref = liftTrend([{ w: 1, kg: '10', reps: '30' }, { w: 5, kg: '20', reps: '30' }, { w: 9, kg: '22', reps: '30' }], '3 × 10–12');
assert.ok(Math.abs(ref.delta - 0.1) < 1e-9);  // compara contra el nivel de hace 4 semanas (S5), no contra la primera
// Mejor marca de las últimas 4 semanas contra la mejor de las 4 anteriores: una semana
// ligera o con otra máquina en medio no infla el cambio.
const dip = liftTrend([{ w: 1, kg: '24', reps: '36' }, { w: 2, kg: '12', reps: '36' },
                       { w: 5, kg: '24', reps: '36' }, { w: 6, kg: '24', reps: '36' }], '4 × 8–10');
assert.equal(dip.delta, 0);
const fresh = liftTrend([{ w: 12, kg: '20', reps: '30' }, { w: 13, kg: '22', reps: '30' }], '3 × 10–12');
assert.ok(Math.abs(fresh.delta - 0.1) < 1e-9);  // todo dentro de 4 semanas: contra la primera
assert.equal(liftTrend([{ w: 3, kg: '24', reps: '40' }], '4 × 8–10').ready, true);
assert.equal(liftTrend([], '4 × 8–10'), null);

// Veredicto del ritmo de peso (% por semana).
assert.equal(weightVerdict(-0.1)[0], 'warn');
assert.equal(weightVerdict(0.1)[0], '');
assert.equal(weightVerdict(0.3)[0], 'ok');
assert.equal(weightVerdict(0.8)[0], 'warn');

// ---------- Entrenador: un mensaje por ejercicio a partir de lo anterior ----------

// Reps: total o por serie, con cualquier separador del teclado numérico.
assert.deepEqual(parseReps('36'), { tot: 36, sets: null });
assert.deepEqual(parseReps('10 10 9 7'), { tot: 36, sets: [10, 10, 9, 7] });
assert.deepEqual(parseReps('10.10.9.7'), { tot: 36, sets: [10, 10, 9, 7] });
assert.deepEqual(parseReps('12,12,10'), { tot: 34, sets: [12, 12, 10] });
assert.deepEqual(parseReps(''), { tot: 0, sets: null });
assert.deepEqual(parseReps(undefined), { tot: 0, sets: null });
assert.ok(e1rm(100, '10 10 10 10', '4 × 8–10') === e1rm(100, '40', '4 × 8–10'));
assert.equal(liftTrend([{ w: 3, kg: '24', reps: '10 10 10 10' }], '4 × 8–10').ready, true);

// Historial: solo lo anterior al día que se mira, en orden de lunes a domingo.
const LG = { w14d1: { lifts: { k: { kg: '20', reps: '36', rir: '1-2' } } },
             w14d5: { lifts: { k: { kg: '', reps: '30' } } },          // sin peso: no cuenta
             w15d1: { lifts: { k: { kg: '24', reps: '10 9 9 8' } } },
             w15d0: { lifts: { k: { kg: '22', reps: '32' } } },        // domingo cierra la semana 15
             w16d1: { lifts: { k: { kg: '26', reps: '32' } } } };
assert.deepEqual(liftHistory(LG, 'k', 16, 1).map(h => h.kg), [20, 24, 22]);
assert.deepEqual(liftHistory(LG, 'k', 15, 1).map(h => h.kg), [20]);
assert.deepEqual(liftHistory(LG, 'k', 15, 1)[0], { w: 14, kg: 20, tot: 36, sets: null, rir: 1.5 });
assert.deepEqual(entries(LG, 15, 0, l => l.lifts && l.lifts.k).map(e => e.w), [14, 14, 15]);   // crudo; el domingo ve el lunes de su semana

const H = (...a) => a.map(([kg, tot, rir = null, sets = null], i) => ({ w: 10 + i, kg, tot, sets, rir }));
const D = '4 × 8–10 · 2 min';            // piso 32, tope 40

// Sin historial: calibración.
assert.equal(coachLift([], D).t, 'new');
// Rango lleno: sube un escalón (2,5 lb bajo 30; 5 bajo 100; 10 desde 100).
let c = coachLift(H([24, 40]), D);
assert.equal(c.t, 'up'); assert.equal(c.kg, 26.5);
assert.equal(coachLift(H([90, 40]), D).kg, 95);
assert.equal(coachLift(H([120, 40]), D).kg, 130);
// Te pasaste del tope por 1+ rep por serie: dos escalones.
assert.equal(coachLift(H([24, 36]), '3 × 8–10').kg, 29);
// Hace 3+ semanas: mismo peso, retomas.
c = coachLift(H([120, 36]), D, false, 16);
assert.equal(c.t, 'hold'); assert.equal(c.kg, 120); assert.match(c.why, /semanas/);
assert.equal(coachLift(H([24, 40]), D, false, 12).t, 'up');   // 2 semanas: sigue normal
// Te sobraban 3+ dentro del rango: sube aunque no lo llenaste.
assert.equal(coachLift(H([24, 34, 3]), D).t, 'up');
// En el rango, progresando: mismo peso y 2 reps más, sin pasarse del tope.
c = coachLift(H([20, 30], [24, 34]), D);
assert.equal(c.t, 'hold'); assert.equal(c.kg, 24); assert.equal(c.reps, 36);
assert.equal(coachLift(H([24, 39]), D).reps, 40);
// Con series: la pista apunta a la más floja.
assert.match(coachLift(H([24, 34, null, [10, 9, 8, 7]]), D).why, /\b7\b/);
// Al fallo (0 en reserva): una rep más, no dos.
assert.equal(coachLift(H([24, 34, 0]), D).reps, 35);
// Debajo del piso: baja. Lejos del piso (2+ por serie), baja 10 %.
c = coachLift(H([16, 30]), D);
assert.equal(c.t, 'down'); assert.equal(c.kg, 13.5);
c = coachLift(H([16, 20]), D);
assert.equal(c.t, 'down'); assert.ok(c.kg <= 14.4 && c.kg > 0);
// La bajada sale de la fuerza estimada: 90 lb × 30 en 3 × 15–20 → unas 80.
assert.equal(coachLift(H([90, 30]), '3 × 15–20').kg, 80);
assert.equal(coachLift(H([7.5, 36]), '4 × 15–20').kg, 5)
// Debajo del piso pero sobraban 3+: no es el peso, es el esfuerzo.
assert.equal(coachLift(H([16, 30, 3]), D).t, 'hold');
// Recién subiste y quedaste cerca del piso: aguanta el peso.
assert.equal(coachLift(H([20, 40], [24, 29]), D).t, 'hold');
// Estancado: 2 sesiones sin mejorar → solo +1; 3 → baja 10 %; ya reiniciado → variante.
c = coachLift(H([24, 34], [24, 34], [24, 33]), D);
assert.equal(c.t, 'hold'); assert.equal(c.reps, 35);
c = coachLift(H([24, 34], [24, 34], [24, 33], [24, 34]), D);
assert.equal(c.t, 'reset'); assert.equal(c.kg, 21.5);
c = coachLift(H([24, 34], [21.5, 40], [24, 34], [24, 34], [24, 33], [24, 34]), D);
assert.equal(c.t, 'swap');
// Semana de descarga: mismo peso, mitad de series.
c = coachLift(H([24, 40]), D, true);
assert.equal(c.t, 'deload'); assert.equal(c.kg, 24); assert.match(c.head, /2 series/);
// La descarga (cada sexta semana) no entra al historial: 16 reps ahí son medias series, no un fallo.
const DL = { w17d1: { lifts: { k: { kg: '24', reps: '34' } } }, w18d1: { lifts: { k: { kg: '24', reps: '16' } } } };
assert.deepEqual(liftHistory(DL, 'k', 19, 1).map(h => h.w), [17]);
c = coachLift(liftHistory(DL, 'k', 19, 1), D, false, 19);
assert.equal(c.t, 'hold'); assert.equal(c.kg, 24); assert.equal(c.reps, 36);
// Faltó una serie pero cada una llegó al piso: no es el peso, completa las series.
c = coachLift(H([50, 24, 0, [8, 8, 8]]), D);
assert.equal(c.t, 'hold'); assert.equal(c.kg, 50); assert.equal(c.reps, 32); assert.match(c.why, /3 de 4 series/);
assert.equal(coachLift(H([50, 18, 0, [6, 6, 6]]), D).t, 'down');   // series cortas de verdad: baja

// Natación: primero baja el descanso (libre → 30 → 20 → 15), después alarga el tramo; +10 % de volumen.
const PH = { goal: 100, vol: 900 };
assert.equal(swimCoach([], PH).t, 'new');
let sc = swimCoach([{ tot: 800, cont: 75, rest: NaN }], PH);
assert.equal(sc.rest, 30); assert.equal(sc.unit, 75); assert.equal(sc.tot, 900);
sc = swimCoach([{ tot: 600, cont: 50, rest: 30 }], PH);
assert.equal(sc.rest, 20); assert.equal(sc.unit, 50); assert.equal(sc.tot, 650);
sc = swimCoach([{ tot: 900, cont: 75, rest: 15 }], PH);
assert.equal(sc.unit, 100); assert.equal(sc.rest, 30);           // 15 s dominado: tramo más largo
assert.equal(swimCoach([{ tot: 900, cont: 100, rest: 20 }], PH).t, 'goal');

// Trote: +10 % por salida hasta 5 km; tras 4+ semanas sin salir, vuelve al 70 %.
assert.equal(runCoach([], 15).t, 'new');
assert.equal(runCoach([{ w: 14, km: 4, min: 30 }], 15).km, 4.5);
assert.equal(runCoach([{ w: 14, km: 5, min: 35 }], 15).km, 5);
assert.equal(runCoach([{ w: 9, km: 5, min: 35 }], 15).km, 3.5);
assert.match(runCoach([{ w: 13, km: 5, min: 36 }, { w: 14, km: 5, min: 34 }], 15).why, /más rápido/);

// Archivar un ejercicio: las semanas anteriores pasan a otra clave; lo nuevo se queda.
const ML = { w10d3: { lifts: { a: { kg: '120', reps: '36' }, b: { kg: '5', reps: '10' } } },
             w15d3: { lifts: { a: { kg: '25', reps: '40' } } }, w12d6: { done: {} } };
moveLift(ML, 'a', 'x-a', 15);
assert.deepEqual(ML.w10d3.lifts, { 'x-a': { kg: '120', reps: '36' }, b: { kg: '5', reps: '10' } });
assert.deepEqual(ML.w15d3.lifts, { a: { kg: '25', reps: '40' } });
assert.equal(liftHistory(ML, 'a', 16, 3).length, 1);

