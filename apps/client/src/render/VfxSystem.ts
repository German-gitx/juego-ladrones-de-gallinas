import * as THREE from 'three';
import type { ChickenState, PlayerState } from '@chicken-heist/shared';
import { createComicStarTexture } from './SpriteUtils.js';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
  kind: 'dust' | 'splash' | 'feather' | 'sparkle';
}

interface ImpactStar {
  sprite: THREE.Sprite;
  age: number;
  maxAge: number;
  active: boolean;
}

interface Butterfly {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  phase: number;
  speed: number;
}

const MAX_PARTICLES = 96;
const MAX_STARS = 6;

/**
 * Sistema de efectos visuales caricaturescos con Object Pooling:
 * Polvo al correr/dash, salpicaduras, plumas, destellos dorados,
 * estrellas de impacto tipo cómic (Super Smash Bros.) y mariposas.
 */
export class VfxSystem {
  public readonly group = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly meshPool: THREE.Mesh[] = [];
  private readonly stars: ImpactStar[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: Record<Particle['kind'], THREE.MeshBasicMaterial>;
  private readonly starTexture: THREE.CanvasTexture;
  private readonly butterflies: Butterfly[] = [];
  private dustCooldown = 0;
  private featherCooldown = 0;
  private sparkleCooldown = 0;
  private lastHandledImpactTick = -1;
  private lastHandledCaptureTick = -1;
  private lastHandledDeliverTick = -1;

  constructor() {
    this.group.name = 'VfxSystem';

    const geo = new THREE.DodecahedronGeometry(0.2, 0);
    this.geometries.push(geo);

    this.materials = {
      dust: new THREE.MeshBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0.85 }),
      splash: new THREE.MeshBasicMaterial({ color: 0x9cf0ff, transparent: true, opacity: 0.88 }),
      feather: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }),
      sparkle: new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0.95 }),
    };

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.6,
        size: 1,
        kind: 'dust',
      });
      const m = new THREE.Mesh(geo, this.materials.dust);
      m.visible = false;
      this.meshPool.push(m);
      this.group.add(m);
    }

    // Pool de estrellas de impacto estilo cómic (Super Smash Bros.)
    this.starTexture = createComicStarTexture();
    for (let i = 0; i < MAX_STARS; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.starTexture,
        transparent: true,
        depthTest: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 20;
      this.group.add(sp);
      this.stars.push({ sprite: sp, age: 0, maxAge: 0.28, active: false });
    }

    // 4 mariposas animadas
    const wingGeo = new THREE.CircleGeometry(0.18, 6);
    this.geometries.push(wingGeo);
    const butterflyColors = [0xffde59, 0xff8fab, 0x72efdd, 0xc77dff];
    const anchors: [number, number][] = [
      [-10, 11],
      [11, 10],
      [-12, -10],
      [12, -11],
    ];

    for (let i = 0; i < anchors.length; i++) {
      const bMat = new THREE.MeshBasicMaterial({
        color: butterflyColors[i % butterflyColors.length]!,
        side: THREE.DoubleSide,
      });
      const bGroup = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, bMat);
      lw.position.x = -0.12;
      const rw = new THREE.Mesh(wingGeo, bMat);
      rw.position.x = 0.12;
      bGroup.add(lw, rw);
      this.group.add(bGroup);

      this.butterflies.push({
        group: bGroup,
        leftWing: lw,
        rightWing: rw,
        centerX: anchors[i]![0],
        centerZ: anchors[i]![1],
        radius: 3.5 + i * 0.7,
        phase: i * 1.7,
        speed: 0.65 + (i % 2) * 0.25,
      });
    }
  }

  public setDustColor(hex: number): void {
    this.materials.dust.color.setHex(hex);
  }

  public spawnImpactStar(x: number, y: number, z: number): void {
    for (const s of this.stars) {
      if (!s.active) {
        s.active = true;
        s.age = 0;
        s.maxAge = 0.28;
        s.sprite.position.set(x, y, z);
        s.sprite.scale.setScalar(0.8);
        s.sprite.material.rotation = Math.random() * Math.PI * 2;
        s.sprite.visible = true;
        return;
      }
    }
  }

  private spawn(
    kind: Particle['kind'],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxAge: number,
    size: number
  ): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i]!;
      if (!p.active) {
        p.active = true;
        p.kind = kind;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.age = 0;
        p.maxAge = maxAge;
        p.size = size;

        const mesh = this.meshPool[i]!;
        mesh.material = this.materials[kind];
        mesh.visible = true;
        return;
      }
    }
  }

  public update(
    player: PlayerState,
    chickens: readonly ChickenState[],
    dt: number,
    elapsed: number,
    onImpact?: () => void
  ): void {
    this.dustCooldown -= dt;
    this.featherCooldown -= dt;
    this.sparkleCooldown -= dt;

    // Detectar nuevo dash / impacto estilo Super Smash Bros.
    if (player.lastImpactTick >= 0 && player.lastImpactTick !== this.lastHandledImpactTick) {
      this.lastHandledImpactTick = player.lastImpactTick;
      this.spawnImpactStar(player.position.x, player.position.y + 1.5, player.position.z);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.spawn(
          'dust',
          player.position.x,
          player.position.y + 0.5,
          player.position.z,
          Math.cos(a) * 4.2,
          1.8 + Math.random() * 1.4,
          Math.sin(a) * 4.2,
          0.42,
          1.35
        );
      }
      onImpact?.();
    }

    // Efecto visual al capturar una gallina
    if (player.lastCaptureTick >= 0 && player.lastCaptureTick !== this.lastHandledCaptureTick) {
      this.lastHandledCaptureTick = player.lastCaptureTick;
      this.spawnImpactStar(player.position.x, player.position.y + 1.8, player.position.z);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.spawn(
          'feather',
          player.position.x,
          player.position.y + 1.3,
          player.position.z,
          Math.cos(a) * 3.0,
          2.2 + Math.random(),
          Math.sin(a) * 3.0,
          0.75,
          0.9
        );
      }
    }

    // Efecto celebratorio dorado al entregar gallinas en el corral
    if (player.lastDeliverTick >= 0 && player.lastDeliverTick !== this.lastHandledDeliverTick) {
      this.lastHandledDeliverTick = player.lastDeliverTick;
      this.spawnImpactStar(player.position.x, player.position.y + 2.2, player.position.z);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.spawn(
          'sparkle',
          player.position.x,
          player.position.y + 1.4,
          player.position.z,
          Math.cos(a) * 4.2,
          3.4 + Math.random() * 1.8,
          Math.sin(a) * 4.2,
          0.9,
          1.1
        );
      }
      onImpact?.();
    }

    const pSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    if (this.dustCooldown <= 0 && pSpeed > 3.2 && player.grounded) {
      this.dustCooldown = player.dashTimer > 0 ? 0.035 : player.inWater ? 0.07 : 0.09;
      const kind = player.inWater ? 'splash' : 'dust';
      this.spawn(
        kind,
        player.position.x + (Math.random() - 0.5) * 0.6,
        player.position.y + 0.22,
        player.position.z + (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 1.6,
        player.inWater ? 2.8 + Math.random() * 1.2 : 1.1 + Math.random() * 0.7,
        (Math.random() - 0.5) * 1.6,
        player.inWater ? 0.42 : 0.48,
        player.dashTimer > 0 ? 1.4 : 1.05
      );
    }

    for (const c of chickens) {
      if (c.aiState === 'flee' && this.featherCooldown <= 0) {
        this.featherCooldown = 0.14;
        this.spawn(
          'feather',
          c.position.x,
          c.position.y + 0.75,
          c.position.z,
          (Math.random() - 0.5) * 2.4,
          1.8 + Math.random() * 1.1,
          (Math.random() - 0.5) * 2.4,
          0.95,
          0.85
        );
      }
      if (c.type === 'golden' && this.sparkleCooldown <= 0) {
        this.sparkleCooldown = 0.24;
        this.spawn(
          'sparkle',
          c.position.x + (Math.random() - 0.5) * 0.9,
          c.position.y + 0.5 + Math.random() * 0.7,
          c.position.z + (Math.random() - 0.5) * 0.9,
          0,
          1.0,
          0,
          0.62,
          0.65
        );
      }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i]!;
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.meshPool[i]!.visible = false;
        continue;
      }

      if (p.kind === 'splash') p.vy -= 9.5 * dt;
      else if (p.kind === 'feather') {
        p.vy -= 1.8 * dt;
        p.vx += Math.sin(elapsed * 8 + i) * 0.6 * dt;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const lifeT = 1 - p.age / p.maxAge;
      const mesh = this.meshPool[i]!;
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(p.size * (0.35 + lifeT * 0.65));
      mesh.rotation.y += dt * 4;
    }

    // Actualizar estrellas de impacto estilo cómic
    for (const s of this.stars) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      const t = s.age / s.maxAge;
      const scale = 1.2 + Math.sin(t * Math.PI) * 2.4;
      s.sprite.scale.setScalar(scale);
      s.sprite.material.opacity = 1 - t * t;
    }

    for (const b of this.butterflies) {
      const t = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.cos(t) * b.radius;
      const nz = b.centerZ + Math.sin(t * 1.4) * (b.radius * 0.65);
      const ny = 2.0 + Math.sin(t * 3.1) * 0.45;
      const dx = nx - b.group.position.x;
      const dz = nz - b.group.position.z;
      b.group.position.set(nx, ny, nz);
      b.group.rotation.y = Math.atan2(dx, dz);

      const flap = Math.sin(elapsed * 18 + b.phase) * 0.85;
      b.leftWing.rotation.y = flap;
      b.rightWing.rotation.y = -flap;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of Object.values(this.materials)) m.dispose();
    this.starTexture.dispose();
    for (const s of this.stars) s.sprite.material.dispose();
  }
}
