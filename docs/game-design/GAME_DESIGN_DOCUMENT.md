# Game Design Document (GDD) — ¡Ladrones de Gallinas!

## 1. Concepto central
Juego competitivo multijugador 3D en tercera persona con cámara elevada. Los jugadores compiten por capturar gallinas traviesas, transportarlas hasta su corral y defender o robar gallinas de sus rivales dentro de escenarios llenos de caos controlado y humor familiar.

## 2. Escenario inicial: La Granja
- **Distribución equilibrada:** Cuatro corrales (Rojo `★`, Azul `◆`, Verde `▲`, Amarillo `●`) ubicados simétricamente en los cuatro cuadrantes a igual distancia del puente central.
- **Río central:** Cruza de oeste a este; caminar por el agua ralentiza el movimiento al 56%.
- **Puente central:** Permite cruzar el río a velocidad normal mediante rampas suaves y barandillas protectoras.
- **Cultivos:** Maíz, calabazas y zanahorias; los cultivos detectan cuando el jugador se oculta dentro de ellos.
- **Obstáculos saltables:** Fardos de heno, barriles, carretas y rocas planas con superficies superiores caminables.

## 3. Personajes jugables (configurados por datos)
En `packages/game-config/src/characters.ts` se definieron los 10 personajes previstos (Pancho, Lola, Billy, Kuro, Merlín, Tornillo, Barbanegra, Zork, Bruno y Don Clodomiro). En v0.1.0 es jugable **Pancho, el granjero** (capacidad máxima: 2 gallinas).

## 4. Tipos de gallinas (configurados por datos)
Registrados en `packages/game-config/src/chickens.ts` con puntos, velocidades y penalizaciones configurables: común (1), velocista (2), gorda (3), dorada (5), escurridiza (3), agresiva (2), gallo bravo (3), pollito (1) y misteriosa (4).
