# Estrategia de Pruebas y QA

## Pruebas unitarias automatizadas (Vitest)
Ubicadas en `packages/simulation/src/SimulationWorld.test.ts` y ejecutables con `npm test`:
1. Inicialización headless de Pancho y las 4 gallinas ambientales.
2. Consistencia de velocidad y distancia recorrida a 30, 60, 90 y 120 FPS.
3. Colisión sólida contra el Granero Rojo (sin penetración).
4. Salto con gravedad y aterrizaje estable.
5. Cruce del puente central sobre el río sin entrar en el agua.
6. Ralentización del movimiento al vadear el río fuera del puente.
7. Reacción de huida de gallinas ambientales y respeto de límites de la granja.
8. Reinicio limpio e idempotente del escenario.

## Pruebas futuras (Playwright)
En fases posteriores se añadirán pruebas E2E en navegador para flujos de partida completa, HUD en móvil/escritorio y multijugador.
