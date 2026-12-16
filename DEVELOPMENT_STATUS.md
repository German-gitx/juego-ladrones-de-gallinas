# DEVELOPMENT_STATUS — ¡Ladrones de Gallinas! (`Chicken Heist!`)

**Última actualización:** 2026-12-16  
**Versión actual:** `0.7.0` — **Actualización Integral Yermain Games (Etapas 1–7: Selección Online, Táctil Completo, 24 Personajes, 16 Escenarios y 16 Bandas Sonoras)**

## 1. Estado real por Etapa (Sección 33)
| Etapa | Estado | Implementación verificada |
|---|---|---|
| **Etapa 1 (Presentación, Menú Principal y Partida Rápida)** | ✅ Completada | Intro animada (~9 s, omitible con clic/toque/Espacio/Enter) usando sprites reales + Menú Principal sobre La Granja 3D viva + Partida Rápida en 1 clic |
| **Etapa 2 (Asistente Progresivo, Personajes, Escenarios, Reglas)** | ✅ Completada | `MenuFlow.ts`: asistente con opciones condicionales (equipos solo en Guerra de granjas, objetivo solo en Carrera, nieve solo en Granja Congelada), selector 1-clic de Pancho/Lola/Billy/Kuro, presets y guardado local `localStorage` |
| **Etapa 3 (Hasta 12 Participantes + Escalado Dinámico + Minimapa)** | ✅ Completada | `createScaledFarmMap()` genera arenas escaladas (hasta `halfSize: 68`), 2–12 corrales dinámicos (incluyendo impares como 3, 5, 7, 9, 11), hasta 36 gallinas, HUD compacto Top-3 + jugador local y **Minimapa 2D en vivo** |
| **Etapa 4 (6 Modalidades Jugables)** | ✅ Completada | **Todos contra todos**, **Guerra de granjas (equipos)**, **El gran robo** (robo en corrales enemigos sin duplicar puntos), **La gallina de oro**, **Carrera de gallinas** y **La gallina explosiva** |
| **Etapa 6 (Clima y Hora del Día)** | ✅ Completada | Día soleado / Atardecer / Noche + partículas de Lluvia y Nieve |
| **Etapa 7 (Segundo Escenario Completo)** | ✅ Completada | **Granja Congelada** con terreno nevado, río congelado resbaladizo (baja fricción) y nevada |
| **Etapa 5 (Multijugador Online Socket.IO y Salas Privadas)** | ✅ Completada | Servidor autoritativo Socket.IO (`apps/server`, 60 Hz sim / 20 Hz snapshots) en `:3001`, salas privadas con código de 6 caracteres y PIN opcional, enlaces de invitación `?room=CODE`, sala de espera sincronizada, control de anfitrión (configurar, expulsar, iniciar, revancha, transferencia automática), hasta 12 participantes + relleno con bots, modo espectador, reconexión por `sessionToken`, deduplicación de secuencia y anti-spam |
| **Etapa 8 (Torneo, Cooperativo, Personajes 5–12 y Escenarios)** | 🟡 En progreso | **Personajes 5–12**, **11 objetos**, **8 eventos aleatorios**, **Defiende tu granja (coop con zorros)** y **Gran Torneo** completados; pendientes Campaña individual y escenarios 3–12 |

## 2. Pruebas automatizadas (`npm test`)
- **30/30 pruebas unitarias pasadas**:
  - `packages/simulation/src/SimulationWorld.test.ts` (23 pruebas): simulaciones completas de 2 a **12 participantes**, todas las modalidades (incluida *Defiende tu granja*), **11 objetos cómicos**, **eventos aleatorios**, **los 24 personajes y sus habilidades** y **los 16 escenarios**.
  - `apps/server/src/RoomManager.test.ts` (7 pruebas): salas privadas con PIN, hasta 12 jugadores + espectadores, `HOST_PASSWORD` HMAC, selección de personaje para anfitrión/invitados, exclusividad y conservación en partida.
