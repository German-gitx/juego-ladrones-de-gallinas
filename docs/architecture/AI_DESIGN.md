# Diseño de Inteligencia Artificial (Gallinas y Bots)

## Estado actual (v0.1.0 — Provisional)
En `packages/simulation/src/ambientChickens.ts` operan 4 gallinas ambientales con una máquina de estados sencilla (`idle`, `peck`, `wander`, `alert`, `flee`) para validar escala, animación y percepción de proximidad frente a Pancho.

## Planificación Fase 3 (IA completa de gallinas)
- Máquina de estados ampliada (reposo, picotear, explorar, sospecha, alerta, huida, pánico, salto, escondite, agrupación, capturada, transportada, encerrada, escape).
- Steering behaviors: `Flee`, `Wander`, `Separation`, `Cohesion`, `Alignment`, `Obstacle Avoidance`.
- Percepción espacial con línea de visión, memoria temporal y actualización escalonada.
- Atributos de personalidad por gallina (valentía, curiosidad, nerviosismo, velocidad, sociabilidad).

## Planificación Fase 6 (Bots competitivos)
- Utility AI + máquinas de estados + pathfinding sobre cuadrícula/NavMesh.
- 5 niveles de dificultad (Principiante a Experto) y 6 personalidades (Recolector, Agresivo, Defensor, Oportunista, Estratega, Caótico) sin ventajas injustas de información oculta.
