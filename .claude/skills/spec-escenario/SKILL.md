---
name: spec-escenario
description: Genera el spec de rediseño de un escenario del juego a partir de la plantilla de 14 dimensiones. Propone distribuciones nuevas, hace preguntas por bloques y escribe specs/NN-escenario-<slug>.md. Úsalo antes de rediseñar un escenario, nunca para escribir código.
disable-model-invocation: true
argument-hint: '<id o nombre del escenario, por ejemplo castillo-encantado>'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*)
---

# /spec-escenario — Spec de rediseño de un escenario

Este comando convierte la plantilla `plantilla.md` (en este mismo directorio) en un spec concreto para **un** escenario.
Las respuestas cambian con cada escenario: tema, peligros, efectos y elementos salen de lo que el usuario decida para ese escenario.

**No escribes código en este comando.** Solo escribes el archivo `.md` del spec al final.

Responde siempre en español.

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera del spec; nunca inventes otra): ejecuta `date +%Y-%m-%d` con Bash.

Specs existentes: ejecuta `ls specs/`.

El argumento recibido es: `$ARGUMENTS`

---

## Fase 1 — Resolver el escenario y reunir contexto

### 1.1 Resolver el escenario

1. Lee `packages/game-config/src/modes.ts` y extrae la lista `SCENARIOS` con el `id` y el `name` de cada escenario.
2. Si `$ARGUMENTS` está vacío, muestra los 16 escenarios (`id` — `name`) y pide al usuario que elija uno. **Detente y espera.** No escribas ningún archivo.
3. Busca el escenario por coincidencia, sin distinguir mayúsculas ni acentos, con cualquiera de estas formas:
   - el `id` exacto (`castillo-encantado`);
   - el `name` (`Castillo Encantado`);
   - el número de la tabla de `SCENARIO_CATALOG.md` (`06`).
4. Si no hay coincidencia, o hay más de una posible, muestra los 16 escenarios válidos y pide al usuario que corrija el nombre. **Detente y espera.** No escribas ningún archivo.
5. Si el escenario es uno de los ya rediseñados (`granja-congelada`, `tren-carga`, `barco-pirata`, `el-volcan`), avisa de que ya tiene arquitectura propia y pregunta si el spec es una **mejora** de ese escenario. Si el usuario dice que no, vuelve al paso 2.
6. `la-granja` es el escenario base de los demás: avisa de que cualquier cambio en él afecta a los escenarios 06–16 que aún lo usan como distribución, y pide confirmación antes de seguir.

### 1.2 Leer el contexto

Antes de hacer ninguna pregunta, lee en este orden y no sigas si falta alguno de los dos primeros:

1. `.claude/skills/spec-escenario/plantilla.md`: las 14 dimensiones y las reglas fijas.
2. `SCENARIO_CATALOG.md`: la columna `Distribución` de las 16 filas. Haz la **lista de topologías ya usadas**.
3. La entrada del escenario en `SCENARIOS` de `modes.ts`: `description`, `specialMechanic`, `musicStyle`, `defaultWeather`, `groundHex`, `skyHex`, `riverHex` y los multiplicadores. Es el punto de partida del tema.
4. La rama del escenario en `createScaledFarmMap` de `packages/game-config/src/farmMap.ts`, para saber si ya tiene una función `build<Escenario>Map` o usa la distribución genérica.
5. El spec de El Volcán no existe; si necesitas ver el patrón completo, consulta en el repositorio `packages/simulation/src/volcano.ts` y `apps/client/src/render/scenarios/VolcanoBuilder.ts`. Úsalos solo para entender el patrón, **nunca para copiar su distribución**.
6. Todos los archivos de `specs/`, para calcular el siguiente número `NN` y ver las convenciones de los specs anteriores (idioma y palabras de estado).
7. Si el escenario ya tiene un spec en `specs/` (nombre `*-escenario-<slug>.md`), léelo y pregunta si se retoma o se crea uno nuevo.

### 1.3 Resumen inicial

Antes de continuar, muestra al usuario un resumen corto:

- Escenario elegido (`id` — `name`), su mecánica especial y su estado actual (genérico o con arquitectura propia).
- Las topologías ya usadas, que quedan descartadas.
- El número y el nombre del archivo que se creará: `specs/NN-escenario-<slug>.md`.

Pasa a la Fase 2 sin esperar confirmación.

---

## Fase 2 — Proponer y preguntar

Aquí se decide el escenario. **Nunca saltes esta fase**: las preguntas son lo que hace que cada spec salga distinto.

Reglas para todos los bloques:

- Usa `AskUserQuestion` con **3 a 5 preguntas por bloque** (el máximo de la herramienta es 4 por llamada; si un bloque necesita 5, haz dos llamadas seguidas).
- Cada pregunta ofrece de 2 a 4 opciones **concretas y adaptadas al tema del escenario**, con tu recomendación primero y marcada como `(Recom.)`. Nada de opciones genéricas copiadas de otro escenario.
- Espera la respuesta de cada bloque antes de pasar al siguiente.
- Si una respuesta abre algo grande (por ejemplo, «y también multijugador por equipos con reglas nuevas»), señala que merece su propio spec y pregunta si queda fuera del alcance de este.
- Si una respuesta es «Otro» o vaga, repregunta con opciones más concretas; nunca supongas.
- Cada respuesta se anota para la dimensión correspondiente de la plantilla. Al terminar, las 14 dimensiones deben tener una decisión o una exclusión explícita con motivo.

### Bloque A — Distribución (dimensiones 2, 3 y 4)

1. Propón **exactamente 3 distribuciones nuevas** acordes al tema del escenario.
   Para cada una indica: nombre corto de la topología, cómo se ve el mapa, dónde van los corrales, cómo se cruza y **en qué se diferencia de cada topología ya usada** (las de la lista de la fase 1).
   Descarta cualquier propuesta que, con otro nombre, se parezca a una ya usada (por ejemplo, un «centro con anillos» en cualquier variante, porque ya existen la aldea radial y los anillos del volcán).
   Si el usuario no quiere ninguna de las tres, pide una descripción propia y comprueba que tampoco se repite.
2. ¿Qué forma tienen los límites: cuadrado, rectangular, circular u otra? Recomienda la que mejor encaje con la topología elegida.
3. ¿Cómo escala de 2 a 12 participantes? Ofrece 2 o 3 formas de crecer (por ejemplo, más tamaño, más niveles o más zonas) con su efecto en el recorrido.
4. ¿Qué estilo tienen los corrales (`CorralStyle` nuevo) y dónde está su entrada respecto a la zona de peligro?
5. ¿Qué cambia en el terreno: alturas, superficies especiales, rampas? Ofrece las superficies existentes (`ice`, `deepSnow`, `wetDeck`, `lava`, `boost`) y la opción de uno nuevo.

### Bloque B — Peligros y evento (dimensiones 5, 6 y 8)

1. ¿Qué peligros permanentes tiene? Ofrece 2 o 3 opciones temáticas, incluida «ninguno».
2. ¿Qué peligros temporales tiene? Para el elegido, propone ciclo, aviso previo y duración dentro de los límites de las reglas fijas, y pide confirmación o cambios.
3. ¿Qué evento propio del escenario ocurre? Ofrece 2 o 3 opciones temáticas más «ninguno», y para la elegida, cuándo ocurre y cuánto dura.
4. ¿Qué pasa con las gallinas cargadas y con las gallinas ambientales cuando hay daño o evento?
5. ¿Dónde está la gallina especial (dorada) y qué obliga a cruzar para alcanzarla?

### Bloque C — Interactivos, efectos y audio (dimensiones 7, 9, 10, 11 y 12)

1. ¿Qué elementos interactivos tiene? Ofrece 2 o 3 temáticos más «ninguno».
   Si el estado de alguno depende de los jugadores, avisa de que obliga a sincronizar un campo del snapshot online y pregunta si se acepta ese coste o se prefiere una versión que dependa solo del tiempo.
2. ¿Cómo se mueven los bots por el terreno nuevo y qué hacen ante los avisos de peligro? Recomienda un waypoint propio si el terreno obliga a rodear.
3. ¿Qué efectos visuales definen el escenario (shader, partículas, niebla, luces)? Ofrece 3 combinaciones y la opción «los mínimos», con su coste.
4. ¿Qué sonidos de ambiente y de aviso lleva? Ofrece opciones procedurales acordes con el tema y confirma si se mantiene la música actual.
5. ¿Cómo se dibuja en el minimapa y qué avisos salen en el HUD?

### Bloque D — Rendimiento, pruebas y límites (dimensiones 1, 13 y 14)

1. ¿Qué dificultad y qué paleta tiene (`groundHex`, `skyHex`, `riverHex`)? Propón una paleta concreta y confirma o ajusta.
2. ¿Qué presupuesto de rendimiento se exige en móvil? Ofrece 2 o 3 niveles (por ejemplo 30 o 45 FPS mínimos con 12 participantes en el nivel `low`) y qué efectos se apagan en `low`.
3. ¿Qué umbrales exige la partida de 12 bots (daños máximos por bot, tiempo máximo atascado)? Recomienda los del volcán como punto de partida.
4. ¿Qué queda **fuera** de este spec? Pregunta qué ideas surgidas en los bloques anteriores se aplazan, para anotarlas en «Fuera de alcance».
5. ¿Hay alguna decisión ya tomada que no quieras reabrir y deba constar en «Decisiones»?

### Cierre de la fase 2

Cuando los cuatro bloques estén respondidos, comprueba estas cuatro cosas antes de escribir:

1. ¿Puedes nombrar los archivos que aparecerán o cambiarán?
2. ¿Puedes decir cuál es el primer paso ejecutable y cuál el último?
3. ¿Sabes cómo se verifica que el escenario está terminado?
4. ¿La topología elegida **no coincide** con ninguna de las ya usadas?

Si alguna respuesta es «no», haz otro bloque de preguntas sobre lo que falta. Si todas son «sí», pasa a la Fase 3 sin pedir confirmación.

---

## Fase 3 — Escribir y guardar el spec

Con la fase 2 cerrada tienes toda la información. **No muestres borrador ni pidas confirmación sección por sección**: escribe el spec completo y guárdalo. El usuario lo revisa en el archivo y pide cambios si hace falta.

Solo si falta información (el usuario cortó las preguntas o una respuesta sigue vaga), no inventes: vuelve a la fase 2 con las preguntas que faltan.

### 3.1 Nombre y ubicación

1. Número `NN`: el más alto de `specs/` más uno, con dos dígitos.
2. Slug: `escenario-<id del escenario>` (por ejemplo `escenario-castillo-encantado`).
3. Ruta: `specs/NN-escenario-<id>.md`. Si el archivo ya existe, pregunta antes de tocarlo. Si no existe, **no preguntes** si el nombre sirve: anuncia la ruta al final.
4. Fecha: la que obtuviste con `date` en la fase 1. Nunca escribas otra.
5. Estado: `Borrador` (o la palabra equivalente que usen los specs existentes). **Nunca** `Aprobado`: lo cambia el usuario cuando lo relea.
6. Dependencias: si el spec depende de otro (por ejemplo, de un spec previo que cambie la arquitectura), comprueba que existe en `specs/`. Si no existe, dilo en vez de dejar una referencia colgante. Si no depende de ninguno, escribe `—`.

### 3.2 Estructura del archivo

Usa el idioma y los encabezados de los specs existentes (español: `Estado`, `Depende de`, `Fecha`, `Objetivo`).

```markdown
# SPEC NN — Rediseño de <Nombre del escenario>

> **Estado:** Borrador
> **Depende de:** —
> **Fecha:** <fecha>
> **Objetivo:** <una sola frase: la fantasía y la topología del escenario, p. ej. «Rediseñar X con una arena <topología> y <peligro principal>.»>
```

Secciones, en este orden:

1. **Por qué existe este spec** (obligatoria aquí): el tema del escenario, qué tiene hoy (genérico o previo) y qué lo hace distinto de los demás.
2. **Alcance**, con **Entra** y **Fuera de alcance (para futuros specs)**. Lo aplazado en el bloque D va aquí.
3. **Ficha del escenario**: las 14 dimensiones, en el orden de la plantilla, cada una con **las decisiones tomadas en la fase 2** (valores concretos: radios, ciclos, colores, nombres de archivos y de funciones) y sus criterios de aceptación tipo ya concretados. Una dimensión sin decisión se escribe como «No aplica: <motivo>». Nunca la omitas.
4. **Modelo de datos**: los tipos y campos nuevos con nombres reales (por ejemplo, `<Escenario>Config` en `FarmMapConfig`, el valor nuevo de `CorralStyle`, los tiempos como constantes). Fragmentos cortos, sin funciones completas. Si no hay datos nuevos, dilo explícitamente.
5. **Plan de implementación**: pasos numerados, cada uno commiteable y con el sistema funcionando. Orden recomendado, siguiendo el patrón del volcán:
   1. Identidad en `modes.ts` y valor nuevo de `CorralStyle`.
   2. Tipos y `build<Escenario>Map` con su rama en `createScaledFarmMap` (mapa y corrales válidos con 2, 7 y 12 participantes).
   3. Terreno, superficies y límites en `terrain.ts` y `physics.ts`.
   4. Módulo `<escenario>.ts` con las funciones puras de los peligros y eventos, y su prueba.
   5. Integración en `SimulationWorld.ts` (daño, gallinas, objetos, interactivos).
   6. Gallinas ambientales y bots (`ambientChickens.ts`, `botAI.ts`).
   7. Escena 3D: `<Escenario>Builder.ts` y `SceneRegistry.ts`, con la niebla y las luces en `GameApp.ts`.
   8. Audio en `SoundManager.ts` y `AUDIO_CATALOG.md`.
   9. Minimapa y HUD en `UIManager.ts`.
   10. Variantes de calidad y presupuesto de rendimiento.
   11. Pruebas, capturas y actualización de `SCENARIO_CATALOG.md` (**incluida la columna `Distribución`**), `CHANGELOG.md` y `DEVELOPMENT_STATUS.md`.

   Fusiona o divide pasos según lo decidido, pero respeta estas reglas: un paso con más de 30–50 líneas de código se divide; el último paso **no** es «probar todo» (eso son los criterios de aceptación); y nada del plan está fuera del alcance.
6. **Criterios de aceptación**: lista de casillas booleanas y verificables, con valores concretos. Incluye siempre los de las reglas fijas de la plantilla, y que la columna `Distribución` del catálogo describe la topología nueva. Nunca «que funcione bien».
7. **Decisiones**: lo elegido y lo descartado en la fase 2, cada una con su motivo. Incluye las tres topologías propuestas y por qué se eligió la elegida.
8. **Riesgos**: tabla de riesgo y mitigación, solo si hay riesgos no obvios (rendimiento en móvil, sincronización online de un interactivo, bots atascados). Si no hay, omite la sección.
9. **Lo que no entra en este spec**: repite al final lo aplazado.

Reglas del texto, iguales a las de `/spec`: una frase por idea, nombres concretos (rutas y funciones reales), sin `TODO` (una decisión pendiente se anota con su motivo), sin código largo y Markdown estándar que se vea bien en GitHub.

### 3.3 Cierre

Después de guardar el archivo, confirma:

- La ruta creada.
- Que el spec está en `Borrador` y que el usuario debe cambiarlo a `Aprobado` tras releerlo.
- El siguiente paso: `/spec-impl NN-escenario-<id>`.

**Detente aquí.** No propongas implementar el spec ni escribir código.

---

## Reglas duras

- **No escribas código** en este comando. Solo el `.md` final.
- **No propongas implementar** después de guardar. Tu trabajo termina cuando el archivo está escrito.
- **No supongas decisiones** que el usuario no confirmó. Si falta información, pregunta en la fase 2.
- **No toques archivos del juego** (`apps/`, `packages/`, `SCENARIO_CATALOG.md`). Solo escribes en `specs/`. La actualización de la columna `Distribución` va como paso del plan del spec generado, no se hace aquí.
- **No copies la distribución de otro escenario**, ni la de El Volcán ni ninguna de la columna `Distribución`.
- **No pidas permiso para escribir** el archivo ni preguntes si el nombre sirve; solo pregunta si ya existe.
- **Si el usuario quiere saltarse las preguntas**, recuérdale que son lo que hace distinto cada escenario y pregunta si está seguro. Si insiste, respétalo y anótalo en «Decisiones» como «Definición rápida sin aclaración detallada».
- **Si el escenario es demasiado grande** (toca más de tres áreas del sistema con decisiones nuevas en cuatro o más dominios, por ejemplo, un modo de juego nuevo), propón dividirlo en varios specs antes de seguir.
