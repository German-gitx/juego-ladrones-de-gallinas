# Plantilla de rediseño de escenarios

Referencia que consulta `/spec-escenario` al generar el spec de un escenario.
**No es texto para copiar tal cual**: define qué hay que decidir en cada dimensión.
Cada dimensión trae preguntas guía, los archivos que toca el patrón de El Volcán y criterios de aceptación tipo que el spec generado debe concretar con valores reales del escenario.

Esta plantilla no contiene ninguna ficha rellenada a propósito: cada escenario debe tener una distribución propia.

---

## Dimensión 1 — Identidad y tono

**Qué decide:** nombre, tema, dificultad, paleta y los textos que ve el jugador en el selector.

**Preguntas guía:**

1. ¿Qué fantasía transmite el escenario en una frase y qué lo distingue visualmente de los demás?
2. ¿Qué dificultad tiene (`Relajado`, `Normal`, `Intenso`, …) y por qué?
3. ¿Qué colores definen `groundHex`, `skyHex` y `riverHex`? ¿Qué pasa con `riverHex` si el escenario no tiene río?
4. ¿Cuál es la mecánica especial en una frase (`specialMechanic`) y la descripción corta (`description`)?
5. ¿Cambian `gravityMult`, `jumpBoostMult` o `riverSpeedMult` respecto al valor actual? ¿Por qué?

**Archivos del patrón:**

- `packages/game-config/src/modes.ts` (entrada del escenario en `SCENARIOS`)

**Criterios de aceptación tipo:**

- [ ] La entrada de `SCENARIOS` tiene `description` y `specialMechanic` nuevos que describen lo que el escenario hace de verdad.
- [ ] `skyHex` y `groundHex` valen los colores acordados.
- [ ] El selector de escenarios muestra el texto nuevo.

---

## Dimensión 2 — Distribución espacial

**Qué decide:** la topología de la arena, sus zonas, sus límites y cómo crece de 2 a 12 participantes.

**Preguntas guía:**

1. ¿Qué topología usa? Debe ser **distinta de todas las de la columna `Distribución` de `SCENARIO_CATALOG.md`**, y la propuesta debe explicar en qué se diferencia.
2. ¿Qué zonas tiene (centro, bordes, pasillos, niveles) y qué función jugable cumple cada una?
3. ¿Qué forma tienen los límites: cuadrado (`halfSize`), rectangular (`boundsHalfX` / `boundsHalfZ`) o circular (`boundsRadius`)? ¿Hace falta otro tipo nuevo?
4. ¿Cómo escala con 2–12 participantes? Lista la tabla de tamaños por tramo (≤4, 5–6, 7–8, 9–10, 11–12) y di si algún tramo se reutiliza.
5. ¿Qué rutas obligan a cruzar el mapa y cuánto tarda un jugador en recorrerlo con 12 participantes?

**Archivos del patrón:**

- `packages/game-config/src/farmMap.ts`: función `build<Escenario>Map(count, mode, teamCount, seed)` y su rama en `createScaledFarmMap()`.
- `packages/game-config/src/farmMap.ts`: campos nuevos en `FarmMapConfig` si hace falta (por ejemplo `<escenario>?: <Escenario>Config`).
- `SCENARIO_CATALOG.md`: actualizar la columna `Distribución`.

**Criterios de aceptación tipo:**

- [ ] `createScaledFarmMap(n, mode, '<id>')` devuelve un mapa con `id` `<id>-<n>p` para `n` = 2, 7 y 12.
- [ ] La topología no coincide con ninguna otra fila de la columna `Distribución`.
- [ ] El tamaño de la arena crece o se mantiene al subir de tramo, nunca baja.
- [ ] Todos los corrales, spawns y gallinas quedan dentro de los límites con 2, 7 y 12 participantes.
- [ ] La columna `Distribución` del catálogo describe la topología nueva.

---

## Dimensión 3 — Corrales y reparto

**Qué decide:** el aspecto y la colocación de los corrales en cada modo de juego.

**Preguntas guía:**

1. ¿Qué es un corral en este tema (iglú, camarote, vagón, refugio…) y qué valor nuevo de `CorralStyle` necesita?
2. ¿Dónde se coloca cada corral y por qué esa disposición refuerza la topología?
3. ¿Cómo se reparten en `free-for-all`, `team-war` (2–4 corrales por `teamCount`) y `defend-farm` (1 corral), según `resolveCorralCount`?
4. ¿Dónde está la entrada (`gateSide`), el spawn del jugador y la zona de entrega? ¿Quedan libres de peligros?
5. ¿Qué tamaño tienen (`halfX`, `halfZ`) y qué muros o colisionadores se generan con `buildCorralWallColliders`?

**Archivos del patrón:**

- `packages/game-config/src/farmMap.ts` (`CorralStyle`, construcción de `CorralConfig`, `buildCorralWallColliders`)
- `packages/game-config/src/farmMap.ts` (paleta `PALETTE_12`)

**Criterios de aceptación tipo:**

- [ ] `CorralStyle` incluye el valor nuevo y el mapa lo usa en `corralStyle`.
- [ ] El número de corrales coincide con `resolveCorralCount` en `free-for-all`, `team-war` y `defend-farm`.
- [ ] Ningún corral ni spawn se superpone con otro corral, un colisionador o una zona de peligro.
- [ ] El spawn de cada corral está en terreno transitable.

---

## Dimensión 4 — Terreno y superficies

**Qué decide:** la altura del suelo, los tipos de superficie, las rampas y los colisionadores.

**Preguntas guía:**

1. ¿Cómo varía la altura (isla elevada, hundimientos, cubierta a distintos niveles)? ¿Hace falta una función `sample<Escenario>Y`?
2. ¿Qué `SurfaceZoneConfig` aparecen (`ice`, `deepSnow`, `wetDeck`, `lava`, `boost`) y con qué `speedMult` y `frictionMult`? ¿Hace falta un `kind` nuevo?
3. ¿Qué rampas (`RampConfig`) conectan niveles y hacia qué eje suben?
4. ¿Qué colisionadores hay (`BoxCollider`, `CylinderCollider`), cuáles se pueden pisar (`walkableTop`) y dónde se colocan sin tapar corrales ni salidas?
5. ¿El escenario tiene río o puente (`hasRiver`, `hasBridge`)? Si no, ¿se pone `speedMultiplier: 1.0` y se aleja el granero y el molino de la arena?

**Archivos del patrón:**

- `packages/simulation/src/terrain.ts` (`sampleBaseTerrainY`, `sampleSurface`)
- `packages/simulation/src/physics.ts` (`resolveBodyCollisions`, límites de la arena)
- `packages/game-config/src/farmMap.ts` (`surfaceZones`, `ramps`, `boxColliders`, `cylinderColliders`)

**Criterios de aceptación tipo:**

- [ ] `sampleBaseTerrainY` devuelve la altura acordada en al menos tres puntos concretos del mapa.
- [ ] Un jugador no puede salir de los límites de la arena (prueba de colisión en el borde).
- [ ] Toda rampa y plataforma caminable se puede subir sin saltar más de `stepHeight` extra.
- [ ] Ninguna zona de superficie cubre el spawn de un corral.

---

## Dimensión 5 — Peligros

**Qué decide:** qué puede dañar o desplazar al jugador y con qué reglas.

**Preguntas guía:**

1. ¿Qué peligros tiene el escenario? Para cada uno, completa esta tabla:

   | Peligro | Ciclo (s) | Aviso previo (s) | Duración activa (s) | Efecto | Zona segura |
   | ------- | --------- | ---------------- | ------------------- | ------ | ----------- |

2. ¿Cuáles son permanentes (como un foso) y cuáles temporales con fases `idle` → `warn` → `active`?
3. ¿Cómo se decide la posición de los peligros móviles? Debe ser una función de la semilla del mapa y del tiempo, nunca de `Math.random`.
4. ¿Qué pasa con las gallinas que lleva el jugador al recibir daño? ¿Dónde caen?
5. ¿Cuánto dura el aturdimiento y el tiempo de gracia antes de volver a recibir daño?
6. ¿Algún peligro beneficia al jugador (impulso, atajo)? ¿En qué condiciones?

**Archivos del patrón:**

- `packages/simulation/src/<escenario>.ts` (funciones puras de `(mapa, x, z, tiempo)`: `is<Peligro>At`, `<peligro>Phase`, punto de escape)
- `packages/simulation/src/SimulationWorld.ts` (`step<Escenario>Hazards`, `burnPlayer` o equivalente, mapa de tiempos de gracia, reinicio en `initEntities`)
- `packages/simulation/src/index.ts` (exportar el módulo nuevo)

**Criterios de aceptación tipo:**

- [ ] Cada peligro de la tabla tiene una prueba en `<escenario>.test.ts` que comprueba su efecto.
- [ ] Todo peligro temporal pasa por la fase `warn` durante al menos el aviso previo indicado antes de pasar a `active`.
- [ ] Con la misma semilla y el mismo `elapsedTime`, dos mundos distintos calculan el mismo peligro.
- [ ] Un jugador dañado suelta sus gallinas en terreno seguro y no recibe daño de nuevo durante el tiempo de gracia.
- [ ] Ningún peligro temporal aparece a menos de la distancia acordada de un corral o de un spawn.

---

## Dimensión 6 — Eventos del escenario

**Qué decide:** un suceso temporizado y anunciado, propio del tema, que cambia el mapa durante unos segundos.
Es distinto de un peligro: el peligro es una amenaza local y repetida; el evento afecta a toda la arena o a una parte grande y ocurre pocas veces por partida.

**Preguntas guía:**

1. ¿Qué evento tiene el escenario (marea alta, tormenta de arena, erupción, …) y qué cambia en el mapa mientras dura?
2. ¿Cuándo ocurre? Indica el primer disparo, el intervalo, la duración, el aviso previo y si depende de la semilla.
3. ¿Cómo se avisa al jugador (texto en el HUD, sonido, cambio de luz)?
4. ¿Es un evento propio del módulo del escenario o un `RandomEventId` nuevo que se suma a los existentes en `packages/shared/src/types.ts`? Justifica la elección.
5. ¿Cómo convive con `stepRandomEvents` y con un evento aleatorio global activo al mismo tiempo (`match.activeEvent`)?
6. ¿Qué pasa con los jugadores y las gallinas que están en una zona afectada cuando el evento se activa?

**Archivos del patrón:**

- `packages/simulation/src/<escenario>.ts` (fase del evento como función pura de `(mapa, tiempo)`)
- `packages/simulation/src/SimulationWorld.ts` (`stepRandomEvents`, `activateRandomEvent`)
- `packages/shared/src/types.ts` (`RandomEventId`, solo si el evento es global)
- `apps/client/src/ui/UIManager.ts` (aviso en el HUD)

**Criterios de aceptación tipo:**

- [ ] El evento pasa por `warn` antes de `active` durante el aviso previo acordado.
- [ ] Con la misma semilla, servidor y cliente calculan el evento en el mismo instante.
- [ ] Al terminar el evento, el mapa vuelve exactamente al estado inicial.
- [ ] Un evento aleatorio global y el evento del escenario pueden coincidir sin errores ni estados mezclados.
- [ ] Una prueba comprueba el efecto del evento sobre un jugador y sobre una gallina.

---

## Dimensión 7 — Elementos interactivos

**Qué decide:** objetos que el jugador activa (palancas, puertas, cañones, trampolines, plataformas móviles).

**Preguntas guía:**

1. ¿Qué elementos interactivos hay, dónde están y qué hace cada uno?
2. ¿Cómo se activan: al pisar, con la tecla de acción (`E`) o con el empujón (`F`)?
3. ¿Su estado es una **función pura del tiempo** (como una plataforma que oscila con un periodo fijo) o **depende de lo que hagan los jugadores** (como una palanca)?
4. Si el estado depende de los jugadores, ¿en qué campo del snapshot vive, quién lo calcula (el servidor) y cómo lo reciben los clientes online? Hay que declararlo en `packages/shared` y en el contrato de red de `packages/network`.
5. ¿Hay tiempo de recarga y qué pasa si dos jugadores lo activan a la vez?
6. ¿Los bots lo usan, lo evitan o lo ignoran?

**Archivos del patrón:**

- `packages/simulation/src/SimulationWorld.ts` (activación y paso de tiempo)
- `packages/shared/src/types.ts` (campo nuevo del snapshot, solo si el estado no es función del tiempo)
- `packages/network/src/` (sincronización, solo en ese caso)
- `apps/client/src/render/scenarios/<Escenario>Builder.ts` (malla y animación)

**Criterios de aceptación tipo:**

- [ ] Cada elemento interactivo tiene una prueba que lo activa y comprueba su efecto.
- [ ] Un elemento con estado de jugador aparece en el snapshot y el cliente lo dibuja igual que el servidor.
- [ ] Dos jugadores que lo activan en el mismo tick producen un resultado determinista.
- [ ] Si el escenario no tiene elementos interactivos, el spec lo declara explícitamente en esta dimensión.

---

## Dimensión 8 — Gallinas y objetos

**Qué decide:** cuántas gallinas hay, dónde aparecen y cómo conviven con los peligros.

**Preguntas guía:**

1. ¿Cuántas gallinas hay? El valor por defecto es `min(36, max(6, ceil(n/2) · 6))`; justifica cualquier excepción.
2. ¿Dónde aparecen al inicio y dónde reaparecen las nuevas? Nunca dentro de un peligro permanente.
3. ¿Hay una gallina dorada u otro tipo especial en un lugar difícil de alcanzar? ¿Qué obliga a cruzar el mapa para llegar a ella?
4. ¿Cómo evitan las gallinas ambientales los peligros y cómo se rescatan si caen en uno (`stepAmbientChickens`)?
5. ¿Dónde se colocan los objetos recogibles (`ITEM_SPAWN_POINTS`) y cómo se reubican si caen dentro de un límite circular o un peligro?
6. ¿La distribución de tipos (`common`, `chubby`, `sprinter`, `rooster`, `golden`) cambia?

**Archivos del patrón:**

- `packages/game-config/src/farmMap.ts` (`ambientChickens` en `build<Escenario>Map`)
- `packages/simulation/src/ambientChickens.ts` (evitar y rescatar del peligro)
- `packages/simulation/src/SimulationWorld.ts` (aparición de objetos y de gallinas nuevas)

**Criterios de aceptación tipo:**

- [ ] Hay exactamente la cantidad de gallinas acordada para 2, 7 y 12 participantes.
- [ ] Ninguna gallina ni objeto aparece dentro de un peligro permanente ni fuera de los límites.
- [ ] Una gallina que cae en un peligro vuelve a terreno seguro (prueba con una gallina forzada dentro).
- [ ] La gallina especial, si existe, solo se alcanza cruzando la ruta acordada.

---

## Dimensión 9 — IA de bots

**Qué decide:** cómo se mueven los bots por un terreno que no es llano y cómo evitan los peligros.

**Preguntas guía:**

1. ¿Qué obstáculos obligan a los bots a rodear o cruzar (lagos, vagones, desniveles, zonas prohibidas)?
2. ¿Hace falta una función `<escenario>Waypoint(mapa, desde, meta)` que devuelva el siguiente punto de ruta, como `volcanoWaypoint`?
3. ¿Cuál es el filtro final «no pisar peligro activo»? Define el peligro, los pasos de anticipación y los giros de escape que prueba.
4. ¿Los bots reaccionan a los avisos (`warn`) o solo al estado `active`?
5. ¿Qué dificultad de bot (`BotDifficulty`) sufre más en este escenario y cómo se compensa?
6. ¿Pueden usar los elementos interactivos de la dimensión 7?

**Archivos del patrón:**

- `packages/simulation/src/<escenario>.ts` (waypoints y ayudas de ruta)
- `packages/simulation/src/botAI.ts` (`computeInput`: waypoint antes de la detección de atascos y filtro final antes de devolver el movimiento)

**Criterios de aceptación tipo:**

- [ ] Una partida con 12 bots termina, todos los equipos puntúan y la mayoría de los bots recibe cero o muy pocos daños (umbral acordado en la dimensión 14).
- [ ] Un bot colocado al otro lado del obstáculo llega a su meta en un tiempo acotado.
- [ ] Un bot nunca elige un paso que termine dentro de un peligro activo si existe una alternativa segura.
- [ ] Los bots no se quedan atascados más de los segundos acordados.

---

## Dimensión 10 — Escena 3D y efectos

**Qué decide:** todo lo que se ve: construcción de la escena, materiales, shaders, partículas, animaciones, cielo, niebla, luces y clima.

**Preguntas guía:**

1. ¿Qué elementos 3D componen la escena (suelo, corrales, props, fondo lejano) y cuáles tienen colisión real?
2. ¿Qué materiales o shaders propios necesita (por ejemplo, un material animado con tiempo)? ¿Cómo se liberan al cambiar de escenario (`ScenarioResourceTracker`)?
3. ¿Qué efectos animados hay (partículas, humo, burbujas, brillos) y cuáles responden a los peligros y eventos de las dimensiones 5 y 6?
4. ¿Cómo se ve cada peligro en sus fases `warn` y `active`? El aviso debe distinguirse a simple vista.
5. ¿Qué color y alcance tienen la niebla y las luces (`hemiLight`, `sunLight`) y cómo cambian según la hora del día (`timeOfDay`) y el clima?
6. ¿Qué helpers de `ScenarioSharedHelpers.ts` se reutilizan (texturas, marcador de entrega, bandera de corral, colisionadores de depuración) y qué helper nuevo conviene compartir?

**Archivos del patrón:**

- `apps/client/src/render/scenarios/<Escenario>Builder.ts` (función `build<Escenario>Scene(map)` que devuelve `BuiltFarmScene`)
- `apps/client/src/render/scenarios/SceneRegistry.ts` (rama nueva en `buildScenarioScene`)
- `apps/client/src/render/scenarios/ScenarioSharedHelpers.ts` (reutilizar; añadir solo helpers realmente comunes)
- `apps/client/src/GameApp.ts` (niebla y luces propias del escenario)

**Criterios de aceptación tipo:**

- [ ] `buildScenarioScene` devuelve la escena propia del escenario, no la de La Granja.
- [ ] Cada peligro y evento se ve distinto en `warn` y en `active`.
- [ ] Al cambiar a otro escenario no quedan texturas, geometrías ni materiales sin liberar.
- [ ] Los colisionadores dibujados con `buildDebugCollidersGroup` coinciden con la geometría visible.
- [ ] La escena se ve bien con 4 y con 12 participantes (capturas en la dimensión 14).

---

## Dimensión 11 — Audio

**Qué decide:** el ambiente sonoro del escenario.

**Preguntas guía:**

1. ¿Qué sonidos de ambiente tiene (procedurales con Web Audio) y con qué ritmo se disparan dentro del bucle de `musicStep`?
2. ¿Qué sonidos acompañan a los peligros y eventos (avisos, activación)?
3. ¿La música actual del escenario en `ScenarioTracks.ts` se mantiene o se cambia?
4. ¿Qué volumen relativo tienen frente a la música y al sonido de acciones del jugador?
5. ¿Qué pasa con el audio si el navegador aún no ha desbloqueado el contexto de audio?

**Archivos del patrón:**

- `apps/client/src/audio/SoundManager.ts` (métodos `play<Sonido>` y rama por `currentScenario` en el bucle de ambiente)
- `apps/client/src/audio/ScenarioTracks.ts` (música, solo si cambia)
- `AUDIO_CATALOG.md` (documentar los sonidos nuevos)

**Criterios de aceptación tipo:**

- [ ] En este escenario suena al menos un sonido de ambiente propio que no suena en los demás.
- [ ] En los demás escenarios no suena ninguno de los sonidos nuevos.
- [ ] Un sonido de aviso precede a cada peligro temporal acordado.
- [ ] `AUDIO_CATALOG.md` lista los sonidos nuevos.

---

## Dimensión 12 — Interfaz

**Qué decide:** lo que el jugador ve en el HUD y el minimapa.

**Preguntas guía:**

1. ¿Cómo se dibuja el escenario en el minimapa 2D (formas, colores, zonas de peligro)? Debe leerse a escala con 2 y con 12 participantes.
2. ¿Qué avisos muestra el HUD al activarse un peligro o un evento y cuánto duran en pantalla?
3. ¿Aparece algún marcador nuevo en el minimapa (peligro anunciado, interactivo, objetivo especial)?
4. ¿Qué texto muestra el selector de escenarios y la ayuda de la partida?
5. ¿El diseño funciona en pantallas pequeñas (móvil) sin tapar los controles?

**Archivos del patrón:**

- `apps/client/src/ui/UIManager.ts` (rama del minimapa por `map.<escenario>` o `map.scenarioId`)
- `apps/client/src/ui/MenuFlow.ts` y `apps/client/src/styles/main.css` (solo si el selector o el HUD cambian)

**Criterios de aceptación tipo:**

- [ ] El minimapa dibuja la topología propia del escenario y no el fondo de La Granja.
- [ ] Un peligro o evento anunciado muestra su aviso en el HUD durante la fase `warn`.
- [ ] El texto del selector coincide con `description` y `specialMechanic` de la dimensión 1.
- [ ] Ningún aviso tapa los botones táctiles en una pantalla de 360 px de ancho.

---

## Dimensión 13 — Rendimiento y móvil

**Qué decide:** cuánto puede costar el escenario y cómo se degrada en equipos modestos.

**Preguntas guía:**

1. ¿Cuál es el presupuesto del escenario? Indica el máximo de mallas, partículas, luces dinámicas y llamadas de dibujo.
2. ¿Qué efectos se reducen o se apagan en cada nivel de `QualityManager` (`low`, `medium`, `high`, `ultra`)?
3. ¿Qué FPS mínimos se exigen en móvil y con cuántos participantes (por ejemplo, 12 con nivel `low`)?
4. ¿Qué elementos se pueden instanciar (`InstancedMesh`) o fusionar para ahorrar llamadas de dibujo?
5. ¿Qué coste añade el servidor por tick (peligros, eventos, interactivos) con 12 participantes y bots?

**Archivos del patrón:**

- `apps/client/src/render/QualityManager.ts` (`QualitySettings` por nivel)
- `apps/client/src/render/scenarios/<Escenario>Builder.ts` (variantes según el nivel de calidad)
- `docs/testing/PERFORMANCE.md` (registrar las mediciones)

**Criterios de aceptación tipo:**

- [ ] El presupuesto numérico del escenario está escrito en el spec y la escena lo respeta (medido con el panel de diagnóstico `F3`).
- [ ] En el nivel `low` se apagan los efectos acordados y el escenario sigue siendo jugable.
- [ ] El FPS medido en móvil con 12 participantes alcanza el mínimo acordado, o el spec documenta el valor medido.
- [ ] Las mediciones quedan anotadas en `docs/testing/PERFORMANCE.md`.

---

## Dimensión 14 — Pruebas y documentación

**Qué decide:** cómo se demuestra que el escenario está terminado y qué documentos se actualizan.

**Preguntas guía:**

1. ¿Qué pruebas automáticas cubren la generación del mapa, cada peligro, cada evento y cada interactivo?
2. ¿Qué umbrales exige la partida de 12 bots (puntuación mínima, número máximo de daños por bot, tiempo máximo atascado)?
3. ¿Qué capturas se toman (con 4 y con 12 participantes) y de qué zonas?
4. ¿Qué pruebas manuales faltan (online entre dispositivos, móvil) y quién las hace?
5. ¿Qué documentos se actualizan y con qué texto?

**Archivos del patrón:**

- `packages/simulation/src/<escenario>.test.ts` (modelo: `volcano.test.ts`)
- `packages/simulation/src/SimulationWorld.test.ts` (solo si cambia un comportamiento común)
- `SCENARIO_CATALOG.md` (fila del escenario y columna `Distribución`)
- `CHANGELOG.md` y `DEVELOPMENT_STATUS.md`

**Criterios de aceptación tipo:**

- [ ] `npm test` pasa con las pruebas nuevas incluidas.
- [ ] `<escenario>.test.ts` contiene las pruebas mínimas de la sección «Reglas fijas».
- [ ] Hay capturas del escenario con 4 y con 12 participantes.
- [ ] `SCENARIO_CATALOG.md`, `CHANGELOG.md` y `DEVELOPMENT_STATUS.md` describen el escenario nuevo.
- [ ] Lo que queda sin probar (por ejemplo, la prueba online) se anota como pendiente, no como hecho.

---

## Reglas fijas

Valen para todos los escenarios y el spec generado no las puede contradecir. Vienen del patrón de El Volcán.

1. **Simulación determinista.** Peligros y eventos dependen solo de `(mapa, posición, elapsedTime, semilla)`. Así servidor y cliente coinciden sin sincronizar nada.
2. **Todo peligro se anuncia antes de dañar.** Pasa por la fase `warn` y nunca aparece encima de un corral ni de un spawn.
3. **Daño con reglas fijas.** El jugador suelta las gallinas en terreno seguro, sufre un aturdimiento corto y tiene un tiempo de gracia antes de volver a recibir daño.
4. **De 2 a 12 participantes y todos los modos.** La arena funciona con `free-for-all`, `team-war`, `defend-farm` y el resto de modos.
5. **Distribución propia.** La topología no coincide con ninguna otra fila de la columna `Distribución` de `SCENARIO_CATALOG.md`.
6. **Pruebas mínimas.** Generación del mapa con 2, 7 y 12 participantes y con equipos; una prueba por cada peligro, evento o interactivo; y una partida de 12 bots que termina, puntúa y casi no recibe daño.
7. **Sin interruptor de peligros.** Desactivar los peligros desde la sala queda fuera de esta plantilla.
8. **Un módulo por escenario.** El código nuevo vive en `packages/simulation/src/<escenario>.ts`, `build<Escenario>Map` y `<Escenario>Builder.ts`; no se crea un sistema genérico de peligros.
