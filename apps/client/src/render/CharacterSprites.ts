import * as THREE from 'three';
import type { CharacterId } from '@chicken-heist/shared';

const charTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Genera sprites 2D cel-shaded con contornos gruesos de tinta para Lola, Billy y Kuro
 * (preservando intactos los sprites personalizados de Pancho).
 */
export function createRivalSpriteTexture(
  characterId: CharacterId,
  stride: 0 | 1
): THREE.CanvasTexture {
  const key = `__rival_${characterId}_${stride}`;
  const cached = charTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ink = '#28150c';

  const drawOutlined = (fill: string, fn: () => void, lw = 10): void => {
    ctx.beginPath();
    fn();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  const hop = stride === 0 ? -8 : 6;
  ctx.translate(256, 270 + hop);

  const palettes: Record<
    string,
    { shirt: string; pants: string; hat: string; accent: string; skin: string; hair: string }
  > = {
    lola: {
      shirt: '#4ca6ff',
      pants: '#285ca8',
      hat: '#2f80ed',
      accent: '#ffe066',
      skin: '#ffd4b0',
      hair: '#6b3a1e',
    },
    billy: {
      shirt: '#f7b731',
      pants: '#8d5524',
      hat: '#9c5a25',
      accent: '#e63946',
      skin: '#ffd1a8',
      hair: '#784421',
    },
    kuro: {
      shirt: '#39284f',
      pants: '#241833',
      hat: '#2d1e42',
      accent: '#9b59b6',
      skin: '#ffe0bd',
      hair: '#1a1423',
    },
  };
  const pal = palettes[characterId] ?? palettes.lola!;

  // Piernas y botas alternando zancada
  const lOff = stride === 0 ? -24 : 20;
  const rOff = stride === 0 ? 22 : -22;
  drawOutlined(pal.pants, () => {
    ctx.roundRect(-52 + lOff * 0.4, 72, 42, 74, 18);
  });
  drawOutlined('#573018', () => {
    ctx.ellipse(-30 + lOff * 0.5, 152, 30, 18, 0, 0, Math.PI * 2);
  });
  drawOutlined(pal.pants, () => {
    ctx.roundRect(10 + rOff * 0.4, 72, 42, 74, 18);
  });
  drawOutlined('#573018', () => {
    ctx.ellipse(34 + rOff * 0.5, 152, 30, 18, 0, 0, Math.PI * 2);
  });

  // Brazos
  drawOutlined(pal.shirt, () => {
    ctx.ellipse(-78, 12 + (stride === 0 ? -12 : 12), 24, 38, 0.35, 0, Math.PI * 2);
  });
  drawOutlined(pal.skin, () => {
    ctx.arc(-88, 42 + (stride === 0 ? -12 : 12), 18, 0, Math.PI * 2);
  }, 8);

  drawOutlined(pal.shirt, () => {
    ctx.ellipse(78, 12 + (stride === 0 ? 12 : -12), 24, 38, -0.35, 0, Math.PI * 2);
  });
  drawOutlined(pal.skin, () => {
    ctx.arc(88, 42 + (stride === 0 ? 12 : -12), 18, 0, Math.PI * 2);
  }, 8);

  // Torso
  drawOutlined(pal.shirt, () => {
    ctx.roundRect(-68, -32, 136, 118, 42);
  });
  drawOutlined(pal.pants, () => {
    ctx.roundRect(-66, 26, 132, 64, [12, 12, 36, 36]);
  });

  // Accesorio de pecho / pañuelo
  drawOutlined(pal.accent, () => {
    ctx.moveTo(-42, -26);
    ctx.lineTo(42, -26);
    ctx.lineTo(0, 18);
    ctx.closePath();
  }, 8);

  // Cabeza
  drawOutlined(pal.skin, () => {
    ctx.ellipse(0, -82, 70, 62, 0, 0, Math.PI * 2);
  });

  if (characterId === 'kuro') {
    // Capucha ninja + cinta morada ondeando
    drawOutlined(pal.hat, () => {
      ctx.ellipse(0, -86, 74, 66, 0, 0, Math.PI * 2);
    });
    // Franja de ojos descubierta
    drawOutlined(pal.skin, () => {
      ctx.roundRect(-50, -108, 100, 36, 14);
    }, 7);
    // Cinta morada con cola ondeante
    drawOutlined(pal.accent, () => {
      ctx.roundRect(-72, -124, 144, 22, 8);
    }, 7);
    drawOutlined(pal.accent, () => {
      ctx.moveTo(-64, -114);
      ctx.lineTo(-124, -96 + (stride === 0 ? -12 : 12));
      ctx.lineTo(-70, -96);
      ctx.closePath();
    }, 7);
  } else if (characterId === 'lola') {
    // Trenzas castañas + pañuelo azul con lunares blancos
    drawOutlined(pal.hair, () => {
      ctx.ellipse(-66, -54, 22, 38, 0.25, 0, Math.PI * 2);
    }, 8);
    drawOutlined(pal.hair, () => {
      ctx.ellipse(66, -54, 22, 38, -0.25, 0, Math.PI * 2);
    }, 8);
    drawOutlined(pal.hat, () => {
      ctx.arc(0, -104, 72, Math.PI, 0);
      ctx.closePath();
    });
    ctx.fillStyle = '#ffffff';
    for (const [dx, dy] of [
      [-32, -130],
      [0, -148],
      [32, -128],
    ] as const) {
      ctx.beginPath();
      ctx.arc(dx, dy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Sombrero vaquero de Billy
    drawOutlined(pal.hat, () => {
      ctx.ellipse(0, -124, 118, 36, -0.04, 0, Math.PI * 2);
    });
    drawOutlined(pal.hat, () => {
      ctx.roundRect(-58, -196, 116, 76, [34, 34, 12, 12]);
    });
    drawOutlined(pal.accent, () => {
      ctx.roundRect(-58, -138, 116, 18, 6);
    }, 6);
  }

  // Ojos grandes expresivos
  for (const ex of [-24, 24]) {
    drawOutlined('#ffffff', () => {
      ctx.ellipse(ex, -88, 15, 19, 0, 0, Math.PI * 2);
    }, 6);
    ctx.fillStyle = '#181a24';
    ctx.beginPath();
    ctx.arc(ex + 2, -87, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 5, -92, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (characterId !== 'kuro') {
    // Sonrisa alegre
    drawOutlined('#8a2228', () => {
      ctx.arc(0, -56, 18, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.closePath();
    }, 6);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  charTexCache.set(key, tex);
  return tex;
}
