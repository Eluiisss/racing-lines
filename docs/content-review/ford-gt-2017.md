# Revisión de contenido · Ford GT (2017)

Dosier: `src/content/cars/ford-gt-2017.json` · Revisado el 8 de diciembre de 2026 · Rama `content/1.0-review`

Coche piloto: sirve para validar el formato antes de revisar los otros cuatro. **No se ha cambiado nada en el JSON.**

## Fuentes consultadas

| Clave | Tipo | Fuente |
|---|---|---|
| **F1** | Fabricante | Ford, ficha técnica oficial del GT, versión alemana (`gt_technical_specs_DE_3.pdf`, mayo de 2017, distribuida vía [presseportal.de](https://www.presseportal.de/en/download/document/59159df6450000cb184568ad-gt-technical-specs-de-3.pdf)). Las versiones en inglés de media.ford.com devolvían error 503. |
| **F2** | Fabricante | Ford Media Center, nota del 25 de enero de 2017 sobre potencia y velocidad máxima ([media.ford.com](https://media.ford.com/content/fordmedia/feu/en/news/2017/01/25/ford-gt-delivers-highest-top-speed-fastest-lap-times.html)). Ahora redirige; se cita a través de la prensa que la reproduce. |
| **P1** | Prensa | [Top Gear](https://www.topgear.com/car-news/supercars/official-ford-gt-produces-647hp-and-will-do-216mph), [Autocar](https://www.autocar.co.uk/node/80429), [New Atlas](https://newatlas.com/ford-2017-gt-specs/47562): cifras oficiales de enero de 2017 |
| **P2** | Prensa | [Top Gear](https://www.topgear.com/car-news/supercars/very-first-production-ford-gt-has-been-built), [RACER](https://racer.com/2016/12/16/the-ultimate-gift-ford-gt-deliveries-begin/): primera unidad de serie |
| **P3** | Prensa | [Autoblog](https://www.autoblog.com/news/2016-ford-gt-official), [CS Monitor](https://csmonitor.com/Business/In-Gear/2015/0112/New-Ford-GT-supercar-revealed-at-2015-Detroit-Auto-Show): presentación en Detroit 2015 |
| **P4** | Prensa / técnica | [Multimatic](https://multimatic.com/manufacturing/suspension/adaptive-suspension), [Motor Authority](https://www.motorauthority.com/news/1114564_how-the-ford-gts-trick-suspension-has-two-unique-spring-rates), [Parkers](https://www.parkers.co.uk/ford/gt/review): suspensión |
| **R1** | Archivo de competición | [FIA WEC](https://www.fiawec.com/en/news/ford-triumph-on-return-to-le-mans/4181), [24h-lemans.com](https://24h-lemans.com/en/news/words-from-the-lm-gte-pro-winners-41683): resultado de Le Mans 2016 |
| **T1** | Terceros | auto-data.net, autoevolution, vehiclesizes.com: bases de datos de fichas |

**Homologación:** no hay un registro público de homologación útil para este coche (la EPA solo publica consumo). Como referencia oficial se usa la ficha técnica de Ford (F1), que es la que se entregó a la prensa.

## Leyenda

✓ coincide · ≈ coincide con matiz (redondeo, conversión o redacción) · ≠ difiere · ? sin confirmar

## Introducción

| Afirmación | F | P | Veredicto | Nota |
|---|---|---|---|---|
| Desarrollado junto a un coche de Le Mans | — | ✓ P1, R1 | ✓ | Ford lo presentó como un programa paralelo de calle y de carreras. |
| Monocasco de fibra de carbono | ✓ F1 | ✓ P3 | ✓ | |
| V6 biturbo | ✓ F1 | ✓ P3 | ✓ | |
| Ford lo calificó como su coche de serie más rápido | ✓ F2 | ✓ P1 | ✓ | La frase de Ford es *fastest Ford production vehicle*. El texto actual es correcto. |

## Especificaciones · Motor y transmisión

| Dato | Valor actual | Fabricante (F1/F2) | Prensa | Terceros | Veredicto |
|---|---|---|---|---|---|
| Motor | 3.5-litre twin-turbocharged EcoBoost V6 | 3,5 l V6 EcoBoost biturbo | ✓ P1, P3 | ✓ | ✓ |
| Potencia | 647 hp (SAE) at 6,250 rpm | 647 PS (SAE) bei 6.250 U/min | ✓ P1 | ✓ | ✓ |
| Par | 550 lb-ft (746 N·m) at 5,900 rpm | 550 lb-ft (SAE), según F2 | ✓ P1 | ✓ | ≈ 746 N·m es conversión propia (550 × 1,356 = 745,7). Correcto. |
| Transmisión | 7-speed dual-clutch | Getrag 7DCL750, transeje de doble embrague y 7 marchas | ✓ | ✓ | ✓ Opcional: añadir «Getrag». |

## Especificaciones · Chasis

| Dato | Valor actual | Fabricante (F1) | Prensa / técnica | Terceros | Veredicto |
|---|---|---|---|---|---|
| Disposición | Mid-engine, rear-wheel drive | Mittelmotor, Heckantrieb | ✓ | ✓ | ✓ |
| Peso en seco | 1,385 kg | 1.385 kg (leer) | ✓ P1 (3,054 lb dry) | Algunos lo dan como peso en orden de marcha | ✓ Con fluidos, la prensa da unos 1.500–1.520 kg (Edmunds, RK Motors). Mantener «Dry weight». |
| Velocidad máxima | 347 km/h (216 mph) | 347 km/h | ✓ P1 (216 mph) | Carscoops: 217 mph | ✓ La cifra de 217 mph es anterior a la nota oficial. |
| Construcción | Carbon-fibre monocoque with aluminium front and rear subframes, carbon-fibre body panels | Monocasco de carbono **con jaula de acero integrada** y subchasis de aluminio | ✓ P3 (carbono + subchasis de aluminio + paneles de carbono) | — | ≈ Correcto, aunque le falta la jaula antivuelco de acero. |
| Suspensión | Pushrod with hydraulically adjustable ride height | Pushrod, amortiguadores DSSV, altura seleccionable en dos posiciones | ✓ P4: barra de torsión con muelle helicoidal; el modo Track baja 50 mm (de 120 a 70) | — | ✓ Opcional: añadir «torsion bar» y «DSSV dampers». |

## Especificaciones · Dimensiones

| Dato | Valor actual | Fabricante (F1) | Terceros (T1) | Veredicto |
|---|---|---|---|---|
| Longitud | 4,763 mm | **4.779 mm** | 4.763 mm | ≠ La cifra actual viene de bases de datos de terceros. **Propuesta: 4,779 mm.** |
| Anchura | 2,004 mm | **2.003 mm** (carrocería); 2.114 sin espejos; 2.238 con espejos | 2.004 mm | ≠ 1 mm de diferencia. **Propuesta: 2,003 mm.** |
| Altura | 1,110 mm | **1.109 mm** (modo normal); 1.063 mm (modo deportivo) | 1.110 mm | ≠ 1 mm de diferencia. **Propuesta: 1,109 mm.** |
| Batalla | 2,710 mm | 2.710 mm | 2.710 mm | ✓ |

## Historia

| Hito | Año | Fuentes | Veredicto | Nota |
|---|---|---|---|---|
| Presentación sorpresa en Detroit (NAIAS), con V6 EcoBoost en vez de V8 | 2015 | P3 (12 de enero de 2015) | ✓ | |
| Victoria de clase GTE-Pro en Le Mans con el n.º 68 de Ford Chip Ganassi Racing, 50 años después de 1966 | 2016 | R1, P1 (19 de junio de 2016; Hand, Müller y Bourdais) | ✓ | |
| La producción en serie empieza en diciembre de 2016 y las primeras unidades son modelo 2017 | 2016 | P2 (primera unidad el 16 de diciembre de 2016, en Multimatic, Markham, Ontario) | ✓ | Opcional: añadir dónde se fabricó. |

## Fuentes del dosier

| Fuente actual | Valoración |
|---|---|
| Wikipedia, «Ford GT» | ≈ Útil como contexto, pero su ficha mezcla datos de la primera generación (4.640 mm, 1.581 kg). **Propuesta: sustituirla por la ficha técnica de Ford (F1).** |
| Ford Authority (647 hp, 216 mph) | ✓ Reproduce la nota oficial. |
| Guide Auto, ficha comparativa | ≠ Es probablemente el origen de 4.763 / 2.004 / 1.110 mm. **Propuesta: sustituirla o retirarla.** |

## Resumen

- **20 datos revisados:** 15 ✓, 2 ≈, 3 ≠, 0 sin confirmar. Además, 3 fuentes del dosier valoradas.
- **Cambios propuestos**, pendientes de tu visto bueno:
  1. Longitud: 4,763 → **4,779 mm**.
  2. Anchura: 2,004 → **2,003 mm**.
  3. Altura: 1,110 → **1,109 mm**.
  4. Construcción: añadir «integrated steel roll cage».
  5. Fuentes: añadir la ficha técnica de Ford y quitar Guide Auto. Wikipedia se puede mantener o sustituir.
- **Opcional:** mencionar Getrag en la transmisión, torsion bar / DSSV en la suspensión y Multimatic en la historia.

## Aplicado a la ficha (8 de diciembre de 2026)

Se aplicaron los cinco cambios propuestos y los opcionales (Getrag, barra de torsión y DSSV, Multimatic en Markham). Además, Ford Authority se cita en potencia y velocidad máxima. Guide Auto y Wikipedia siguen en la lista con una nota que explica por qué ya no respaldan ninguna cifra. La ficha web muestra el estado de cada dato (Verified, Corrected o Unverified), sus fuentes numeradas y, en los datos corregidos, el valor anterior y su origen.
