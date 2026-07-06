# One — Sin excusas

App de productividad: un objetivo, tres hábitos máximo, ritual de
compromiso al crear el objetivo y ritual de cierre al cumplirlo.

100% HTML/CSS/JS puro. Sin frameworks, sin paso de "build", sin
servidor, sin login. Todo se guarda en el propio teléfono
(`localStorage`). Por eso es gratis de alojar y no necesitas Apple
Store ni Google Play: se instala directamente desde el navegador.

## Estructura del proyecto

```
one/
├── index.html        ← la app entera (todas las pantallas)
├── manifest.json      ← lo que permite "instalar" la app
├── sw.js              ← service worker (funciona offline)
├── css/styles.css
├── js/app.js          ← toda la lógica
└── icons/             ← el icono del anillo, en varios tamaños
```

## 1. Verla en tu ordenador (VS Code)

1. Abre la carpeta `one/` en VS Code (`Archivo → Abrir carpeta…`).
2. Instala la extensión **Live Server** (de Ritwick Dey) desde el
   marketplace de extensiones de VS Code.
3. Clic derecho sobre `index.html` → **"Open with Live Server"**.
4. Se abrirá en tu navegador en `http://127.0.0.1:5500`. Así puedes
   tocar el código y ver los cambios al momento.

   *No hace falta nada más: no hay `npm install`, no hay build.*

## 2. Publicarla gratis en Netlify

No necesitas cuenta de pago ni tarjeta. Dos formas, elige la que te
resulte más cómoda:

### Opción A — Arrastrar y soltar (la más rápida)
1. Entra en **https://app.netlify.com/drop**
2. Arrastra la carpeta `one/` completa a la zona de drop.
3. En segundos te da una URL del tipo `https://algo-random.netlify.app`.
4. Desde el panel del sitio puedes ir a **"Change site name"** para
   que la URL sea algo como `https://oneapp.netlify.app` (más fácil
   de poner en tu bio de Instagram).

### Opción B — Conectado a GitHub (mejor si vas a seguir editando)
1. Sube la carpeta `one/` a un repositorio de GitHub.
2. En Netlify: **"Add new site" → "Import an existing project"** →
   conecta tu repo.
3. Build command: déjalo **vacío**. Publish directory: `/` (la raíz).
4. Cada vez que hagas `git push`, Netlify republica sola.

Netlify te da HTTPS automático — **esto es obligatorio**, una PWA no
se puede instalar sin HTTPS. No tienes que configurar nada, viene de
serie.

## 3. Que se instale como app nativa (sin Google Play ni App Store)

Esto es lo importante: una vez la web está en Netlify con HTTPS,
cualquiera puede instalarla directamente desde el navegador. Nadie
tiene que entrar a ninguna tienda de aplicaciones.

**En Android (Chrome):**
- Entra al link → Chrome muestra solo "Instalar app" en un banner, o
  el usuario lo hace desde el menú ⋮ → **"Instalar aplicación"**.
- Queda con su propio icono en el cajón de apps, abre a pantalla
  completa, sin barra del navegador. Indistinguible de una app nativa.

**En iPhone (Safari — obligatorio que sea Safari, no Chrome):**
- Entra al link → toca el icono de **Compartir** (el cuadrado con la
  flecha hacia arriba) → **"Añadir a pantalla de inicio"**.
- Mismo resultado: icono propio, pantalla completa.

Para tu Instagram, el mensaje a la gente sería literalmente:
*"Abre el link → Compartir/Menú → Instalar/Añadir a pantalla de
inicio. Ya está, no necesitas descargar nada de ninguna tienda."*

Esto ya está todo configurado en el proyecto (`manifest.json` +
`sw.js` + iconos). No tienes que tocar nada para que funcione, solo
publicarlo con HTTPS.

## 4. Qué hace la app (resumen funcional)

- **Sin objetivo activo:** pantalla "¿Tienes claro lo que quieres?
  Cúmplelo." con botón para crear uno.
- **Crear objetivo:** 3 pasos → título + fecha límite → hasta 3
  hábitos → **ritual de compromiso**: hay que *mantener pulsado* el
  botón (no un simple tap) para comprometerse. El anillo de la marca
  se cierra al confirmar.
- **Pantalla principal:** cuenta atrás de días, y cada hábito con su
  histórico de los últimos 10 días en puntos (como en tu mockup).
  Tocar un hábito abre el check-in del día (1 a 10, intensidad real).
- **Si se pasa la fecha límite:** aparece un aviso para marcarlo como
  cumplido o pedir una única prórroga (solo se puede usar una vez por
  objetivo, para que no se vuelva una excusa recurrente).
- **Ritual de cierre:** al marcar el objetivo como cumplido, el
  anillo se cierra del todo, se muestran las estadísticas de la
  etapa (días, check-ins, intensidad media) y puedes dejar una nota
  de lo que te llevas. Se archiva en **Historial**.
- **Historial:** lista de etapas cerradas con su nota.

## 5. Próximos pasos posibles (no incluidos todavía)

- Notificaciones push para recordar el check-in diario (en Android
  es directo con PWA; en iPhone tiene más limitaciones de Apple).
- Compartir la etapa cerrada como imagen para Instagram Stories.
- Cuenta + sincronización en la nube, si algún día quieres que la
  gente no pierda sus datos al cambiar de móvil.

Si quieres cualquiera de estas, dime y la añadimos.
