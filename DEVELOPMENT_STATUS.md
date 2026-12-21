# DEVELOPMENT_STATUS — ¡Ladrones de Gallinas! (`Chicken Heist!`)

**Última actualización:** 2026-12-19  
**Versión actual:** `0.8.0` — **Rediseño Artístico y Funcional de Escenarios — Etapa 1 (Arquitectura Modular + Granja Congelada, Barco Pirata y Tren de Carga)**

## 1. Estado real por Etapa
| Etapa | Estado | Implementación verificada |
|---|---|---|
| **Rediseño Escenarios — Etapa 1 (Granja Congelada, Barco Pirata, Tren de Carga)** | ✅ Completada y verificada visualmente | Arquitectura modular (`SceneRegistry.ts`, `hasRiver`, `hasBridge`, `boundsHalfX/Z`, `surfaceZones`, `ramps`, `corralStyle`), **La Granja** intacta como referencia; **Granja Congelada** (lago helado central con shader, iglús, cabaña con humo, nieve profunda), **Barco Pirata** (galeón sobre océano animado, escaleras a popa/proa, mástil, cañones, camarotes-corral, balanceo marino) y **Tren de Carga** (locomotora de vapor con humo, vagones interconectados, ruedas giratorias, paisaje en movimiento y túnel periódico); minimapa 2D y paisaje sonoro adaptados |
| **Rediseño Escenarios — El Volcán** | 🟡 En revisión (rama `feat/escenario-volcan`) | `VolcanoBuilder.ts` + `volcano.ts`; falta que el usuario lo juegue y prueba online entre dos dispositivos |
| **Rediseño Escenarios — El Castillo Encantado (SPEC 02)** | 🟡 En revisión (rama `spec-02-escenario-castillo-encantado`) | `CastleBuilder.ts` + `castle.ts`; foso, puentes levadizos y niebla fantasmal; falta verlo en pantalla, medir FPS (30 con 12 en `low`) y probar online |
| **Rediseño Escenarios — Etapas 2–5 (Invasión, Isla, Tejados, Parque, Oeste, Dulces, Jurásico, Egipto, Embrujada, Navidad)** | ⏳ Pendiente | Conservan música, paleta y mecánicas físicas previas; pendientes sus constructores 3D espaciales exclusivos |
| **Etapa 1 (Presentación, Menú Principal y Partida Rápida)** | ✅ Completada | Intro animada (~9 s, omitible con clic/toque/Espacio/Enter) usando sprites reales + Menú Principal sobre La Granja 3D viva + Partida Rápida en 1 clic |
| **Etapa 2 (Asistente Progresivo, Personajes, Escenarios, Reglas)** | ✅ Completada | `MenuFlow.ts`: asistente con opciones condicionales (equipos solo en Guerra de granjas, objetivo solo en Carrera, nieve solo en Granja Congelada), selector 1-clic de Pancho/Lola/Billy/Kuro, presets y guardado local `localStorage` |
| **Etapa 3 (Hasta 12 Participantes + Escalado Dinámico + Minimapa)** | ✅ Completada | `createScaledFarmMap()` genera arenas escaladas (hasta `halfSize: 68`), 2–12 corrales dinámicos (incluyendo impares como 3, 5, 7, 9, 11), hasta 36 gallinas, HUD compacto Top-3 + jugador local y **Minimapa 2D en vivo** |
| **Etapa 4 (6 Modalidades Jugables)** | ✅ Completada | **Todos contra todos**, **Guerra de granjas (equipos)**, **El gran robo** (robo en corrales enemigos sin duplicar puntos), **La gallina de oro**, **Carrera de gallinas** y **La gallina explosiva** |
| **Etapa 6 (Clima y Hora del Día)** | ✅ Completada | Día soleado / Atardecer / Noche + partículas de Lluvia y Nieve |
| **Etapa 7 (Segundo Escenario Completo)** | ✅ Completada | **Granja Congelada** con terreno nevado, río congelado resbaladizo (baja fricción) y nevada |
| **Etapa 5 (Multijugador Online Socket.IO y Salas Privadas)** | ✅ Completada | Servidor autoritativo Socket.IO (`apps/server`, 60 Hz sim / 20 Hz snapshots) en `:3001`, salas privadas con código de 6 caracteres y PIN opcional, enlaces de invitación `?room=CODE`, sala de espera sincronizada, control de anfitrión (configurar, expulsar, iniciar, revancha, transferencia automática), hasta 12 participantes + relleno con bots, modo espectador, reconexión por `sessionToken`, deduplicación de secuencia y anti-spam |
| **Etapa 8 (Torneo, Cooperativo, Personajes 5–12 y Escenarios)** | 🟡 En progreso | **Personajes 5–12**, **11 objetos**, **8 eventos aleatorios**, **Defiende tu granja (coop con zorros)** y **Gran Torneo** completados; pendientes Campaña individual y escenarios 3–12 |

## 2. Pruebas automatizadas (`npm test`)
- **32/32 pruebas unitarias pasadas**:
  - `packages/simulation/src/SimulationWorld.test.ts` (24 pruebas): simulaciones completas de 2 a **12 participantes**, todas las modalidades (incluida *Defiende tu granja*), **11 objetos cómicos**, **eventos aleatorios**, **los 24 personajes y sus habilidades**, **los 16 escenarios** y la **arquitectura espacial propia de Granja Congelada, Barco Pirata y Tren de Carga**.
  - `apps/server/src/RoomManager.test.ts` (8 pruebas): salas privadas con PIN, hasta 12 jugadores + espectadores, `HOST_PASSWORD` HMAC, selección de personaje para anfitrión/invitados, exclusividad y conservación en partida.
