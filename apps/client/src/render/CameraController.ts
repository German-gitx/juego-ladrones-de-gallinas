import * as THREE from 'three';
import type { CameraMode, Vec3 } from '@chicken-heist/shared';
import { clamp, damp, dampAngle } from '@chicken-heist/shared';

export interface CameraConfig {
  defaultPitchRad: number;
  minPitchRad: number;
  maxPitchRad: number;
  defaultDistance: number;
  minDistance: number;
  maxDistance: number;
  baseFov: number;
  isoBaseFrustumHalfHeight: number;
}

const DEFAULT_CAMERA_CONFIG: CameraConfig = {
  defaultPitchRad: THREE.MathUtils.degToRad(34),
  minPitchRad: THREE.MathUtils.degToRad(24),
  maxPitchRad: THREE.MathUtils.degToRad(50),
  defaultDistance: 13.5,
  minDistance: 8.5,
  maxDistance: 22.0,
  baseFov: 50,
  isoBaseFrustumHalfHeight: 27.6,
};

interface OccludedEntry {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  originalTransparent: boolean;
  originalOpacity: number;
}

// -45° orienta el río de abajo-izquierda a arriba-derecha igual que la referencia artística
const ISO_YAW = -Math.PI * 0.25;
const ISO_ELEVATION = THREE.MathUtils.degToRad(37);

export class CameraController {
  public readonly perspectiveCamera: THREE.PerspectiveCamera;
  public readonly orthoCamera: THREE.OrthographicCamera;

  private mode: CameraMode = 'isometric';
  private aspect = 16 / 9;

  // Estado cámara 3ra persona (follow)
  private yaw = ISO_YAW;
  private targetYaw = ISO_YAW;
  private pitch = DEFAULT_CAMERA_CONFIG.defaultPitchRad;
  private targetPitch = DEFAULT_CAMERA_CONFIG.defaultPitchRad;
  private distance = DEFAULT_CAMERA_CONFIG.defaultDistance;
  private targetDistance = DEFAULT_CAMERA_CONFIG.defaultDistance;

  // Estado zoom isométrico (1.0 = panorama completo, < 1.0 = acercamiento suave con seguimiento)
  private isoZoom = 1.0;
  private targetIsoZoom = 1.0;
  private shakeIntensity = 0;

  private readonly smoothTarget = new THREE.Vector3(0, 0.8, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly lookAtPos = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly rayDir = new THREE.Vector3();
  private readonly occluded = new Map<number, OccludedEntry>();

  constructor(aspect: number) {
    this.aspect = Math.max(0.5, aspect);
    this.perspectiveCamera = new THREE.PerspectiveCamera(
      DEFAULT_CAMERA_CONFIG.baseFov,
      this.aspect,
      0.2,
      280
    );

    const h = DEFAULT_CAMERA_CONFIG.isoBaseFrustumHalfHeight;
    const w = h * this.aspect;
    this.orthoCamera = new THREE.OrthographicCamera(-w, w, h, -h, 1, 260);
    this.updateOrthoFrustum();
  }

  public getActiveCamera(): THREE.Camera {
    return this.mode === 'isometric' ? this.orthoCamera : this.perspectiveCamera;
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
    if (mode === 'isometric') {
      this.restoreOccluded();
      this.updateOrthoFrustum();
    }
  }

  public toggleMode(): CameraMode {
    const order: readonly CameraMode[] = ['isometric', 'follow', 'panoramic'];
    const next = order[(order.indexOf(this.mode) + 1) % order.length]!;
    this.setMode(next);
    return next;
  }

  public getYaw(): number {
    return this.mode === 'isometric' ? ISO_YAW : this.yaw;
  }

  public addOrbit(deltaYaw: number, deltaPitch: number): void {
    if (this.mode === 'isometric') return;
    this.targetYaw += deltaYaw;
    this.targetPitch = clamp(
      this.targetPitch + deltaPitch,
      DEFAULT_CAMERA_CONFIG.minPitchRad,
      DEFAULT_CAMERA_CONFIG.maxPitchRad
    );
  }

  public addZoom(delta: number): void {
    if (this.mode === 'isometric') {
      this.targetIsoZoom = clamp(this.targetIsoZoom + delta * 0.06, 0.48, 1.18);
      return;
    }
    this.targetDistance = clamp(
      this.targetDistance + delta,
      DEFAULT_CAMERA_CONFIG.minDistance,
      DEFAULT_CAMERA_CONFIG.maxDistance
    );
  }

  public addShake(intensity: number): void {
    this.shakeIntensity = Math.min(1.0, Math.max(this.shakeIntensity, intensity));
  }

  public recenter(playerYaw: number): void {
    if (this.mode === 'isometric') {
      this.targetIsoZoom = this.aspect < 1.15 ? 0.72 : 1.0;
      return;
    }
    this.targetYaw = playerYaw + Math.PI;
    this.targetPitch = DEFAULT_CAMERA_CONFIG.defaultPitchRad;
    this.targetDistance = DEFAULT_CAMERA_CONFIG.defaultDistance;
  }

  public snapToTarget(targetPos: Readonly<Vec3>): void {
    if (this.mode === 'isometric') {
      this.smoothTarget.set(0, 0.5, -1.5);
    } else {
      this.smoothTarget.set(targetPos.x, targetPos.y + 1.15, targetPos.z);
    }
  }

  public onResize(width: number, height: number): void {
    this.aspect = width / Math.max(1, height);
    this.perspectiveCamera.aspect = this.aspect;
    this.perspectiveCamera.fov = this.aspect < 1.0 ? 58 : DEFAULT_CAMERA_CONFIG.baseFov;
    this.perspectiveCamera.updateProjectionMatrix();

    // En pantallas pequeñas/estrechas permitimos un acercamiento natural con seguimiento suave
    if (width < 760 && this.targetIsoZoom > 0.85) {
      this.targetIsoZoom = 0.78;
    }
    this.updateOrthoFrustum();
  }

  private updateOrthoFrustum(): void {
    // Encuadre compacto estilo diorama: llena el 100% de la pantalla con la granja y sus cultivos exteriores
    const minVisibleHalfWidth = 34;
    const baseHalfH = DEFAULT_CAMERA_CONFIG.isoBaseFrustumHalfHeight;
    const aspectAdjustedHalfH = Math.max(baseHalfH, minVisibleHalfWidth / Math.max(0.8, this.aspect));
    const halfH = aspectAdjustedHalfH * this.isoZoom;
    const halfW = halfH * this.aspect;

    this.orthoCamera.left = -halfW;
    this.orthoCamera.right = halfW;
    this.orthoCamera.top = halfH;
    this.orthoCamera.bottom = -halfH;
    this.orthoCamera.updateProjectionMatrix();
  }

  public update(
    targetPos: Readonly<Vec3>,
    occludableMeshes: readonly THREE.Mesh[],
    dt: number,
    elapsed: number
  ): void {
    if (this.mode === 'isometric') {
      const prevZoom = this.isoZoom;
      this.isoZoom = damp(this.isoZoom, this.targetIsoZoom, 8, dt);
      if (Math.abs(this.isoZoom - prevZoom) > 0.0005) {
        this.updateOrthoFrustum();
      }

      // Cuando el zoom es panorámico (1.0), centra la arena; al acercar, sigue suavemente a Pancho
      const followWeight = clamp((1.0 - this.isoZoom) * 1.45 + 0.14, 0.14, 0.85);
      const goalX = targetPos.x * followWeight;
      const goalZ = -1.5 + (targetPos.z + 1.5) * followWeight;

      this.smoothTarget.x = damp(this.smoothTarget.x, goalX, 5.5, dt);
      this.smoothTarget.y = damp(this.smoothTarget.y, 0.5, 5.5, dt);
      this.smoothTarget.z = damp(this.smoothTarget.z, goalZ, 5.5, dt);

      const dist = 88;
      const horiz = Math.cos(ISO_ELEVATION) * dist;
      const vert = Math.sin(ISO_ELEVATION) * dist;

      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);
      const shakeX = this.shakeIntensity > 0 ? Math.sin(elapsed * 65) * this.shakeIntensity * 0.55 : 0;
      const shakeY = this.shakeIntensity > 0 ? Math.cos(elapsed * 73) * this.shakeIntensity * 0.45 : 0;

      this.orthoCamera.position.set(
        this.smoothTarget.x + Math.sin(ISO_YAW) * horiz + shakeX,
        this.smoothTarget.y + vert + shakeY,
        this.smoothTarget.z + Math.cos(ISO_YAW) * horiz
      );
      this.orthoCamera.lookAt(this.smoothTarget);
      return;
    }

    if (this.mode === 'panoramic') {
      this.restoreOccluded();
      const orbitAngle = elapsed * 0.09 + this.targetYaw * 0.25;
      const radius = 50;
      this.desiredPos.set(
        Math.sin(orbitAngle) * radius,
        35,
        Math.cos(orbitAngle) * radius
      );
      this.perspectiveCamera.position.lerp(this.desiredPos, 1 - Math.exp(-4.5 * dt));
      this.lookAtPos.set(0, 1.0, -1.0);
      this.perspectiveCamera.lookAt(this.lookAtPos);
      return;
    }

    // Modo tercera persona (follow)
    this.yaw = dampAngle(this.yaw, this.targetYaw, 10, dt);
    this.pitch = damp(this.pitch, this.targetPitch, 10, dt);
    this.distance = damp(this.distance, this.targetDistance, 9, dt);

    const followLambda = 9.5;
    this.smoothTarget.x = damp(this.smoothTarget.x, targetPos.x, followLambda, dt);
    this.smoothTarget.y = damp(this.smoothTarget.y, targetPos.y + 1.15, followLambda * 0.85, dt);
    this.smoothTarget.z = damp(this.smoothTarget.z, targetPos.z, followLambda, dt);

    const horizDist = Math.cos(this.pitch) * this.distance;
    const vertDist = Math.sin(this.pitch) * this.distance;

    this.desiredPos.set(
      this.smoothTarget.x + Math.sin(this.yaw) * horizDist,
      this.smoothTarget.y + vertDist,
      this.smoothTarget.z + Math.cos(this.yaw) * horizDist
    );

    if (this.desiredPos.y < 2.2) {
      this.desiredPos.y = 2.2;
    }

    this.perspectiveCamera.position.lerp(this.desiredPos, 1 - Math.exp(-12 * dt));
    this.perspectiveCamera.lookAt(this.smoothTarget);

    this.updateOcclusion(occludableMeshes);
  }

  private updateOcclusion(occludableMeshes: readonly THREE.Mesh[]): void {
    const hitIds = new Set<number>();

    this.rayDir.subVectors(this.smoothTarget, this.perspectiveCamera.position);
    const maxDist = this.rayDir.length();
    if (maxDist > 0.5) {
      this.rayDir.divideScalar(maxDist);
      this.raycaster.set(this.perspectiveCamera.position, this.rayDir);
      this.raycaster.near = 0.2;
      this.raycaster.far = maxDist - 0.8;

      const hits = this.raycaster.intersectObjects(
        occludableMeshes as unknown as THREE.Object3D[],
        false
      );
      for (const hit of hits) {
        const mesh = hit.object as THREE.Mesh;
        if (!(mesh.material instanceof THREE.MeshStandardMaterial)) continue;
        hitIds.add(mesh.id);
        if (!this.occluded.has(mesh.id)) {
          this.occluded.set(mesh.id, {
            mesh,
            material: mesh.material,
            originalTransparent: mesh.material.transparent,
            originalOpacity: mesh.material.opacity,
          });
          mesh.material.transparent = true;
          mesh.material.opacity = 0.34;
          mesh.material.needsUpdate = true;
        }
      }
    }

    for (const [id, entry] of this.occluded.entries()) {
      if (!hitIds.has(id)) {
        entry.material.transparent = entry.originalTransparent;
        entry.material.opacity = entry.originalOpacity;
        entry.material.needsUpdate = true;
        this.occluded.delete(id);
      }
    }
  }

  private restoreOccluded(): void {
    for (const entry of this.occluded.values()) {
      entry.material.transparent = entry.originalTransparent;
      entry.material.opacity = entry.originalOpacity;
      entry.material.needsUpdate = true;
    }
    this.occluded.clear();
  }
}
