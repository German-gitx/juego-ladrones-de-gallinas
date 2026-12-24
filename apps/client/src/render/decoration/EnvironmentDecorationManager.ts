import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import {
  SCENARIO_DECORATION_PROFILES,
  type AmbientDensity,
  type CreatureKind,
  type GroundDetailKind,
  type ScenarioDecorationProfile,
} from './ScenarioDecorationProfiles.js';

interface AnimatedCreature {
  group: THREE.Group;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  centerX: number;
  centerZ: number;
  baseY: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  bobAmp: number;
  flapSpeed: number;
  kind: CreatureKind;
}

interface DriftingCloud {
  group: THREE.Group;
  speed: number;
  limitX: number;
  baseY: number;
  phase: number;
}

interface SwayingGarland {
  group: THREE.Group;
  phase: number;
}

interface GlowingLantern {
  bulb: THREE.Mesh;
  baseScale: number;
  phase: number;
}

function hashScenarioId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolveDensityMultiplier(density: AmbientDensity): number {
  switch (density) {
    case 'minimal':
      return 0.22;
    case 'low':
      return 0.48;
    case 'medium':
      return 0.75;
    case 'high':
      return 1.0;
    case 'ultra':
      return 1.35;
    case 'auto':
    default: {
      const isCompact =
        typeof window !== 'undefined' &&
        (window.innerWidth <= 900 || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
      return isCompact ? 0.68 : 1.0;
    }
  }
}

/**
 * Capa independiente de ambientación visual (Environment Art, Set Dressing & Ambient VFX).
 *
 * REGLAS DE ORO:
 * - 100% cliente-local y visual: CERO colisiones, CERO impacto en físicas, IA, rutas o red.
 * - Usa semilla visual independiente para no alterar el RNG de la simulación.
 * - Organizado en 6 capas visuales GPU-eficientes (InstancedMesh + Points).
 */
export class EnvironmentDecorationManager {
  public readonly group = new THREE.Group();
  private readonly profile: ScenarioDecorationProfile;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly creatures: AnimatedCreature[] = [];
  private readonly clouds: DriftingCloud[] = [];
  private readonly garlands: SwayingGarland[] = [];
  private readonly lanterns: GlowingLantern[] = [];
  private ambientParticles: THREE.Points | null = null;
  private particleSpeeds: Float32Array | null = null;
  private particleSpan = 60;

  constructor(
    private readonly map: FarmMapConfig,
    density: AmbientDensity = 'auto'
  ) {
    this.group.name = `EnvironmentDecoration_${map.scenarioId}`;
    this.profile = SCENARIO_DECORATION_PROFILES[map.scenarioId] ?? SCENARIO_DECORATION_PROFILES['la-granja'];

    const mult = resolveDensityMultiplier(density);
    const rng = createSeededRng(
      990001 + hashScenarioId(map.scenarioId) * 31 + Math.round(map.halfSize) * 17
    );

    this.buildLayer1GroundDetails(rng, mult);
    this.buildLayer2CorralAccents(rng, mult);
    this.buildLayer3PerimeterSetDressing(rng, mult);
    this.buildLayer4SkyClouds(rng, mult);
    this.buildLayer5AmbientCreatures(rng, mult);
    this.buildLayer6AmbientParticles(rng, mult);
  }

  public getFootstepDustColor(): number {
    return this.profile.footstepDustColor;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private getPlayableBounds(): { halfX: number; halfZ: number; radius: number | null } {
    return {
      halfX: this.map.boundsHalfX ?? this.map.halfSize,
      halfZ: this.map.boundsHalfZ ?? this.map.halfSize,
      radius: this.map.boundsRadius ?? null,
    };
  }

  private isInsidePlayable(x: number, z: number, margin: number): boolean {
    const b = this.getPlayableBounds();
    if (b.radius !== null) {
      return Math.hypot(x, z) < Math.max(2, b.radius - margin);
    }
    return Math.abs(x) < Math.max(2, b.halfX - margin) && Math.abs(z) < Math.max(2, b.halfZ - margin);
  }

  private isSafeGroundSpot(x: number, z: number): boolean {
    if (!this.isInsidePlayable(x, z, 1.6)) return false;

    // Evitar río central si el mapa tiene río
    if (this.map.hasRiver !== false && this.map.river) {
      const riverZ =
        this.map.river.centerZ +
        Math.sin(x * this.map.river.curveFrequency) * this.map.river.curveAmplitude;
      if (Math.abs(z - riverZ) < this.map.river.halfWidth + 1.4) return false;
    }

    // Evitar anillo de lava del volcán
    if (this.map.volcano) {
      const r = Math.hypot(x, z);
      if (r > this.map.volcano.innerRadius - 0.8 && r < this.map.volcano.outerRadius + 1.0) {
        return false;
      }
    }

    // Evitar foso del castillo
    if (this.map.castle) {
      const cheb = Math.max(Math.abs(x), Math.abs(z));
      if (cheb > this.map.castle.moatInnerHalf - 0.8 && cheb < this.map.castle.moatOuterHalf + 0.8) {
        return false;
      }
    }

    // Evitar interior de los corrales y zonas de entrega
    for (const c of this.map.corrals) {
      if (Math.abs(x - c.centerX) < c.halfX + 1.4 && Math.abs(z - c.centerZ) < c.halfZ + 1.4) {
        return false;
      }
    }

    return true;
  }

  private sampleSafeGroundY(x: number, z: number): number {
    if (this.map.volcano && Math.hypot(x, z) < this.map.volcano.innerRadius - 0.5) {
      return this.map.volcano.islandHeight + 0.04;
    }
    return 0.04;
  }

  private createGroundDetailGeometry(kind: GroundDetailKind): THREE.BufferGeometry {
    switch (kind) {
      case 'ice-crystal':
      case 'gold-nugget':
        return this.trackGeo(new THREE.OctahedronGeometry(0.24, 0));
      case 'coin-shell':
      case 'confetti':
      case 'urban-decal':
        return this.trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 8));
      case 'candy-crumb':
        return this.trackGeo(new THREE.SphereGeometry(0.2, 7, 5));
      case 'tech-bolt':
        return this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 6));
      case 'lava-crack':
        return this.trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
      case 'spooky-leaf':
      case 'fossil-fern':
      case 'coffee-petal':
      case 'flower-tuft':
      default:
        return this.trackGeo(new THREE.ConeGeometry(0.24, 0.26, 5));
    }
  }

  /**
   * CAPA 1: Micro-detalles atravesables sobre el suelo (InstancedMesh, 1–2 draw calls).
   */
  private buildLayer1GroundDetails(rng: () => number, mult: number): void {
    const count = Math.max(18, Math.round(115 * mult));
    const b = this.getPlayableBounds();
    const spanX = b.radius ?? b.halfX;
    const spanZ = b.radius ?? b.halfZ;

    const geo = this.createGroundDetailGeometry(this.profile.groundKind);
    const mat = this.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xffffff,
        emissive:
          this.profile.groundKind === 'lava-crack' || this.profile.groundKind === 'tech-bolt'
            ? new THREE.Color(this.profile.groundColors[0] ?? 0xff6600)
            : new THREE.Color(0x000000),
        emissiveIntensity:
          this.profile.groundKind === 'lava-crack' ? 0.35 : this.profile.groundKind === 'tech-bolt' ? 0.16 : 0,
      })
    );

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.receiveShadow = false;
    mesh.castShadow = false;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = this.profile.groundColors;

    let placed = 0;
    let attempts = 0;
    const maxAttempts = count * 12;

    while (placed < count && attempts < maxAttempts) {
      attempts++;
      const cx = (rng() * 2 - 1) * (spanX - 2);
      const cz = (rng() * 2 - 1) * (spanZ - 2);
      if (!this.isSafeGroundSpot(cx, cz)) continue;

      // Agrupación orgánica en racimos de 2–4 micro-elementos
      const clusterSize = Math.min(count - placed, 2 + Math.floor(rng() * 3));
      for (let k = 0; k < clusterSize; k++) {
        const ang = rng() * Math.PI * 2;
        const dist = k === 0 ? 0 : 0.35 + rng() * 1.15;
        const x = cx + Math.cos(ang) * dist;
        const z = cz + Math.sin(ang) * dist;
        if (!this.isSafeGroundSpot(x, z)) continue;

        const y = this.sampleSafeGroundY(x, z);
        const s = 0.65 + rng() * 0.75;
        dummy.position.set(x, y, z);
        dummy.rotation.set(
          (rng() - 0.5) * 0.2,
          rng() * Math.PI * 2,
          (rng() - 0.5) * 0.2
        );
        dummy.scale.set(s, s * (0.6 + rng() * 0.55), s);
        dummy.updateMatrix();

        mesh.setMatrixAt(placed, dummy.matrix);
        color.setHex(palette[Math.floor(rng() * palette.length)] ?? 0xffffff);
        mesh.setColorAt(placed, color);
        placed++;
      }
    }

    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
  }

  /**
   * CAPA 2: Enriquecimiento decorativo sobre corrales existentes (faroles y banderines
   * en el perímetro de entrada sin cambiar hitboxes ni ocupar espacio transitable).
   */
  private buildLayer2CorralAccents(rng: () => number, mult: number): void {
    if (mult < 0.3) return;

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.3, 6));
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 8, 6));
    const flagGeo = this.trackGeo(new THREE.ConeGeometry(0.22, 0.42, 3));
    const cordGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 4));

    const postMat = this.trackMat(new THREE.MeshToonMaterial({ color: 0x4b3621 }));
    const bulbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: this.profile.lanternColor,
        emissive: new THREE.Color(this.profile.lanternColor),
        emissiveIntensity: 0.75,
        roughness: 0.35,
      })
    );
    const cordMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b2f2f }));

    const flagMats = this.profile.bannerColors.map((hex) =>
      this.trackMat(new THREE.MeshToonMaterial({ color: hex }))
    );

    for (const corral of this.map.corrals) {
      // Orientar el arco decorativo exactamente hacia el lado de la puerta del corral
      const gateYaw =
        corral.gateSide === 'south'
          ? 0
          : corral.gateSide === 'north'
            ? Math.PI
            : corral.gateSide === 'east'
              ? Math.PI / 2
              : -Math.PI / 2;
      const accentGroup = new THREE.Group();
      accentGroup.position.set(corral.centerX, 0, corral.centerZ);
      accentGroup.rotation.y = gateYaw;

      const isEastWest = corral.gateSide === 'east' || corral.gateSide === 'west';
      const gateHalfWidth = isEastWest ? corral.halfZ : corral.halfX;
      const gateHalfDepth = isEastWest ? corral.halfX : corral.halfZ;
      const offsetSide = Math.min(2.6, Math.max(1.65, gateHalfWidth * 0.72));
      const offsetFront = gateHalfDepth + 0.08;

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(side * offsetSide, 1.15, offsetFront);
        accentGroup.add(post);

        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(side * offsetSide, 2.38, offsetFront);
        accentGroup.add(bulb);

        this.lanterns.push({
          bulb,
          baseScale: 1.0,
          phase: rng() * Math.PI * 2,
        });
      }

      // Guirnalda elevada entre ambos postes (altura 2.35 m: totalmente por encima de personajes)
      const garland = new THREE.Group();
      garland.position.set(0, 2.32, offsetFront);

      const cord = new THREE.Mesh(cordGeo, cordMat);
      cord.rotation.z = Math.PI / 2;
      cord.scale.set(1, (offsetSide * 2) / 4.4, 1);
      garland.add(cord);

      const flagCount = 5;
      for (let i = 0; i < flagCount; i++) {
        const t = (i + 0.5) / flagCount - 0.5;
        const sag = -Math.cos(t * Math.PI) * 0.22;
        const flag = new THREE.Mesh(flagGeo, flagMats[i % flagMats.length]!);
        flag.rotation.x = Math.PI;
        flag.position.set(t * offsetSide * 1.85, sag - 0.16, 0);
        garland.add(flag);
      }

      accentGroup.add(garland);
      this.garlands.push({ group: garland, phase: rng() * Math.PI * 2 });
      this.group.add(accentGroup);
    }
  }

  /**
   * CAPA 3: Set dressing perimetral estrictamente FUERA de los límites jugables.
   * Nunca bloquea la cámara isométrica (baja estatura en el cuadrante frontal +X/+Z).
   */
  private buildLayer3PerimeterSetDressing(rng: () => number, mult: number): void {
    const count = Math.max(14, Math.round(52 * mult));
    const b = this.getPlayableBounds();

    const bushGeo = this.trackGeo(new THREE.DodecahedronGeometry(1.15, 1));
    const rockGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.95, 0));

    const matA = this.trackMat(new THREE.MeshToonMaterial({ color: this.profile.perimeterColorA }));
    const matB = this.trackMat(new THREE.MeshToonMaterial({ color: this.profile.perimeterColorB }));

    const countA = Math.ceil(count * 0.62);
    const countB = count - countA;

    const meshA = new THREE.InstancedMesh(bushGeo, matA, countA);
    const meshB = new THREE.InstancedMesh(rockGeo, matB, countB);
    meshA.castShadow = false;
    meshB.castShadow = false;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const placeRing = (
      mesh: THREE.InstancedMesh,
      total: number,
      baseHex: number,
      minScale: number,
      maxScale: number
    ): void => {
      for (let i = 0; i < total; i++) {
        const angle = (i / total) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const extraDist = 3.6 + rng() * 9.5;
        let x: number;
        let z: number;

        if (b.radius !== null) {
          const r = b.radius + extraDist;
          x = Math.cos(angle) * r;
          z = Math.sin(angle) * r;
        } else {
          // Colocar alrededor del borde rectangular exterior
          const side = i % 4;
          const u = rng() * 2 - 1;
          if (side === 0) {
            x = u * (b.halfX + extraDist * 0.7);
            z = -(b.halfZ + extraDist);
          } else if (side === 1) {
            x = -(b.halfX + extraDist);
            z = u * (b.halfZ + extraDist * 0.7);
          } else if (side === 2) {
            x = u * (b.halfX + extraDist * 0.7);
            z = b.halfZ + extraDist;
          } else {
            x = b.halfX + extraDist;
            z = u * (b.halfZ + extraDist * 0.7);
          }
        }

        // Protección anti-oclusión en el cuadrante frontal de la cámara isométrica (+X, +Z)
        const isFrontCameraCone = x > 2 && z > 2;
        const s = (minScale + rng() * (maxScale - minScale)) * (isFrontCameraCone ? 0.52 : 1.0);
        dummy.position.set(x, s * 0.45 - 0.15, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s * (0.9 + rng() * 0.35), s * (0.75 + rng() * 0.45), s * (0.9 + rng() * 0.35));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        color.setHex(baseHex).offsetHSL((rng() - 0.5) * 0.04, 0, (rng() - 0.5) * 0.12);
        mesh.setColorAt(i, color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
    };

    placeRing(meshA, countA, this.profile.perimeterColorA, 0.85, 1.85);
    placeRing(meshB, countB, this.profile.perimeterColorB, 0.7, 1.55);
  }

  /**
   * CAPA 4: Horizonte y cielo animado (nubes caricaturescas flotantes en altura).
   */
  private buildLayer4SkyClouds(rng: () => number, mult: number): void {
    if (this.profile.cloudColor === null || mult < 0.35) return;

    const count = Math.max(4, Math.round(7 * mult));
    const puffGeo = this.trackGeo(new THREE.DodecahedronGeometry(2.2, 1));
    const cloudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: this.profile.cloudColor,
        transparent: true,
        opacity: 0.78,
      })
    );

    const limitX = this.map.halfSize + 44;

    for (let i = 0; i < count; i++) {
      const cGroup = new THREE.Group();
      const puffs = 3 + (i % 2);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set((p - (puffs - 1) * 0.5) * 2.4, (p % 2) * 0.65, (rng() - 0.5) * 1.1);
        m.scale.set(1.15, 0.62, 0.85);
        cGroup.add(m);
      }

      // Mantenerlas en la zona trasera/lateral del horizonte para no obstruir la arena
      const x = (rng() * 2 - 1) * limitX;
      const z = -this.map.halfSize - 14 - rng() * 26;
      const baseY = 24 + rng() * 9;
      cGroup.position.set(x, baseY, z);
      this.group.add(cGroup);

      this.clouds.push({
        group: cGroup,
        speed: 0.7 + rng() * 1.1,
        limitX,
        baseY,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  /**
   * CAPA 5: Criaturas y elementos aéreos/periféricos animados (mariposas, aves,
   * murciélagos, peces, dragones lejanos, drones, globos, pétalos, luciérnagas).
   */
  private buildLayer5AmbientCreatures(rng: () => number, mult: number): void {
    const count = Math.max(3, Math.round(10 * mult));
    const kind = this.profile.creatureKind;
    const palette = this.profile.creatureColors;
    const b = this.getPlayableBounds();
    const spanX = (b.radius ?? b.halfX) * 0.92;
    const spanZ = (b.radius ?? b.halfZ) * 0.92;

    const wingGeo = this.trackGeo(new THREE.CircleGeometry(0.28, 5));
    const bodyGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 6, 5));
    const balloonGeo = this.trackGeo(new THREE.SphereGeometry(0.55, 8, 7));
    const stringGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4));
    const droneRingGeo = this.trackGeo(new THREE.TorusGeometry(0.32, 0.06, 5, 10));
    const planeGeo = this.trackGeo(new THREE.ConeGeometry(0.28, 0.78, 3));
    const petalGeo = this.trackGeo(new THREE.CircleGeometry(0.18, 5));

    const stringMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));

    for (let i = 0; i < count; i++) {
      const hex = palette[i % palette.length] ?? 0xffffff;
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: hex,
          side: THREE.DoubleSide,
          transparent: kind === 'firefly' || kind === 'petal',
          opacity: kind === 'firefly' ? 0.92 : 1.0,
        })
      );

      const g = new THREE.Group();
      let leftWing: THREE.Object3D | undefined;
      let rightWing: THREE.Object3D | undefined;

      if (kind === 'butterfly' || kind === 'bird' || kind === 'bat' || kind === 'dragon') {
        const scale = kind === 'dragon' ? 2.4 : kind === 'bird' || kind === 'bat' ? 1.35 : 0.95;
        const body = new THREE.Mesh(bodyGeo, mat);
        body.scale.set(0.55 * scale, 0.45 * scale, 1.25 * scale);
        g.add(body);

        const lw = new THREE.Mesh(wingGeo, mat);
        lw.position.x = -0.26 * scale;
        lw.scale.set(scale * 1.2, scale * 0.85, 1);
        const rw = new THREE.Mesh(wingGeo, mat);
        rw.position.x = 0.26 * scale;
        rw.scale.set(scale * 1.2, scale * 0.85, 1);
        g.add(lw, rw);
        leftWing = lw;
        rightWing = rw;
      } else if (kind === 'balloon') {
        const bal = new THREE.Mesh(balloonGeo, mat);
        bal.scale.set(0.95, 1.15, 0.95);
        const str = new THREE.Mesh(stringGeo, stringMat);
        str.position.y = -0.95;
        g.add(bal, str);
      } else if (kind === 'drone') {
        const core = new THREE.Mesh(bodyGeo, mat);
        const ring = new THREE.Mesh(droneRingGeo, mat);
        ring.rotation.x = Math.PI / 2;
        g.add(core, ring);
        leftWing = ring;
      } else if (kind === 'paper-plane') {
        const plane = new THREE.Mesh(planeGeo, mat);
        plane.rotation.x = Math.PI / 2;
        plane.scale.set(1.3, 1.0, 0.35);
        g.add(plane);
      } else if (kind === 'fish') {
        const body = new THREE.Mesh(bodyGeo, mat);
        body.scale.set(0.6, 0.75, 1.45);
        const tail = new THREE.Mesh(wingGeo, mat);
        tail.position.z = -0.35;
        tail.rotation.y = Math.PI / 2;
        g.add(body, tail);
        leftWing = tail;
      } else {
        // petal / firefly
        const m = new THREE.Mesh(kind === 'firefly' ? bodyGeo : petalGeo, mat);
        m.scale.setScalar(kind === 'firefly' ? 0.6 : 1.0);
        g.add(m);
      }

      const isOuter = kind === 'dragon' || kind === 'balloon';
      const centerX = isOuter ? (rng() * 2 - 1) * (spanX * 0.7) : (rng() * 2 - 1) * (spanX * 0.65);
      const centerZ = isOuter ? -spanZ - 5 - rng() * 10 : (rng() * 2 - 1) * (spanZ * 0.65);
      const baseY =
        kind === 'dragon'
          ? 12 + rng() * 5
          : kind === 'balloon'
            ? 8.5 + rng() * 5
            : kind === 'bird' || kind === 'bat' || kind === 'drone' || kind === 'paper-plane'
              ? 6.2 + rng() * 4.5
              : 2.6 + rng() * 3.2;

      this.group.add(g);
      this.creatures.push({
        group: g,
        leftWing,
        rightWing,
        centerX,
        centerZ,
        baseY,
        radiusX: isOuter ? 8 + rng() * 10 : 3.2 + rng() * 5.8,
        radiusZ: isOuter ? 4 + rng() * 6 : 2.8 + rng() * 5.2,
        speed: 0.35 + rng() * 0.55,
        phase: rng() * Math.PI * 2,
        bobAmp: kind === 'balloon' ? 0.75 : 0.45 + rng() * 0.45,
        flapSpeed: kind === 'dragon' ? 5.5 : kind === 'bird' ? 10 : 16,
        kind,
      });
    }
  }

  /**
   * CAPA 6: Partículas ambientales flotantes con Object Pooling en 1 solo draw call (THREE.Points).
   */
  private buildLayer6AmbientParticles(rng: () => number, mult: number): void {
    const count = Math.max(24, Math.round(110 * mult));
    this.particleSpan = Math.max(36, this.map.halfSize * 2.15);

    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * this.particleSpan;
      positions[i * 3 + 1] = 0.6 + rng() * 16;
      positions[i * 3 + 2] = (rng() - 0.5) * this.particleSpan;
      speeds[i] = 0.7 + rng() * 1.6;
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = this.trackMat(
      new THREE.PointsMaterial({
        color: this.profile.particleColor,
        size: 0.36,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );

    this.ambientParticles = new THREE.Points(geo, mat);
    this.particleSpeeds = speeds;
    this.group.add(this.ambientParticles);
  }

  /**
   * Actualiza animaciones ambientales ligeras (criaturas, nubes, faroles, guirnaldas y partículas).
   */
  public update(elapsed: number, dt: number, enableMotion = true): void {
    if (!enableMotion) return;

    // Faroles de corrales (pulso cálido suave)
    for (const l of this.lanterns) {
      const s = l.baseScale * (0.94 + Math.sin(elapsed * 3.2 + l.phase) * 0.08);
      l.bulb.scale.setScalar(s);
    }

    // Guirnaldas de banderines (balanceo por viento)
    for (const g of this.garlands) {
      g.group.rotation.x = Math.sin(elapsed * 2.4 + g.phase) * 0.09;
    }

    // Nubes flotantes
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > c.limitX) {
        c.group.position.x = -c.limitX;
      }
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.45 + c.phase) * 0.45;
    }

    // Criaturas aéreas y periféricas
    for (const cr of this.creatures) {
      const t = elapsed * cr.speed + cr.phase;
      const nx = cr.centerX + Math.cos(t) * cr.radiusX;
      const nz = cr.centerZ + Math.sin(t * 1.35) * cr.radiusZ;
      const ny = cr.baseY + Math.sin(t * 2.4) * cr.bobAmp;

      const dx = nx - cr.group.position.x;
      const dz = nz - cr.group.position.z;
      cr.group.position.set(nx, ny, nz);

      if (cr.kind !== 'balloon' && (Math.abs(dx) > 0.0001 || Math.abs(dz) > 0.0001)) {
        cr.group.rotation.y = Math.atan2(dx, dz);
      }

      if (cr.leftWing && cr.rightWing) {
        const flap = Math.sin(elapsed * cr.flapSpeed + cr.phase) * 0.72;
        cr.leftWing.rotation.z = flap;
        cr.rightWing.rotation.z = -flap;
      } else if (cr.leftWing && cr.kind === 'drone') {
        cr.leftWing.rotation.z = elapsed * 8;
      } else if (cr.leftWing && cr.kind === 'fish') {
        cr.leftWing.rotation.y = Math.PI / 2 + Math.sin(elapsed * 9 + cr.phase) * 0.45;
      }
    }

    // Partículas ambientales flotantes
    if (this.ambientParticles && this.particleSpeeds) {
      const posAttr = this.ambientParticles.geometry.attributes.position as THREE.BufferAttribute;
      const rise = this.profile.particleRise;
      const halfSpan = this.particleSpan * 0.5;
      for (let i = 0; i < posAttr.count; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let z = posAttr.getZ(i);
        const sp = this.particleSpeeds[i] ?? 1.0;

        x += Math.sin(elapsed * 0.9 + i) * 0.45 * dt;
        z += Math.cos(elapsed * 0.7 + i * 1.3) * 0.35 * dt;
        if (rise) {
          y += sp * 1.15 * dt;
          if (y > 16.5) y = 0.6;
        } else {
          y -= sp * 1.25 * dt;
          if (y < 0.4) y = 16.2;
        }
        if (x > halfSpan) x = -halfSpan;
        if (x < -halfSpan) x = halfSpan;

        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.creatures.length = 0;
    this.clouds.length = 0;
    this.garlands.length = 0;
    this.lanterns.length = 0;
    this.ambientParticles = null;
    this.particleSpeeds = null;
  }
}
