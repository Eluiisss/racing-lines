# Sinopsis · Banco de ideas: presentación de vehículos

Estado a 6 de diciembre de 2026. Este documento recoge las tres ideas del banco de ideas, las decisiones tomadas, lo que ya existe en el repositorio y lo que queda por hacer.

## Idea central

Cada coche del archivo es un **commit**. La ficha JSON (`src/content/cars/<slug>.json`) es la única fuente de datos. De ella se generan, sin duplicar información:

1. el **reel de presentación** (vídeo),
2. la **portada** de la publicación en Instagram y la imagen previa (`poster`) del vídeo en la web,
3. su presencia en la **Home**: línea de tiempo, índice y, más adelante, la lámina de ruedas.

El hilo visual común es **año + rueda**. La rueda es el primer trazo de cada reel. El año es el protagonista de la portada y el eje de la línea de tiempo de la Home.

## 1 · Reel de presentación por coche (hecho)

- **Dónde:** `promo-video/src/carReel/`, composiciones `CarReels/CarReel` (1080×1920) y `CarReel4x5` (1080×1350).
- **Cómo se genera:** `npm run car-reels` (desde `promo-video/`). Escribe `public/videos/<slug>/reel-9x16.mp4`, `reel-4x5.mp4` y `poster.png`. La carpeta `public/videos/` está fuera de git.
- **Duración:** 18 s (540 frames a 30 fps), sin audio, en bucle: empieza y termina en la hoja vacía.
- **Escenas:**

  | Frames | Escena | Contenido |
  |---|---|---|
  | 0–55 | 1 · Intro | Línea de commits, nodo y `git checkout <hash>` tecleado |
  | 56–149 | 2 · Año | El contador sube de 1886 al año del coche sobre una escala 1880–2030, con los coches anteriores del archivo marcados como nodos; después aparece "Marca · País" |
  | 150–389 | 3 · Alzado | La vista lateral se dibuja desde la rueda delantera, con cotas (largo, batalla) y la tarjeta del commit (nodo, nombre, año, hash) |
  | 390–539 | 4 · Firma | La marca JL se firma, se mantiene y se borra en orden inverso |

- **Versión de referencia:** v1, aprobada el 5 de diciembre. Hay una copia para restaurarla si hiciera falta.
- **Datos que necesita cada coche nuevo:** la ficha JSON publicada y su vista lateral preparada (`promo-video/assets/svg/cars/*-side.svg`, con `npm run assets`).

## 2 · Portada de Instagram (hecho, cambiado el 6 de diciembre)

**Decisión:** la portada de cada publicación es un **frame del propio reel**, el final de la escena 2 (frame 140). En ese momento el año y "Marca · País" ya han aparecido y todavía no ha empezado el fundido hacia el dibujo. El primer diseño de portada (`IgCover`) era un boceto: queda en el código, pero ya no se renderiza. Todavía no se ha publicado nada en redes, así que no hay que mantener la coherencia con publicaciones anteriores.

**Cómo funciona:**

- **El frame está en un solo sitio:** `BEAT.cover = 140` en `promo-video/src/carReel/timing.ts`. Si cambian los tiempos del reel, se cambia ese valor y la portada lo sigue.
- **Modo portada** (prop `cover` del reel): oculta el texto "Side elevation" de la esquina superior derecha, porque el frame muestra el año y no el alzado. Además prolonga en discontinua la línea base de la escala hasta los dos bordes.
- **`npm run covers`** genera por cada coche publicado:
  - `output/ig-covers/<slug>.png` (1080×1350): portada de publicación del feed y `poster.png` de la web.
  - `output/ig-covers/<slug>-9x16.png` (1080×1920): portada del Reel.
- **`npm run car-reels`** vuelve a generar la portada cada vez, así que el `poster` siempre coincide con el vídeo.

**Continuidad en la cuadrícula del perfil:**

- **Cómo se colocan los posts:** el más reciente siempre aparece arriba a la izquierda. A la izquierda de cada post está el siguiente que se publicó, a la derecha el anterior y debajo el publicado tres posiciones antes. Cada post nuevo desplaza todos los demás una casilla.
- **La línea continua:** la línea base de la escala está a la misma altura en todas las portadas y llega de borde a borde. En el perfil se lee como una sola línea que atraviesa cada fila. Leído de izquierda a derecha y de arriba abajo, el perfil va del post más nuevo al más antiguo, como un `git log`.
- **Recorte del perfil:** Instagram muestra una publicación 4:5 recortada a 3:4 (≈34 px menos por cada lado, la altura entera). Todo lo importante queda dentro. Una portada de Reel 9:16 se ve recortada a su franja central 3:4, y la línea queda prácticamente a la misma altura (≈63–64 % de la casilla). Se pueden mezclar publicaciones y Reels sin romper la línea.
- **Coches anteriores en la escala:** cada portada marca como nodos los coches publicados antes en el archivo. La escala de cada casilla resume así la historia del perfil hasta ese momento.

**Qué implica:**

- **Nombre del modelo:** el frame no muestra ni el dibujo ni el nombre del modelo. El perfil se convierte en un "muro de años" y el modelo va en el texto de la publicación.
- **Orden de publicación:** conviene publicar en el orden del archivo, porque los nodos de la escala muestran los coches "anteriores". Si se publica en otro orden, la escala de un post puede mostrar coches que aún no están en el perfil.
- **Saltar del poster al vídeo:** en la web, el `poster` (frame 140) da paso al frame 0 (hoja vacía) al pulsar play. Es un salto aceptable, pero hay que revisarlo cuando se integre en la ficha.
- **No mover la línea:** una vez publicadas las primeras portadas, no hay que cambiar la altura de la escala (`SCALE.y` en `carReel/scenes.tsx`) ni el diseño de la línea, o se rompe la cadena.

## 3 · Llantas y neumáticos en la Home (pendiente)

Se han extraído de cada dibujo las ruedas (llanta y neumático) de cada coche. Propuestas, por orden de preferencia:

1. **Lámina de ruedas a escala:** una sección nueva en la Home, ordenada por año. Todas las ruedas aparecen a su diámetro real relativo, con su medida al pie (p. ej. 5.60-15 en el Beetle). Al pasar el ratón, la rueda gira media vuelta y enlaza a la ficha. Además de decorar, cuenta cómo ha crecido la rueda a lo largo de los años. Hace falta un campo nuevo en la ficha JSON (p. ej. `wheel`: llanta, neumático, diámetro).
2. **Las ruedas como nodos del árbol de commits:** cada nodo de la línea de tiempo es la rueda de su coche y gira según la velocidad del scroll. Es muy elegante, pero a 44–72 px el detalle se pierde y haría falta una versión simplificada del trazo.
3. **Detalles pequeños:** el botón de orden ascendente/descendente gira una rueda en un sentido u otro, o una rueda hace de indicador de progreso del scroll.

**Requisitos comunes:**

- **SVG preparados para girar:** cuadrados, con el buje en el centro.
- **Accesibilidad:** respetar `prefers-reduced-motion`.
- **Paleta:** mantener el monocromo de `DESIGN.md` (#FFFFFF, #666666 con opacidad del 30 al 80 %, #2C2C2C).

**Pendiente de saber:** dónde están los archivos de las ruedas extraídas.

## Cómo se conectan las tres ideas

| Pieza | Rueda | Año | Commit |
|---|---|---|---|
| Reel | Primer trazo: el dibujo arranca en la rueda delantera | Escena 2, el contador | Intro `git checkout <hash>` y tarjeta final |
| Portada (frame 140) | — | El protagonista | Hash en la esquina, coches anteriores como nodos, línea continua en el perfil |
| Home | Lámina de ruedas, o ruedas como nodos | Eje de la línea de tiempo | Árbol de commits |
| Ficha web | Vídeo 4:5 (pendiente de integrar) | Ficha técnica | Hash del coche |

Recorrido completo:

1. **Instagram:** el perfil, un muro de años encadenados, lleva al Reel.
2. **Reel:** la rueda se convierte en el coche y el reel termina con la firma.
3. **Web:** la ficha reproduce el mismo vídeo.
4. **Home:** la lámina de ruedas y la línea de tiempo devuelven a las fichas.

## Aparcado

- **Fotos reales:** como clímax del reel o como portada, en blanco y negro y enmarcadas en la hoja. Se decidió el 4 de diciembre y se aparcó el 6. Si se retoma, rompe la regla de [theme.ts](../promo-video/src/theme.ts), que no admite imágenes fotográficas, y hay que tratarlo como una excepción explícita.
- **Tipografía:** las portadas y el nombre del coche usan Chakra Petch (según `DESIGN.md`). El resto del reel y la web usan una fuente monoespaciada del sistema. Conviene unificarlo a medio plazo.

## Siguientes pasos

1. **Integrar el vídeo en la ficha:** `reel-4x5.mp4` en `src/pages/cars/[slug]`, en bucle, sin sonido, con `poster.png`, `preload="none"` y una alternativa cuando el sistema pide reducir el movimiento (`prefers-reduced-motion`).
2. **Ruedas en la Home:** elegir entre las propuestas de la sección 3, preparar los SVG y añadir el campo `wheel` a las fichas.
3. **Publicar:** decidir el orden de publicación (recomendado: el orden del archivo) y redactar el texto de cada publicación con el nombre del modelo.
