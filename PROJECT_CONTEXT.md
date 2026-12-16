# PROJECT_CONTEXT — ¡Ladrones de Gallinas! (Chicken Heist!)

> Documento vivo diseñado para que cualquier desarrollador o agente de IA retome el proyecto sin perder decisiones previas.

## 1. Visión del producto
Videojuego independiente multijugador 3D cartoon estilizado, competitivo y familiar. Los jugadores persiguen, capturan, transportan, protegen y roban gallinas en escenarios interactivos usando habilidades, empujones y físicas cómicas. Web-first (navegadores modernos), preparado para escritorio y móviles.

## 2. Estado actual
- **Versión:** `0.4.0`
- **Etapas completadas:** Fases 0–7 + Etapas 1–7 (Presentación animada, Menú Principal, Asistente Progresivo, 2–12 participantes con escalado dinámico y minimapa, 6 modalidades jugables, **Granja Congelada** + clima/hora del día, y **Multijugador Online Autoritativo** con Socket.IO y salas privadas).
- **Siguiente etapa:** Etapa 8 (Gran Torneo, Campaña individual, personajes 5–12 y escenarios adicionales).

## 3. Funcionalidades implementadas
- Monorepo npm workspaces con TypeScript estricto (`composite` + project references).
- Simulación headless determinista a 60 Hz (`packages/simulation`) desacoplada de Three.js y del DOM.
- Terreno esculpido con colinas accesibles, caminos de tierra, río animado (que ralentiza al jugador) y puente de madera transitable con rampas suaves y barandillas.
- Granero rojo, molino con aspas giratorias, 4 corrales diferenciados por color/símbolo con gallineros y banderines, cultivos (maíz, calabazas, zanahorias), fardos de heno saltables, barriles, carretas, rocas, árboles, arbustos, flores, montañas y nubes.
- Personaje jugable **Pancho** con rig procedural cartoon (animaciones de reposo, parpadeo, caminar, correr, saltar, caer, aterrizar, empujar y sombrero reactivo).
- 4 gallinas ambientales provisionales (`common`, `sprinter`, `chubby`, `golden`) con estados `idle`, `peck`, `wander`, `alert` y `flee`.
- Cámara 3D elevada (inclinación 33°, FOV 52°) con órbita 360°, zoom, recentrado, transparencia de obstáculos oclusores y modo panorámico.
- Controles multiplataforma: teclado/ratón, controles multitáctiles con joystick virtual y botones, y soporte Gamepad API.
- Panel de diagnóstico `F3` (FPS, tiempos reales de frame/sim/físicas/IA/render, draw calls, triángulos, texturas, memoria JS si el navegador la expone, wireframe de colisiones 3D) y 5 perfiles de calidad (`auto`, `low`, `medium`, `high`, `ultra`).

## 4. Funcionalidades pendientes
- Fase 3: IA avanzada de gallinas (steering behaviors, percepción con línea de visión, agrupación, personalidades, plumas).
- Fase 4: Captura, transporte en brazos, entrega en corrales, puntuación, temporizador y partida completa *Todos contra todos*.
- Fase 5: Empujones físicos, sistema de inestabilidad acumulativa, objetos cómicos y habilidades de Pancho, Lola, Billy y Kuro.
- Fase 6: Bots competitivos con Utility AI y 5 niveles de dificultad.
- Fase 7: Multijugador autoritativo con Socket.IO, salas por código, predicción y reconciliación.
- Fases 8–10: Escenarios adicionales, eventos aleatorios, audio Web Audio API con narrador, podio y optimización final.

## 5. Tecnologías y decisiones arquitectónicas
- **TypeScript 5.7 (strict)** + **Vite 6** + **Three.js 0.174** + **Vitest 3**.
- **Físicas en Fase 0–2:** Solucionador cinemático determinista propio en `packages/simulation/src/physics.ts` (cápsula contra terreno, puente, AABB y cilindros con techos caminables y 2 pasadas anti-atascos). Se eligió frente a inicializar WASM de Rapier 3D en esta entrega para garantizar ejecución síncrona, 100% determinista entre Node/Vitest y navegador, sin artefactos en uniones del puente y con cero asignaciones por tick. La interfaz queda desacoplada para integrar Rapier 3D en Fase 5 si las físicas de objetos rígidos lo requieren.
- **Recursos 3D:** Todos los modelos actuales son procedimentales compuestos en Three.js (provisionales), preparados para sustituirse por `.glb` en `/assets/models/`.

## 6. Comandos de ejecución
- `npm install`
- `npm run dev` (cliente Vite en `http://localhost:5173`)
- `npm run dev:server` (servidor multijugador Socket.IO en `http://localhost:3001`)
- `npm run build`
- `npm test`

## 7. Problemas conocidos / Limitaciones
- No se adjuntó archivo de imagen física para la referencia artística "Opción C"; la dirección visual se implementó fielmente a partir de las especificaciones escritas de las secciones 3, 5, 6 y 7.
- Sin sistema de audio aún (programado para Fase 9).
- Las acciones `E` (capturar) y `Q` (habilidad) registran entrada pero su mecánica jugable se implementará en Fases 4 y 5.
