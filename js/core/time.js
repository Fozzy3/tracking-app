/* Zona horaria fija UTC-5, sin horario de verano. Se ancla explícito para no
   depender de la zona horaria del dispositivo. */
export const BOGOTA_MS = 5*60*60*1000;
export const DAY_MS    = 86400000;
export const bogota  = (t=Date.now()) => new Date(t - BOGOTA_MS);
export const dayISO  = (t=Date.now()) => bogota(t).toISOString().slice(0,10);
export const mondayISO = (t=Date.now()) => dayISO(t - ((bogota(t).getUTCDay()+6)%7)*DAY_MS);
/* Fecha real de un día (0 = domingo) en la semana que arranca el lunes mon. */
export const dowISO = (mon, dow) => new Date(Date.parse(mon+'T00:00:00Z') + ((dow+6)%7)*DAY_MS).toISOString().slice(0,10);
