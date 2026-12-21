# SCENARIO_CATALOG — ¡Ladrones de Gallinas! (Yermain Games)

**Versión:** `0.7.0` · **Total de escenarios jugables:** 16 (compatibles de 2 a 12 participantes, equipos y multijugador online).

| # | Escenario | Mecánica Especial | Distribución | Estado |
|---|---|---|---|---|
| 01 | **La Granja** | Río que ralentiza + puente central rápido | Dos bandas norte/sur separadas por río con puente | Implementado y probado (arte base completo) |
| 02 | **Granja Congelada** | Río helado deslizante (baja fricción) + nieve | Aldea radial alrededor de un lago helado | Implementado y probado |
| 03 | **Tren de Carga** | Ráfagas de viento laterales en saltos | Lineal alargada en vagones | Implementado y probado (tema + física + música) |
| 04 | **Barco Pirata** | Corrientes marinas y viento costero | Cubierta alargada con alcázar y castillo de proa elevados | Implementado y probado (tema + física + música) |
| 05 | **El Volcán** | Corrientes térmicas (+12% salto) + río de lava | Anillos concéntricos: isla, lago de lava con puentes y anillo exterior | Implementado y probado (tema + física + música) |
| 06 | **Castillo Encantado** | Patio medieval de piedra y foso | Cuatro torres + patio: cuadrantes con muros y foso central con puentes levadizos | Rediseñado (spec 02): pendiente de prueba visual y online |
| 07 | **Invasión Extraterrestre** | Baja gravedad espacial (68%) | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 08 | **Isla Tropical** | Arena dorada, agua turquesa y brisa marina | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 09 | **Los Tejados** | Viento urbano de altura + saltos ágiles | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 10 | **Parque de Diversiones** | Suelo elástico festivo (+18% salto) | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 11 | **Viejo Oeste** | Cañón arenoso y remolinos de viento | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 12 | **Reino de los Dulces** | Gelatinas elásticas (+20% salto) y río de chocolate | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 13 | **Valle Jurásico** | Selva prehistórica con impulso de géiseres | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 14 | **Desierto Egipcio** | Dunas doradas, oasis y viento del desierto | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 15 | **Granja Embrujada** | Noche embrujada con gravedad flotante (90%) | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |
| 16 | **Navidad en la Granja** | Hielo festivo deslizante + nieve animada | Genérica (La Granja), pendiente de rediseño | Implementado y probado (tema + física + música) |

> **Nota honesta de arte:** *La Granja* y *Granja Congelada* cuentan con geometría base completa; los escenarios 03–16 poseen paleta visual diferenciada, cielo propio, mecánicas físicas reales y música exclusiva, quedando listos para recibir props 3D dedicados (vagones, pirámides, ovnis, palmeras) en fases artísticas futuras.

---

## Rediseño: El Volcán (rama `feat/escenario-volcan`)
- **Estado:** implementado, pendiente de aprobación del usuario.
- **Distribución:** radial: isla central, lago de lava en anillo con 3 puentes, anillo exterior circular (radio 34–55).
- **Corrales:** refugios de basalto con fachada, tejado, braseros y emblema del dueño.
- **Mecánicas:** lava (rebote + soltar gallinas), géiseres (ciclo de 7 s), zonas calientes (ciclo de 12 s, aviso de 2,5 s).
- **Efectos:** shader de lava, erupción con bombas y humo, brasas, niebla rojiza.
- **Audio:** música propia existente + burbujeo y retumbos.
- **Pruebas:** `volcano.test.ts` (6), capturas en Chrome con 4 y 12 participantes.
- **Pendiente:** prueba online entre dispositivos, rendimiento medido en móvil, opciones para desactivar peligros.
