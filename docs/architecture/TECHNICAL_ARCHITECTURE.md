# Arquitectura Técnica — ¡Ladrones de Gallinas!

## 1. Principios de diseño
- **Separación estricta de responsabilidades:** La simulación (`packages/simulation`) no importa Three.js ni APIs del DOM. Puede ejecutarse en Node.js (pruebas Vitest y futuro servidor autoritativo) exactamente igual que en el navegador.
- **Paso de tiempo fijo (60 Hz):** `SimulationWorld.advance(frameDt)` usa un acumulador con paso `1/60 s` y un máximo de `5` subpasos por fotograma, devolviendo `alpha ∈ [0, 1]` para interpolar posición y rotación en el renderizado.
- **Configuración orientada a datos:** Personajes, tipos de gallinas y geometría lógica de *La Granja* viven en `packages/game-config`.

## 2. Decisión sobre el motor de físicas (Fases 0–2)
Aunque el plan general contempla **Rapier 3D**, para la primera entrega se implementó un solucionador cinemático determinista propio en `packages/simulation/src/physics.ts` (cápsula contra terreno continuo, tablero/rampas del puente, cajas AABB y cilindros con soporte de superficies caminables y doble pasada anti-atascos).

**Justificación técnica:**
1. Ejecución 100% síncrona y determinista tanto en Node.js/Vitest como en el navegador, sin inicialización asíncrona de WASM ni problemas de empaquetado.
2. Cero enganches en las transiciones entre rampas del puente y terreno.
3. Permite renderizar exactamente los mismos colliders como wireframe de depuración desde el panel F3.
4. Queda aislado en `physics.ts` para evaluar Rapier 3D en la Fase 5 si las colisiones de proyectiles/objetos rígidos múltiples justifican el costo de WASM.

## 3. Estructura de paquetes
- `@chicken-heist/shared`: Tipos base, utilidades matemáticas, interpolación y PRNG Mulberry32.
- `@chicken-heist/game-config`: Datos de personajes, gallinas y mapa `DEFAULT_FARM_CONFIG`.
- `@chicken-heist/simulation`: Terreno, colisiones, movimiento de jugadores y gallinas ambientales.
- `@chicken-heist/network`: Contratos de paquetes para Fase 7.
- `@chicken-heist/client`: Renderizado Three.js, cámara, entrada multiplataforma, HUD y calidad gráfica.
- `@chicken-heist/server`: Punto de entrada base para el servidor autoritativo Node.js.
