# Diseño Multijugador (Preparado para Fase 7)

## Arquitectura objetivo
- **Servidor autoritativo en Node.js + Socket.IO** (`apps/server`) ejecutando el mismo paquete `@chicken-heist/simulation` que el cliente.
- Contratos de entrada y snapshots ya iniciados en `packages/network/src/index.ts`.
- Soporte planificado para salas privadas con código/enlace/PIN, 2–12 participantes, anfitrión, reconexión y espectadores.
- Técnicas de red planificadas: client-side prediction, server reconciliation con números de secuencia, snapshot interpolation y límites de frecuencia de entrada.
