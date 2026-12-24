/* Copia en la nube contra un GitHub de mentira: nada sale a la red.
   El plan de prueba se cifra aquí mismo, así que no necesita plan.json. */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };

const { b64d } = await import('../js/core/plan.js');
const C = await import('../js/cloud/sync.js');

const gh = { private: true, push: true, file: null, versions: [], fail: null, puts: 0 };
const res = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status });
globalThis.fetch = async (url, opt = {}) => {
  if (gh.fail === 'red') throw new TypeError('Failed to fetch');
  if (typeof gh.fail === 'number') return res(gh.fail, {});
  assert.equal(opt.headers.Authorization, 'Bearer tok');
  const u = new URL(url); assert.equal(u.origin, 'https://api.github.com');
  if (u.pathname === '/repos/yo/datos') return res(200, { private: gh.private, permissions: { push: gh.push } });
  if (u.pathname.endsWith('/commits')) return res(200, gh.versions.map((_, i) => ({ sha: 'c' + i, commit: { committer: { date: '2026-12-24T0' + i + ':00:00Z' } } })).reverse());
  if (opt.method === 'PUT') {
    const b = JSON.parse(opt.body);
    if (gh.file && !b.sha) return res(422, {});
    if (gh.file && b.sha !== gh.file.sha) return res(409, {});
    gh.puts++; gh.file = { sha: 's' + gh.puts, content: b.content }; gh.versions.push(gh.file);
    if (gh.fail === 'perdida') { gh.fail = null; throw new TypeError('se cortó'); }
    return res(200, { content: { sha: gh.file.sha } });
  }
  const ref = u.searchParams.get('ref'), f = ref ? gh.versions[+ref.slice(1)] : gh.file;
  return f ? res(200, { sha: f.sha, content: f.content.replace(/(.{60})/g, '$1\n') }) : res(404, {});
};
const estado = n => ({ week: n, tab: 'hoy', log: { w1d1: { done: { 'gym-pull': true } } }, notes: [{ t: 'señal ñ' }] });
const conectar = (o = {}) => C.connect({ repo: 'yo/datos', token: 'tok', pass: 'frase', check: async () => {}, ...o });

beforeEach(() => { mem.clear(); C.disconnect(); Object.assign(gh, { private: true, push: true, file: null, versions: [], fail: null, puts: 0 }); });

test('lo que sube va cifrado y vuelve igual', async () => {
  assert.equal(await conectar(), null);
  await C.sync(estado(3));
  assert.equal(C.nube.t, 'ok');
  const crudo = Buffer.from(b64d(gh.file.content)).toString('latin1');
  assert.ok(!/gym|week|log/.test(crudo));
  assert.deepEqual((await C.fetchCopy()).s, estado(3));
});

test('no sube si solo cambió la pestaña; sí si cambió un registro', async () => {
  await conectar(); await C.sync(estado(3));
  await C.sync({ ...estado(3), tab: 'datos' }); assert.equal(gh.puts, 1);
  await C.sync(estado(4)); assert.equal(gh.puts, 2);
});

test('rechaza repo público, sin permiso, mal escrito y frase equivocada', async () => {
  gh.private = false; await assert.rejects(conectar(), /público/);
  gh.private = true; gh.fail = 'red'; await assert.rejects(conectar(), /Sin conexión/); gh.fail = null;
  gh.push = false; await assert.rejects(conectar(), /escribir/);
  await assert.rejects(conectar({ repo: 'yo/datos/../otro' }), /usuario\/repo/);
  await assert.rejects(conectar({ check: async () => { throw new Error('x'); } }), /frase/);
  assert.equal(mem.size, 0);
});

test('acepta la dirección completa del repo', async () => {
  await conectar({ repo: ' https://github.com/yo/datos.git ' }); await C.sync(estado(1));
  assert.equal(C.nube.t, 'ok');
});

test('sin red queda pendiente y sube después; token vencido avisa', async () => {
  await conectar(); gh.fail = 'red';
  await C.sync(estado(3)); assert.equal(C.nube.t, 'pend'); assert.equal(gh.puts, 0);
  gh.fail = 503; await C.sync(estado(3)); assert.equal(C.nube.t, 'pend'); assert.match(C.nube.msg, /503/);
  C.load(); assert.equal(C.nube.t, 'pend', 'al reabrir no puede decir que está guardado');
  gh.fail = 401; await C.sync(estado(3)); assert.equal(C.nube.t, 'err'); assert.match(C.nube.msg, /token/i);
  gh.fail = null; await C.sync(estado(3)); assert.equal(C.nube.t, 'ok'); assert.equal(gh.puts, 1);
});

test('si se pierde la respuesta de un guardado propio, no lo toma por otro teléfono', async () => {
  await conectar(); gh.fail = 'perdida';
  await C.sync(estado(3)); assert.equal(C.nube.t, 'pend');
  await C.sync(estado(4)); assert.equal(C.nube.t, 'ok');
  assert.equal((await C.fetchCopy()).s.week, 4);
});

test('teléfono nuevo: no pisa la copia hasta que elijas', async () => {
  await conectar(); await C.sync(estado(9)); C.disconnect();
  const copia = await conectar();
  assert.equal(copia.s.week, 9);
  await C.sync(estado(1)); assert.equal(C.nube.t, 'choque'); assert.equal((await C.fetchCopy()).s.week, 9);
  await C.keep(copia); await C.sync(copia.s); assert.equal(C.nube.t, 'ok'); assert.equal(gh.puts, 1);   // traerla no vuelve a subir
  await C.sync(estado(10)); assert.equal((await C.fetchCopy()).s.week, 10);
});

test('teléfono nuevo: también puede reemplazar la copia', async () => {
  await conectar(); await C.sync(estado(9)); C.disconnect();
  const copia = await conectar(); await C.replace(copia); await C.sync(estado(2));
  assert.equal(C.nube.t, 'ok'); assert.equal((await C.fetchCopy()).s.week, 2);
});

test('renovar el token en el mismo teléfono no pregunta nada', async () => {
  await conectar(); await C.sync(estado(9));
  assert.equal(await conectar(), null); assert.equal(C.nube.t, 'ok');
  await C.sync(estado(10)); assert.equal((await C.fetchCopy()).s.week, 10);
});

test('copia cifrada con otra frase: se avisa, no se toca', async () => {
  await conectar(); await C.sync(estado(9)); C.disconnect();
  await assert.rejects(conectar({ pass: 'otra' }), /otra frase/);
  assert.equal(gh.puts, 1); assert.equal(C.nube.t, 'off');
});

test('versiones anteriores: se listan y se pueden leer', async () => {
  await conectar(); await C.sync(estado(1)); await C.sync(estado(2));
  const v = await C.versions(); assert.deepEqual(v.map(x => x.ref), ['c1', 'c0']);
  assert.equal((await C.fetchCopy('c0')).s.week, 1);
});

test('al reabrir la app sigue conectada', async () => {
  await conectar(); await C.sync(estado(1));
  const otra = await import('../js/cloud/sync.js?reabrir');
  otra.load(); await otra.sync(estado(2)); assert.equal(otra.nube.t, 'ok'); assert.equal(gh.puts, 2);
});
