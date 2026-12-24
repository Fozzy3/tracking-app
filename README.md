# tracking-app

App personal de seguimiento (triatlón + inglés). Página estática, sin backend.

## Privacidad

El contenido del plan viaja **cifrado** (AES-GCM, clave derivada con PBKDF2-SHA256,
600k iteraciones). El repo solo contiene el texto cifrado; el plano vive en
`plan.json`, que está en `.gitignore` y nunca se sube.

Los registros del día a día (peso, hábitos, minutos de inglés) se guardan en
`localStorage` del dispositivo. Solo salen de ahí si se conecta la copia en la nube.

`index.html` lleva una política de seguridad (CSP): solo corre código de este sitio y
solo se habla con este sitio y con `api.github.com`.

## Copia en la nube

Opcional. Un archivo, `sistema.enc`, en un repo **privado** aparte. Sube comprimido y
cifrado con la frase de acceso: GitHub ve texto cifrado y la hora de cada guardado.
Cada guardado es un commit, y desde la app se puede volver a cualquiera de los últimos 30.

1. Crear un repo privado vacío, por ejemplo `sistema-datos`.
2. En GitHub: Settings → Developer settings → Fine-grained tokens → Generate new token.
   Repository access: *Only select repositories*, solo ese repo.
   Permissions: *Contents: Read and write*. Nada más.
3. En la app, tocar la nube de Hoy y escribir repo, token y frase.

El token y la llave quedan en `localStorage`. Todas las páginas de `fozzy3.github.io`
comparten ese almacenamiento: no publicar ahí páginas con código ajeno.

Sin la frase la copia no se puede abrir. Si el teléfono se pierde, se borra el token en
GitHub y se conecta el nuevo con otro.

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
js/cloud/         copia en la nube: sync.js (sin DOM) y view.js
js/training/      coach.js (lógica pura: pesas, natación, trote) y view.js (Hoy, Semana, notas)
js/english/  js/thesis/  js/circuit/
js/stats/         Datos (gráficas) y mapa muscular
js/reference/     pestaña Plan
test/             node --test
```

La lógica pura no toca el DOM: los tests la importan directo.

## Probar

```sh
node --test                      # lógica, nube y mapa muscular (este necesita plan.json)
python3 -m http.server 8000      # los módulos no cargan desde file://
```
