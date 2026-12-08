# Revisión de contenido · Toyota Sprinter Trueno AE86 (1983)

Dosier: `src/content/cars/toyota-sprinter-trueno-ae86.json` · Revisado el 8 de diciembre de 2026 · Rama `content/1.0-review`

Mismo formato que el piloto del Ford GT. **No se ha cambiado nada en el JSON.**

## Fuentes consultadas

| Clave | Id (JSON) | Tipo | Fuente |
|---|---|---|---|
| **F1** | `toyota-75-trueno` | Fabricante (`manufacturer`) | Toyota 75 Years, Vehicle Lineage, Sprinter Trueno de 5.ª generación ([toyota-global.com](https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60009032/)). Ficha por versiones: «3door_1600_GT APEX», tipo E-AE86-FCMVF, motor 4A-GEU. Ya está en el dosier. |
| **F2** | `toyota-release-1983` | Fabricante (`manufacturer`) | Toyota, nota de prensa del cambio de modelo del Sprinter, 12 de mayo de 1983, en japonés ([global.toyota](https://global.toyota/jp/detail/14120315)). Las tablas de precios y fichas son imágenes y no se pudieron leer. Ya está en el dosier. |
| **F3** | `toyota-75-levin` | Fabricante (`manufacturer`) | Toyota 75 Years, Corolla Levin de 5.ª generación, el gemelo AE85/AE86 ([toyota-global.com](https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60003763/)). En la tabla, la potencia aparece marcada como «(Gross)». |
| **F4** | `tgr-heritage-ae86` | Fabricante (`manufacturer`) | Toyota Gazoo Racing, GR Heritage Parts, «AE86 Corolla LEVIN/Sprinter Trueno (1983–1987)» ([toyotagazooracing.com](https://toyotagazooracing.com/gr/heritage/ae86)) |
| **F5** | `toyota-release-1987` | Fabricante (`manufacturer`) | Toyota, nota del 15 de mayo de 1987 sobre la renovación de las series Corolla y Sprinter ([global.toyota](https://global.toyota/detail/7793465)). No dice qué tracción tiene el nuevo Trueno. |
| **F6** | `toyota-uk-corolla-1987` | Fabricante (`manufacturer`) | Toyota UK Magazine, «Toyota Corolla generations: 1987–1991» ([mag.toyota.co.uk](https://mag.toyota.co.uk/toyota-corolla-generations-1987-1991)) |
| **F7** | `toyota-au-tofu` | Fabricante (`manufacturer`) | Toyota Australia, GR Journal, «Tofu and the Trueno» ([toyota.com.au](https://www.toyota.com.au/gazoo-racing/journal/tofu-and-the-trueno)) |
| **P1** | `kuruma-news` | Prensa (`press`) | Kuruma News, redacción, 3 de mayo de 2020: repaso del Levin y el Trueno ([kuruma-news.jp](https://kuruma-news.jp/post/248367/2)). Ya está en el dosier. |
| **P2** | `jaf-mate` | Prensa (`press`) | JAF Mate, «Today's memories», Takashi Tsushima, 12 de mayo de 2026 ([jafmate.jp](https://jafmate.jp/car/todays_memories_20260512.html)) |
| **P3** | `hagerty-uk-tofu-tax` | Prensa (`press`) | Hagerty UK, «Tofu tax? Toyota Corolla AE86 sells for £46,250», 27 de julio de 2021 ([hagerty.co.uk](https://www.hagerty.co.uk/articles/tofu-tax-toyota-corolla-ae86-sells-for-46250/)) |
| **R1** | `wikipedia-ae86` | Referencia (`reference`) | Wikipedia, «Toyota AE86» ([en.wikipedia.org](https://en.wikipedia.org/wiki/Toyota_AE86)). Ya está en el dosier. |
| **T1** | `kurumaerabi` | Base de datos (`database`) | Kurumaerabi, catálogo de la versión 1.6 GT APEX de 1983 a 1985 ([kurumaerabi.com](https://www.kurumaerabi.com/catalog/toyota/4056/fmc004/15278/)). La página cortó la conexión con WebFetch y con curl, así que solo se usa el extracto del buscador. Esa ficha corresponde a la versión de **2 puertas**. |

**Homologación:** no hay un registro público de homologación japonés consultable en línea. La designación de tipo oficial (E-AE86-FCMVF para el 3 puertas GT APEX) sale de la ficha de Toyota (F1). El dosier no menciona competición, así que no hacía falta consultar archivos del Grupo A.

**Bruta o neta:** el pie de tabla de las páginas Toyota 75 Years dice *«Max. output represents a net rating»* para todas las fichas. Sin embargo, la propia tabla del Levin (F3) marca la cifra como «(Gross)», y Kuruma News (P1) la da como グロス表記 (bruta). En 1983, las cifras japonesas de catálogo eran brutas. Ese pie es genérico y no se aplica a este coche.

## Leyenda

✓ coincide · ≈ coincide con matiz (redondeo, conversión o redacción) · ≠ difiere · ? sin confirmar

## Introducción

| Afirmación | F | P | Veredicto | Nota |
|---|---|---|---|---|
| La 5.ª generación del Sprinter pasó a tracción delantera en 1983 | ✓ F1 (solo el sedán), F3 | — | ≈ | Toyota dice que fue el sedán, y en el Levin, los modelos familiares. «Range» suena a toda la gama, y los coupés no cambiaron. **Propuesta: «Sprinter sedans».** |
| Toyota mantuvo los Trueno deportivos con tracción trasera | ✓ F1, F2 (クーペ系はFR方式) | ✓ P2 | ✓ | |
| El GT-APEX de 3 puertas tenía faros escamoteables | ✓ F1, F2 (全車にリトラクタブルヘッドランプ) | ✓ P2, P3 | ✓ | |
| Con el nuevo motor de doble árbol 4A-GE | ✓ F1, F2, F4 | ✓ P1, P2 | ✓ | El motor se estrenó con este modelo en 1983. Lo correcto es 4A-GEU, que el dosier ya indica en la ficha. |
| Coche ligero y equilibrado que luego se convirtió en icono del drift | — | ✓ P2 (車重は900kg台と軽く), F7 («a drifting Toyota Sprinter Trueno AE86») | ✓ | «Balanced» es una valoración, no un dato. |

## Ficha general

| Dato | Valor actual | Fabricante | Prensa / referencia | Veredicto |
|---|---|---|---|---|
| Designación | AE86 · GT-APEX 3-door | F1: «3door_1600_GT APEX», E-AE86-FCMVF | ✓ R1, P2 | ✓ |
| País | Japan | F1, tabla de plantas: «Takaoka plant, Kanto Auto Works,Ltd.» | ✓ | ✓ |
| Propulsión | naturally-aspirated | F1: 4A-GEU atmosférico | ✓ P1, R1 | ✓ |

## Especificaciones · Motor y transmisión

| Dato | Valor actual | Fabricante (F1/F2) | Prensa | Terceros / referencia | Veredicto |
|---|---|---|---|---|---|
| Motor | 4A-GE (4A-GEU) 1,587 cc inline-4, DOHC 16-valve | F1: 4A-GEU, 1587 cm³, 4 cilindros en línea, DOHC; F4: «1.6-liter DOHC 16-valve (4A-GEU)» | ✓ P1, P2 (4A-GEU型 1587㏄ DOHC) | ✓ R1 | ✓ |
| Potencia | 130 PS at 6,600 rpm (JIS gross) | F1: «-/130/6600» (con el pie de tabla genérico «net»); F2: 130馬力 a 6.600 rpm; F3: «(Gross)» | ✓ P1: «130ps／6600rpm (グロス表記)» | ✓ R1 (130 PS, gross) | ✓ Ver la nota sobre bruta o neta. Opcional: añadir en el JSON una nota que explique el pie de Toyota. |
| Par | 15.2 kgf·m (149 N·m) at 5,200 rpm (JIS gross) | F2: 15.2kg･m a 5.200 rpm. F1 no da el par. | ✓ P1: «15.2kgm／5200rpm (グロス表記)» | ✓ R1 (149 N·m) | ≈ 149 N·m es una conversión propia (15,2 × 9,807 = 149,1). Correcto. |
| Transmisión | 5-speed manual | F1: lanzamiento con caja manual de 5 marchas; automática ECT-S desde mayo de 1985, sin especificar la versión | ✓ P3 (cinco marchas, eje trasero rígido) | ✓ R1 (T50 de 5 marchas; automática opcional) | ✓ Opcional: añadir «T50». |

## Especificaciones · Chasis

| Dato | Valor actual | Fabricante (F1) | Prensa / referencia | Veredicto |
|---|---|---|---|---|
| Disposición | Front-engine, rear-wheel drive | F1 y F3: FR; F2: FR方式 | ✓ P2, R1 | ✓ |
| Suspensión delantera | MacPherson strut | F1: «MacPherson struts» | ✓ R1 | ✓ |
| Suspensión trasera | Four-link live axle with lateral rod and coil springs | F1: «4-link coil springs with a lateral rod» | ✓ R1 (eje rígido de cuatro brazos con muelles; no menciona la barra Panhard), P3 (eje rígido) | ✓ |
| Carrocería | 3-door hatchback coupé (liftback) | F1: coupé, versión hatchback de 3 puertas; F4: «three-door hatchback coupe» | ✓ R1 («3-door liftback»), P2 | ✓ |

## Especificaciones · Dimensiones

| Dato | Valor actual | Fabricante (F1) | Prensa / referencia | Terceros (T1) | Veredicto |
|---|---|---|---|---|---|
| Longitud | 4,205 mm | 4.205 mm | R1: 4.205 mm (1983–1985), 4.215 mm (1985–1987); P2: 4.200 mm | 4.205 mm (2 puertas) | ✓ La cifra corresponde al primer modelo (*zenki*), que es el año del dosier. Opcional: añadir una nota sobre los 4.215 mm del restyling. |
| Anchura | 1,625 mm | 1.625 mm | ✓ R1, P2 | 1.625 mm | ✓ |
| Altura | 1,335 mm | 1.335 mm | ✓ R1, P2 | 1.335 mm | ✓ |
| Batalla | 2,400 mm | 2.400 mm | ✓ R1, P2 | 2.400 mm | ✓ |

**Peso (no figura en el dosier):** F1 da 1.215 kg de «curb mass», pero P2 da 960 kg para el 3 puertas GT APEX, T1 da 925 kg para el 2 puertas y R1 da entre 900 y 1.065 kg. La cifra de F1 parece un error de la página, quizá un peso bruto. Si se añade el peso, **no** debería tomarse de F1.

## Historia

| Hito | Año | Fuentes | Veredicto | Nota |
|---|---|---|---|---|
| Lanzamiento el 12 de mayo de 1983. Los sedanes pasan a tracción delantera, el Trueno sigue con tracción trasera y se distingue del Levin por los faros escamoteables | 1983 | F1 (12 de mayo de 1983, faros retráctiles frente a fijos), F2, F3, P2 | ✓ | Opcional: mencionar las plantas de fabricación, la de Takaoka y Kanto Auto Works (F1). |
| La producción del AE86 termina en 1987, cuando el siguiente Trueno (AE92) pasa a tracción delantera, y queda como el último Trueno de tracción trasera | 1987 | F4 (1983–1987), P1 (販売終了 1987), R1 (mayo de 1983 a julio de 1987); F5 (nueva serie el 15 de mayo de 1987); F6 («front-wheel drive was applied across the entire range») | ≈ | El fin en 1987 está confirmado. Que el AE92 fuera de tracción delantera lo confirman R1 y, de forma indirecta, F6 (toda la gama Corolla de 1987). Ninguna página de Toyota lo dice del Sprinter Trueno en concreto, porque F5 no indica la tracción. El texto actual es correcto. |
| El manga *Initial D*, publicado desde 1995, convierte un Trueno en el coche de reparto del protagonista en los puertos de montaña, y eso dispara su valor de colección | 1995 | P1 (1995年に発表), F7 («Launched in 1995»; más de 50.000 AUD), R1 (reparto de tofu; «Takumi tax»), P3 (récord de 46.250 £ en 2021) | ✓ | P3 relaciona la fama con *Initial D*, pero no atribuye directamente la subida de precio al manga. «Widely credited» se apoya en R1 y F7. Opcional: «serialised in Kodansha's Weekly Young Magazine». Esto solo se vio en resultados de búsqueda, porque la página de Kodansha devolvió 403. |

## Fuentes del dosier

| Fuente actual | Valoración |
|---|---|
| Toyota 75 Years, Sprinter Trueno de 5.ª generación | ✓ Es la fuente primaria de las dimensiones, la suspensión y el lanzamiento. Dos avisos: el pie de tabla dice «net» para una cifra bruta, y el peso de 1.215 kg no es fiable. |
| Toyota Global Newsroom, nota del 12 de mayo de 1983 | ✓ Confirma la fecha, la tracción trasera de los coupés, los faros escamoteables, 130 PS a 6.600 rpm y 15,2 kg·m a 5.200 rpm. |
| Wikipedia, «Toyota AE86» | ≈ Coincide en todo. Sirve como contexto, y además documenta los 4.215 mm del restyling y el «Takumi tax». Puede quedarse como referencia. |
| Kuruma News, repaso del Levin y el Trueno | ✓ Es la única fuente que escribe グロス (bruta) junto a la cifra. También confirma el fin en 1987 y *Initial D* en 1995. |

## Resumen

- **23 datos revisados:** 20 ✓, 3 ≈, 0 ≠, 0 sin confirmar. Además, 4 fuentes del dosier valoradas.
- **Cambios propuestos**, pendientes de tu visto bueno:
  1. Introducción: «When the fifth-generation Sprinter range moved to front-wheel drive in 1983» → **«When the fifth-generation Sprinter sedans moved to front-wheel drive in 1983»**.
  2. Fuentes: añadir la ficha del Corolla Levin de Toyota (`toyota-75-levin`, marca «Gross»), GR Heritage (`tgr-heritage-ae86`), JAF Mate (`jaf-mate`) y Toyota Australia (`toyota-au-tofu`). Mantener las cuatro fuentes actuales.
  3. Potencia: añadir una nota de verificación, por ejemplo: *«Toyota's lineage page footnotes all outputs as net, but its Levin table and period Japanese sources give 130 PS as a gross figure.»*
  4. Par: añadir la nota *«Toyota quotes 15.2 kg·m; the N·m figure is our conversion.»*
- **Opcional:** «T50» en la transmisión, las plantas de fabricación (Takaoka y Kanto Auto Works) en la historia de 1983, una nota sobre los 4,215 mm del restyling en la longitud, la ficha de Hagerty UK (`hagerty-uk-tofu-tax`) como apoyo del valor de colección y Weekly Young Magazine en la entrada de 1995, que antes habría que confirmar en otra fuente. Si se añade el peso, no tomar los 1.215 kg de F1.

## Aplicado a la ficha (8 de diciembre de 2026)

**Aplicado:**

- **Introducción:** «Sprinter range» pasa a ser «Sprinter sedans». `introductionCheck` queda como *corrected* y guarda la frase anterior solo en `was`.
- **Fuentes:** las cuatro fuentes originales se mantienen y ahora llevan `id` y `kind`. Se añadieron siete: `toyota-75-levin`, `tgr-heritage-ae86`, `toyota-release-1987`, `toyota-uk-corolla-1987`, `toyota-au-tofu`, `jaf-mate` y `hagerty-uk-tofu-tax`. Las once se citan en algún dato.
- **Nota en la fuente de Toyota 75 Years (`toyota-75-trueno`):** explica que su pie de tabla llama «net» a todas las potencias y que su peso de 1.215 kg no se usa.
- **Nota en Wikipedia:** es la única fuente para la longitud del restyling y el código T50.
- **Potencia y par:** llevan las notas propuestas (pie de tabla de Toyota y conversión a N·m).
- **Transmisión:** «5-speed manual» pasa a ser **«5-speed T50 manual»**, con una nota que indica que el código sale de Wikipedia.
- **Longitud:** nota sobre los 4.215 mm del restyling de 1985–87.
- **Historia de 1983:** añade la frase «Toyota lists its Takaoka plant and Kanto Auto Works as the builders.»
  - Al releer F1, la tabla dice «Takaoka plant, Kanto Auto Works,Ltd.», es decir, dos plantas. No es una planta de Kanto Auto Works en Takaoka, como decía antes esta revisión, que ya se ha corregido.
- **Historia de 1987:** lleva una nota que explica que ninguna página de Toyota indica la tracción del AE92 Trueno.
- **Verificación:** todos los datos de especificaciones, las tres entradas de historia y la introducción llevan `check`, y se añadió `review.date`.
- **Validación:** el JSON se valida con node y todos los ids citados existen en `sources`.

**No aplicado:**

- **Weekly Young Magazine en la entrada de 1995:** solo apareció en resultados de búsqueda, y la página de Kodansha devolvió 403.
- **Peso de 1.215 kg de Toyota:** no es fiable.
- **Kurumaerabi:** no se añadió como fuente porque la página no se pudo abrir.
- **Designación, país y propulsión:** se comprobaron, pero el esquema no admite `check` para esos campos.

**Ajuste final:** la transmisión vuelve a «5-speed manual». El código T50 solo aparece en Wikipedia, así que no se publica.
