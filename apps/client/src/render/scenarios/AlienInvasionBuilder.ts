import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
} from './ScenarioSharedHelpers.js';

function createSciFiDeckTexture(repeatX = 10, repeatY = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b2238';
  ctx.fillRect(0, 0, 256, 256);

  // Paneles metálicos con borde neón sutil
  ctx.strokeStyle = '#2d3a5e';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.strokeRect(128, 4, 124, 124);
  ctx.strokeRect(4, 128, 124, 124);

  // Líneas de circuito cian
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 64);
  ctx.lineTo(96, 64);
  ctx.lineTo(116, 84);
  ctx.moveTo(148, 192);
  ctx.lineTo(232, 192);
  ctx.stroke();

  // Puntos luminosos en esquinas
  ctx.fillStyle = 'rgba(155, 93, 229, 0.5)';
  for (const [x, y] of [
    [16, 16],
    [240, 16],
    [16, 240],
    [240, 240],
  ]) {
    ctx.beginPath();
    ctx.arc(x!, y!, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 07 — INVASIÓN EXTRATERRESTRE (Rediseño Integral)
 * Base espacial circular futurista suspendida en el espacio:
 * - Plataforma metálica circular con circuitos neón, bandas aceleradoras y 4 portales cuánticos.
 * - Nave nodriza OVNI gigante flotando sobre el centro con rayo tractor luminoso animado.
 * - Cápsulas espaciales con cúpula de energía como corrales temáticos.
 * - Torres de plasma, ovnis patrulla, planetas con anillos y campo estelar exterior.
 */
export function buildAlienInvasionScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'AlienInvasionWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20260707);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();

  const radius = map.boundsRadius ?? map.halfSize - 1;
  const portalRings: { mesh: THREE.Mesh; speed: number }[] = [];
  const patrolUfos: { group: THREE.Group; radius: number; height: number; speed: number; phase: number }[] = [];
  const plasmaCores: { mesh: THREE.Mesh; phase: number }[] = [];

  // -------------------------------------------------------------------------
  // 1. PLATAFORMA ESPACIAL CIRCULAR PRINCIPAL + ANILLO DE NEÓN PERIMETRAL
  // -------------------------------------------------------------------------
  const deckTex = tracker.trackTex(createSciFiDeckTexture(12, 12));
  const deckMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.42, metalness: 0.55 })
  );
  const hullMetalMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x26314f, roughness: 0.38, metalness: 0.72 })
  );
  const neonCyanMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
  );
  const neonVioletMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xc77dff })
  );

  // Disco principal de la base espacial
  const platform = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.4, radius + 3.2, 3.2, 48)),
    deckMat
  );
  platform.position.y = -1.6;
  platform.receiveShadow = true;
  group.add(platform);

  // Borde exterior de neón cian
  const rimTorusGeo = tracker.trackGeo(new THREE.TorusGeometry(radius + 1.2, 0.38, 10, 64));
  rimTorusGeo.rotateX(Math.PI / 2);
  const rimTorus = new THREE.Mesh(rimTorusGeo, neonCyanMat);
  rimTorus.position.y = 0.1;
  group.add(rimTorus);

  // Anillos concéntricos luminosos en la cubierta
  for (const rRing of [5.2, radius * 0.44]) {
    const rGeo = tracker.trackGeo(new THREE.RingGeometry(rRing - 0.25, rRing + 0.25, 48));
    rGeo.rotateX(-Math.PI / 2);
    const rMesh = new THREE.Mesh(
      rGeo,
      tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      )
    );
    rMesh.position.y = 0.04;
    group.add(rMesh);
  }

  // Bandas aceleradoras de energía (coinciden con map.surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const strip = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(zObj.rx * 2, zObj.rz * 2)),
      tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
      )
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(zObj.x, 0.05, zObj.z);
    group.add(strip);
  }

  // -------------------------------------------------------------------------
  // 2. NAVE NODRIZA SUSPENDIDA + RAYO TRACTOR CENTRAL
  // -------------------------------------------------------------------------
  const mothership = new THREE.Group();
  mothership.position.set(0, 19.5, 0);

  const saucerBody = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(8.5, 11.5, 2.2, 32)),
    hullMetalMat
  );
  const saucerDome = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(5.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x39ff88,
        emissive: 0x0ea85a,
        emissiveIntensity: 0.7,
        roughness: 0.15,
        transparent: true,
        opacity: 0.85,
      })
    )
  );
  saucerDome.position.y = 0.9;
  const saucerRing = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(10.6, 0.42, 8, 36)),
    neonVioletMat
  );
  saucerRing.rotation.x = Math.PI / 2;
  mothership.add(saucerBody, saucerDome, saucerRing);
  group.add(mothership);

  // Cono translúcido del rayo de abducción central (no bloquea visibilidad)
  const beamMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x39ff88,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const beamCone = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(1.8, 4.6, 19.2, 24, 1, true)),
    beamMat
  );
  beamCone.position.y = 9.6;
  group.add(beamCone);

  const beamPad = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(4.4, 32)),
    tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
    )
  );
  beamPad.rotation.x = -Math.PI / 2;
  beamPad.position.y = 0.06;
  group.add(beamPad);

  // -------------------------------------------------------------------------
  // 3. PORTALES CUÁNTICOS EMPAREJADOS
  // -------------------------------------------------------------------------
  for (const portal of map.portals ?? []) {
    const pGroup = new THREE.Group();
    pGroup.position.set(portal.x, 0.08, portal.z);
    const pMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: portal.colorHex, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    const outerRing = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(portal.radius, 0.22, 8, 28)),
      pMat
    );
    outerRing.rotation.x = Math.PI / 2;
    const innerDisc = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(portal.radius * 0.85, 24)),
      tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: portal.colorHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
      )
    );
    innerDisc.rotation.x = -Math.PI / 2;
    const archRing = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(portal.radius * 0.9, 0.15, 8, 24)),
      pMat
    );
    archRing.position.y = 1.6;
    pGroup.add(outerRing, innerDisc, archRing);
    group.add(pGroup);
    portalRings.push({ mesh: archRing, speed: 2.2 });
  }

  // -------------------------------------------------------------------------
  // 4. TORRES DE ENERGÍA ALIENÍGENAS
  // -------------------------------------------------------------------------
  for (const col of map.cylinderColliders) {
    const pylon = new THREE.Group();
    pylon.position.set(col.x, 0, col.z);
    const base = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(col.radius * 0.72, col.radius, 3.6, 8)),
      hullMetalMat
    );
    base.position.y = 1.8;
    base.castShadow = true;
    const core = new THREE.Mesh(
      tracker.trackGeo(new THREE.OctahedronGeometry(1.15, 0)),
      neonVioletMat
    );
    core.position.y = 4.9;
    pylon.add(base, core);
    group.add(pylon);
    plasmaCores.push({ mesh: core, phase: rng() * Math.PI * 2 });
  }

  // -------------------------------------------------------------------------
  // 5. CÁPSULAS ESPACIALES COMO CORRALES TEMÁTICOS
  // -------------------------------------------------------------------------
  for (const corral of map.corrals) {
    const pod = new THREE.Group();
    pod.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    pod.rotation.y = gateRot;

    const teamNeonMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: corral.colorHex,
        emissive: corral.colorHex,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      })
    );

    // Cápsula metálica trasera con cúpula de energía translúcida
    const backPod = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(2.8, 3.2, 2.2, 16)),
      hullMetalMat
    );
    backPod.position.set(0, 1.1, -1.8);
    backPod.castShadow = true;
    pod.add(backPod);
    occludableMeshes.push(backPod);

    const canopy = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(2.75, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: corral.colorHex,
          emissive: corral.colorHex,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.72,
          roughness: 0.15,
        })
      )
    );
    canopy.position.set(0, 2.15, -1.8);
    pod.add(canopy);

    // Barreras de energía laterales del corral
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8)), hullMetalMat);
      post.position.set(side * (corral.halfX - 0.35), 0.75, corral.halfZ - 0.5);
      const beam = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.16, 0.22, corral.halfZ * 1.6)),
        teamNeonMat
      );
      beam.position.set(side * (corral.halfX - 0.35), 1.05, 0.4);
      pod.add(post, beam);
    }

    // Antena baliza + emblema flotante
    const antenna = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 2.6, 8)), hullMetalMat);
    antenna.position.set(0, 5.4, -1.8);
    pod.add(antenna);

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.1, -1.8);
    pod.add(badge);

    group.add(pod);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // -------------------------------------------------------------------------
  // 6. PLANETAS LEJANOS, CAMPO ESTELAR Y OVNIS PATRULLANDO
  // -------------------------------------------------------------------------
  const planet1 = new THREE.Group();
  planet1.position.set(-78, -8, -72);
  const p1Body = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(14, 20, 16)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x7b2cbf, roughness: 0.7 }))
  );
  const p1Ring = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(21, 1.8, 6, 36)),
    tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.55 }))
  );
  p1Ring.rotation.x = Math.PI * 0.38;
  planet1.add(p1Body, p1Ring);
  group.add(planet1);

  const planet2 = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(10, 18, 14)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf72585, roughness: 0.75 }))
  );
  planet2.position.set(84, -4, -60);
  group.add(planet2);

  // Estrellas flotando alrededor del abismo espacial
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = rng() * Math.PI * 2;
    const d = radius + 16 + rng() * 90;
    starPos[i * 3] = Math.cos(a) * d;
    starPos[i * 3 + 1] = -24 + rng() * 52;
    starPos[i * 3 + 2] = Math.sin(a) * d;
  }
  const starGeo = tracker.trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  group.add(
    new THREE.Points(
      starGeo,
      tracker.trackMat(new THREE.PointsMaterial({ color: 0xd9f9ff, size: 0.9, sizeAttenuation: true }))
    )
  );

  // 4 OVNIs pequeños patrullando el cielo
  for (let i = 0; i < 4; i++) {
    const ufo = new THREE.Group();
    const disc = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.0, 2.8, 0.7, 16)), hullMetalMat);
    const dome = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(1.2, 12, 8)), neonCyanMat);
    dome.position.y = 0.4;
    ufo.add(disc, dome);
    group.add(ufo);
    patrolUfos.push({
      group: ufo,
      radius: radius + 9 + i * 5,
      height: 11 + (i % 2) * 4,
      speed: 0.45 + i * 0.08,
      phase: i * 1.57,
    });
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      mothership.rotation.y = elapsed * 0.55;
      mothership.position.y = 19.5 + Math.sin(elapsed * 1.6) * 0.65;
      beamMat.opacity = 0.14 + Math.sin(elapsed * 3.8) * 0.06;

      for (const pr of portalRings) {
        pr.mesh.rotation.y = elapsed * pr.speed;
      }

      for (const pc of plasmaCores) {
        pc.mesh.rotation.y = elapsed * 1.8 + pc.phase;
        pc.mesh.position.y = 4.9 + Math.sin(elapsed * 2.5 + pc.phase) * 0.35;
      }

      for (const u of patrolUfos) {
        const a = elapsed * u.speed + u.phase;
        u.group.position.set(
          Math.cos(a) * u.radius,
          u.height + Math.sin(elapsed * 2.2 + u.phase) * 0.9,
          Math.sin(a) * u.radius
        );
        u.group.rotation.y = -a;
      }
    },
    setDebugCollidersVisible(visible: boolean): void {
      debugGroup.visible = visible;
    },
    dispose(): void {
      tracker.dispose();
    },
  };
}
