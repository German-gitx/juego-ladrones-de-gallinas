# CHANGELOG

## [1.3.0] - 2026-12-24
### Actualización Exclusiva de Ambientación Visual — Environment Art, Set Dressing de 6 Capas y Ambient VFX (28/28 Escenarios)
- **Arquitectura independiente de decoración (`apps/client/src/render/decoration/EnvironmentDecorationManager.ts` y `ScenarioDecorationProfiles.ts`):**
  - 100% cliente-local y visual: **cero cambios** en `packages/simulation`, `packages/game-config`, `apps/server`, colisiones, IA, rutas, velocidades o red.
  - Usa semilla visual independiente (`createSeededRng`) para no consumir la secuencia aleatoria de la partida.
  - **6 capas visuales GPU-eficientes (`InstancedMesh` + `THREE.Points`)** personalizadas para cada uno de los **28 escenarios**:
    1. **Micro-detalles sobre el suelo:** racimos orgánicos planos y atravesables (flores, cristales de hielo, conchas/monedas, chispas de dulce, pernos, grietas de lava, hojas otoñales, helechos fósiles, pepitas de oro, confeti, marcas urbanas y pétalos de café).
    2. **Decoración sobre corrales existentes:** postes con faroles luminosos animados y guirnaldas de banderines sobre la entrada real (`gateSide`) de cada corral sin alterar su hitbox.
    3. **Set dressing perimetral:** agrupaciones de vegetación, rocas y adornos estrictamente fuera de los límites jugables (`boundsRadius` / `boundsHalfX/Z`), con control anti-oclusión en el cuadrante frontal `(+X, +Z)` de la cámara isométrica.
    4. **Horizonte aéreo:** nubes caricaturescas estilizadas desplazándose suavemente por el fondo.
    5. **Criaturas aéreas/periféricas animadas:** mariposas, aves, murciélagos, peces, dragones lejanos, drones, aviones de papel, globos, pétalos y luciérnagas con vuelos paramétricos y aleteo suave.
    6. **Partículas ambientales flotantes:** pool de partículas en 1 solo draw call con ascenso/descenso según la temática.
- **VFX cosmético de superficie (`VfxSystem.ts`):** color de polvo/nieve/arena/burbujas/migas al correr adaptado automáticamente al escenario activo (`setDustColor`).
- **Ajuste gráfico en vivo — Densidad ambiental (`index.html`, `UIManager.ts`, `GameApp.ts`):** nuevo selector en Configuración (`Automática`, `Mínima`, `Baja`, `Media`, `Alta`, `Ultra`) guardado en `localStorage` (`ch_ambient_density`) con reconstrucción en caliente sin reiniciar la partida.
- **Validación:** **68/68 pruebas unitarias** pasadas, `npm run build` con 0 errores y verificación visual en navegador (`La Granja`, `Hacienda Cafetera Colombiana`, `Reino Submarino` + selector `Densidad ambiental`) con **0 errores de consola/WebGL**.

## [1.1.0] - 2026-12-23
### Expansión a 28 Escenarios Jugables, 28 Bandas Sonoras, Cintas Transportadoras y Selector Categorizado
- **12 Escenarios Completamente Nuevos (17 al 28):**
  - **17. La Mansión Embrujada** (`HauntedMansionBuilder.ts`): interior de mansión de terror cómico con alfombra imperial, gran escalera doble, piano encantado animado, libros flotantes, espejos-portal, fantasmas y armarios encantados como corrales.
  - **28. Hacienda Cafetera Colombiana** (`CoffeeHaciendaBuilder.ts`): escenario insignia de **Yermain Games** con hacienda blanca de balcones coloridos, Palmas de Cera del Quindío, cafetales con cerezas rojas, secadero central, granos energizantes, Yipao colorido en ruta, guacamayas y casitas cafeteras como corrales.
  - **26. Cocina Gigante** (`GiantKitchenBuilder.ts`): escala diminuta con tostadora cromada impulsora, cucharas catapulta, mantequilla resbaladiza, leche, robot aspirador, gato gigante y canastas de huevos como corrales.
  - **19. Reino Submarino** (`UnderwaterKingdomBuilder.ts`): palacio de coral con perla luminosa, gravedad flotante, burbujas ascendentes, chorros impulsores, medusas y conchas marinas gigantes como corrales.
  - **25. Habitación de Juguetes** (`ToyRoomBuilder.ts`): alfombra infantil, castillo de bloques, pelotas gigantes trampolín, tren de juguete, lápices gigantes y cajas de juguetes como corrales.
  - **18. La Isla del Tesoro, 20. Estación Espacial, 21. Aldea Ninja, 22. Fábrica de Robots, 23. Bosque Encantado, 24. Reino de los Dragones y 27. Mina de Oro** (`AdventureWorldsBuilder.ts`, `FantasySciFiWorldsBuilder.ts`).
- **Nueva mecánica física de Cintas Transportadoras (`conveyors` en `SimulationWorld.ts`):** cintas activas con inversión periódica de dirección para *Fábrica de Robots* y *Mina de Oro*.
- **28 Bandas Sonoras Exclusivas (`ScenarioTracks.ts`) y Audio Ambiental (`SoundManager.ts`):** incluyendo bambuco colombiano, jazz cómico, clavecín de misterio, koto pentatónico y synth orbital.
- **Selector Categorizado de 28 Escenarios (`MenuFlow.ts`, `index.html`):** 9 categorías filtrables (*Todos, Naturaleza, Aventura, Fantasía, Terror cómico, Ciencia ficción, Urbano, Festividades, Mundos gigantes*) + botón **🎲 Aleatorio**.
- **Identidad Yermain Games:** animación de perrito **French Poodle** en splash, Menú Principal y Créditos.
- **Pruebas y validación:** **67/67 pruebas unitarias pasadas**, `npm run build` con 0 errores y verificación visual en navegador de los 5 escenarios insignia nuevos con 0 errores de consola/WebGL.

## [1.0.0] - 2026-12-22
### Rediseño Artístico y Funcional de Todos los Escenarios — Etapas 4 y 5 (16 de 16 Completos)
- **Escenario 11 — Viejo Oeste (`WildWestBuilder.ts`):** Pueblo fronterizo con calle principal polvorienta, pozo central, carretas saltables, cactus saguaro, bolas de maleza rodantes, Saloon y **establos del oeste** como corrales.
- **Escenario 12 — Reino de los Dulces (`CandyKingdomBuilder.ts`):** Mundo de repostería con suelo de glaseado y chispas, **pastel central gigante con rampas de galleta**, **4 gelatinas rebotadoras**, charcos de chocolate pegajoso, piruletas gigantes y **casas de galleta de jengibre** como corrales.
- **Escenario 13 — Valle Jurásico (`JurassicValleyBuilder.ts`):** Valle prehistórico selvático con **esqueleto gigante de dinosaurio**, **3 géiseres termales impulsores**, huevos gigantes, helechos, dinosaurio animado en el borde norte y **refugios de piedra prehistórica** como corrales.
- **Escenario 14 — Desierto Egipcio (`EgyptianDesertBuilder.ts`):** Zona arqueológica con **pirámide escalonada central con 4 escalinatas**, oasis lateral, obeliscos con punta dorada, **pasadizos ocultos (portales dorados)**, grandes pirámides en el horizonte y **pequeños templos egipcios con columnas** como corrales.
- **Escenario 15 — Granja Embrujada (`HauntedFarmBuilder.ts`):** Aldea nocturna de terror cómico con **árbol encantado gigante central**, camino de piedra, calabazas iluminadas, lápidas, fantasmas flotantes animados, **portales espectrales** y **mansiones góticas embrujadas** como corrales.
- **Escenario 16 — Navidad en la Granja (`ChristmasFarmBuilder.ts`):** Aldea navideña nevada con **gigantesco árbol de Navidad iluminado** con estrella giratoria, pista de hielo circular, regalos gigantes saltables, **trineo de Santa sobrevolando el cielo** y **casitas navideñas nevadas** como corrales.
- **Cierre integral:** `SceneRegistry.ts` enruta los **16 escenarios** (conservando **La Granja** intacta como referencia), minimapa 2D y audio ambiental adaptados para los 16, **66/66 pruebas unitarias pasadas**, `npm run build` con 0 errores y verificación visual real en navegador de cada escenario nuevo.

## [0.9.0] - 2026-12-22
### Rediseño Artístico y Funcional de Escenarios — Cierre Etapa 2 y Etapa 3 Completa
- **Escenario 07 — Invasión Extraterrestre (`AlienInvasionBuilder.ts`):** Base espacial circular futurista con circuitos neón, nave nodriza OVNI flotante con rayo tractor central impulsor, **4 portales cuánticos funcionales** con cooldown anti-bucle, torres de plasma, ovnis patrulla, planetas anillados y **cápsulas espaciales** como corrales.
- **Escenario 08 — Isla Tropical (`TropicalIslandBuilder.ts`):** Isla circular paradisíaca rodeada de océano turquesa animado, playa de arena dorada, vegetación selvática, laguna turquesa lateral, quiosco tiki central, palmeras con cocos, sombrillas playeras, muelle de madera y **cabañas de palma** como corrales.
- **Escenario 09 — Los Tejados (`RooftopsBuilder.ts`):** Azotea urbana de concreto con parapeto de ladrillo sobre una ciudad de rascacielos (altura controlada en primer plano para cero oclusión de cámara), azotea central elevada con rampas metálicas, **4 ventiladores industriales giratorios impulsores**, tanques de agua clásicos y **casetas de azotea** como corrales.
- **Escenario 10 — Parque de Diversiones (`AmusementParkBuilder.ts`):** Plaza de feria circular con **carrusel giratorio central funcional** (arrastre tangencial suave + caballitos animados), **4 trampolines elásticos**, Rueda de la Fortuna giratoria, Carpa de Circo y **casetas de feria con globos** como corrales.
- **Minimapa 2D, audio ambiental y pruebas (`UIManager.ts`, `SoundManager.ts`, `SimulationWorld.test.ts`):** Minimapa adaptado a los 10 escenarios rediseñados, efectos ambientales propios, **65/65 pruebas unitarias pasadas** y verificación visual real en navegador con 0 errores.

## [Sin publicar] - Rama `spec-02-escenario-castillo-encantado`
### Escenario 06 — El Castillo Encantado rediseñado (SPEC 02)
- **Arena propia** (`buildCastleMap`, `castle.ts`, `CastleBuilder.ts`): patio cuadrado de 36 a 60 unidades de semilado según participantes, cuatro cuadrantes con muros y puertas, plaza de piedra pulida y un foso encantado que rodea el salón del trono con la gallina dorada.
- **Torreones** como corrales (`castle-tower`, hasta 12) con escaleras de acceso y rampa de subida.
- **Mecánicas:** el foso hace soltar las gallinas y aturde; cuatro puentes levadizos se alzan por turnos (14 s de ciclo, aviso de 2 s, 4 s alzados, nunca más de dos a la vez); niebla fantasmal cada 60 s (aviso de 3 s, 15 s activa) que espesa la niebla sin bloquear el movimiento. Bots y gallinas ambientales esquivan el foso y cruzan por puentes libres.
- **Escena y efectos:** agua del foso con shader de destellos, antorchas animadas, cristales y hadas, puentes con farolillos rojos de aviso, muralla con almenas instanciadas y mallas estáticas fusionadas por material; variante `low` sin shader.
- **Audio y HUD:** goteo del foso, cadenas y campanada (`AUDIO_CATALOG.md`); minimapa con foso y puentes (parpadeo en aviso) y avisos breves.
- **Pruebas:** nuevo `castle.test.ts` (21 pruebas) con partida de 12 bots; 64 pruebas del repositorio pasan.

## [Sin publicar] - Rama `feat/escenario-volcan`
### Escenario 05 — El Volcán rediseñado
- **Arena radial propia** (sin río ni puente de La Granja): isla central con la gallina dorada, lago de lava con 3 puentes en rampa y anillo exterior, adaptada a 2–12 participantes.
- **Refugios de basalto** como corrales, templo ancestral, arcos de roca, gran volcán en erupción, mar de lava, cristales, árboles carbonizados.
- **Mecánicas:** la lava hace rebotar y soltar gallinas; 5 géiseres que lanzan; zonas calientes anunciadas. Bots y gallinas esquivan la lava.
- Minimapa, niebla/luz rojiza y sonidos de burbujeo y retumbo.

## [0.8.0] - 2026-12-19
### Rediseño Artístico y Funcional de Escenarios — Etapa 1
- **Arquitectura modular de escenarios (`farmMap.ts`, `terrain.ts`, `physics.ts`, `SceneRegistry.ts`):** Soporte nativo para arenas sin río/puente (`hasRiver`, `hasBridge`), dimensiones rectangulares/alargadas (`boundsHalfX`, `boundsHalfZ`), rampas transitables (`ramps`), zonas de superficie (`surfaceZones`: hielo resbaladizo, nieve profunda, cubierta mojada) y estilos temáticos de corral (`corralStyle`), conservando **La Granja** 100% intacta.
- **Escenario 02 — Granja Congelada (`FrozenVillageBuilder.ts`):** Aldea invernal radial alrededor de un lago congelado irregular central con shader GLSL de hielo y grietas animadas, **iglús temáticos** como corrales, gran cabaña alpina con humo animado, pinos nevados instanciados, muñecos de nieve, faroles cálidos, cristales de hielo y montañas nevadas.
- **Escenario 04 — Barco Pirata (`PirateShipBuilder.ts`):** Gran galeón pirata navegando sobre un océano animado con shader GLSL de olas y espuma, proa con bauprés, alcázar de popa con timón, escaleras transitables, mástil central con vela hinchada, cañones, cofres del tesoro, barriles rodantes, gaviotas, islas lejanas y **camarotes piratas** como corrales.
- **Escenario 03 — Tren de Carga (`CargoTrainBuilder.ts`):** Tren de vapor en movimiento con locomotora detallada y vapor animado, vagones de carga interconectados, ruedas giratorias, plataforma elevada central con rampas, paisaje exterior en desplazamiento continuo (vías, traviesas, postes, pinos y montañas), arco de túnel periódico y **vagones de transporte animal** como corrales.
- **Minimapa 2D y audio ambiental temático (`UIManager.ts`, `SoundManager.ts`):** Minimapa adaptado a la forma real de cada escenario (lago helado, galeón en el mar, vagones sobre el cañón) y efectos ambientales específicos (campanilla helada, oleaje marino, traqueteo rítmico de rieles).
- **Pruebas y verificación visual:** **32/32 pruebas unitarias** pasadas, `npm run build` con 0 errores y validación visual en navegador de los 3 escenarios.

## [0.7.0] - 2026-12-16
### Yermain Games, Selección Online Visual, 24 Personajes, 16 Escenarios + Música y Soporte Táctil Completo
- **Identidad oficial `Yermain Games` (Etapa 3):** Logotipo SVG escalable permanente en el Menú Principal (*Creado por Yermain Games*), splash animado del estudio (`Yermain Games PRESENTA`, 2.6 s, omitible) antes del intro cartoon y modal oficial de **Créditos**.
- **Selección de personajes online (Etapa 1):** Nuevo **Selector Visual de Personajes** (`CharacterPickerModal.ts`) con retratos, estadísticas y selección en 1 clic para **anfitrión e invitados**, botón **CAMBIAR PERSONAJE** en sala de espera y regla autoritativa de **Personajes repetidos** (`Permitidos / Exclusivos por equipo / Exclusivos por partida`).
- **Compatibilidad táctil completa (Etapa 2):** 3 modalidades de movimiento (*Joystick fijo*, *Joystick flotante* y *Deslizamiento continuo*), multitáctil real con `pointerId` + `setPointerCapture`, modo zurdo, carrera automática táctil, vibración háptica, prevención de zoom accidental y zonas seguras móviles.
- **24 Personajes jugables (Etapa 4):** Incorporados los personajes 13–24 (*Ramón, Tocino, Coco, Rufino, Conde Plumón, Jacinto, Capitán Corral, Ramiro, Chispitas, Don Frijolito, Mapache Pepe y Margarita*) con habilidades reales y sprites cartoon 2.5D diferenciados.
- **16 Escenarios + 16 Bandas Sonoras Exclusivas (Etapas 5 y 6):** Ampliado el catálogo a los 16 escenarios con paleta, mecánicas físicas propias (baja gravedad espacial, viento, suelo elástico, hielo deslizante), música procedural exclusiva por escenario, botón **Escuchar música** en el selector y gestión móvil de `AudioContext`.
- **Pruebas y documentación (Etapa 7):** **30/30 pruebas unitarias** pasadas y catálogos documentados (`CHARACTER_CATALOG.md`, `SCENARIO_CATALOG.md`, `AUDIO_CATALOG.md`, `MOBILE_SUPPORT.md`).

## [0.6.0] - 2026-12-16
### Gran Torneo, Modo Cooperativo Defiende tu Granja y Corrección de Build en Render
- **Modo Cooperativo *Defiende tu granja* (`defend-farm`):** Corral compartido para todos los jugadores, oleadas progresivas de **zorros invasores** con sprite cartoon 2.5D, repulsión con dash (`F`) o carrera (+2 pts cooperativos) y rescate de gallinas.
- **Gran Torneo (`TournamentController`):** Botón en Menú Principal + modal de configuración (3 o 5 rondas, 4 a 12 participantes), rotación automática de modalidades y escenarios, tabla acumulativa por posición y botón de avance de ronda.
- **Corrección de despliegue en Render (`render.yaml`):** Actualizado `buildCommand` a `npm install --include=dev && npm run build` para garantizar que `typescript`, `vite`, `@types/node` y `@types/three` se instalen aunque `NODE_ENV=production` esté activo, y excluidos `*.test.ts` de `tsc -b`.
- **Pruebas:** Ampliadas a **26/26 pruebas unitarias** (`SimulationWorld.test.ts` + `RoomManager.test.ts`).

## [0.5.0] - 2026-12-16
### Eventos Aleatorios, 11 Objetos Cómicos y 12 Personajes Jugables
- **Los 12 personajes jugables completos:** Incorporados **Merlín** (*Truco de Intercambio*), **Tornillo** (*Propulsor Turbo*), **Barbanegra** (*Garfio Ladrón*), **Zork** (*Rayo Tractor*), **Bruno** (*Aullido Feroz*), **Don Clodomiro** (*Disfraz Emplumado* que evita asustar gallinas), **Profesor Cacareo** (*Señuelo Sonoro*) y **Doña Paca** (*Escudo de Mandil*), cada uno con sprite cartoon 2.5D original, habilidad y selección en 1 clic (offline y online).
- **6 nuevos objetos cómicos (11 en total):** `mud` (charco de barro), `pie` (pastelazo), `flour` (saco de harina), `featherTornado` (tornado de plumas), `trampoline` (trampolín elástico) y `boxingGlove` (guante de boxeo).
- **Motor de Eventos Aleatorios (8 eventos + 5 perfiles):** *¡Escape masivo!*, *¡Festival dorado!*, *¡Gravedad lunar!*, *¡Velocidad extrema!*, *¡Apagón en la granja!*, *¡Gallinas gigantes!*, *¡Tornado de plumas!* e *¡Intercambio de corrales!*, sincronizados en offline y online con banner superior no intrusivo y restauración automática al finalizar.
- **Pruebas:** Ampliadas a **25/25 pruebas unitarias** (`SimulationWorld.test.ts` + `RoomManager.test.ts`).

## [0.4.0] - 2026-12-16
### Multijugador Online Autoritativo y Salas Privadas (Etapa 5)
- **Servidor autoritativo Socket.IO (`apps/server`):** `RoomManager.ts` + servidor HTTP/Socket.IO en puerto `3001` (`npm run dev:server`), ejecutando la simulación headless `SimulationWorld` a 60 Hz y transmitiendo snapshots autoritativos a 20 Hz.
- **Salas privadas y permisos:** Códigos de 6 caracteres, PIN opcional, enlaces de invitación (`?room=CODE`), control de anfitrión (iniciar, expulsar, revancha), transferencia automática de anfitrión al desconectarse y soporte hasta **12 participantes** con relleno opcional de bots.
- **Modo espectador y reconexión:** Espectadores con vista panorámica sin consumir cupos activos; reconexión mediante `sessionToken` en `sessionStorage` conservando identidad y puntuación; deduplicación por secuencia y anti-spam (75 paquetes/s).
- **Interfaz online (`apps/client`):** `OnlineClient.ts` + `OnlineLobbyUI.ts`, botón **Multijugador online** habilitado en el Menú Principal, modal de creación/unión y Sala de Espera sincronizada.
- **Pruebas:** Ampliadas a **22/22 pruebas unitarias** (`apps/server/src/RoomManager.test.ts` + `packages/simulation/src/SimulationWorld.test.ts`) y verificación end-to-end en navegador con 0 errores de consola.

## [0.3.0] - 2026-12-16
### Presentación, Menús, 6 Modalidades, Granja Congelada y Hasta 12 Participantes (Etapas 1–4 y 6–7)
- **Presentación animada (Bloque A):** Secuencia animada (~9 s, omitible con clic/toque/Espacio/Enter) con sprites reales, estampida, logotipo *¡LADRONES DE GALLINAS! · ¡Atrapa, roba y corre!* y gallina dorada.
- **Menú Principal y Partida Rápida (Bloques B y C):** Menú sobre *La Granja* animada en vivo, Partida Rápida en 1 clic, Cómo jugar, Configuración y Asistente de Configuración Progresiva con persistencia en `localStorage`.
- **Soporte hasta 12 participantes (Bloque E):** `createScaledFarmMap()` escala dinámicamente el terreno, corrales (2–12, incluyendo impares) y gallinas (6–36), con HUD compacto Top-3 + jugador local y **Minimapa 2D en vivo**.
- **6 Modalidades jugables (Bloque D):** *Todos contra todos*, *Guerra de granjas*, *El gran robo*, *La gallina de oro*, *Carrera de gallinas* y *La gallina explosiva*.
- **Segundo escenario completo y clima (Bloque G):** **Granja Congelada** (nieve, río helado resbaladizo con baja fricción), más selector de hora del día (Día/Atardecer/Noche) y clima (Despejado/Lluvia/Nieve).
- **Pruebas:** Ampliadas a **17/17 pruebas unitarias** cubriendo 2, 4, 7 y 12 participantes y todas las modalidades.

## [0.2.0] - 2026-12-16
### Primer Hito Jugable Integral (Fases 3, 4, 5, 6 inicial, 7 y Podio)
- **IA completa de gallinas (Fase 3):** Percepción visual/auditiva, steering behaviors (`Flee`, `Separation`, `Cohesion`, `Wander`, `Hide`), 8 perfiles de personalidad, recuperación de atascos, 12 gallinas con reposición progresiva, Gallo Bravo territorial y Pollito seguidor.
- **Ciclo completo de partida (Fase 4):** Cuenta regresiva de 5 s, temporizador de 3 minutos con avisos de 30 s y 10 s, captura/transporte/entrega en los 4 corrales sin duplicación y finalización idempotente.
- **Enfrentamientos e Inestabilidad (Fase 5):** Empujones/Dash jugador-jugador con inestabilidad acumulativa (0–100%+, pérdida de gallinas, *tumble* e inmunidad post-caída) y 5 objetos interactivos (`banana`, `speedBoots`, `shield`, `magnet`, `egg`).
- **4 Personajes con Habilidades (Fase 6):** Pancho (Doble Abrazo + carga doble), Lola (Lluvia de Maíz), Billy (Lazo Relámpago) y Kuro (Bomba de Humo / invisibilidad).
- **3 Bots competitivos (Fase 7):** Lola, Billy y Kuro con Utility AI, navegación consciente del puente central, personalidades y 5 niveles de dificultad seleccionables.
- **HUD de 4 Jugadores y Podio (Fase 15):** Marcador superior con Pancho, Lola, Billy, Kuro y reloj `03:00`, indicadores de habilidad/inestabilidad, podio de resultados con reconocimientos reales y botón **¡Revancha!**.
- **Audio Web Audio API:** Música country multicapa de 64 pasos, cacareos, pisadas/salpicaduras, fanfarrias y controles de volumen independientes.

## [0.1.5] - 2026-12-16
### Rediseño artístico integral (Fase 2.5)
- Nueva cámara **Isométrica Panorámica** ortográfica (45° rombo, 38° elevación) como vista predeterminada, conservando 3ra persona y panorámica.
- Terreno orgánico con textura de detalle + vertex colors + flora instanciada (`InstancedMesh` para hierba 3D, flores, piedras de camino, hongos, juncos y cerca perimetral).
- Río curvo con anchura variable, shader GLSL de agua turquesa con ondas, espuma en orillas y nenúfares con flores.
- Puente de madera arqueado con tablones redondeados, barandillas curvas (`TubeGeometry`), cuerdas y clavos decorativos coincidiendo con el arco físico.
- 4 gallineros rediseñados (Rojo, Azul, Amarillo, Morado) con tejas estilizadas, cama de paja, emblema 3D de gallina y banderines.
- Rediseño del Granero Rojo (zócalo de piedra, crucetas en X, tejas, cúpula) y Molino (base de piedra, aspas de celosía).
- Rediseño de cultivos (maíz con hojas curvas, calabazas lobuladas con tallo, zanahorias con penacho, tomates y lechugas) y árboles con copas orgánicas.
- Rediseño cartoon de Pancho (sombrero `LatheGeometry`, bigote exuberante, sonrisa, ojos con brillo, anillo indicador en el suelo) y de las gallinas (cuerpo esculpido `LatheGeometry`, abanico de cola, dedos estilizados y gallina dorada).
- Sistema VFX con Object Pooling (polvo al correr, salpicaduras, plumas, destellos dorados y mariposas).
- Iluminación indirecta IBL (`RoomEnvironment`) + luz solar cálida + relleno suave.
- HUD cartoon minimalista con retrato SVG original de Pancho, icono SVG de gallina, menú único de configuración y controles táctiles con iconos SVG.
- Cargador `AssetLoader` (`GLTFLoader`) listo para modelos `.glb` externos.

## [0.1.0] - 2026-12-16
### Añadido (Fases 0, 1 y 2)
- Estructura monorepo (`apps/client`, `apps/server`, `packages/shared`, `packages/game-config`, `packages/simulation`, `packages/network`, `assets`, `docs`).
- Simulación headless determinista a 60 Hz con paso fijo, acumulador limitado e interpolación de estados.
- Escenario 3D completo *La Granja* (terreno, caminos, río animado, puente transitable, granero rojo, molino giratorio, 4 corrales con colores/símbolos y gallineros, cultivos, fardos saltables, props y fondo montañoso).
- Personaje jugable Pancho con animaciones procedurales, movimiento 360° relativo a cámara, salto con coyote time y jump buffer, y colisiones sólidas.
- 4 gallinas ambientales provisionales con reacción de huida.
- Cámara 3D elevada con seguimiento amortiguado, transparencia de oclusores y modo panorámico.
- Controles de teclado/ratón, controles multitáctiles con joystick virtual y soporte Gamepad API.
- HUD adaptable, panel de diagnóstico F3 con wireframe de colisiones y 5 perfiles de calidad gráfica.
- Pruebas unitarias Vitest y documentación permanente del proyecto.
