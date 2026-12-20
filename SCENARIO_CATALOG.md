# SCENARIO_CATALOG — ¡Ladrones de Gallinas! (Yermain Games)

**Versión:** `0.7.0` · **Total de escenarios jugables:** 16 (compatibles de 2 a 12 participantes, equipos y multijugador online).

| # | Escenario | Mecánica Especial | Estado |
|---|---|---|---|
| 01 | **La Granja** | Río que ralentiza + puente central rápido | Implementado y probado (arte base completo) |
| 02 | **Granja Congelada** | Río helado deslizante (baja fricción) + nieve | Implementado y probado |
| 03 | **Tren de Carga** | Ráfagas de viento laterales en saltos | Implementado y probado (tema + física + música) |
| 04 | **Barco Pirata** | Corrientes marinas y viento costero | Implementado y probado (tema + física + música) |
| 05 | **El Volcán** | Corrientes térmicas (+12% salto) + río de lava | Implementado y probado (tema + física + música) |
| 06 | **Castillo Encantado** | Patio medieval de piedra y foso | Implementado y probado (tema + física + música) |
| 07 | **Invasión Extraterrestre** | Baja gravedad espacial (68%) | Implementado y probado (tema + física + música) |
| 08 | **Isla Tropical** | Arena dorada, agua turquesa y brisa marina | Implementado y probado (tema + física + música) |
| 09 | **Los Tejados** | Viento urbano de altura + saltos ágiles | Implementado y probado (tema + física + música) |
| 10 | **Parque de Diversiones** | Suelo elástico festivo (+18% salto) | Implementado y probado (tema + física + música) |
| 11 | **Viejo Oeste** | Cañón arenoso y remolinos de viento | Implementado y probado (tema + física + música) |
| 12 | **Reino de los Dulces** | Gelatinas elásticas (+20% salto) y río de chocolate | Implementado y probado (tema + física + música) |
| 13 | **Valle Jurásico** | Selva prehistórica con impulso de géiseres | Implementado y probado (tema + física + música) |
| 14 | **Desierto Egipcio** | Dunas doradas, oasis y viento del desierto | Implementado y probado (tema + física + música) |
| 15 | **Granja Embrujada** | Noche embrujada con gravedad flotante (90%) | Implementado y probado (tema + física + música) |
| 16 | **Navidad en la Granja** | Hielo festivo deslizante + nieve animada | Implementado y probado (tema + física + música) |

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
