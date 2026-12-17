import * as THREE from 'three';
import type { CharacterId } from '@chicken-heist/shared';

const charTexCache = new Map<string, THREE.CanvasTexture>();

interface CharPalette {
  shirt: string;
  shirtDark: string;
  pants: string;
  pantsDark: string;
  hat: string;
  hatDark: string;
  accent: string;
  skin: string;
  skinShadow: string;
  hair: string;
  eye: string;
  boots: string;
}

const PALETTES: Record<string, CharPalette> = {
  lola: {
    shirt: '#ff7b89', shirtDark: '#c94356', pants: '#3b82f6', pantsDark: '#1d4ed8',
    hat: '#2563eb', hatDark: '#1e3a8a', accent: '#ffe066', skin: '#ffd6b0', skinShadow: '#e5a97c',
    hair: '#783c18', eye: '#2b6cb0', boots: '#6e3b1b',
  },
  billy: {
    shirt: '#ffbe3b', shirtDark: '#cf850c', pants: '#8d5524', pantsDark: '#593212',
    hat: '#b36629', hatDark: '#6e3a10', accent: '#e63946', skin: '#ffd2a6', skinShadow: '#e2a372',
    hair: '#6e3a16', eye: '#388e3c', boots: '#4e270f',
  },
  kuro: {
    shirt: '#453063', shirtDark: '#231636', pants: '#2b1d40', pantsDark: '#140c21',
    hat: '#32204a', hatDark: '#170d26', accent: '#c06cff', skin: '#ffe0bd', skinShadow: '#dfb086',
    hair: '#1a1423', eye: '#a855f7', boots: '#1f162e',
  },
  merlin: {
    shirt: '#4355d6', shirtDark: '#242f8f', pants: '#2a3491', pantsDark: '#161d5c',
    hat: '#3446b8', hatDark: '#1b2675', accent: '#ffd93d', skin: '#ffdbb8', skinShadow: '#dfa77d',
    hair: '#f2f5ff', eye: '#38bdf8', boots: '#3d2817',
  },
  tornillo: {
    shirt: '#8fa3b8', shirtDark: '#526478', pants: '#5c6e82', pantsDark: '#364352',
    hat: '#a9bdd1', hatDark: '#657a8f', accent: '#00e5e8', skin: '#cddae6', skinShadow: '#8c9eb0',
    hair: '#526478', eye: '#00f0ff', boots: '#3d4a59',
  },
  barbanegra: {
    shirt: '#d63a2f', shirtDark: '#8c1d16', pants: '#2c3e50', pantsDark: '#17222e',
    hat: '#232c36', hatDark: '#0f141a', accent: '#f7c948', skin: '#f5c49c', skinShadow: '#cf9367',
    hair: '#1b1410', eye: '#5c3c1e', boots: '#2e1a0e',
  },
  zork: {
    shirt: '#7c69f0', shirtDark: '#4734b3', pants: '#3b25a3', pantsDark: '#211366',
    hat: '#12c99d', hatDark: '#087d60', accent: '#6effd8', skin: '#86f2a8', skinShadow: '#49b870',
    hair: '#2ed573', eye: '#111827', boots: '#3a2b7a',
  },
  bruno: {
    shirt: '#77838a', shirtDark: '#444d52', pants: '#3b4247', pantsDark: '#1e2326',
    hat: '#626d75', hatDark: '#384047', accent: '#ff7675', skin: '#c4cfd6', skinShadow: '#88949c',
    hair: '#3a4145', eye: '#f59e0b', boots: '#2e2520',
  },
  clodomiro: {
    shirt: '#fff7e6', shirtDark: '#e0cfa8', pants: '#f59f1f', pantsDark: '#b86d08',
    hat: '#ffffff', hatDark: '#d9d4c7', accent: '#e63946', skin: '#ffd6b0', skinShadow: '#dfa479',
    hair: '#e5e7eb', eye: '#4a3018', boots: '#d97706',
  },
  cacareo: {
    shirt: '#f8fafc', shirtDark: '#cbd5e1', pants: '#2980b9', pantsDark: '#1a5276',
    hat: '#e2e8f0', hatDark: '#94a3b8', accent: '#00b4ff', skin: '#ffdbb8', skinShadow: '#dfa67c',
    hair: '#f1f5f9', eye: '#0284c7', boots: '#475569',
  },
  paca: {
    shirt: '#f0569c', shirtDark: '#b5286a', pants: '#ff94c2', pantsDark: '#c9578a',
    hat: '#e5e7eb', hatDark: '#9ca3af', accent: '#ffeaa7', skin: '#ffd6b0', skinShadow: '#e0a479',
    hair: '#e5e7eb', eye: '#6b3e26', boots: '#7c3f23',
  },
  ramon: {
    shirt: '#6eb8ff', shirtDark: '#2f7ad6', pants: '#1e66c7', pantsDark: '#103c7d',
    hat: '#f8fafc', hatDark: '#cbd5e1', accent: '#ff9ff3', skin: '#f8fafc', skinShadow: '#cbd5e1',
    hair: '#e2e8f0', eye: '#ec4899', boots: '#5c3418',
  },
  tocino: {
    shirt: '#ff9ec8', shirtDark: '#d65e93', pants: '#e84393', pantsDark: '#9c1d5a',
    hat: '#ffb3d1', hatDark: '#d6789f', accent: '#ffeaa7', skin: '#ffb8d4', skinShadow: '#de82a7',
    hair: '#f78fb3', eye: '#4a2511', boots: '#6e3418',
  },
  coco: {
    shirt: '#f2784b', shirtDark: '#b84820', pants: '#784421', pantsDark: '#47250e',
    hat: '#9c5c2e', hatDark: '#633514', accent: '#ffe047', skin: '#e6ae7a', skinShadow: '#b87d4b',
    hair: '#633514', eye: '#4a2511', boots: '#4a2511',
  },
  rufino: {
    shirt: '#f5882c', shirtDark: '#b8530c', pants: '#2c3e50', pantsDark: '#15202b',
    hat: '#e86f1c', hatDark: '#a34406', accent: '#fff7e6', skin: '#f59838', skinShadow: '#c76812',
    hair: '#d35400', eye: '#16a34a', boots: '#331d10',
  },
  plumon: {
    shirt: '#3c2959', shirtDark: '#1e1233', pants: '#1f162e', pantsDark: '#0e0817',
    hat: '#6c5ce7', hatDark: '#3f30a8', accent: '#e63946', skin: '#edf0fa', skinShadow: '#b8c0db',
    hair: '#1a1423', eye: '#ef4444', boots: '#181024',
  },
  jacinto: {
    shirt: '#70808a', shirtDark: '#3e4a52', pants: '#3b454c', pantsDark: '#1d2429',
    hat: '#64f0c8', hatDark: '#2eb08c', accent: '#a29bfe', skin: '#8ef0d8', skinShadow: '#54b59e',
    hair: '#2d3436', eye: '#facc15', boots: '#2b3036',
  },
  capitan: {
    shirt: '#1d8cf8', shirtDark: '#0d56a6', pants: '#e63946', pantsDark: '#9c1722',
    hat: '#ffd166', hatDark: '#cc951d', accent: '#ffeaa7', skin: '#ffd6b0', skinShadow: '#dfa479',
    hair: '#6b3a1e', eye: '#2563eb', boots: '#b91c1c',
  },
  ramiro: {
    shirt: '#10c49b', shirtDark: '#077d62', pants: '#0a7060', pantsDark: '#044239',
    hat: '#5ff2c9', hatDark: '#1fb58e', accent: '#ff7675', skin: '#64f2c8', skinShadow: '#2cb88e',
    hair: '#00b894', eye: '#f59e0b', boots: '#065f46',
  },
  chispitas: {
    shirt: '#ff77b7', shirtDark: '#c93c7e', pants: '#12d6d0', pantsDark: '#088f8b',
    hat: '#ffeaa7', hatDark: '#d9b54c', accent: '#e63946', skin: '#ffffff', skinShadow: '#d9dfe6',
    hair: '#ff595e', eye: '#2563eb', boots: '#e63946',
  },
  frijolito: {
    shirt: '#22b8ff', shirtDark: '#0c75b8', pants: '#1d356b', pantsDark: '#0e1b3d',
    hat: '#e6f4ff', hatDark: '#9bc4e6', accent: '#74b9ff', skin: '#ffd6b0', skinShadow: '#dfa479',
    hair: '#2f3640', eye: '#0284c7', boots: '#1e3a8a',
  },
  pepe: {
    shirt: '#75828a', shirtDark: '#424c52', pants: '#343c42', pantsDark: '#181d21',
    hat: '#bcc7cf', hatDark: '#7b8790', accent: '#f1f5f9', skin: '#c4cfd6', skinShadow: '#88949c',
    hair: '#262b30', eye: '#f59e0b', boots: '#24292e',
  },
  margarita: {
    shirt: '#ffffff', shirtDark: '#d6dce3', pants: '#333b40', pantsDark: '#181c1f',
    hat: '#f8fafc', hatDark: '#cbd5e1', accent: '#ff9ff3', skin: '#ffffff', skinShadow: '#d4dbe3',
    hair: '#2d3436', eye: '#4a2511', boots: '#26292b',
  },
};

/**
 * Genera sprites 2D cel-shaded de alta calidad pictórica (nivel Don Pancho)
 * con sombreado 3D cálido, ojos brillantes con iris y doble destello, nariz redondeada,
 * pliegues de ropa, cinturón, botas con brillo y vista de espaldas al subir.
 */
export function createRivalSpriteTexture(
  characterId: CharacterId,
  stride: 0 | 1,
  view: 'idle' | 'front' | 'back' = 'front'
): THREE.CanvasTexture {
  const key = `__rival_hq_${characterId}_${view}_${stride}`;
  const cached = charTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ink = '#241106';
  const pal = PALETTES[characterId] ?? PALETTES.lola!;

  const drawShaded = (
    light: string,
    dark: string,
    gx: number,
    gy: number,
    gr: number,
    fn: () => void,
    lw = 9.5
  ): void => {
    ctx.beginPath();
    fn();
    const grad = ctx.createRadialGradient(gx - gr * 0.35, gy - gr * 0.4, gr * 0.08, gx, gy, gr);
    grad.addColorStop(0, light);
    grad.addColorStop(0.72, light);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const drawFlat = (fill: string, fn: () => void, lw = 8): void => {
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
  const isIdle = view === 'idle';
  const hop = isIdle ? 0 : stride === 0 ? -10 : 6;
  const lean = view === 'front' ? (stride === 0 ? 0.05 : -0.04) : 0;
  ctx.translate(256, 274 + hop);
  ctx.rotate(lean);

  // Capa heroica o de vampiro detrás del cuerpo
  if (characterId === 'capitan' || characterId === 'plumon' || characterId === 'merlin') {
    const capeCol = characterId === 'merlin' ? pal.shirt : pal.accent;
    const capeDark = characterId === 'merlin' ? pal.shirtDark : '#8a121b';
    drawShaded(capeCol, capeDark, 0, 48, 120, () => {
      ctx.moveTo(-64, -18);
      ctx.quadraticCurveTo(-96, 56, -82 - (stride === 0 ? 12 : -6), 124);
      ctx.quadraticCurveTo(0, 140, 82 + (stride === 0 ? -6 : 12), 124);
      ctx.quadraticCurveTo(96, 56, 64, -18);
      ctx.closePath();
    }, 8.5);
  }

  // Piernas y botas: en reposo ('idle') ambos pies firmes en el suelo; al correr zancada dinámica
  const lOff = isIdle ? 0 : stride === 0 ? -28 : 22;
  const rOff = isIdle ? 0 : stride === 0 ? 24 : -26;
  const lLift = isIdle ? 0 : stride === 0 ? -10 : 4;
  const rLift = isIdle ? 0 : stride === 0 ? 4 : -10;

  // Pierna izquierda
  drawShaded(pal.pants, pal.pantsDark, -32 + lOff * 0.4, 108 + lLift, 52, () => {
    ctx.roundRect(-52 + lOff * 0.45, 72 + lLift, 44, 74, 20);
  });
  drawShaded(pal.boots, '#1c0c04', -30 + lOff * 0.55, 152 + lLift, 38, () => {
    ctx.ellipse(-28 + lOff * 0.55, 152 + lLift, 34, 21, -0.08, 0, Math.PI * 2);
  });
  // Brillo en la bota izquierda
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-36 + lOff * 0.55, 144 + lLift, 13, 6, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pierna derecha
  drawShaded(pal.pants, pal.pantsDark, 32 + rOff * 0.4, 108 + rLift, 52, () => {
    ctx.roundRect(8 + rOff * 0.45, 72 + rLift, 44, 74, 20);
  });
  drawShaded(pal.boots, '#1c0c04', 34 + rOff * 0.55, 152 + rLift, 38, () => {
    ctx.ellipse(34 + rOff * 0.55, 152 + rLift, 34, 21, 0.08, 0, Math.PI * 2);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(26 + rOff * 0.55, 144 + rLift, 13, 6, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Brazos expresivos: relajados a los lados en reposo, balanceándose al correr
  const lArmY = isIdle ? 4 : stride === 0 ? -16 : 14;
  const rArmY = isIdle ? 4 : stride === 0 ? 14 : -16;
  drawShaded(pal.shirt, pal.shirtDark, -80, 14 + lArmY, 46, () => {
    ctx.ellipse(-80, 14 + lArmY, 26, 40, 0.42, 0, Math.PI * 2);
  });
  drawShaded(pal.skin, pal.skinShadow, -94, 46 + lArmY, 24, () => {
    ctx.arc(-94, 46 + lArmY, 21, 0, Math.PI * 2);
  }, 8);

  drawShaded(pal.shirt, pal.shirtDark, 80, 14 + rArmY, 46, () => {
    ctx.ellipse(80, 14 + rArmY, 26, 40, -0.42, 0, Math.PI * 2);
  });
  drawShaded(pal.skin, pal.skinShadow, 94, 46 + rArmY, 24, () => {
    ctx.arc(94, 46 + rArmY, 21, 0, Math.PI * 2);
  }, 8);

  // Torso con volumen pictórico + tirantes/cinturón con hebilla dorada
  drawShaded(pal.shirt, pal.shirtDark, 0, 26, 98, () => {
    ctx.roundRect(-70, -34, 140, 122, 46);
  });
  drawShaded(pal.pants, pal.pantsDark, 0, 58, 78, () => {
    ctx.roundRect(-68, 28, 136, 62, [10, 10, 40, 40]);
  });

  // Cinturón + hebilla dorada
  drawFlat('#4a260e', () => {
    ctx.roundRect(-68, 20, 136, 16, 6);
  }, 6);
  if (view !== 'back') {
    drawShaded('#ffe066', '#cc8e12', 0, 28, 18, () => {
      ctx.roundRect(-16, 17, 32, 22, 6);
    }, 5);
    // Pañuelo / cuello con sombra
    drawShaded(pal.accent, pal.shirtDark, 0, -10, 42, () => {
      ctx.moveTo(-46, -28);
      ctx.quadraticCurveTo(0, -14, 46, -28);
      ctx.lineTo(0, 16);
      ctx.closePath();
    }, 7);
    // Botones decorativos
    for (const bx of [-30, 30]) {
      drawShaded('#fff0a8', '#c9971a', bx, 46, 10, () => {
        ctx.arc(bx, 46, 7.5, 0, Math.PI * 2);
      }, 4);
    }
  } else {
    // Detalle trasero (mochila / nudo de pañuelo)
    drawShaded(pal.accent, pal.shirtDark, 0, 12, 44, () => {
      ctx.roundRect(-34, -14, 68, 50, 16);
    }, 7);
  }

  // Sombra proyectada de la cabeza sobre el cuello
  ctx.fillStyle = 'rgba(38, 17, 6, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, -24, 52, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Orejas laterales humanas/animales
  if (
    characterId !== 'kuro' &&
    characterId !== 'tornillo' &&
    characterId !== 'coco' &&
    characterId !== 'ramiro'
  ) {
    for (const sx of [-70, 70]) {
      drawShaded(view === 'back' ? pal.skinShadow : pal.skin, pal.skinShadow, sx, -82, 24, () => {
        ctx.ellipse(sx, -82, 16, 20, 0, 0, Math.PI * 2);
      }, 7);
    }
  }

  // Cabeza grande expresiva (proporción cartoon tipo Don Pancho)
  drawShaded(view === 'back' ? pal.hair : pal.skin, pal.skinShadow, 0, -86, 86, () => {
    ctx.ellipse(0, -86, 74, 66, 0, 0, Math.PI * 2);
  });

  // Accesorios característicos de cada uno de los 23 personajes
  if (characterId === 'kuro') {
    drawShaded(pal.hat, pal.hatDark, 0, -88, 86, () => {
      ctx.ellipse(0, -88, 78, 70, 0, 0, Math.PI * 2);
    });
    if (view !== 'back') {
      drawShaded(pal.skin, pal.skinShadow, 0, -90, 56, () => {
        ctx.roundRect(-52, -110, 104, 38, 16);
      }, 7);
    }
    drawShaded(pal.accent, pal.hatDark, 0, -114, 72, () => {
      ctx.roundRect(-76, -126, 152, 22, 9);
    }, 7);
    drawShaded(pal.accent, pal.hatDark, -96, -104, 42, () => {
      ctx.moveTo(-66, -114);
      ctx.lineTo(-132, -96 + (stride === 0 ? -14 : 12));
      ctx.lineTo(-74, -92);
      ctx.closePath();
    }, 7);
  } else if (characterId === 'lola') {
    for (const sx of [-68, 68]) {
      drawShaded(pal.hair, '#3d1c08', sx, -52, 42, () => {
        ctx.ellipse(sx, -52, 24, 42, sx < 0 ? 0.25 : -0.25, 0, Math.PI * 2);
      }, 8);
      drawShaded(pal.accent, '#cc9a06', sx, -20, 16, () => {
        ctx.arc(sx, -20, 11, 0, Math.PI * 2);
      }, 5);
    }
    drawShaded(pal.hat, pal.hatDark, 0, -116, 82, () => {
      ctx.arc(0, -104, 76, Math.PI, 0);
      ctx.closePath();
    });
    ctx.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-34, -132], [0, -152], [34, -130]] as const) {
      ctx.beginPath();
      ctx.arc(dx, dy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (characterId === 'billy') {
    drawShaded(pal.hat, pal.hatDark, 0, -128, 122, () => {
      ctx.ellipse(0, -128, 122, 36, -0.04, 0, Math.PI * 2);
    });
    drawShaded(pal.hat, pal.hatDark, 0, -162, 74, () => {
      ctx.roundRect(-60, -200, 120, 76, [36, 36, 12, 12]);
    });
    drawShaded(pal.accent, '#8c121b', 0, -134, 60, () => {
      ctx.roundRect(-60, -142, 120, 18, 6);
    }, 6);
  } else if (characterId === 'merlin') {
    drawShaded(pal.hat, pal.hatDark, 0, -126, 114, () => {
      ctx.ellipse(0, -126, 114, 28, 0, 0, Math.PI * 2);
    });
    drawShaded(pal.hat, pal.hatDark, 0, -182, 86, () => {
      ctx.moveTo(-60, -126);
      ctx.lineTo(14, -246);
      ctx.lineTo(60, -126);
      ctx.closePath();
    });
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(-8, -172, 11, 0, Math.PI * 2);
    ctx.arc(22, -150, 8, 0, Math.PI * 2);
    ctx.fill();
    if (view !== 'back') {
      drawShaded(pal.hair, '#cbd5e1', 0, -24, 52, () => {
        ctx.moveTo(-48, -46);
        ctx.quadraticCurveTo(0, 22, 48, -46);
        ctx.closePath();
      }, 7);
    }
  } else if (characterId === 'tornillo') {
    drawShaded(pal.hat, pal.hatDark, 0, -94, 90, () => {
      ctx.roundRect(-72, -152, 144, 116, 26);
    });
    drawShaded('#576574', '#2c3640', 0, -176, 32, () => {
      ctx.roundRect(-9, -202, 18, 52, 6);
    }, 7);
    drawShaded(pal.accent, '#008c99', 0, -210, 22, () => {
      ctx.arc(0, -210, 20, 0, Math.PI * 2);
    }, 7);
  } else if (characterId === 'barbanegra') {
    drawShaded(pal.hat, pal.hatDark, 0, -150, 114, () => {
      ctx.moveTo(-114, -120);
      ctx.quadraticCurveTo(0, -224, 114, -120);
      ctx.quadraticCurveTo(0, -140, -114, -120);
      ctx.closePath();
    });
    drawShaded(pal.accent, '#b8860b', 0, -158, 18, () => {
      ctx.arc(0, -158, 15, 0, Math.PI * 2);
    }, 5);
    if (view !== 'back') {
      drawShaded(pal.hair, '#080605', 0, -34, 60, () => {
        ctx.ellipse(0, -38, 60, 30, 0, 0, Math.PI);
      }, 7);
    }
  } else if (characterId === 'zork') {
    for (const sx of [-38, 38]) {
      drawFlat(pal.skin, () => {
        ctx.moveTo(sx, -142);
        ctx.lineTo(sx * 1.4, -198);
      }, 10);
      drawShaded(pal.accent, '#089974', sx * 1.4, -204, 20, () => {
        ctx.arc(sx * 1.4, -204, 18, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'bruno' || characterId === 'rufino') {
    for (const sx of [-50, 50]) {
      drawShaded(pal.hat, pal.hatDark, sx, -154, 42, () => {
        ctx.moveTo(sx - 22, -126);
        ctx.lineTo(sx * 1.2, -202);
        ctx.lineTo(sx + 22, -126);
        ctx.closePath();
      }, 8);
    }
  } else if (characterId === 'clodomiro') {
    drawShaded('#ff4d5a', '#a81420', 0, -162, 44, () => {
      ctx.arc(-24, -150, 19, 0, Math.PI * 2);
      ctx.arc(0, -168, 24, 0, Math.PI * 2);
      ctx.arc(24, -150, 19, 0, Math.PI * 2);
    }, 7);
  } else if (characterId === 'cacareo') {
    drawShaded(pal.hair, '#cbd5e1', 0, -138, 84, () => {
      ctx.arc(-60, -120, 30, 0, Math.PI * 2);
      ctx.arc(0, -150, 36, 0, Math.PI * 2);
      ctx.arc(60, -120, 30, 0, Math.PI * 2);
    }, 7);
  } else if (characterId === 'paca') {
    drawShaded(pal.hair, '#9ca3af', 0, -166, 38, () => {
      ctx.arc(0, -166, 36, 0, Math.PI * 2);
    }, 8);
    drawShaded(pal.accent, '#d4a72c', 0, -134, 64, () => {
      ctx.roundRect(-66, -142, 132, 20, 10);
    }, 6);
  } else if (characterId === 'ramon') {
    for (const sx of [-30, 30]) {
      drawShaded(pal.hat, pal.hatDark, sx, -180, 56, () => {
        ctx.ellipse(sx, -180, 19, 58, sx < 0 ? -0.15 : 0.15, 0, Math.PI * 2);
      }, 7);
      drawFlat(pal.accent, () => {
        ctx.ellipse(sx, -180, 8, 36, sx < 0 ? -0.15 : 0.15, 0, Math.PI * 2);
      }, 4);
    }
  } else if (characterId === 'tocino') {
    for (const sx of [-50, 50]) {
      drawShaded(pal.hat, pal.hatDark, sx, -138, 28, () => {
        ctx.ellipse(sx, -138, 21, 28, sx < 0 ? -0.4 : 0.4, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'coco') {
    for (const sx of [-76, 76]) {
      drawShaded(pal.hat, pal.hatDark, sx, -86, 26, () => {
        ctx.arc(sx, -86, 24, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'plumon') {
    drawShaded(pal.accent, '#800f18', 0, -58, 92, () => {
      ctx.moveTo(-80, -26);
      ctx.lineTo(-96, -102);
      ctx.lineTo(-56, -46);
      ctx.moveTo(80, -26);
      ctx.lineTo(96, -102);
      ctx.lineTo(56, -46);
    }, 7);
  } else if (characterId === 'jacinto') {
    for (const sx of [-78, 78]) {
      drawShaded('#cbd5e1', '#64748b', sx, -94, 18, () => {
        ctx.roundRect(sx - 12, -100, 24, 14, 4);
      }, 5);
    }
  } else if (characterId === 'capitan') {
    if (view !== 'back') {
      drawShaded(pal.accent, '#d4a72c', 0, -94, 62, () => {
        ctx.roundRect(-60, -106, 120, 28, 12);
      }, 6);
    }
    drawShaded('#ff4d5a', '#9c1722', 0, -172, 34, () => {
      ctx.moveTo(-16, -146);
      ctx.lineTo(0, -200);
      ctx.lineTo(16, -146);
      ctx.closePath();
    }, 6);
  } else if (characterId === 'ramiro') {
    for (const sx of [-38, 38]) {
      drawShaded(pal.skin, pal.skinShadow, sx, -142, 26, () => {
        ctx.arc(sx, -142, 25, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'chispitas') {
    drawShaded('#ff6b6b', '#b8252a', -64, -120, 32, () => {
      ctx.arc(-64, -120, 30, 0, Math.PI * 2);
    }, 6);
    drawShaded('#4ecdc4', '#168780', 64, -120, 32, () => {
      ctx.arc(64, -120, 30, 0, Math.PI * 2);
    }, 6);
  } else if (characterId === 'frijolito') {
    drawShaded('#8ee1ff', '#2b82c9', 0, -166, 56, () => {
      ctx.moveTo(-58, -132);
      ctx.lineTo(0, -202);
      ctx.lineTo(58, -132);
      ctx.closePath();
    }, 7);
  } else if (characterId === 'pepe') {
    for (const sx of [-50, 50]) {
      drawShaded(pal.hair, '#0f1214', sx, -140, 24, () => {
        ctx.arc(sx, -140, 21, 0, Math.PI * 2);
      }, 6);
    }
    if (view !== 'back') {
      drawShaded(pal.hair, '#0f1214', 0, -92, 62, () => {
        ctx.roundRect(-62, -106, 124, 30, 14);
      }, 5);
    }
  } else if (characterId === 'margarita') {
    for (const sx of [-44, 44]) {
      drawShaded('#ffeaa7', '#c99b2e', sx, -154, 24, () => {
        ctx.ellipse(sx, -154, 13, 28, sx < 0 ? -0.45 : 0.45, 0, Math.PI * 2);
      }, 6);
    }
    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.arc(-28, 12, 20, 0, Math.PI * 2);
    ctx.arc(32, 34, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rostro de alta expresividad (estilo Don Pancho) en vista frontal y reposo
  if (view !== 'back') {
    // Mejillas sonrojadas con degradado suave
    const drawBlush = (bx: number): void => {
      const bg = ctx.createRadialGradient(bx, -66, 2, bx, -66, 18);
      bg.addColorStop(0, 'rgba(255, 105, 120, 0.52)');
      bg.addColorStop(1, 'rgba(255, 105, 120, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, -66, 18, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBlush(-46);
    drawBlush(46);

    // Ojos grandes con iris de color, pupila y doble destello
    const eyeY = characterId === 'ramiro' ? -142 : -90;
    const eyeSpread = characterId === 'ramiro' ? 38 : 26;
    for (const ex of [-eyeSpread, eyeSpread]) {
      // Parche pirata en el ojo izquierdo de Barbanegra
      if (characterId === 'barbanegra' && ex < 0) {
        drawShaded('#232c36', '#0c0f14', ex, eyeY, 20, () => {
          ctx.ellipse(ex, eyeY, 17, 17, 0, 0, Math.PI * 2);
        }, 5);
        continue;
      }
      drawFlat('#ffffff', () => {
        ctx.ellipse(ex, eyeY, 16, 21, 0, 0, Math.PI * 2);
      }, 6);
      // Iris coloreado
      ctx.fillStyle = pal.eye;
      ctx.beginPath();
      ctx.arc(ex + 2, eyeY + 1, 11.5, 0, Math.PI * 2);
      ctx.fill();
      // Pupila
      ctx.fillStyle = '#12131c';
      ctx.beginPath();
      ctx.arc(ex + 2.5, eyeY + 1.5, 6.8, 0, Math.PI * 2);
      ctx.fill();
      // Doble destello brillante
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 6, eyeY - 6, 4.2, 0, Math.PI * 2);
      ctx.arc(ex - 3, eyeY + 6, 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Ceja arqueada expresiva
      if (characterId !== 'ramiro') {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 14, eyeY - 24);
        ctx.quadraticCurveTo(ex, eyeY - 30, ex + 14, eyeY - 22);
        ctx.stroke();
      }
    }

    // Nariz / hocico 3D con brillo
    if (characterId === 'tocino') {
      drawShaded('#ff7d9c', '#cc4366', 0, -64, 24, () => {
        ctx.ellipse(0, -64, 25, 17, 0, 0, Math.PI * 2);
      }, 6);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(-8, -64, 4, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(8, -64, 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (characterId === 'chispitas') {
      drawShaded('#ff4d5a', '#a8121d', 0, -68, 16, () => {
        ctx.arc(0, -68, 15, 0, Math.PI * 2);
      }, 5);
    } else if (characterId !== 'kuro') {
      drawShaded(pal.skin, pal.skinShadow, 0, -70, 14, () => {
        ctx.ellipse(0, -70, 11, 8.5, 0, 0, Math.PI * 2);
      }, 4.5);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(-3, -72, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sonrisa alegre con dientes blancos y lengüita rosada
    if (characterId !== 'kuro') {
      drawFlat('#7d1822', () => {
        ctx.arc(0, -52, 21, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.closePath();
      }, 5.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-13, -51, 26, 7);
      ctx.fillStyle = '#ff7b93';
      ctx.beginPath();
      ctx.ellipse(0, -37, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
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

/**
 * Sprite cartoon 2D para los zorros invasores del modo cooperativo Defiende tu granja.
 */
export function createFoxSpriteTexture(): THREE.CanvasTexture {
  const key = '__fox_cartoon_sprite';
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
  ctx.translate(256, 290);

  drawOutlined('#e86a17', () => {
    ctx.ellipse(-118, 12, 74, 38, -0.35, 0, Math.PI * 2);
  });
  drawOutlined('#fff7e6', () => {
    ctx.ellipse(-164, -8, 30, 22, -0.35, 0, Math.PI * 2);
  }, 7);

  for (const lx of [-54, -14, 34, 68]) {
    drawOutlined('#2b1e16', () => {
      ctx.roundRect(lx - 14, 48, 28, 66, 12);
    }, 8);
  }

  drawOutlined('#f07822', () => {
    ctx.ellipse(4, 24, 96, 56, 0, 0, Math.PI * 2);
  });
  drawOutlined('#fff4dd', () => {
    ctx.ellipse(48, 40, 42, 26, 0.2, 0, Math.PI * 2);
  }, 6);

  for (const [ex, ey] of [[42, -92], [104, -88]] as const) {
    drawOutlined('#f07822', () => {
      ctx.moveTo(ex - 22, ey + 42);
      ctx.lineTo(ex, ey - 28);
      ctx.lineTo(ex + 22, ey + 42);
      ctx.closePath();
    }, 8);
  }

  drawOutlined('#f07822', () => {
    ctx.ellipse(76, -34, 62, 50, 0, 0, Math.PI * 2);
  });
  drawOutlined('#fff4dd', () => {
    ctx.ellipse(122, -18, 34, 22, 0.1, 0, Math.PI * 2);
  }, 7);
  drawOutlined('#1b1410', () => {
    ctx.arc(150, -22, 11, 0, Math.PI * 2);
  }, 4);

  drawOutlined('#ffeaa7', () => {
    ctx.ellipse(92, -46, 13, 15, 0, 0, Math.PI * 2);
  }, 5);
  ctx.fillStyle = '#181a24';
  ctx.beginPath();
  ctx.arc(96, -46, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  charTexCache.set(key, tex);
  return tex;
}
