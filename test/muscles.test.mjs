/* El mapa muscular cubre exactamente la rutina de plan.json: cada ejercicio del gym
   tiene músculos, no hay entradas huérfanas (ejercicios renombrados) y cada músculo
   tiene forma en el SVG. plan.json no se sube al repo: sin él, se salta.
   Uso: node --test */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MUSCLES, MUSCLE_MAP, BODY_FRONT, BODY_BACK } from '../js/stats/muscles.js';

const file = new URL('../plan.json', import.meta.url);

test('mapa muscular y rutina cuadran', { skip: !existsSync(file) && 'sin plan.json' }, () => {
  const plan = JSON.parse(readFileSync(file, 'utf8'));
  const nombres = new Set();
  for (const dia of Object.values(plan.GYM))
    for (const [nombre, detalle] of dia.ex) {
      nombres.add(nombre);
      assert.ok(MUSCLE_MAP[nombre], `sin músculos: "${nombre}"`);
      assert.ok(parseInt(detalle) >= 1, `sets ilegibles en "${nombre}": "${detalle}"`);
    }
  for (const [nombre, mm] of Object.entries(MUSCLE_MAP)) {
    assert.ok(nombres.has(nombre), `entrada huérfana (¿renombrado?): "${nombre}"`);
    for (const [k, w] of Object.entries(mm)) {
      assert.ok(MUSCLES[k], `músculo desconocido "${k}" en "${nombre}"`);
      assert.ok(w > 0 && w <= 1, `peso fuera de (0,1] en "${nombre}.${k}": ${w}`);
    }
  }
  const conForma = new Set([...BODY_FRONT.mus, ...BODY_BACK.mus].map(s => s.m));
  assert.deepEqual([...conForma].sort(), Object.keys(MUSCLES).sort());
});
