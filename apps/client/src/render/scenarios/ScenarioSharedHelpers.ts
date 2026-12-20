import * as THREE from 'three';
import type { CorralConfig } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';

export interface ScenarioResourceTracker {
  trackGeo<T extends THREE.BufferGeometry>(g: T): T;
  trackMat<T extends THREE.Material>(m: T): T;
  trackTex<T extends THREE.Texture>(t: T): T;
  dispose(): void;
}

export function createResourceTracker(): ScenarioResourceTracker {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  return {
    trackGeo<T extends THREE.BufferGeometry>(g: T): T {
      geometries.push(g);
      return g;
    },
    trackMat<T extends THREE.Material>(m: T): T {
      materials.push(m);
      return m;
    },
    trackTex<T extends THREE.Texture>(t: T): T {
      textures.push(t);
      return t;
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

export function createWoodPlanksTexture(
  baseHex: string,
  grainHex: string,
  seamHex: string,
  repeatX = 4,
  repeatY = 4
): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      const planks = 6;
      const ph = h / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        // Slight per-plank brightness variation
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(0, y, w, ph);

        // Wood grain strokes
        ctx.strokeStyle = grainHex;
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 6; g++) {
          ctx.beginPath();
          const gy = y + 6 + (g / 6) * (ph - 12);
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.33, gy + Math.sin(i + g) * 3, w * 0.66, gy - Math.cos(i + g) * 3, w, gy);
          ctx.stroke();
        }

        // Plank horizontal seam
        ctx.fillStyle = seamHex;
        ctx.fillRect(0, y, w, 2.5);

        // Vertical butt joint + nail dots
        const jointX = ((i * 89 + 43) % (w - 40)) + 20;
        ctx.fillRect(jointX, y, 2, ph);
        ctx.fillStyle = 'rgba(20,16,12,0.55)';
        ctx.beginPath();
        ctx.arc(jointX - 6, y + ph * 0.3, 2.2, 0, Math.PI * 2);
        ctx.arc(jointX - 6, y + ph * 0.7, 2.2, 0, Math.PI * 2);
        ctx.arc(jointX + 8, y + ph * 0.3, 2.2, 0, Math.PI * 2);
        ctx.arc(jointX + 8, y + ph * 0.7, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    repeatX,
    repeatY
  );
}

export function createSnowGroundTexture(repeatX = 12, repeatY = 12): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#eef7ff');
      grad.addColorStop(0.5, '#e2f0fc');
      grad.addColorStop(1, '#d7eaf9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft wind-blown snow drifts & sparkles
      for (let i = 0; i < 36; i++) {
        const x = (i * 73) % w;
        const y = (i * 41) % h;
        const r = 18 + (i % 5) * 9;
        const rad = ctx.createRadialGradient(x, y, 1, x, y, r);
        rad.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(176,214,242,0.22)');
        rad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 60; i++) {
        ctx.fillRect((i * 59) % w, (i * 97) % h, 2, 2);
      }
    },
    repeatX,
    repeatY
  );
}

export function createMetalRivetsTexture(
  baseHex: string,
  stripeHex: string,
  repeatX = 2,
  repeatY = 2
): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = stripeHex;
      ctx.fillRect(0, h * 0.44, w, h * 0.12);

      // Panel seams
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();

      // Rivets
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let rx = 18; rx < w; rx += 32) {
        for (const ry of [14, h - 14]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    repeatX,
    repeatY
  );
}

export function createCorralDeliveryMarker(
  corral: CorralConfig,
  tracker: ScenarioResourceTracker,
  yOffset = 0.08
): THREE.Group {
  const marker = new THREE.Group();
  marker.position.set(corral.centerX, yOffset, corral.centerZ);

  // Glowing delivery floor pad
  const padGeo = tracker.trackGeo(new THREE.RingGeometry(Math.min(corral.halfX, corral.halfZ) * 0.62, Math.min(corral.halfX, corral.halfZ) * 0.84, 32));
  padGeo.rotateX(-Math.PI / 2);
  const padMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: corral.colorHex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  marker.add(new THREE.Mesh(padGeo, padMat));

  // Inner soft fill
  const innerGeo = tracker.trackGeo(new THREE.CircleGeometry(Math.min(corral.halfX, corral.halfZ) * 0.62, 28));
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: corral.colorHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    })
  );
  marker.add(new THREE.Mesh(innerGeo, innerMat));

  return marker;
}

export function createCorralFlagSprite(
  corral: CorralConfig,
  tracker: ScenarioResourceTracker
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Circular badge with thick white outline
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fillStyle = corral.colorCss;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Crisp symbol
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(corral.symbol, 64, 68);

  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = tracker.trackMat(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 2.3, 1);
  return sprite;
}

export function buildDebugCollidersGroup(
  map: FarmMapConfig,
  tracker: ScenarioResourceTracker
): THREE.Group {
  const debugGroup = new THREE.Group();
  debugGroup.visible = false;
  const wireMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0x00ff88, wireframe: true })
  );
  for (const b of map.boxColliders) {
    const geo = tracker.trackGeo(new THREE.BoxGeometry(b.halfX * 2, b.halfY * 2, b.halfZ * 2));
    const mesh = new THREE.Mesh(geo, wireMat);
    mesh.position.set(b.x, b.y, b.z);
    debugGroup.add(mesh);
  }
  for (const c of map.cylinderColliders) {
    const geo = tracker.trackGeo(new THREE.CylinderGeometry(c.radius, c.radius, c.halfY * 2, 14));
    const mesh = new THREE.Mesh(geo, wireMat);
    mesh.position.set(c.x, c.y, c.z);
    debugGroup.add(mesh);
  }
  return debugGroup;
}
