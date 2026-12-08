# Sinopsis · Banco de ideas: presentación de vehículos

Estado a 8 de diciembre de 2026. Este documento recoge las tres ideas del banco de ideas, las decisiones tomadas, lo que ya existe en el repositorio y lo que queda por hacer. La tercera idea, las ruedas en la Home, se probó y se descartó.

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

## 4 · Nuevas ideas para la web (7 de diciembre)

### 4.1 · Redes sociales (hecho)

- **Dónde:** enlaces de texto en el footer, `Instagram ↗` y `LinkedIn ↗`, sin logotipos de marca.
- **Cómo:** las URL están en un único fichero, `src/lib/site.ts`. Para añadir otra red basta con sumarla a esa lista.
- **Perfiles:** Instagram `@jl_racing_lines` y el perfil personal de LinkedIn. El enlace de Instagram se guarda sin el parámetro de seguimiento con el que se compartió.

### 4.2 · Fondo #111111 en la galería (hecho)

- **Toggle:** un par de botones **Paper / Ink** en la barra de la galería, junto al selector de la lupa.
- **Color:** solo cambia el fondo del visor a #111111, con su cuadrícula en blanco al 7 %. Los dibujos se muestran **tal cual son los SVG**, con sus rellenos blancos. Se propuso un filtro CSS que invertía los dibujos (tinta en blanco), pero se descartó.
- **Alcance:** el visor, la lupa, la etiqueta de la vista, la cota de longitud y el botón de abrir. La línea de tiempo y la ficha técnica siguen en blanco.
- **Preferencia:** se recuerda en el navegador (`racing-lines:sheet`) al pasar de un coche a otro, y se aplica antes del primer pintado para que no parpadee en blanco.

### 4.3 · Abrir el dibujo en una pestaña nueva (hecho)

- **Qué:** un botón `↗` en la esquina superior derecha del visor, frente a la etiqueta de la vista. Abre el SVG de la vista actual, como "Abrir imagen en una pestaña nueva", y se actualiza al cambiar de vista.
- **Matiz:** se abre el archivo tal cual, sobre el fondo del navegador, aunque el modo Ink esté activo.

### 4.4 · Reel de entrada, una sola vez (hecho)

- **Qué:** la primera vez que alguien entra en la ficha de un coche, el reel 4:5 se abre a pantalla completa, sin sonido, sobre el blanco del papel. Al terminar se desvanece y aparece la ficha. El botón **▶ Play reel**, bajo el subtítulo de la ficha, permite volver a verlo.
- **Dónde está:** `src/components/IntroReel.astro`, incluido en la cabecera de `src/pages/cars/[slug].astro`. Si un coche no tiene vídeo, no aparece ni la capa ni el botón.
- **Vídeos para la web:** `npm run web-reels` (desde `promo-video/`) convierte cada `public/videos/<slug>/reel-4x5.mp4` en `public/reels/<slug>.mp4`: 720×900, H.264, sin audio, preparado para empezar a reproducirse antes de descargarse entero. Pasan de 4,2–4,7 MB a 0,74–0,82 MB sin perder el detalle del trazo. Usa el ffmpeg que trae Remotion. Para publicarlos hay que commitear `public/reels/` (≈3,9 MB para los cinco).
- **Una vez por coche:** se guarda en el navegador (`racing-lines:reel-seen:<slug>`) en cuanto empieza a reproducirse. Si el navegador no deja guardar, no se muestra solo, para no repetirlo en cada visita.
- **Cuándo no se abre solo:** con `prefers-reduced-motion`, con ahorro de datos, sin JavaScript o si el navegador bloquea la reproducción automática. El botón sigue disponible.
- **Experiencia:**
  - botón **Skip** y tecla Esc, ambos con el mismo fundido de salida;
  - una línea de progreso bajo el vídeo;
  - la página no se desplaza mientras está abierto y la ficha está cargada por debajo;
  - al llegar desde la línea de tiempo, espera a que termine la transición del dibujo;
  - al cerrar una repetición, el foco vuelve al botón **Play reel**.

## 5 · Hacia la versión 1.0 (8 de diciembre)

La revisión de rendimiento está hecha (ver "Siguientes pasos") y todo lo publicado está en `main`. Lo que queda para cerrar la 1.0:

### Pedido

- **Revisión del contenido:** contrastar cada dosier con 3 o 4 fuentes más (fabricante, prensa del motor, archivos de homologación). Primero una tabla por coche con cada dato, su fuente y si coincide; después los cambios. Los datos sin confirmar quedan marcados.
- **SEO:**
  - título y descripción de cada página;
  - `alt` descriptivos en los dibujos;
  - datos estructurados (JSON-LD de tipo `Vehicle` o `CreativeWork`);
  - Open Graph con la portada del reel como imagen;
  - `sitemap.xml`, `robots.txt` y URL canónicas.
- **Producción en `main`:** todo lo que se ve en producción vive en `main`. Hecho el 8 de diciembre: `feat/drawing-gallery` (que ya incluía `feat/home-page` y `feat/promo-video`) se fusionó en `main`. A partir de ahora, ramas nuevas desde `main` y despliegue desde `main`.

### Propuesto

- **Página 404:** `wrangler.jsonc` indica que todavía no hay; ahora una ruta desconocida devuelve un 404 sin diseño.
- **Dominio propio:** apuntarlo al despliegue de Cloudflare.
- **Analítica sin cookies:** Cloudflare Web Analytics, para saber qué coches se visitan sin aviso de cookies.
- **Accesibilidad:** contraste, navegación con teclado y lector de pantalla en la galería y el reel.
- **Flujo para añadir coches:** una guía o comando que encadene JSON, dibujos, optimización (`npm run optimize:drawings`), reel (`car-reels` y `web-reels`) y portada (`covers`).
- **Compartir:** en cada ficha, un enlace a la publicación de Instagram de ese coche, cuando empiecen las publicaciones.

## Cómo se conectan las ideas

| Pieza | Año | Commit |
|---|---|---|
| Reel | Escena 2, el contador | Intro `git checkout <hash>` y tarjeta final |
| Portada (frame 140) | El protagonista | Hash en la esquina, coches anteriores como nodos, línea continua en el perfil |
| Home | Eje de la línea de tiempo | Árbol de commits e índice de modelos |
| Ficha web | Ficha técnica; reel 4:5 de entrada pendiente (4.4) | Hash del coche |

Recorrido completo:

1. **Instagram:** el perfil, un muro de años encadenados, lleva al Reel.
2. **Reel:** la rueda se convierte en el coche y el reel termina con la firma.
3. **Web:** la ficha reproduce el mismo vídeo.
4. **Home:** la línea de tiempo y el índice devuelven a las fichas.

## Aparcado

- **Fotos reales:** como clímax del reel o como portada, en blanco y negro y enmarcadas en la hoja. Se decidió el 4 de diciembre y se aparcó el 6. Si se retoma, rompe la regla de [theme.ts](../promo-video/src/theme.ts), que no admite imágenes fotográficas, y hay que tratarlo como una excepción explícita.
- **Tipografía:** las portadas y el nombre del coche usan Chakra Petch (según `DESIGN.md`). El resto del reel y la web usan una fuente monoespaciada del sistema. Conviene unificarlo a medio plazo.

## Siguientes pasos

1. **Reel de entrada en la ficha:** hecho (4.4). Al añadir un coche, renderizar su reel y ejecutar `npm run web-reels`.
2. **Publicar:** decidir el orden de publicación (recomendado: el orden del archivo) y redactar el texto de cada publicación con el nombre del modelo.
3. **Revisión de rendimiento (8 de diciembre):**
   - **Hecho:**
     - **Dibujos:** `npm run optimize:drawings` (`node scripts/optimize-drawings.mjs --write`) los pasa por SVGO (precisión de 2 decimales, sin renombrar IDs ni fusionar trazados). `public/drawings` baja de 4,2 a 2,1 MB, y cada archivo se compara rasterizado antes y después: como mucho cambia un 0,016 % de píxeles (antialiasing). Volver a ejecutarlo tras exportar dibujos nuevos desde Figma.
     - **Scroll:** la cuadrícula de puntos del fondo deja de usar `background-attachment: fixed` (Chrome repintaba toda la pantalla en cada frame de scroll) y pasa a una capa fija propia. La cabecera fija pierde el `backdrop-filter: blur`, que se recalculaba en cada frame sobre los dibujos; queda en blanco al 95 %.
     - **Lupa:** usa una imagen dentro de la lente que se mueve con `transform`. El SVG solo se vuelve a rasterizar al cambiar el aumento, no en cada movimiento del ratón.
   - **Pendiente:**
     - **Máscaras de Figma:** el trazo "inside" se exporta como una máscara por línea; `ford-gt-rear.svg` tiene 582. Exportar con trazo centrado o convertirlo reduciría el coste de pintado, pero cambia ligeramente el grosor de las líneas, así que hay que decidirlo dibujo a dibujo.
     - **React sin uso:** la integración `@astrojs/react` está instalada, pero ningún componente la usa. No llega al navegador; solo alarga la instalación y el build. Quitarla si no se va a usar.
     - **Transición entre páginas:** en desarrollo, la consola muestra "Transition was aborted… Page already revealed" al abrir una ficha desde la línea de tiempo, con o sin reel. Comprobar con la web compilada.
     - **Medir:** Lighthouse en la Home y en una ficha, en móvil, con la web compilada.
