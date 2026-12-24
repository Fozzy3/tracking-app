# tracking-app

App personal de seguimiento (triatlón + inglés). Página estática, sin backend.

## Privacidad

El contenido del plan viaja **cifrado** (AES-GCM, clave derivada con PBKDF2-SHA256,
600k iteraciones). El repo solo contiene el texto cifrado; el plano vive en
`plan.json`, que está en `.gitignore` y nunca se sube.

Los registros del día a día (peso, hábitos, minutos de inglés) se guardan solo en
`localStorage` del dispositivo: nunca salen del teléfono ni tocan el servidor.

`index.html` lleva una política de seguridad (CSP): solo corre código de este sitio y
solo se habla con este sitio.

## Editar el plan

```sh
# editar plan.json, luego:
PASS='tu-frase' node encrypt-plan.mjs
```

Eso vuelve a cifrar e inyecta el resultado en `js/core/plan.js`.

## Estructura

Módulos ES nativos, sin build. Cada carpeta es un área de la app:

```
index.html        solo el marcado, los iconos y la CSP
css/app.css
js/app.js         arranque: pestañas, menú, candado, render()
js/core/          fechas de Bogotá, estado y migraciones, plan cifrado, utilidades de UI
js/training/      coach.js (lógica pura: pesas, natación, trote) y view.js (Hoy, Semana, notas)
js/english/  js/thesis/  js/circuit/
js/stats/         Datos (gráficas) y mapa muscular
js/reference/     pestaña Plan
test/             node --test
```

La lógica pura no toca el DOM: los tests la importan directo.

## Probar

```sh
node --test                      # lógica y mapa muscular (este necesita plan.json)
python3 -m http.server 8000      # los módulos no cargan desde file://
```
