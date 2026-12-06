# Sinopsis · Banco de ideas: presentación de vehículos

Estado a 6 de diciembre de 2026. Este documento recoge las tres ideas del banco de ideas, las decisiones tomadas, lo que ya existe en el repositorio y lo que queda por hacer. La tercera idea, las ruedas en la Home, se probó y se descartó.

## Idea central

Cada coche del archivo es un **commit**. La ficha JSON (`src/content/cars/<slug>.json`) es la única fuente de datos. De ella se generan, sin duplicar información:

1. el **reel de presentación** (vídeo),
2. la **portada** de la publicación en Instagram y la imagen previa (`poster`) del vídeo en la web,
3. su presencia en la **Home**: línea de tiempo e índice de modelos.

El hilo visual común es el **año**: protagonista de la portada y eje de la línea de tiempo de la Home. La rueda sigue siendo el primer trazo de cada reel, pero ya no tiene presencia propia en la web.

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

## 3 · Llantas y neumáticos en la Home (descartado el 6 de diciembre)

Se extrajeron de cada dibujo las ruedas (llanta y neumático) en SVG, en vista oblicua 3/4, y se probaron tres formas de llevarlas a la web. Ninguna terminó de convencer, así que la característica se eliminó del repositorio: los SVG de las ruedas, el campo `wheel` de las fichas JSON y su esquema, y los componentes.

**Lo que se probó:**

1. **Modelo por capas que gira:** las ruedas se reconstruían por capas a una perspectiva común para poder girarlas. El resultado no era el esperado: escalones entre anillos y radios que se "retorcían" al girar (sobre todo en el 207), porque los dibujos no tienen una profundidad coherente con la rueda real.
2. **Lámina a escala:** sección "Wheels to scale" con cada dibujo original escalado a su diámetro real (de 589 mm en el AE86 a 710 mm en el Valkyrie) sobre una línea de suelo común, con cotas y medidas. Gustó el concepto, pero se descartó.
3. **Fila pequeña antes del footer:** todas las ruedas en miniatura en la Home, y la rueda de cada coche en su ficha, sin datos. Tampoco terminó de encajar.

**Si se retoma:**

- **Dibujos:** pensarlos desde el principio para el uso que se les vaya a dar. Para girar hacen falta vistas de frente (circulares), cuadradas y con el buje en el centro; las vistas oblicuas solo sirven como imagen fija.
- **Medidas investigadas** (eje delantero; diámetro total del neumático):

  | Coche | Llanta | Neumático | Ø | Nota |
  |---|---|---|---|---|
  | Volkswagen Beetle 1963 | 4J × 15 | 5.60-15 | 655 mm | Diagonal de origen |
  | Toyota Sprinter Trueno AE86 | 5.5J × 13 | 185/70 R13 | 589 mm | Algunas versiones, 14" con 185/60 R14 |
  | Peugeot 207 Super 2000 | 8J × 18 | 20/65-18 | ≈650 mm | Estimado; asfalto |
  | Ford GT 2017 | 20" | 245/35 ZR20 | 680 mm | Detrás, 325/30 ZR20 |
  | Aston Martin Valkyrie AMR Pro | 18" magnesio | slick Michelin (≈29/71-18) | ≈710 mm | Estimado, según el AMR-LMH |

- **Requisitos:** respetar `prefers-reduced-motion` y el monocromo de `DESIGN.md` (#FFFFFF, #666666 con opacidad del 30 al 80 %, #2C2C2C).

## Cómo se conectan las ideas

| Pieza | Año | Commit |
|---|---|---|
| Reel | Escena 2, el contador | Intro `git checkout <hash>` y tarjeta final |
| Portada (frame 140) | El protagonista | Hash en la esquina, coches anteriores como nodos, línea continua en el perfil |
| Home | Eje de la línea de tiempo | Árbol de commits e índice de modelos |
| Ficha web | Ficha técnica; vídeo 4:5 pendiente de integrar | Hash del coche |

Recorrido completo:

1. **Instagram:** el perfil, un muro de años encadenados, lleva al Reel.
2. **Reel:** la rueda se convierte en el coche y el reel termina con la firma.
3. **Web:** la ficha reproduce el mismo vídeo.
4. **Home:** la línea de tiempo y el índice devuelven a las fichas.

## Aparcado

- **Fotos reales:** como clímax del reel o como portada, en blanco y negro y enmarcadas en la hoja. Se decidió el 4 de diciembre y se aparcó el 6. Si se retoma, rompe la regla de [theme.ts](../promo-video/src/theme.ts), que no admite imágenes fotográficas, y hay que tratarlo como una excepción explícita.
- **Tipografía:** las portadas y el nombre del coche usan Chakra Petch (según `DESIGN.md`). El resto del reel y la web usan una fuente monoespaciada del sistema. Conviene unificarlo a medio plazo.

## Siguientes pasos

1. **Integrar el vídeo en la ficha:** `reel-4x5.mp4` en `src/pages/cars/[slug]`, en bucle, sin sonido, con `poster.png`, `preload="none"` y una alternativa cuando el sistema pide reducir el movimiento (`prefers-reduced-motion`).
2. **Publicar:** decidir el orden de publicación (recomendado: el orden del archivo) y redactar el texto de cada publicación con el nombre del modelo.
