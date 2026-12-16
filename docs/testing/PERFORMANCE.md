# Rendimiento y Optimización

## Perfiles gráficos implementados (`QualityManager`)
- **Automático (`auto`):** Evalúa el FPS real promedio en ventanas de 2.5 s y ajusta el nivel efectivo (`low` ↔ `medium` ↔ `high` ↔ `ultra`) para evitar caídas sostenidas sin oscilar bruscamente.
- **Bajo (`low`):** DPR máx. `1.0`, sombras desactivadas, balanceo de vegetación desactivado.
- **Medio (`medium`):** DPR máx. `1.35`, mapa de sombras `1024×1024`, balanceo activado.
- **Alto (`high`):** DPR máx. `1.75`, mapa de sombras `2048×2048`, balanceo activado.
- **Ultra (`ultra`):** DPR máx. `2.0`, mapa de sombras `2048×2048`, mayor distancia de niebla.

## Panel de diagnóstico (`F3`)
Muestra métricas reales medidas en ejecución: FPS suavizado, tiempo de fotograma, simulación (60 Hz), físicas, IA, renderizado, conteo de entidades/gallinas/bots, draw calls, triángulos, texturas activas y memoria JS (`performance.memory` únicamente si el navegador la expone; de lo contrario `N/D`).
