# Rendimiento y Optimización

## Perfiles gráficos implementados (`QualityManager`)
- **Automático (`auto`):** Evalúa el FPS real promedio en ventanas de 2.5 s y ajusta el nivel efectivo (`low` ↔ `medium` ↔ `high` ↔ `ultra`) para evitar caídas sostenidas sin oscilar bruscamente.
- **Bajo (`low`):** DPR máx. `1.0`, sombras desactivadas, balanceo de vegetación desactivado.
- **Medio (`medium`):** DPR máx. `1.35`, mapa de sombras `1024×1024`, balanceo activado.
- **Alto (`high`):** DPR máx. `1.75`, mapa de sombras `2048×2048`, balanceo activado.
- **Ultra (`ultra`):** DPR máx. `2.0`, mapa de sombras `2048×2048`, mayor distancia de niebla.

## Panel de diagnóstico (`F3`)
Muestra métricas reales medidas en ejecución: FPS suavizado, tiempo de fotograma, simulación (60 Hz), físicas, IA, renderizado, conteo de entidades/gallinas/bots, draw calls, triángulos, texturas activas y memoria JS (`performance.memory` únicamente si el navegador la expone; de lo contrario `N/D`).

## Castillo Encantado — presupuesto de la escena (`CastleBuilder.ts`)
Medido en seco (sin navegador) construyendo la escena con `buildCastleScene` y recorriendo el grafo de Three.js. Las mallas estáticas (torres, pilares, escaleras, muros, muralla, montañas) se fusionan por material al construir; las almenas van en una sola `InstancedMesh`. Quedan sueltas las mallas animadas (llamas, cristales, hadas, agua) y las ocultables por la cámara (muros y tejados).

| Participantes | Mallas | Instanciadas | Triángulos | Luces dinámicas | Sprites | Materiales shader |
| --- | --- | --- | --- | --- | --- | --- |
| 4 | 158 | 1 | 10 596 | 1 | 4 | 1 |
| 8 | 210 | 1 | 13 948 | 1 | 8 | 1 |
| 12 | 262 | 1 | 17 300 | 1 | 12 | 1 |

Antes de fusionar eran 280 / 376 / 472 mallas (4 / 8 / 12 participantes).

Partículas: 340 de ambiente (modo `magic`) más 24 hadas; en `low` se dibujan 170 y 12.

Variantes por calidad (`enableSway` falso, es decir `low`):
- El agua del foso usa un material estándar simple en lugar del shader.
- Las llamas quedan fijas (sin animación de escala).
- Se apaga la luz puntual del altar.
- Se muestra la mitad de las hadas y de las partículas de ambiente.

**FPS: pendiente de medir.** Esta medición no incluye FPS reales. Falta comprobar con `F3` el objetivo de 30 FPS con 12 participantes en `low` en un navegador (preferiblemente en un móvil de gama media) y anotar aquí el valor.
