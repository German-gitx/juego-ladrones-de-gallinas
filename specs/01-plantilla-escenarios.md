# SPEC 01 — Plantilla de rediseño de escenarios y comando /spec-escenario

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-20
> **Objetivo:** Crear una plantilla de rediseño de escenarios, extraída del patrón de El Volcán, y un comando `/spec-escenario <nombre>` que la convierta en un spec propio para cada escenario.

## Por qué existe este spec

El Volcán (commit `3727f7c`) fue el primer escenario rediseñado de punta a punta.
Tocó 18 archivos: mapa, peligros, física, bots, gallinas, 3D, audio, minimapa, iluminación y pruebas.
Ese recorrido no está escrito en ningún sitio; solo vive en el código.
Quedan 11 escenarios (06–16) con la distribución genérica de La Granja.
Sin una plantilla, cada rediseño volvería a descubrir qué archivos tocar y se olvidaría alguno (por ejemplo, el minimapa o las gallinas que caen en el peligro).
La plantilla fija **qué hay que decidir**; el comando hace que **las respuestas cambien según el escenario**.
La plantilla no trae ejemplo rellenado a propósito: cada escenario debe tener una distribución propia y un ejemplo empujaría a copiar la del volcán.

## Alcance

**Entra:**

- `.claude/skills/spec-escenario/plantilla.md`: plantilla con las 14 dimensiones de un escenario (ver "Modelo de datos").
- `.claude/skills/spec-escenario/SKILL.md`: comando `/spec-escenario <nombre>` que propone, pregunta y escribe `specs/NN-escenario-<slug>.md`.
- Columna **Distribución** en la tabla de `SCENARIO_CATALOG.md`, rellenada para los 16 escenarios actuales.
- Tres dimensiones nuevas que El Volcán no tuvo: eventos del escenario, elementos interactivos y rendimiento en móvil.

**Fuera de alcance (para futuros specs):**

- Rediseñar cualquier escenario concreto: cada uno será su propio spec generado con `/spec-escenario`.
- Un sistema genérico de peligros declarativos (`HazardConfig`): se sigue el patrón del volcán, un módulo por escenario.
- El interruptor de sala para desactivar peligros.
- Ficha de ejemplo rellenada de El Volcán.
- Cambios en el código del juego (`apps/`, `packages/`).

## Modelo de datos

Este spec no introduce estructuras de código.
Introduce dos documentos y una columna de registro.

### `plantilla.md`: dimensiones obligatorias

Cada dimensión lleva: preguntas guía, archivos que toca (según el patrón del volcán) y criterios de aceptación tipo que el spec generado debe concretar.

| # | Dimensión | Qué decide | Archivos del patrón |
|---|---|---|---|
| 1 | Identidad y tono | Nombre, tema, dificultad, paleta (`groundHex`, `skyHex`, `riverHex`), `description` y `specialMechanic` | `packages/game-config/src/modes.ts` |
| 2 | Distribución espacial | Topología **no usada** en el registro, zonas, límites (`boundsRadius` o `boundsHalfX/Z`), tabla de escalado 2–12 participantes | `packages/game-config/src/farmMap.ts` (`build<Escenario>Map`, rama en `createScaledFarmMap`) |
| 3 | Corrales y reparto | `CorralStyle` nuevo, colocación en FFA / `team-war` / `defend-farm` (`resolveCorralCount`), salidas y spawns libres | `farmMap.ts`, `buildCorralWallColliders` |
| 4 | Terreno y superficies | Alturas (`sample<Escenario>Y`), `SurfaceZoneConfig`, rampas, colisionadores caminables | `packages/simulation/src/terrain.ts`, `physics.ts` |
| 5 | Peligros | Tabla: nombre, ciclo, aviso previo, efecto, zona segura, qué pasa con las gallinas cargadas. Funciones puras de `(mapa, posición, tiempo)` | `packages/simulation/src/<escenario>.ts`, `SimulationWorld.ts` |
| 6 | Eventos del escenario | Suceso temporizado y anunciado (duración, aviso, semilla), relación con `stepRandomEvents` | `<escenario>.ts`, `SimulationWorld.ts`, HUD |
| 7 | Elementos interactivos | Objetos que el jugador activa. Si su estado no es función pura del tiempo, el spec debe declarar el campo de snapshot y su sincronización online | `SimulationWorld.ts`, `packages/shared`, `packages/network` |
| 8 | Gallinas y objetos | Cantidad (`ceil(n/2)·6`, 6–36), spawns especiales (gallina dorada), reaparición, evitar y rescatar del peligro, puntos de objetos | `farmMap.ts`, `ambientChickens.ts`, `SimulationWorld.ts` |
| 9 | IA de bots | Waypoints para rodear o cruzar el terreno y filtro final "no pisar peligro activo" | `packages/simulation/src/botAI.ts` |
| 10 | Escena 3D y efectos | Builder propio, materiales y shaders, props de fondo, partículas, animaciones, cielo, niebla, luces y clima | `apps/client/src/render/scenarios/<Escenario>Builder.ts`, `SceneRegistry.ts`, `GameApp.ts` |
| 11 | Audio | Sonidos de ambiente procedurales y su ritmo, y la música existente | `apps/client/src/audio/SoundManager.ts`, `ScenarioTracks.ts` |
| 12 | Interfaz | Dibujo del minimapa, avisos de peligro y evento en el HUD, texto del selector | `apps/client/src/ui/UIManager.ts` |
| 13 | Rendimiento y móvil | Presupuesto de mallas, partículas y luces, variantes por nivel de `QualityManager` y FPS objetivo en móvil | `apps/client/src/render/QualityManager.ts` |
| 14 | Pruebas y documentación | `<escenario>.test.ts` con mínimos, capturas con 4 y 12 participantes, prueba online, entradas en `SCENARIO_CATALOG.md`, `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` | `packages/simulation/src/`, documentación raíz |

Reglas fijas de la plantilla, heredadas del volcán:

- La simulación es determinista: peligros y eventos dependen solo de `(mapa, posición, elapsedTime, semilla)`, así servidor y cliente coinciden sin sincronizar.
- Todo peligro se anuncia antes de dañar (fase `warn`) y nunca aparece encima de un corral ni de un spawn.
- Al dañar: el jugador suelta las gallinas en tierra firme, sufre aturdimiento corto y tiene un tiempo de gracia antes de volver a recibir daño.
- La arena funciona de 2 a 12 participantes y en todos los modos.
- Pruebas mínimas: generación con 2, 7 y 12 participantes y con equipos; una prueba por peligro, evento o interactivo; 12 bots juegan una partida completa, puntúan y casi no reciben daño.

### Registro de distribuciones en `SCENARIO_CATALOG.md`

La tabla principal gana la columna `Distribución`, con un nombre corto de topología:

| Escenario | Distribución |
|---|---|
| La Granja | Dos bandas norte/sur separadas por río con puente |
| Granja Congelada | Aldea radial alrededor de un lago helado |
| Tren de Carga | Lineal alargada en vagones |
| Barco Pirata | Cubierta alargada con alcázar y castillo de proa elevados |
| El Volcán | Anillos concéntricos: isla, lago de lava con puentes y anillo exterior |
| 06–16 | Genérica (La Granja), pendiente de rediseño |

`/spec-escenario` descarta las topologías ya usadas al proponer.

### Spec generado por `/spec-escenario`

- Ruta: `specs/NN-escenario-<slug>.md`, con `NN` consecutivo sobre todo `specs/`.
- Estructura de la skill `/spec`: cabecera, alcance, modelo de datos, plan, criterios de aceptación, decisiones, riesgos y "lo que no entra".
- Añade la sección **Ficha del escenario**, con las 14 dimensiones resueltas.
- Su plan incluye actualizar la columna `Distribución` del registro.
- Estado inicial `Borrador`.

## Plan de implementación

1. Añadir la columna `Distribución` a la tabla de `SCENARIO_CATALOG.md` con los valores del registro anterior.
2. Crear `.claude/skills/spec-escenario/plantilla.md` con las dimensiones 1–5 (identidad, distribución, corrales, terreno, peligros): preguntas guía, archivos y criterios tipo de cada una.
3. Completar `plantilla.md` con las dimensiones 6–9 (eventos, interactivos, gallinas, bots).
4. Completar `plantilla.md` con las dimensiones 10–14 (3D, audio, interfaz, rendimiento, pruebas) y la lista de reglas fijas.
5. Crear `.claude/skills/spec-escenario/SKILL.md` con la cabecera (`name`, `description`, argumento `<nombre>`) y la fase 1: resolver el nombre o id contra `SCENARIOS` de `packages/game-config/src/modes.ts`, listar los válidos si no coincide y leer la plantilla, el registro, el código actual del escenario y `specs/`.
6. Añadir a `SKILL.md` la fase 2: bloques de 3–5 preguntas con `AskUserQuestion`, con propuestas y recomendación primero. Bloque A, distribución: 3 topologías nuevas acordes al tema. Bloque B: peligros y evento. Bloque C: interactivos, efectos y audio. Bloque D: rendimiento y excepciones a las pruebas.
7. Añadir a `SKILL.md` la fase 3: escribir `specs/NN-escenario-<slug>.md` con la estructura descrita, sin pedir confirmación del nombre. Reglas duras: no escribir código, no implementar y terminar indicando `/spec-impl`.

## Criterios de aceptación

- [ ] Existen `.claude/skills/spec-escenario/SKILL.md` y `.claude/skills/spec-escenario/plantilla.md` en el repositorio.
- [ ] `plantilla.md` contiene las 14 dimensiones, cada una con preguntas guía, archivos del patrón y criterios tipo.
- [ ] `plantilla.md` no contiene ninguna ficha de escenario rellenada.
- [ ] La tabla de `SCENARIO_CATALOG.md` tiene la columna `Distribución` con un valor en las 16 filas.
- [ ] `/spec-escenario` aparece en la lista de skills de Claude Code al abrir el proyecto.
- [ ] `/spec-escenario nombre-inexistente` responde con la lista de los 16 escenarios válidos y no escribe archivos.
- [ ] `/spec-escenario castillo-encantado` propone exactamente 3 distribuciones y ninguna coincide con las del registro.
- [ ] Tras responder los bloques, se crea `specs/02-escenario-castillo-encantado.md` en estado `Borrador`, con las 14 dimensiones en "Ficha del escenario".
- [ ] El spec generado incluye en su plan la actualización de la columna `Distribución`.
- [ ] Durante la prueba no cambia ningún archivo de `apps/` ni de `packages/`.

## Decisiones

- **Sí:** plantilla y skill en el mismo spec. Sin la skill, la plantilla no se adapta al escenario.
- **No:** un único spec con secciones para los 16 escenarios. Impide implementar escenario por escenario con `/spec-impl`.
- **Sí:** ambos archivos dentro del proyecto (`.claude/skills/spec-escenario/`). Quedan versionados en git junto al juego.
- **No:** guardarlos en la carpeta de usuario. Quedarían fuera de git.
- **Sí:** seguir el patrón del volcán, con un módulo de funciones puras por escenario. Ya está probado y no exige refactor previo.
- **No:** un sistema genérico de peligros antes de la plantilla. Es más trabajo inicial y se decidirá en su propio spec si hace falta.
- **Sí:** registro de distribuciones y 3 propuestas nuevas por escenario. Garantiza que ninguna distribución se repita.
- **No:** ficha de ejemplo del volcán. El usuario quiere evitar que los escenarios copien su distribución.
- **Sí:** la skill propone y pregunta por bloques. Combina rapidez con decisiones explícitas del usuario.
- **Sí:** añadir eventos del escenario, elementos interactivos y rendimiento en móvil.
- **No:** interruptor para desactivar peligros. Queda fuera por ahora.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Un elemento interactivo con estado se desincroniza entre servidor y cliente online | La dimensión 7 obliga a declarar el campo de snapshot y su sincronización, o a usar una función pura del tiempo |
| La plantilla queda desfasada si cambia la arquitectura (por ejemplo, si llega `HazardConfig`) | La plantilla cita archivos y funciones concretos; el spec que cambie la arquitectura debe actualizarla |
| Las topologías del registro se describen de forma ambigua y se "repiten" con otro nombre | La skill compara también la descripción y justifica en cada propuesta en qué se diferencia |
| Granja Congelada y El Volcán ya comparten un centro radial | Se registra tal cual; los rediseños futuros no podrán usar un centro radial |

## Lo que **no** entra en este spec

- Rediseñar ningún escenario concreto.
- Un sistema genérico de peligros (`HazardConfig`).
- El interruptor para desactivar peligros.
- Una ficha de ejemplo rellenada.
- Cambios en `apps/` o `packages/`.

Cada uno de ellos, si llega, irá en su propio spec.
