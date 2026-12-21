# AUDIO_CATALOG — ¡Ladrones de Gallinas! (Yermain Games)

**Versión:** `0.7.0` · **Motor:** Web Audio API procedural (`apps/client/src/audio/SoundManager.ts` + `ScenarioTracks.ts`)

## Bandas sonoras exclusivas por escenario (16 pistas originales)
Cada escenario dispone de su propia composición (escala, tempo, timbre principal, línea de bajo y progresión de acordes), con aceleración dinámica en los últimos 30/10 segundos y botón **Escuchar música** en el selector de escenarios:

1. **La Granja:** Amanecer en La Granja — Country banjo, guitarra y bajo caminante (64 pasos, original conservado).
2. **Granja Congelada:** Campanas de Escarcha — Celesta invernal y campanas.
3. **Tren de Carga:** Expreso Gallinero — Western acelerado y percusión rítmica.
4. **Barco Pirata:** Motín de las Plumas — Folk marinero con timbre acordeón.
5. **El Volcán:** Furia de Magma — Percusión volcánica y cuerdas graves.
6. **Castillo Encantado:** Vals del Torreón — Clavecín medieval misterioso.
7. **Invasión Extraterrestre:** Abducción Galáctica — Sintetizadores espaciales retro.
8. **Isla Tropical:** Cocos y Marimba — Ritmo caribeño alegre.
9. **Los Tejados:** Azotea Funky — Groove funk urbano.
10. **Parque de Diversiones:** Carrusel de Plumas — Música circense juguetona.
11. **Viejo Oeste:** Duelo al Mediodía — Guitarra western.
12. **Reino de los Dulces:** Azúcar y Caramelo — Pop instrumental brillante.
13. **Valle Jurásico:** Expedición Jurásica — Aventura orquestal.
14. **Desierto Egipcio:** Dunas del Faraón — Escala frigia/egipcia.
15. **Granja Embrujada:** Noche de Calabazas — Órgano cómico misterioso.
16. **Navidad en la Granja:** Villancico del Gallinero — Campanas navideñas.

> **Estado:** Todas las pistas son composiciones procedurales originales (sin copyright de terceros, 0 MB de descarga inicial). Para producción comercial avanzada pueden sustituirse opcionalmente por stems `.ogg/.mp3` masterizados.

## Ambiente y avisos propios (procedurales, 0 MB)
- **El Volcán:** burbujeo de lava y retumbo grave en el bucle de ambiente.
- **Castillo Encantado:**
  - **Goteo del foso:** gota que cae al agua, en el bucle de ambiente (volumen de ambiente).
  - **Cadenas:** tintineo metálico de ~1,4 s al empezar el aviso de cada puente levadizo (volumen de efectos). Baja con la distancia del jugador al puente.
  - **Campanada grave:** suena una vez al empezar el aviso de la niebla fantasmal (volumen de efectos).
  - La música actual («Vals del Torreón») se mantiene.

