/* Cifra plan.json y lo inyecta en js/core/plan.js como PLAN_ENC.
   Uso:  PASS='tu-frase' node encrypt-plan.mjs
   plan.json nunca se sube al repo (está en .gitignore); solo viaja el cifrado. */
import fs from 'fs';
import { webcrypto as crypto } from 'node:crypto';

const PASS = process.env.PASS;
if (!PASS) { console.error('Falta PASS. Uso: PASS=\'tu-frase\' node encrypt-plan.mjs'); process.exit(1); }

const ITER = 600000;   // OWASP para PBKDF2-SHA256
const here = new URL('.', import.meta.url).pathname;

const plain = fs.readFileSync(here + 'plan.json');
const file = here + 'js/core/plan.js';
const html = fs.readFileSync(file, 'utf8');

const keyFor = async (salt, use) => crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
  await crypto.subtle.importKey('raw', new TextEncoder().encode(PASS), 'PBKDF2', false, ['deriveKey']),
  { name: 'AES-GCM', length: 256 }, false, [use]
);

/* Una frase mal escrita cifraría el plan con una frase que nadie conoce: antes de
   cifrar, la frase tiene que abrir el plan actual. CAMBIAR=1 para cambiarla a propósito. */
const old = /const PLAN_ENC='([^']*)';/.exec(html);
if (old && old[1] && !process.env.CAMBIAR) {
  const o = Buffer.from(old[1], 'base64');
  try {
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.subarray(16, 28) }, await keyFor(o.subarray(0, 16), 'decrypt'), o.subarray(28));
  } catch {
    console.error('Esa frase no abre el plan actual. No cambié nada. (Para cambiar de frase: CAMBIAR=1)');
    process.exit(1);
  }
}

const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const key = await keyFor(salt, 'encrypt');
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));

// salt(16) || iv(12) || ciphertext  →  base64
const blob = new Uint8Array(salt.length + iv.length + ct.length);
blob.set(salt, 0); blob.set(iv, salt.length); blob.set(ct, salt.length + iv.length);
const b64 = Buffer.from(blob).toString('base64');

const next = html.replace(/const PLAN_ENC='[^']*';/, `const PLAN_ENC='${b64}';`);
if (next === html) { console.error('No encontré el marcador PLAN_ENC en js/core/plan.js'); process.exit(1); }
fs.writeFileSync(file, next);

console.log(`plan.json ${plain.length} bytes → cifrado ${b64.length} chars, inyectado en js/core/plan.js`);
