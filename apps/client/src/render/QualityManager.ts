import * as THREE from 'three';
import type { QualityPreset } from '@chicken-heist/shared';

export type EffectiveQualityTier = Exclude<QualityPreset, 'auto'>;

export interface QualitySettings {
  readonly maxPixelRatio: number;
  readonly shadowsEnabled: boolean;
  readonly shadowMapSize: number;
  readonly enableSway: boolean;
  readonly fogFar: number;
}

const QUALITY_TABLE: Record<EffectiveQualityTier, QualitySettings> = {
  low: {
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    enableSway: false,
    fogFar: 135,
  },
  medium: {
    maxPixelRatio: 1.35,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    enableSway: true,
    fogFar: 165,
  },
  high: {
    maxPixelRatio: 1.75,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    enableSway: true,
    fogFar: 190,
  },
  ultra: {
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    enableSway: true,
    fogFar: 220,
  },
};

const TIER_ORDER: readonly EffectiveQualityTier[] = ['low', 'medium', 'high', 'ultra'];

export class QualityManager {
  private preset: QualityPreset = 'auto';
  private effectiveTier: EffectiveQualityTier = 'high';
  private fpsSamples: number[] = [];
  private evalTimer = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly sunLight: THREE.DirectionalLight,
    private readonly scene: THREE.Scene
  ) {
    this.applyEffectiveTier(this.effectiveTier);
  }

  public getPreset(): QualityPreset {
    return this.preset;
  }

  public getEffectiveTier(): EffectiveQualityTier {
    return this.effectiveTier;
  }

  public getSettings(): QualitySettings {
    return QUALITY_TABLE[this.effectiveTier];
  }

  public setPreset(preset: QualityPreset): void {
    this.preset = preset;
    this.fpsSamples.length = 0;
    this.evalTimer = 0;
    if (preset !== 'auto') {
      this.applyEffectiveTier(preset);
    }
  }

  public recordFrameFps(fps: number, dt: number): void {
    if (this.preset !== 'auto') return;
    if (fps > 5 && fps < 240) {
      this.fpsSamples.push(fps);
    }
    this.evalTimer += dt;
    if (this.evalTimer < 2.5 || this.fpsSamples.length < 30) return;

    const avgFps =
      this.fpsSamples.reduce((sum, v) => sum + v, 0) / this.fpsSamples.length;
    this.fpsSamples.length = 0;
    this.evalTimer = 0;

    const currentIdx = TIER_ORDER.indexOf(this.effectiveTier);
    if (avgFps < 40 && currentIdx > 0) {
      this.applyEffectiveTier(TIER_ORDER[currentIdx - 1]!);
    } else if (avgFps > 56 && currentIdx < TIER_ORDER.length - 1) {
      this.applyEffectiveTier(TIER_ORDER[currentIdx + 1]!);
    }
  }

  private applyEffectiveTier(tier: EffectiveQualityTier): void {
    this.effectiveTier = tier;
    const s = QUALITY_TABLE[tier];

    const dpr = Math.min(window.devicePixelRatio || 1, s.maxPixelRatio);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = s.shadowsEnabled;

    if (
      this.sunLight.shadow.mapSize.width !== s.shadowMapSize ||
      this.sunLight.shadow.mapSize.height !== s.shadowMapSize
    ) {
      this.sunLight.shadow.mapSize.set(s.shadowMapSize, s.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.far = s.fogFar;
    }
  }
}
