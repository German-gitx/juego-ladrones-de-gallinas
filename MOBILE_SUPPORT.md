# MOBILE_SUPPORT — ¡Ladrones de Gallinas! (Yermain Games)

**Versión:** `0.7.0`

## Controles táctiles implementados (`InputManager.ts`)
- **Detección automática:** `navigator.maxTouchPoints > 0` y media query `(pointer: coarse)`, alternable en vivo sin reiniciar la partida.
- **3 modalidades de movimiento seleccionables (guardadas en `localStorage`):**
  - **Modalidad A — Joystick fijo:** 360° en esquina inferior izquierda (o derecha en modo zurdo).
  - **Modalidad B — Joystick flotante:** aparece donde el jugador toca la zona de movimiento y se oculta al soltar.
  - **Modalidad C — Deslizamiento continuo:** desliza sobre el lienzo libre y mantén el dedo apoyado para continuar caminando; al soltar se detiene sin interferir con botones.
- **Multitáctil real:** seguimiento independiente por `pointerId` con `setPointerCapture`, `pointercancel`, `lostpointercapture`, `blur` y `visibilitychange`.
- **Personalización:** modo zurdo (espejado), carrera automática táctil, vibración háptica (`navigator.vibrate`) y selector visual de personajes con desplazamiento táctil.
- **Prevención de zoom accidental:** `touch-action: none` y `user-select: none` aplicados al lienzo y controles táctiles sin bloquear el scroll de los modales.
- **Zonas seguras y orientación:** soporte `env(safe-area-inset-*)` y aviso amable de orientación horizontal en pantallas verticales estrechas.
- **Audio móvil:** suspensión y reanudación automática de `AudioContext` en `visibilitychange`.

> **Nota de validación:** Las pruebas realizadas en esta sesión corresponden a pruebas unitarias y emulación de viewport móvil en navegador de escritorio; la validación final en hardware físico (iPhone 13 / iPad 11" / iPad 13" / Android) debe realizarse directamente sobre los dispositivos físicos desplegados en Render.
