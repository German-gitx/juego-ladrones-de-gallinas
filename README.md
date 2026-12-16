# 🐔 ¡Ladrones de Gallinas! (`Chicken Heist!`)

**Versión actual:** `0.4.0` (Fases 0–7 + Etapas 1–7, incluyendo Multijugador Online Autoritativo Socket.IO)  
**Tipo:** Videojuego independiente multijugador 3D (web primero, preparado para escritorio y móvil)  
**Dirección artística:** Cartoon 3D estilizado con cámara elevada dinámica

## 🚀 Instalación y ejecución

Requisitos: **Node.js 20+ LTS** y **npm 10+**.

```bash
# 1. Instalar dependencias
npm install

# 2. Ejecutar servidor multijugador local (http://localhost:3001)
npm run dev:server

# 3. Ejecutar cliente en desarrollo local (http://localhost:5173)
npm run dev

# 4. Compilar versión de producción (TypeScript + Vite)
npm run build

# 5. Ejecutar versión de producción unificada (juego + multijugador en el mismo puerto)
npm start

# 6. Ejecutar pruebas automatizadas (Vitest)
npm test
```

## ☁️ Despliegue en Render

El repositorio incluye [`render.yaml`](./render.yaml) para desplegar **el juego 3D y el servidor multijugador Socket.IO juntos** en un único Web Service de Render (compatible con el plan gratuito):

1. En [Render Dashboard](https://dashboard.render.com/), haz clic en **New + → Blueprint** (o **Web Service**) y conecta este repositorio de GitHub.
2. Si usas **Blueprint**, Render leerá automáticamente `render.yaml`.
3. Si lo creas manualmente como **Web Service**, usa:
   - **Runtime:** `Node`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
   - **Environment Variable (opcional recomendada):** `HOST_PASSWORD` = tu contraseña secreta de anfitrión. Cuando está configurada, solo el anfitrión puede entrar al menú principal y crear salas; los invitados abren directamente el enlace `?room=CODIGO` sin necesidad de contraseña y solo pueden unirse a esa sala.
4. Una vez desplegado, abre la URL `https://<tu-servicio>.onrender.com`, inicia sesión como anfitrión, crea una sala y comparte el enlace de invitación (`?room=CODIGO`) con tus amigos.

### Acceso desde otro dispositivo en la red local (LAN)
1. Ejecuta `npm run dev:lan`.
2. Vite mostrará la URL `Network: http://<TU_IP_LOCAL>:5173/`.
3. Abre esa dirección desde el navegador de tu teléfono o tableta conectada al mismo Wi-Fi.
4. Si el firewall de Windows lo solicita, permite el acceso al puerto `5173` en redes privadas.

## 🎮 Controles

| Acción | Computador | Celular / Tableta | Mando (Gamepad) |
|---|---|---|---|
| Moverse (360°) | `W A S D` o Flechas | Joystick virtual izquierdo | Stick izquierdo |
| Saltar | `Espacio` | Botón **Saltar** | Botón A / Cruz |
| Correr | `Shift` | Botón **Correr** | RB / RT |
| Empujar | `F` | Botón **Empujar** | Botón B / Círculo |
| Acción / Habilidad | `E` / `Q` | Botones **Acción** / **Habilidad** | X / Y |
| Rotar cámara | Arrastrar con ratón | Arrastrar sobre el escenario | — |
| Zoom | Rueda del ratón | — | — |
| Recentrar cámara | `C` o botón 🎯 | Botón 🎯 | — |
| Cámara panorámica | `V` o botón 📷 | Botón 📷 | — |
| Panel diagnóstico | `F3` o botón 📊 | Botón 📊 | — |
| Pausa / Ayuda | `Esc` o botón ❓ | Botón ❓ | — |

## 📁 Estructura del repositorio

- `apps/client`: Cliente web 3D (Three.js + Vite + HUD + controles multiplataforma).
- `apps/server`: Base del servidor autoritativo Node.js (preparado para Fase 7).
- `packages/shared`: Tipos compartidos, matemáticas deterministas y PRNG.
- `packages/game-config`: Configuración por datos de personajes, gallinas y mapa *La Granja*.
- `packages/simulation`: Simulación headless a 60 Hz sin dependencias de Three.js ni del navegador.
- `packages/network`: Contratos de paquetes de red preparados para Fase 7.
- `assets/`: Carpeta preparada para modelos glTF/GLB, texturas, audio y efectos.
- `docs/`: Documentación permanente del proyecto.

## 📚 Documentación

- [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md)
- [CHANGELOG.md](./CHANGELOG.md)
- [Hoja de ruta](./docs/DEVELOPMENT_ROADMAP.md)
- [Diseño del juego (GDD)](./docs/game-design/GAME_DESIGN_DOCUMENT.md)
- [Arquitectura técnica](./docs/architecture/TECHNICAL_ARCHITECTURE.md)
- [Dirección de arte](./docs/art-direction/ART_DIRECTION.md)
- [Diseño de IA](./docs/architecture/AI_DESIGN.md)
- [Diseño multijugador](./docs/architecture/MULTIPLAYER_DESIGN.md)
- [Rendimiento](./docs/testing/PERFORMANCE.md)
- [Pruebas y QA](./docs/testing/TESTING.md)
- [Licencias de recursos](./docs/art-direction/ASSET_LICENSES.md)
