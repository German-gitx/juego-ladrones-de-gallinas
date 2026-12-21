# SPEC 02 — Rediseño de Castillo Encantado

> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-20
> **Objetivo:** Rediseñar el Castillo Encantado como un patio cuadrado de cuatro cuadrantes con torreones-corral, un foso encantado cruzable por cuatro puentes levadizos que se alzan por turnos, y niebla fantasmal periódica.

## Por qué existe este spec

El Castillo Encantado (escenario 06) usa hoy la distribución genérica de La Granja: dos bandas con un foso en lugar de río.
Su tema (patio de piedra medieval con antorchas, foso misterioso y pasadizos) no se refleja en la geometría ni en el juego.
Este spec le da arquitectura propia siguiendo el patrón de El Volcán y la plantilla del SPEC 01.
La identidad jugable es **táctica**: el foso es el peligro permanente y los puentes levadizos obligan a elegir ruta y momento.

## Alcance

**Entra:**

- Mapa propio `buildCastleMap` con patio cuadrado, cuatro cuadrantes, torreones-corral y salón del trono central rodeado por el foso.
- Foso encantado como peligro permanente y cuatro puentes levadizos como peligro temporal anunciado.
- Evento «niebla fantasmal» periódico.
- Suelo de piedra pulida en los pasadizos y escaleras a las torres.
- Escena 3D propia, audio propio, minimapa y avisos de HUD propios, comportamiento de bots y gallinas adaptado.
- Variantes de calidad para móvil, pruebas y documentación.

**Fuera de alcance (para futuros specs):**

- Fantasmas que empujan al jugador, catapultas y palancas de puente (elementos interactivos). Se descartaron y cada uno exige su propio spec.
- Mazmorras, subsuelos y segundo nivel de murallas.
- Interruptor de sala para desactivar peligros (aplazado desde el SPEC 01).
- Sistema genérico de peligros (`HazardConfig`).

## Ficha del escenario

### 1. Identidad y tono

- Nombre: `Castillo Encantado`. Dificultad: `Táctico` (se mantiene).
- Paleta oscurecida para ambiente fantasmal: `groundHex` `0x6f7787`, `skyHex` `0x2f3560`, `riverHex` `0x24305a` (el foso).
- `description`: «Patio de piedra con cuatro torreones, un foso encantado y puentes levadizos.»
- `specialMechanic`: «El foso hace soltar las gallinas; los puentes levadizos se alzan por turnos, anunciados.»
- Los multiplicadores (`gravityMult`, `jumpBoostMult`, `riverSpeedMult`, `windForceX`) no cambian.

Criterios:

- [ ] La entrada `castillo-encantado` de `SCENARIOS` tiene los tres colores y los dos textos indicados.
- [ ] El selector de escenarios muestra los textos nuevos.

### 2. Distribución espacial

- Topología: **«Cuatro torres + patio»**, de planta cuadrada. Se diferencia de las demás en que se organiza en cuatro cuadrantes cerrados por muros con puertas, con los corrales en el perímetro y un único objetivo central tras el foso.
- Límites cuadrados con `halfSize` (sin `boundsRadius` ni `boundsHalfX/Z`).
- Zonas: perímetro con torreones, cuatro cuadrantes de patio, foso cuadrado central y salón del trono en el centro.
- Muros interiores a lo largo de los ejes, desde el foso hasta el perímetro, cada uno con una puerta de al menos 6 unidades de ancho.
- Escalado de 2 a 12 participantes, por tramos de `halfSize`:

  | Participantes | `halfSize` |
  | ------------- | ---------- |
  | ≤ 4           | 36         |
  | 5–6           | 42         |
  | 7–8           | 48         |
  | 9–10          | 54         |
  | 11–12         | 60         |

  Estos valores son el punto de partida y se pueden ajustar al probar el recorrido con 12 participantes. El foso y el salón del trono mantienen un tamaño fijo; crece el patio.

Criterios:

- [ ] `createScaledFarmMap(n, mode, 'castillo-encantado')` devuelve `castillo-encantado-<n>p` para n = 2, 7 y 12.
- [ ] El `halfSize` no baja al subir de tramo.
- [ ] Todos los corrales, spawns y gallinas quedan dentro de `halfSize` con 2, 7 y 12 participantes.
- [ ] La fila 06 de la columna `Distribución` de `SCENARIO_CATALOG.md` dice «Cuatro torres + patio: cuadrantes con muros y foso central con puentes levadizos».

### 3. Corrales y reparto

- Valor nuevo `'castle-tower'` en `CorralStyle`: torreón de piedra con almenas y bandera del color del dueño.
- Un corral por participante en `free-for-all` (`resolveCorralCount`). Las primeras cuatro torres van en las esquinas; las siguientes, en los lados del perímetro, hasta un máximo de 12 (4 de esquina y 8 intermedias).
- `team-war` usa 2–4 torres según `teamCount`; `defend-farm` usa 1.
- Entrada con puerta hacia el patio, a más de 6 unidades del foso. El spawn queda en el patio, fuera del foso y de los muros.

Criterios:

- [ ] `corralStyle` del mapa es `'castle-tower'`.
- [ ] El número de corrales coincide con `resolveCorralCount` en `free-for-all`, `team-war` y `defend-farm`.
- [ ] Ningún corral ni spawn se superpone con otro corral, un muro, el foso o un puente.

### 4. Terreno y superficies

- Foso: anillo cuadrado de agua oscura alrededor del salón del trono, hundido respecto al patio. Se calcula con `sampleCastleY(map, x, z)`.
- Cuatro puentes levadizos sobre los ejes (+X, −X, +Z, −Z) que cruzan el foso.
- Escaleras: `RampConfig` hasta la base de cada torre (altura 0,8).
- Suelo de piedra pulida en los pasadizos interiores: `kind` nuevo `'polishedStone'` en `SurfaceZoneConfig`, con `frictionMult` `0.85` y `speedMult` `1.0`.
- El escenario no tiene río ni puente de granja: `hasRiver: false`, `hasBridge: false`. El granero y el molino quedan fuera de la arena.

Criterios:

- [ ] `sampleBaseTerrainY` devuelve la altura del patio en el centro de un cuadrante y la altura del foso en un punto del foso fuera de un puente.
- [ ] Un jugador no atraviesa los muros ni sale de los límites (prueba de colisión en el borde).
- [ ] Toda escalera se sube sin saltar más de `stepHeight` extra.
- [ ] Ninguna zona de `polishedStone` cubre el spawn de un corral.

### 5. Peligros

| Peligro | Tipo | Ciclo (s) | Aviso previo (s) | Duración activa (s) | Efecto | Zona segura |
| ------- | ---- | --------- | ---------------- | ------------------- | ------ | ----------- |
| Foso encantado | Permanente | — | — | — | Suelta las gallinas y devuelve al jugador a la orilla | Patio, salón del trono, puentes abajo |
| Puentes levadizos | Temporal | 14 | 2 | 4 | El puente alzado pasa a ser foso | Los otros puentes y el patio |

- Cada puente `i` (0–3) tiene un desfase de `i × 3,5` s, así que se alzan por turnos y **nunca están alzados los cuatro a la vez**: como máximo hay dos alzados.
- Funciones puras de `(mapa, x, z, tiempo)`: `isMoatAt`, `isOnDrawbridge`, `drawbridgePhase(index, elapsedSec)` (`idle` → `warn` → `active`) y `moatEscapePoint`.
- Un puente en `warn` aún se puede cruzar; en `active` es foso.
- Daño: el jugador suelta las gallinas en la orilla segura, queda aturdido 0,8 s y tiene un tiempo de gracia de 1,4 s antes de recibir daño de nuevo (los mismos valores que El Volcán).

Criterios:

- [ ] `drawbridgePhase` devuelve `idle`, `warn` y `active` en los instantes calculados para el puente 0 (ciclo 14 s, aviso 2 s, alzado 4 s).
- [ ] En ningún instante de 0 a 120 s están alzados los cuatro puentes a la vez.
- [ ] Un puente en `active` hace que `isMoatAt` sea verdadero sobre su superficie.
- [ ] Un jugador en el foso suelta sus gallinas en la orilla y no recibe daño durante 1,4 s.
- [ ] Un jugador sobre un puente que pasa a `active` cae al foso y recibe el daño del foso.

### 6. Eventos del escenario

- Evento propio **niebla fantasmal**, dentro del módulo `castle.ts` (no se añade a `RandomEventId`).
- Ciclo de 60 s: aviso de 3 s con campanadas en `t ∈ [27, 30)`, activa 15 s en `t ∈ [30, 45)`. El primer disparo es a los 30 s.
- Efecto: la niebla se espesa y baja la visibilidad lejana. **No** bloquea el movimiento ni cambia el daño.
- `fogPhase(elapsedSec)` es una función pura del tiempo. Puede coincidir con un evento aleatorio global sin conflicto.

Criterios:

- [ ] `fogPhase` devuelve `warn` en 28 s, `active` en 35 s e `idle` en 50 s.
- [ ] El HUD muestra el aviso durante la fase `warn`.
- [ ] Al terminar la fase `active`, la niebla vuelve al valor base.

### 7. Elementos interactivos

No aplica: se descartaron las palancas y las catapultas porque su estado depende de los jugadores y obligaría a sincronizar un campo nuevo del snapshot online. Los puentes levadizos son función pura del tiempo y no necesitan sincronización.

### 8. Gallinas y objetos

- Cantidad por defecto: `min(36, max(6, ceil(n/2) · 6))`.
- Gallina dorada en el salón del trono, en el centro: para alcanzarla hay que cruzar un puente.
- Las gallinas ambientales aparecen en los cuadrantes del patio, nunca en el foso. Ante el foso se escabullen por la orilla; si caen, vuelven a la orilla (misma lógica que en El Volcán).
- Los objetos recogibles que caerían en el foso se reubican en la orilla.

Criterios:

- [ ] Hay exactamente `min(36, max(6, ceil(n/2)·6))` gallinas con 2, 7 y 12 participantes.
- [ ] La gallina dorada aparece en el centro del mapa.
- [ ] Ninguna gallina ni objeto aparece dentro del foso.
- [ ] Una gallina colocada en el foso vuelve a la orilla.

### 9. IA de bots

- Función `castleWaypoint(map, from, goal, elapsedSec)` que lleva al bot al puente abierto más cercano para cruzar el foso y por las puertas de los muros interiores.
- Si el puente elegido está en `warn` o `active`, el bot busca otro puente.
- Filtro final «no pisar el foso» con la misma estructura que el del volcán (pasos de 1,1 y 2,2, giros de escape).

Criterios:

- [ ] Una partida de 12 bots termina, puntúan al menos algunos bots y la media de caídas al foso es menor de 1 por bot.
- [ ] Ningún bot permanece atascado más de 8 s.
- [ ] Un bot en un cuadrante llega a la gallina dorada con los puentes alzándose por turnos.

### 10. Escena 3D y efectos

- `buildCastleScene(map)` en `CastleBuilder.ts`, registrado en `SceneRegistry.ts`.
- Efectos: antorchas con llama animada, agua del foso con shader de brillo fantasmal y niebla violeta (distinta de la azulada del resto y de la rojiza del volcán).
- Puentes levadizos: se ven bajados en `idle`, con luz roja en `warn` y alzados en `active`.
- Torreones con almenas y bandera de color, muros y puertas visibles, y salón del trono en el centro.
- Niebla y luces se ajustan en `GameApp.ts` para `castillo-encantado`.

Criterios:

- [ ] `buildScenarioScene` devuelve la escena del castillo para este escenario.
- [ ] Cada puente se ve distinto en `idle`, `warn` y `active`.
- [ ] Al cambiar de escenario no quedan texturas, geometrías ni materiales sin liberar.
- [ ] Los colisionadores de depuración coinciden con muros y torres visibles.

### 11. Audio

- Sonido de cadenas de metal como aviso del puente levadizo, campanada grave para el aviso de la niebla y goteo ocasional en el foso. Procedurales con Web Audio en `SoundManager.ts`.
- Se mantiene la música medieval actual de `ScenarioTracks.ts`.

Criterios:

- [ ] En el castillo suenan las cadenas antes de que se alce un puente y la campanada antes de la niebla.
- [ ] En los demás escenarios no suena ninguno de los sonidos nuevos.
- [ ] `AUDIO_CATALOG.md` lista los tres sonidos nuevos.

### 12. Interfaz

- Minimapa: patio, muros, foso y los cuatro puentes. El puente en fase `warn` parpadea.
- HUD: aviso breve cuando un puente entra en `warn` y cuando empieza el aviso de la niebla.
- Textos del selector según la dimensión 1.

Criterios:

- [ ] El minimapa dibuja foso y puentes y no el fondo de La Granja.
- [ ] El puente en `warn` parpadea en el minimapa.
- [ ] El HUD muestra el aviso durante `warn` y el texto del selector coincide con la dimensión 1.
- [ ] Ningún aviso tapa los botones táctiles en una pantalla de 360 px de ancho.

### 13. Rendimiento y móvil

- Objetivo: **30 FPS con 12 participantes en el nivel `low`**.
- En `low`: el shader del foso se sustituye por un material simple, las llamas quedan fijas y las partículas se reducen a la mitad.
- Torres y almenas, que se repiten, se instancian.

Criterios:

- [ ] Con 12 participantes en `low` el FPS medido llega a 30 o se anota el valor real en `docs/testing/PERFORMANCE.md`.
- [ ] En `low` el foso no usa shader y las llamas no se animan.
- [ ] El presupuesto numérico de mallas, partículas y luces queda escrito en `PERFORMANCE.md`.

### 14. Pruebas y documentación

- `packages/simulation/src/castle.test.ts`, con el modelo de `volcano.test.ts`.
- Umbrales de la partida de 12 bots: termina, puntúan al menos algunos bots, menos de 1 caída al foso por bot de media y ningún bot atascado más de 8 s.
- Capturas con 4 y 12 participantes.
- La prueba online entre dispositivos y la medición en móvil real se anotan como pendientes hasta hacerlas.

Criterios:

- [ ] `npm test` pasa con `castle.test.ts` incluido.
- [ ] `castle.test.ts` cubre: generación con 2, 7 y 12 participantes y con equipos; foso; puentes levadizos; niebla; y la partida con 12 bots.
- [ ] Hay capturas con 4 y con 12 participantes.
- [ ] `SCENARIO_CATALOG.md`, `CHANGELOG.md` y `DEVELOPMENT_STATUS.md` describen el escenario nuevo.

## Modelo de datos

```ts
// packages/game-config/src/farmMap.ts
export type CorralStyle = 'farm-coop' | 'igloo' | 'ship-cabin' | 'railcar' | 'lava-hut' | 'castle-tower';

export interface CastleConfig {
  readonly moatInnerHalf: number; // semilado del salón del trono
  readonly moatOuterHalf: number; // semilado exterior del foso
  readonly moatY: number; // altura del agua, por debajo del patio
  readonly bridgeAxes: readonly ('x+' | 'x-' | 'z+' | 'z-')[];
  readonly bridgeHalfWidth: number;
  readonly towerBaseHeight: number; // 0,8
}

// FarmMapConfig gana: readonly castle?: CastleConfig;
// SurfaceZoneConfig.kind gana: 'polishedStone'
```

```ts
// packages/simulation/src/castle.ts (constantes)
export const DRAWBRIDGE_PERIOD_SEC = 14;
export const DRAWBRIDGE_WARN_SEC = 2;
export const DRAWBRIDGE_UP_SEC = 4;
export const DRAWBRIDGE_OFFSET_SEC = 3.5;

export const FOG_PERIOD_SEC = 60;
export const FOG_WARN_SEC = 3;
export const FOG_ACTIVE_SEC = 15;
```

Convenciones:

- Origen en el centro del patio; X y Z en el plano; Y hacia arriba.
- Tiempos en segundos de `elapsedTime`, con las fases `idle` → `warn` → `active` del tipo `HazardPhase` ya existente.
- Funciones nuevas en `castle.ts`: `isMoatAt`, `isOnDrawbridge`, `sampleCastleY`, `drawbridgePhase`, `fogPhase`, `moatEscapePoint` y `castleWaypoint`.

## Plan de implementación

1. En `modes.ts`: colores y textos del castillo (dimensión 1) y valor `'castle-tower'` en `CorralStyle`.
2. En `farmMap.ts`: `CastleConfig`, `buildCastleMap` con corrales y gallinas, y la rama en `createScaledFarmMap`. Probar que el mapa se genera con 2, 7 y 12 participantes.
3. Terreno, muros y límites: `sampleCastleY` en `terrain.ts`, `polishedStone` y escaleras. Probar con colisiones de bordes y muros.
4. Módulo `castle.ts` con las funciones puras del foso, los puentes y la niebla, y las primeras pruebas en `castle.test.ts`.
5. Integración en `SimulationWorld.ts`: daño del foso, gallinas y objetos, y reinicio del tiempo de gracia en `initEntities`. Exportar `castle.ts` en `index.ts`.
6. Gallinas ambientales (`ambientChickens.ts`) y bots (`botAI.ts`, con `castleWaypoint` y filtro). Probar la partida de 12 bots.
7. Escena 3D: `CastleBuilder.ts`, rama en `SceneRegistry.ts` y niebla y luces en `GameApp.ts`.
8. Audio: cadenas, campanada y goteo en `SoundManager.ts` y entrada en `AUDIO_CATALOG.md`.
9. Minimapa y avisos de HUD en `UIManager.ts`.
10. Variantes de calidad (`low`) e instanciado de torres y almenas. Medir y anotar en `PERFORMANCE.md`.
11. Capturas, y actualización de `SCENARIO_CATALOG.md` (incluida la columna `Distribución`), `CHANGELOG.md` y `DEVELOPMENT_STATUS.md`.

## Criterios de aceptación

- [ ] `npm test` pasa con `castle.test.ts` incluido.
- [ ] `createScaledFarmMap(n, 'free-for-all', 'castillo-encantado')` genera `castillo-encantado-<n>p` con 2, 7 y 12 participantes y con `team-war` y `defend-farm`.
- [ ] El `halfSize` por tramo es 36, 42, 48, 54 y 60 (o los valores ajustados que consten en el código).
- [ ] La topología no coincide con ninguna otra fila de la columna `Distribución`.
- [ ] En ningún instante de 0 a 120 s están alzados los cuatro puentes a la vez.
- [ ] Todo puente pasa por `warn` durante 2 s antes de pasar a `active`.
- [ ] Un jugador en el foso suelta sus gallinas en la orilla y no recibe daño durante 1,4 s.
- [ ] `fogPhase` devuelve `warn` en 28 s, `active` en 35 s e `idle` en 50 s.
- [ ] Ninguna gallina ni objeto aparece dentro del foso y la gallina dorada está en el centro.
- [ ] Una partida de 12 bots termina con menos de 1 caída al foso por bot de media y ningún bot atascado más de 8 s.
- [ ] El minimapa dibuja foso y puentes, y el puente en `warn` parpadea.
- [ ] Con 12 participantes en `low` el FPS llega a 30, o el valor medido consta en `PERFORMANCE.md`.
- [ ] La columna `Distribución` de `SCENARIO_CATALOG.md` describe la topología nueva del castillo.
- [ ] Al cambiar de escenario no quedan recursos 3D sin liberar.

## Decisiones

- **Sí:** distribución «Cuatro torres + patio». Descartadas: *Laberinto de salas* (rutas ramificadas que complican a los bots) y *Castillo en dos niveles* (juego vertical que exige más terreno e IA).
- **Sí:** límites cuadrados con `halfSize`. No: rectangular ni circular. La planta cuadrada encaja con un castillo y no toca la física.
- **Sí:** escalar con más patio y más torres. Descartados: solo más patio (corrales muy lejanos con 12) y más niveles.
- **Sí:** corral `castle-tower`. Descartados: establo y mazmorra, por menos presencia visual y por la rampa de bajada, que complica a los bots.
- **Sí:** foso con puentes levadizos, escaleras a las torres y suelo de piedra pulida. No: terreno llano, porque pierde la identidad de castillo.
- **Sí:** foso como peligro permanente y puentes levadizos como peligro temporal. Descartados: antorchas de fuego y trampas de pinchos, más cercanas a las zonas calientes del volcán.
- **Sí:** niebla fantasmal como evento. Descartados: ronda de fantasmas (exige colisiones y bots que los eviten) y no tener evento.
- **Sí:** gallina dorada en el salón del trono. No: en una torre, que complica la ruta de los bots.
- **Sí:** sin elementos interactivos. Evita sincronizar estado nuevo en el modo online.
- **Sí:** `castleWaypoint` y evitar puentes en `warn`. No: solo filtro, porque los bots se atascarían ante los puentes alzados.
- **Sí:** efectos de antorchas, foso brillante y niebla. No: fantasmas decorativos, por el coste en móvil.
- **Sí:** cadenas y campanadas con música actual. Sin música nueva.
- **Sí:** paleta oscurecida (`0x6f7787`, `0x2f3560`, `0x24305a`). No: la actual ni una más oscura, que arriesga confundir el foso con el suelo en móviles de poco brillo.
- **Sí:** 30 FPS con 12 en `low`. No: 45 FPS, por exigir recortar más efectos.
- **Sí:** umbrales de bots del volcán. No: más estrictos, difíciles de cumplir con puentes que se alzan.
- **Sí:** reglas del volcán para las gallinas y el daño.
- **Sí:** valores de escalado y de ciclos como punto de partida. Se ajustan al probar el recorrido con 12 participantes.

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |
| El foso central con puentes recuerda a la lava con puentes del volcán | La topología se distingue por la planta cuadrada, los cuadrantes cerrados por muros, los torreones en el perímetro y los puentes que se alzan; la geometría y los criterios del plan lo verifican |
| Los muros interiores atascan a los bots | Puertas de al menos 6 unidades y `castleWaypoint` que las usa; criterio de atasco máximo de 8 s |
| Un jugador cae por un puente que se alza bajo sus pies | El aviso de 2 s con luz y cadenas, y un criterio que comprueba el comportamiento |
| El foso oscuro se confunde con el suelo en móviles de poco brillo | Brillo del shader en `high` y borde luminoso en el foso en `low` |
| 12 torreones y almenas cuestan demasiado en móvil | Instanciado de torres y almenas y variantes en `low` |
| Con 12 participantes los puentes son un cuello de botella | Los puentes se alzan por turnos y como máximo dos a la vez; ajustar el ciclo tras probar con 12 bots |

## Lo que **no** entra en este spec

- Fantasmas que empujan, catapultas y palancas de puente.
- Mazmorras, subsuelos y segundo nivel de murallas.
- Interruptor de sala para desactivar peligros.
- Sistema genérico de peligros (`HazardConfig`).

Cada uno de ellos, si llega, irá en su propio spec.
