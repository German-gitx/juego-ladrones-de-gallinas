import * as THREE from 'three';
import type { CharacterId } from '@chicken-heist/shared';

const charTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Genera sprites 2D cel-shaded con contornos gruesos de tinta para Lola, Billy y Kuro
 * (preservando intactos los sprites personalizados de Pancho).
 */
export function createRivalSpriteTexture(
  characterId: CharacterId,
  stride: 0 | 1,
  view: 'front' | 'back' = 'front'
): THREE.CanvasTexture {
  const key = `__rival_${characterId}_${view}_${stride}`;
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
    merlin: {
      shirt: '#3b4cc0',
      pants: '#252f80',
      hat: '#2b3990',
      accent: '#ffd93d',
      skin: '#ffdbb8',
      hair: '#eef2ff',
    },
    tornillo: {
      shirt: '#7f8fa6',
      pants: '#576574',
      hat: '#95afc0',
      accent: '#00d2d3',
      skin: '#c8d6e5',
      hair: '#576574',
    },
    barbanegra: {
      shirt: '#c0392b',
      pants: '#2c3e50',
      hat: '#1e272e',
      accent: '#f1c40f',
      skin: '#f5c6a5',
      hair: '#1b1410',
    },
    zork: {
      shirt: '#6c5ce7',
      pants: '#341f97',
      hat: '#00b894',
      accent: '#55efc4',
      skin: '#7bed9f',
      hair: '#2ed573',
    },
    bruno: {
      shirt: '#636e72',
      pants: '#2d3436',
      hat: '#535c68',
      accent: '#ff7675',
      skin: '#b2bec3',
      hair: '#2d3436',
    },
    clodomiro: {
      shirt: '#fff7e6',
      pants: '#f39c12',
      hat: '#ffffff',
      accent: '#e74c3c',
      skin: '#ffd6b0',
      hair: '#d2dae2',
    },
    cacareo: {
      shirt: '#f5f6fa',
      pants: '#2980b9',
      hat: '#dcdde1',
      accent: '#00a8ff',
      skin: '#ffdbb8',
      hair: '#f5f6fa',
    },
    paca: {
      shirt: '#e84393',
      pants: '#fd79a8',
      hat: '#dfe6e9',
      accent: '#ffeaa7',
      skin: '#ffd4b0',
      hair: '#dfe6e9',
    },
    ramon: {
      shirt: '#74b9ff',
      pants: '#0984e3',
      hat: '#f5f6fa',
      accent: '#ff9ff3',
      skin: '#f5f6fa',
      hair: '#dfe6e9',
    },
    tocino: {
      shirt: '#ff9ff3',
      pants: '#e84393',
      hat: '#f8a5c2',
      accent: '#ffeaa7',
      skin: '#f8a5c2',
      hair: '#f78fb3',
    },
    coco: {
      shirt: '#e17055',
      pants: '#6c3d1e',
      hat: '#8d5524',
      accent: '#ffe047',
      skin: '#d99b66',
      hair: '#5c3317',
    },
    rufino: {
      shirt: '#e67e22',
      pants: '#2c3e50',
      hat: '#d35400',
      accent: '#fff7e6',
      skin: '#f39c12',
      hair: '#d35400',
    },
    plumon: {
      shirt: '#2d1e42',
      pants: '#1a1423',
      hat: '#6c5ce7',
      accent: '#e63946',
      skin: '#e8eaf6',
      hair: '#1a1423',
    },
    jacinto: {
      shirt: '#636e72',
      pants: '#2d3436',
      hat: '#55efc4',
      accent: '#a29bfe',
      skin: '#81ecec',
      hair: '#2d3436',
    },
    capitan: {
      shirt: '#0984e3',
      pants: '#d63031',
      hat: '#fdcb6e',
      accent: '#ffeaa7',
      skin: '#ffd4b0',
      hair: '#6b3a1e',
    },
    ramiro: {
      shirt: '#00b894',
      pants: '#006266',
      hat: '#55efc4',
      accent: '#ff7675',
      skin: '#55efc4',
      hair: '#00b894',
    },
    chispitas: {
      shirt: '#fd79a8',
      pants: '#00cec9',
      hat: '#ffeaa7',
      accent: '#e63946',
      skin: '#ffffff',
      hair: '#ff6b6b',
    },
    frijolito: {
      shirt: '#00a8ff',
      pants: '#192a56',
      hat: '#dcdde1',
      accent: '#74b9ff',
      skin: '#ffd4b0',
      hair: '#2f3640',
    },
    pepe: {
      shirt: '#636e72',
      pants: '#2d3436',
      hat: '#b2bec3',
      accent: '#dfe6e9',
      skin: '#b2bec3',
      hair: '#2d3436',
    },
    margarita: {
      shirt: '#ffffff',
      pants: '#2d3436',
      hat: '#f5f6fa',
      accent: '#ff9ff3',
      skin: '#ffffff',
      hair: '#2d3436',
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

  // Torso con sombreado cel-shaded cálido (volumen cartoon)
  drawOutlined(pal.shirt, () => {
    ctx.roundRect(-68, -32, 136, 118, 42);
  });
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-64, -28, 128, 110, 38);
  ctx.clip();
  const torsoHighlight = ctx.createRadialGradient(-24, -18, 8, 0, 12, 92);
  torsoHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  torsoHighlight.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
  torsoHighlight.addColorStop(1, 'rgba(20, 10, 4, 0.24)');
  ctx.fillStyle = torsoHighlight;
  ctx.fillRect(-70, -34, 140, 122);
  ctx.restore();

  drawOutlined(pal.pants, () => {
    ctx.roundRect(-66, 26, 132, 64, [12, 12, 36, 36]);
  });

  // Accesorio de pecho / pañuelo (en espalda se dibuja como nudo/mochila)
  if (view === 'front') {
    drawOutlined(pal.accent, () => {
      ctx.moveTo(-42, -26);
      ctx.lineTo(42, -26);
      ctx.lineTo(0, 18);
      ctx.closePath();
    }, 8);
  } else {
    drawOutlined(pal.accent, () => {
      ctx.roundRect(-34, -14, 68, 52, 16);
    }, 7);
  }

  // Cabeza con volumen cel-shaded
  drawOutlined(view === 'back' ? pal.hair : pal.skin, () => {
    ctx.ellipse(0, -82, 70, 62, 0, 0, Math.PI * 2);
  });
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -82, 66, 58, 0, 0, Math.PI * 2);
  ctx.clip();
  const headGlow = ctx.createRadialGradient(-22, -108, 6, 0, -82, 76);
  headGlow.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  headGlow.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
  headGlow.addColorStop(1, 'rgba(30, 14, 6, 0.22)');
  ctx.fillStyle = headGlow;
  ctx.fillRect(-72, -146, 144, 128);
  ctx.restore();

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
  } else if (characterId === 'merlin') {
    // Sombrero puntiagudo de mago con estrellas + barba blanca
    drawOutlined(pal.hat, () => {
      ctx.ellipse(0, -124, 110, 28, 0, 0, Math.PI * 2);
    });
    drawOutlined(pal.hat, () => {
      ctx.moveTo(-58, -124);
      ctx.lineTo(12, -238);
      ctx.lineTo(58, -124);
      ctx.closePath();
    });
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(-6, -168, 10, 0, Math.PI * 2);
    ctx.arc(20, -148, 7, 0, Math.PI * 2);
    ctx.fill();
    drawOutlined(pal.hair, () => {
      ctx.moveTo(-42, -46);
      ctx.quadraticCurveTo(0, 12, 42, -46);
      ctx.closePath();
    }, 7);
  } else if (characterId === 'tornillo') {
    // Cabeza cuadrada metálica + antena luminosa
    drawOutlined(pal.hat, () => {
      ctx.roundRect(-68, -148, 136, 112, 22);
    });
    drawOutlined('#576574', () => {
      ctx.roundRect(-8, -198, 16, 52, 6);
    }, 7);
    drawOutlined(pal.accent, () => {
      ctx.arc(0, -206, 18, 0, Math.PI * 2);
    }, 7);
  } else if (characterId === 'barbanegra') {
    // Sombrero pirata bicornio + barba espesa negra
    drawOutlined(pal.hat, () => {
      ctx.moveTo(-108, -118);
      ctx.quadraticCurveTo(0, -214, 108, -118);
      ctx.quadraticCurveTo(0, -138, -108, -118);
      ctx.closePath();
    });
    drawOutlined(pal.accent, () => {
      ctx.arc(0, -156, 14, 0, Math.PI * 2);
    }, 5);
    drawOutlined(pal.hair, () => {
      ctx.ellipse(0, -40, 56, 26, 0, 0, Math.PI);
    }, 7);
  } else if (characterId === 'zork') {
    // Antenas extraterrestres gemelas
    for (const sx of [-36, 36]) {
      drawOutlined(pal.skin, () => {
        ctx.moveTo(sx, -138);
        ctx.lineTo(sx * 1.4, -194);
      }, 9);
      drawOutlined(pal.accent, () => {
        ctx.arc(sx * 1.4, -200, 16, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'bruno') {
    // Orejas puntiagudas de lobo
    for (const sx of [-48, 48]) {
      drawOutlined(pal.hat, () => {
        ctx.moveTo(sx - 20, -124);
        ctx.lineTo(sx * 1.15, -196);
        ctx.lineTo(sx + 20, -124);
        ctx.closePath();
      });
    }
  } else if (characterId === 'clodomiro') {
    // Disfraz de gallina: cresta roja en la cabeza
    drawOutlined('#e74c3c', () => {
      ctx.arc(-22, -148, 18, 0, Math.PI * 2);
      ctx.arc(0, -162, 22, 0, Math.PI * 2);
      ctx.arc(22, -148, 18, 0, Math.PI * 2);
    }, 7);
  } else if (characterId === 'cacareo') {
    // Cabello alborotado de científico + gafas azules
    drawOutlined(pal.hair, () => {
      ctx.arc(-58, -118, 28, 0, Math.PI * 2);
      ctx.arc(0, -146, 34, 0, Math.PI * 2);
      ctx.arc(58, -118, 28, 0, Math.PI * 2);
    }, 7);
  } else if (characterId === 'paca') {
    // Moño de abuela + pañuelo cálido
    drawOutlined(pal.hair, () => {
      ctx.arc(0, -162, 34, 0, Math.PI * 2);
    }, 8);
    drawOutlined(pal.accent, () => {
      ctx.roundRect(-64, -138, 128, 20, 10);
    }, 6);
  } else if (characterId === 'ramon') {
    // Orejas largas de conejo
    for (const sx of [-28, 28]) {
      drawOutlined(pal.hat, () => {
        ctx.ellipse(sx, -176, 18, 56, sx < 0 ? -0.15 : 0.15, 0, Math.PI * 2);
      }, 7);
      drawOutlined(pal.accent, () => {
        ctx.ellipse(sx, -176, 8, 36, sx < 0 ? -0.15 : 0.15, 0, Math.PI * 2);
      }, 4);
    }
  } else if (characterId === 'tocino') {
    // Orejas de cerdito + hocico rosado
    for (const sx of [-48, 48]) {
      drawOutlined(pal.hat, () => {
        ctx.ellipse(sx, -134, 20, 26, sx < 0 ? -0.4 : 0.4, 0, Math.PI * 2);
      }, 7);
    }
    drawOutlined('#ff7675', () => {
      ctx.ellipse(0, -64, 24, 16, 0, 0, Math.PI * 2);
    }, 6);
  } else if (characterId === 'coco') {
    // Orejas redondas de mono
    for (const sx of [-72, 72]) {
      drawOutlined(pal.hat, () => {
        ctx.arc(sx, -84, 22, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'rufino') {
    // Orejas puntiagudas de zorro naranja
    for (const sx of [-48, 48]) {
      drawOutlined(pal.hat, () => {
        ctx.moveTo(sx - 20, -124);
        ctx.lineTo(sx * 1.2, -196);
        ctx.lineTo(sx + 20, -124);
        ctx.closePath();
      }, 7);
    }
  } else if (characterId === 'plumon') {
    // Cuello alto de vampiro + cabello en pico
    drawOutlined(pal.accent, () => {
      ctx.moveTo(-78, -26);
      ctx.lineTo(-92, -96);
      ctx.lineTo(-54, -44);
      ctx.moveTo(78, -26);
      ctx.lineTo(92, -96);
      ctx.lineTo(54, -44);
    }, 7);
  } else if (characterId === 'jacinto') {
    // Tornillos laterales + cicatriz divertida
    for (const sx of [-74, 74]) {
      drawOutlined('#b2bec3', () => {
        ctx.roundRect(sx - 10, -96, 20, 14, 4);
      }, 5);
    }
  } else if (characterId === 'capitan') {
    // Antifaz heroico + cresta dorada
    drawOutlined(pal.accent, () => {
      ctx.roundRect(-58, -104, 116, 26, 10);
    }, 6);
    drawOutlined('#e63946', () => {
      ctx.moveTo(-14, -142);
      ctx.lineTo(0, -194);
      ctx.lineTo(14, -142);
      ctx.closePath();
    }, 6);
  } else if (characterId === 'ramiro') {
    // Ojos saltones de sapo arriba de la cabeza
    for (const sx of [-36, 36]) {
      drawOutlined(pal.skin, () => {
        ctx.arc(sx, -138, 24, 0, Math.PI * 2);
      }, 7);
    }
  } else if (characterId === 'chispitas') {
    // Peluca de payaso colorida + nariz roja
    drawOutlined('#ff6b6b', () => {
      ctx.arc(-62, -116, 28, 0, Math.PI * 2);
    }, 6);
    drawOutlined('#4ecdc4', () => {
      ctx.arc(62, -116, 28, 0, Math.PI * 2);
    }, 6);
    drawOutlined('#e63946', () => {
      ctx.arc(0, -68, 14, 0, Math.PI * 2);
    }, 5);
  } else if (characterId === 'frijolito') {
    // Gorro de hielo cristalino
    drawOutlined('#74b9ff', () => {
      ctx.moveTo(-54, -130);
      ctx.lineTo(0, -196);
      ctx.lineTo(54, -130);
      ctx.closePath();
    }, 7);
  } else if (characterId === 'pepe') {
    // Antifaz de mapache + orejas redondas
    for (const sx of [-48, 48]) {
      drawOutlined(pal.hair, () => {
        ctx.arc(sx, -136, 20, 0, Math.PI * 2);
      }, 6);
    }
    drawOutlined(pal.hair, () => {
      ctx.roundRect(-58, -104, 116, 28, 12);
    }, 5);
  } else if (characterId === 'margarita') {
    // Cuernos y orejas de vaca + manchas negras
    for (const sx of [-42, 42]) {
      drawOutlined('#ffeaa7', () => {
        ctx.ellipse(sx, -150, 12, 26, sx < 0 ? -0.45 : 0.45, 0, Math.PI * 2);
      }, 6);
    }
    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.arc(-28, 12, 20, 0, Math.PI * 2);
    ctx.arc(32, 34, 18, 0, Math.PI * 2);
    ctx.fill();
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

  if (view === 'front') {
    // Mejillas sonrojadas cartoon
    ctx.fillStyle = 'rgba(255, 118, 117, 0.38)';
    ctx.beginPath();
    ctx.ellipse(-44, -66, 14, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(44, -66, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ojos grandes expresivos + cejas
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
      // Ceja expresiva
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 13, -112);
      ctx.lineTo(ex + 13, -110);
      ctx.stroke();
    }

    if (characterId !== 'kuro') {
      // Sonrisa alegre
      drawOutlined('#8a2228', () => {
        ctx.arc(0, -56, 18, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.closePath();
      }, 6);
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

  // Cola esponjosa naranja con punta blanca
  drawOutlined('#e86a17', () => {
    ctx.ellipse(-118, 12, 74, 38, -0.35, 0, Math.PI * 2);
  });
  drawOutlined('#fff7e6', () => {
    ctx.ellipse(-164, -8, 30, 22, -0.35, 0, Math.PI * 2);
  }, 7);

  // Patas
  for (const lx of [-54, -14, 34, 68]) {
    drawOutlined('#2b1e16', () => {
      ctx.roundRect(lx - 14, 48, 28, 66, 12);
    }, 8);
  }

  // Cuerpo naranja
  drawOutlined('#f07822', () => {
    ctx.ellipse(4, 24, 96, 56, 0, 0, Math.PI * 2);
  });
  drawOutlined('#fff4dd', () => {
    ctx.ellipse(48, 40, 42, 26, 0.2, 0, Math.PI * 2);
  }, 6);

  // Orejas puntiagudas
  for (const [ex, ey] of [
    [42, -92],
    [104, -88],
  ] as const) {
    drawOutlined('#f07822', () => {
      ctx.moveTo(ex - 22, ey + 42);
      ctx.lineTo(ex, ey - 28);
      ctx.lineTo(ex + 22, ey + 42);
      ctx.closePath();
    }, 8);
  }

  // Cabeza y hocico travieso
  drawOutlined('#f07822', () => {
    ctx.ellipse(76, -34, 62, 50, 0, 0, Math.PI * 2);
  });
  drawOutlined('#fff4dd', () => {
    ctx.ellipse(122, -18, 34, 22, 0.1, 0, Math.PI * 2);
  }, 7);
  drawOutlined('#1b1410', () => {
    ctx.arc(150, -22, 11, 0, Math.PI * 2);
  }, 4);

  // Ojo pícaro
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
