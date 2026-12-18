import type { CharacterId } from '@chicken-heist/shared';
import { createRivalSpriteTexture } from '../render/CharacterSprites.js';
import { ILLUSTRATED_CHARACTER_IDS } from '../render/CharacterRig.js';

const portraitCache = new Map<CharacterId, string>();
const fallbackPortraitCache = new Map<CharacterId, string>();
const fullCutoutCache = new Map<CharacterId, string>();
const loadingSet = new Set<CharacterId>();
const listeners = new Map<CharacterId, (() => void)[]>();

function notify(cid: CharacterId): void {
  const cbs = listeners.get(cid);
  if (cbs) {
    cbs.forEach((fn) => fn());
    listeners.delete(cid);
  }
}

function buildZoomedPortraitCanvas(source: HTMLCanvasElement): string {
  const out = document.createElement('canvas');
  out.width = 112;
  out.height = 112;
  const ctx = out.getContext('2d')!;

  // Fondo cálido estilo retrato de Don Pancho (cielo soleado / dorado)
  const bg = ctx.createRadialGradient(56, 40, 8, 56, 56, 68);
  bg.addColorStop(0, '#fff7cc');
  bg.addColorStop(0.6, '#ffd873');
  bg.addColorStop(1, '#f09b36');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 112, 112);

  // Encuadre cercano en rostro y hombros (JPEG compacto ~3 KB para rendimiento móvil 60 FPS)
  const sw = source.width;
  const sh = source.height;
  ctx.drawImage(source, sw * 0.14, sh * 0.04, sw * 0.72, sh * 0.72, 0, 2, 112, 112);
  return out.toDataURL('image/jpeg', 0.84);
}

function loadIllustratedAssets(cid: CharacterId): void {
  if (loadingSet.has(cid)) return;
  loadingSet.add(cid);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 384;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, 384, 384);
    const data = ctx.getImageData(0, 0, 384, 384);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i]!;
      const g = px[i + 1]!;
      const b = px[i + 2]!;
      if (r > 150 && b > 150 && g < Math.min(r, b) * 0.78) {
        px[i + 3] = 0;
      }
    }
    ctx.putImageData(data, 0, 0);

    fullCutoutCache.set(cid, c.toDataURL('image/png'));
    portraitCache.set(cid, buildZoomedPortraitCanvas(c));
    notify(cid);
  };
  img.src = `/sprites/${cid}.jpg`;
}

/**
 * Devuelve una URL de retrato encuadrado (estilo portrait_pancho.jpg) para cualquier personaje.
 * Si el personaje tiene sprite ilustrado, lo recorta sin fondo magenta y llama a `onReady` al terminar.
 */
export function getCharacterPortraitUrl(cid: CharacterId, onReady?: () => void): string {
  if (cid === 'pancho') return '/ui/portrait_pancho.jpg';
  const cached = portraitCache.get(cid);
  if (cached) return cached;

  let fallbackPortrait = fallbackPortraitCache.get(cid);
  if (!fallbackPortrait) {
    const fallbackCanvas = createRivalSpriteTexture(cid, 0, 'idle').image as HTMLCanvasElement;
    fallbackPortrait = buildZoomedPortraitCanvas(fallbackCanvas);
    fallbackPortraitCache.set(cid, fallbackPortrait);
  }

  if (ILLUSTRATED_CHARACTER_IDS.has(cid)) {
    if (onReady) {
      const list = listeners.get(cid) ?? [];
      list.push(onReady);
      listeners.set(cid, list);
    }
    loadIllustratedAssets(cid);
    return fallbackPortrait;
  }

  portraitCache.set(cid, fallbackPortrait);
  return fallbackPortrait;
}

/**
 * Devuelve el recorte de cuerpo completo transparente para la vista previa grande del selector.
 */
export function getCharacterFullCutoutUrl(cid: CharacterId, onReady?: () => void): string {
  const cached = fullCutoutCache.get(cid);
  if (cached) return cached;

  if (ILLUSTRATED_CHARACTER_IDS.has(cid)) {
    if (onReady) {
      const list = listeners.get(cid) ?? [];
      list.push(onReady);
      listeners.set(cid, list);
    }
    loadIllustratedAssets(cid);
    if (cid === 'pancho') return '/ui/portrait_pancho.jpg';
  }

  const fallbackCanvas = createRivalSpriteTexture(cid, 0, 'idle').image as HTMLCanvasElement;
  const url = fallbackCanvas.toDataURL('image/png');
  if (!ILLUSTRATED_CHARACTER_IDS.has(cid)) {
    fullCutoutCache.set(cid, url);
  }
  return url;
}
