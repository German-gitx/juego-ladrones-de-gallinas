import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Carga un sprite 2D caricaturesco con fondo magenta sólido (#FF00FF),
 * elimina el fondo mediante flood-fill desde los bordes + despill suave
 * para dejar bordes limpios sin halo rosado y devuelve una CanvasTexture.
 */
export function loadCartoonSpriteTexture(url: string): THREE.CanvasTexture {
  const cached = textureCache.get(url);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = 512;
    const h = 512;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Detectar píxeles de fondo magenta (R alto, B alto, G bajo)
    const isMagentaBg = (idx: number, strictness: number): boolean => {
      const r = data[idx]!;
      const g = data[idx + 1]!;
      const b = data[idx + 2]!;
      const magentaScore = Math.min(r, b) - g;
      return magentaScore > strictness && r > 125 && b > 125;
    };

    // Flood-fill BFS desde los 4 bordes para nunca borrar detalles internos del personaje
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const pushIfBg = (x: number, y: number): void => {
      const p = y * w + x;
      if (visited[p]) return;
      if (isMagentaBg(p * 4, 38)) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (head < tail) {
      const p = queue[head++]!;
      const x = p % w;
      const y = (p - x) / w;
      data[p * 4 + 3] = 0;

      if (x > 0) pushIfBg(x - 1, y);
      if (x < w - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < h - 1) pushIfBg(x, y + 1);
    }

    // Pase de despill / suavizado en píxeles fronterizos para eliminar cualquier halo magenta
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const idx = p * 4;
        if (data[idx + 3] === 0) continue;

        const hasTransparentNeighbor =
          data[(p - 1) * 4 + 3] === 0 ||
          data[(p + 1) * 4 + 3] === 0 ||
          data[(p - w) * 4 + 3] === 0 ||
          data[(p + w) * 4 + 3] === 0;

        if (hasTransparentNeighbor) {
          const r = data[idx]!;
          const g = data[idx + 1]!;
          const b = data[idx + 2]!;
          if (Math.min(r, b) - g > 18) {
            data[idx + 3] = 0;
          } else {
            // Descontaminar tinte magenta residual en borde antialias
            if (r > g + 30 && b > g + 30) {
              data[idx] = Math.round(r * 0.65);
              data[idx + 2] = Math.round(b * 0.65);
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    texture.needsUpdate = true;
  };
  img.src = url;

  textureCache.set(url, texture);
  return texture;
}

/**
 * Genera una textura procedural de estrella de impacto estilo cómic (como Super Smash Bros.).
 */
export function createComicStarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const cx = 64;
  const cy = 64;

  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  const spikes = 9;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 56 : 24;
    const a = (i * Math.PI) / spikes;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 56);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.4, '#ffeb3b');
  grad.addColorStop(1, '#ff9800');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3b1e08';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dibuja un sprite 2D cel-shaded de alta definición de Pancho visto de ESPALDAS
 * (para animar cuando sube / corre alejándose de la cámara) con 2 zancadas alternas
 * y contornos gruesos de tinta que combinan con los sprites frontales.
 */
export function createPanchoBackSpriteTexture(stride: 1 | 2): THREE.CanvasTexture {
  const key = `__pancho_back_${stride}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ink = '#2b170b';

  const drawOutlined = (
    fill: string,
    drawPath: () => void,
    lineWidth = 10
  ): void => {
    ctx.beginPath();
    drawPath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  ctx.clearRect(0, 0, 512, 512);
  ctx.save();

  const leftUp = stride === 1;
  const bobY = leftUp ? -6 : 4;
  ctx.translate(256, 266 + bobY);

  // --- PIERNAS Y BOTAS (una levantada enseñando la suela, otra apoyada) ---
  const leftLegY = leftUp ? 112 : 148;
  const rightLegY = leftUp ? 148 : 112;

  // Pierna izquierda (pantalón mezclilla)
  drawOutlined('#2b66c4', () => {
    ctx.roundRect(-64, 70, 52, leftUp ? 56 : 86, 20);
  });
  // Pierna derecha
  drawOutlined('#2458ad', () => {
    ctx.roundRect(12, 70, 52, leftUp ? 86 : 56, 20);
  });

  // Bota izquierda
  drawOutlined('#6c3b1d', () => {
    ctx.ellipse(-38, leftLegY + 18, 34, leftUp ? 28 : 22, 0, 0, Math.PI * 2);
  });
  if (leftUp) {
    // Suela visible de la bota levantada (efecto clásico de correr hacia arriba)
    drawOutlined('#4a2611', () => {
      ctx.ellipse(-38, leftLegY + 20, 22, 16, 0, 0, Math.PI * 2);
    }, 6);
  }

  // Bota derecha
  drawOutlined('#6c3b1d', () => {
    ctx.ellipse(38, rightLegY + 18, 34, leftUp ? 22 : 28, 0, 0, Math.PI * 2);
  });
  if (!leftUp) {
    drawOutlined('#4a2611', () => {
      ctx.ellipse(38, rightLegY + 20, 22, 16, 0, 0, Math.PI * 2);
    }, 6);
  }

  // --- BRAZOS BALANCEÁNDOSE EN OPOSICIÓN A LAS PIERNAS ---
  const leftArmY = leftUp ? 24 : -4;
  const rightArmY = leftUp ? -4 : 24;

  // Brazo izquierdo (camisa roja + mano)
  drawOutlined('#e23d35', () => {
    ctx.ellipse(-92, leftArmY + 10, 28, 42, leftUp ? 0.35 : -0.35, 0, Math.PI * 2);
  });
  drawOutlined('#ffcfa4', () => {
    ctx.arc(-102, leftArmY + 42, 20, 0, Math.PI * 2);
  }, 8);

  // Brazo derecho
  drawOutlined('#d1342c', () => {
    ctx.ellipse(92, rightArmY + 10, 28, 42, leftUp ? 0.35 : -0.35, 0, Math.PI * 2);
  });
  drawOutlined('#ffcfa4', () => {
    ctx.arc(102, rightArmY + 42, 20, 0, Math.PI * 2);
  }, 8);

  // --- TORSO (CAMISA ROJA + OVEROL AZUL CON TIRANTES CRUZADOS EN X) ---
  drawOutlined('#e63f37', () => {
    ctx.roundRect(-80, -34, 160, 128, 48);
  });

  // Parte baja del overol azul
  drawOutlined('#2e6bd0', () => {
    ctx.roundRect(-78, 22, 156, 78, [14, 14, 42, 42]);
  });

  // Bolsillo trasero del overol
  drawOutlined('#2357ad', () => {
    ctx.roundRect(-24, 46, 48, 34, 8);
  }, 6);

  // Tirantes cruzados en la espalda
  ctx.lineWidth = 22;
  ctx.strokeStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-48, -24);
  ctx.lineTo(44, 30);
  ctx.moveTo(48, -24);
  ctx.lineTo(-44, 30);
  ctx.stroke();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#3374de';
  ctx.beginPath();
  ctx.moveTo(-48, -24);
  ctx.lineTo(44, 30);
  ctx.moveTo(48, -24);
  ctx.lineTo(-44, 30);
  ctx.stroke();

  // Nudo trasero del pañuelo rojo en el cuello
  drawOutlined('#d92d2d', () => {
    ctx.moveTo(-26, -32);
    ctx.lineTo(26, -32);
    ctx.lineTo(8, 12);
    ctx.lineTo(-8, 12);
    ctx.closePath();
  }, 8);

  // --- CABEZA VISTA DE ESPALDAS (OREJAS + CABELLO NEGRO) ---
  drawOutlined('#ffcfa4', () => {
    ctx.arc(-78, -80, 22, 0, Math.PI * 2);
  }, 8);
  drawOutlined('#ffcfa4', () => {
    ctx.arc(78, -80, 22, 0, Math.PI * 2);
  }, 8);
  drawOutlined('#261d1c', () => {
    ctx.ellipse(0, -82, 74, 58, 0, 0, Math.PI * 2);
  });

  // --- SOMBRERO DE PAJA DORADO CON CINTA ROJA ---
  // Ala ancha ondulada
  drawOutlined('#f5c847', () => {
    ctx.ellipse(0, -118, 138, 46, 0, 0, Math.PI * 2);
  }, 11);

  // Sombra cálida bajo la copa
  ctx.fillStyle = 'rgba(180, 110, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, -118, 96, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Copa del sombrero
  drawOutlined('#f7d159', () => {
    ctx.moveTo(-78, -120);
    ctx.quadraticCurveTo(-76, -214, 0, -214);
    ctx.quadraticCurveTo(76, -214, 78, -120);
    ctx.quadraticCurveTo(0, -100, -78, -120);
    ctx.closePath();
  }, 11);

  // Brillo cel-shaded superior en la copa
  ctx.fillStyle = '#fff0a6';
  ctx.beginPath();
  ctx.ellipse(-18, -182, 34, 15, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Cinta roja alrededor de la copa con lacito trasero
  drawOutlined('#df3232', () => {
    ctx.moveTo(-77, -134);
    ctx.quadraticCurveTo(0, -112, 77, -134);
    ctx.lineTo(79, -114);
    ctx.quadraticCurveTo(0, -92, -79, -114);
    ctx.closePath();
  }, 8);

  // Colitas ondeantes de la cinta roja
  const ribbonWave = leftUp ? 10 : -10;
  drawOutlined('#df3232', () => {
    ctx.moveTo(-6, -112);
    ctx.lineTo(-26 + ribbonWave, -74);
    ctx.lineTo(-4 + ribbonWave, -78);
    ctx.closePath();
  }, 7);
  drawOutlined('#df3232', () => {
    ctx.moveTo(6, -112);
    ctx.lineTo(28 + ribbonWave, -76);
    ctx.lineTo(6 + ribbonWave, -80);
    ctx.closePath();
  }, 7);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}

/**
 * Dibuja un sprite 2D cel-shaded de alta definición de Pancho corriendo DE FRENTE
 * hacia la cámara (exclusivo para cuando baja recto hacia abajo, sin afectar diagonales),
 * con 2 zancadas alternas y contornos gruesos de tinta.
 */
export function createPanchoFrontSpriteTexture(stride: 1 | 2): THREE.CanvasTexture {
  const key = `__pancho_front_${stride}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ink = '#2b170b';

  const drawOutlined = (
    fill: string,
    drawPath: () => void,
    lineWidth = 10
  ): void => {
    ctx.beginPath();
    drawPath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  ctx.clearRect(0, 0, 512, 512);
  ctx.save();

  const leftForward = stride === 1;
  const bobY = leftForward ? -5 : 4;
  ctx.translate(256, 266 + bobY);

  // --- PIERNAS Y BOTAS CORRIENDO DE FRENTE (una más grande/adelante hacia cámara) ---
  const leftFootY = leftForward ? 156 : 122;
  const rightFootY = leftForward ? 122 : 156;
  const leftScale = leftForward ? 1.15 : 0.86;
  const rightScale = leftForward ? 0.86 : 1.15;

  // Piernas de mezclilla
  drawOutlined('#2b66c4', () => {
    ctx.roundRect(-62, 68, 50, leftForward ? 86 : 58, 20);
  });
  drawOutlined('#2458ad', () => {
    ctx.roundRect(12, 68, 50, leftForward ? 58 : 86, 20);
  });

  // Bota izquierda
  drawOutlined('#6c3b1d', () => {
    ctx.ellipse(-38, leftFootY + 14, 34 * leftScale, 24 * leftScale, 0, 0, Math.PI * 2);
  });
  // Brillo en puntera de bota adelantada
  if (leftForward) {
    ctx.fillStyle = '#99592e';
    ctx.beginPath();
    ctx.ellipse(-42, leftFootY + 8, 14, 7, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bota derecha
  drawOutlined('#6c3b1d', () => {
    ctx.ellipse(38, rightFootY + 14, 34 * rightScale, 24 * rightScale, 0, 0, Math.PI * 2);
  });
  if (!leftForward) {
    ctx.fillStyle = '#99592e';
    ctx.beginPath();
    ctx.ellipse(42, rightFootY + 8, 14, 7, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- BRAZOS BALANCEÁNDOSE EN OPOSICIÓN ---
  const leftArmY = leftForward ? -2 : 28;
  const rightArmY = leftForward ? 28 : -2;

  drawOutlined('#e23d35', () => {
    ctx.ellipse(-94, leftArmY + 12, 28, 42, leftForward ? -0.35 : 0.35, 0, Math.PI * 2);
  });
  drawOutlined('#ffcfa4', () => {
    ctx.arc(-104, leftArmY + 44, 21, 0, Math.PI * 2);
  }, 8);

  drawOutlined('#d1342c', () => {
    ctx.ellipse(94, rightArmY + 12, 28, 42, leftForward ? -0.35 : 0.35, 0, Math.PI * 2);
  });
  drawOutlined('#ffcfa4', () => {
    ctx.arc(104, rightArmY + 44, 21, 0, Math.PI * 2);
  }, 8);

  // --- TORSO FRONTAL (CAMISA ROJA + PETO AZUL + BOTONES DORADOS + PAÑUELO) ---
  drawOutlined('#e63f37', () => {
    ctx.roundRect(-80, -34, 160, 126, 48);
  });

  // Base del overol azul
  drawOutlined('#2e6bd0', () => {
    ctx.roundRect(-78, 22, 156, 78, [14, 14, 42, 42]);
  });

  // Pechera del peto
  drawOutlined('#3374de', () => {
    ctx.roundRect(-52, -16, 104, 62, 14);
  }, 8);

  // Botones dorados del peto
  for (const bx of [-34, 34]) {
    drawOutlined('#ffd54f', () => {
      ctx.arc(bx, -2, 11, 0, Math.PI * 2);
    }, 6);
  }

  // Pañuelo rojo en el cuello
  drawOutlined('#d92d2d', () => {
    ctx.moveTo(-48, -34);
    ctx.quadraticCurveTo(0, -10, 48, -34);
    ctx.lineTo(36, -18);
    ctx.quadraticCurveTo(0, 6, -36, -18);
    ctx.closePath();
  }, 8);

  // --- ROSTRO FRONTAL EXPRESIVO DE PANCHO ---
  drawOutlined('#ffcfa4', () => {
    ctx.arc(-78, -80, 22, 0, Math.PI * 2);
  }, 8);
  drawOutlined('#ffcfa4', () => {
    ctx.arc(78, -80, 22, 0, Math.PI * 2);
  }, 8);
  drawOutlined('#ffcfa4', () => {
    ctx.ellipse(0, -80, 76, 64, 0, 0, Math.PI * 2);
  });

  // Mejillas sonrosadas
  ctx.fillStyle = 'rgba(244, 130, 130, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-44, -64, 18, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(44, -64, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ojos grandes con brillo especular
  for (const ex of [-28, 28]) {
    drawOutlined('#ffffff', () => {
      ctx.ellipse(ex, -92, 17, 21, 0, 0, Math.PI * 2);
    }, 6);
    ctx.fillStyle = '#181a24';
    ctx.beginPath();
    ctx.arc(ex, -90, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 4, -95, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cejas gruesas simpáticas
  ctx.strokeStyle = '#1e1615';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-44, -116);
  ctx.quadraticCurveTo(-28, -124, -14, -114);
  ctx.moveTo(44, -116);
  ctx.quadraticCurveTo(28, -124, 14, -114);
  ctx.stroke();

  // Sonrisa feliz
  drawOutlined('#7d1e24', () => {
    ctx.arc(0, -52, 24, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
  }, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-16, -50, 32, 8);

  // Bigote negro exuberante
  drawOutlined('#1e1818', () => {
    ctx.moveTo(0, -64);
    ctx.quadraticCurveTo(-26, -80, -54, -56);
    ctx.quadraticCurveTo(-30, -44, 0, -54);
    ctx.quadraticCurveTo(30, -44, 54, -56);
    ctx.quadraticCurveTo(26, -80, 0, -64);
    ctx.closePath();
  }, 7);

  // Nariz caricaturesca
  drawOutlined('#ffbe8f', () => {
    ctx.ellipse(0, -72, 16, 13, 0, 0, Math.PI * 2);
  }, 6);

  // --- SOMBRERO DE PAJA DORADO CON CINTA ROJA ---
  drawOutlined('#f5c847', () => {
    ctx.ellipse(0, -126, 138, 44, 0, 0, Math.PI * 2);
  }, 11);

  drawOutlined('#f7d159', () => {
    ctx.moveTo(-78, -128);
    ctx.quadraticCurveTo(-76, -218, 0, -218);
    ctx.quadraticCurveTo(76, -218, 78, -128);
    ctx.quadraticCurveTo(0, -108, -78, -128);
    ctx.closePath();
  }, 11);

  ctx.fillStyle = '#fff0a6';
  ctx.beginPath();
  ctx.ellipse(-18, -186, 34, 14, -0.2, 0, Math.PI * 2);
  ctx.fill();

  drawOutlined('#df3232', () => {
    ctx.moveTo(-77, -142);
    ctx.quadraticCurveTo(0, -120, 77, -142);
    ctx.lineTo(79, -122);
    ctx.quadraticCurveTo(0, -100, -79, -122);
    ctx.closePath();
  }, 8);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}

/**
 * Dibuja un ciclo real de 4 fotogramas de Pancho corriendo de perfil / 3/4 (mirando a la derecha)
 * para las direcciones laterales y diagonales, con brazos y piernas alternando ampliamente.
 * Frames: 0 = Zancada A, 1 = Paso A, 2 = Zancada B (opuesta), 3 = Paso B.
 */
export function createPanchoSideRunSpriteTexture(frame: 0 | 1 | 2 | 3): THREE.CanvasTexture {
  const key = `__pancho_side_run_${frame}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ink = '#2b170b';

  const drawOutlined = (
    fill: string,
    drawPath: () => void,
    lineWidth = 10
  ): void => {
    ctx.beginPath();
    drawPath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const drawLimb = (
    hipX: number,
    hipY: number,
    angleRad: number,
    length: number,
    thickness: number,
    color: string,
    endColor: string,
    isBoot: boolean
  ): void => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(angleRad);

    // Segmento principal de pierna o brazo
    drawOutlined(color, () => {
      ctx.roundRect(-thickness * 0.5, -8, thickness, length, thickness * 0.45);
    }, 9);

    if (isBoot) {
      // Bota marrón con puntera hacia la derecha
      drawOutlined(endColor, () => {
        ctx.ellipse(10, length - 4, 34, 21, 0, 0, Math.PI * 2);
      }, 9);
      ctx.fillStyle = '#99592e';
      ctx.beginPath();
      ctx.ellipse(18, length - 9, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Mano caricaturesca redondeada
      drawOutlined(endColor, () => {
        ctx.arc(0, length - 2, 21, 0, Math.PI * 2);
      }, 8);
    }

    ctx.restore();
  };

  // Ángulos expresivos de carrera (en radianes; negativo = hacia adelante/derecha, positivo = hacia atrás/izquierda)
  const poses: Record<
    0 | 1 | 2 | 3,
    {
      bobY: number;
      lean: number;
      frontLeg: number;
      backLeg: number;
      frontArm: number;
      backArm: number;
    }
  > = {
    0: { bobY: -10, lean: 0.14, frontLeg: -0.78, backLeg: 0.72, frontArm: 0.85, backArm: -0.82 },
    1: { bobY: 6, lean: 0.1, frontLeg: -0.18, backLeg: 0.25, frontArm: 0.22, backArm: -0.22 },
    2: { bobY: -10, lean: 0.14, frontLeg: 0.72, backLeg: -0.78, frontArm: -0.82, backArm: 0.85 },
    3: { bobY: 6, lean: 0.1, frontLeg: 0.25, backLeg: -0.18, frontArm: -0.22, backArm: 0.22 },
  };

  const p = poses[frame];
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 264 + p.bobY);

  // 1. Brazo trasero (detrás del torso)
  drawLimb(10, -4, p.backArm, 72, 36, '#c73028', '#f2bd94', false);

  // 2. Pierna trasera (detrás del torso)
  drawLimb(-4, 72, p.backLeg, 84, 44, '#21509c', '#572f16', true);

  // 3. Torso inclinado hacia adelante en carrera
  ctx.save();
  ctx.rotate(p.lean);

  // Camisa roja
  drawOutlined('#e63f37', () => {
    ctx.roundRect(-64, -36, 130, 120, 44);
  });

  // Overol azul
  drawOutlined('#2e6bd0', () => {
    ctx.roundRect(-62, 22, 126, 72, [14, 14, 38, 38]);
  });

  // Pechera + tirante frontal con botón dorado
  drawOutlined('#3474de', () => {
    ctx.roundRect(-14, -18, 66, 56, 12);
  }, 8);
  drawOutlined('#ffd54f', () => {
    ctx.arc(32, -2, 11, 0, Math.PI * 2);
  }, 6);

  // Pañuelo rojo en el cuello con colita ondeando hacia atrás
  drawOutlined('#d92d2d', () => {
    ctx.moveTo(-48, -28);
    ctx.lineTo(-92, -10 + (frame % 2 === 0 ? -8 : 8));
    ctx.lineTo(-42, -6);
    ctx.closePath();
  }, 7);
  drawOutlined('#df3232', () => {
    ctx.ellipse(2, -28, 48, 16, 0, 0, Math.PI * 2);
  }, 8);

  // 4. Cabeza de perfil 3/4 mirando a la derecha
  drawOutlined('#ffcfa4', () => {
    ctx.ellipse(8, -82, 70, 62, 0, 0, Math.PI * 2);
  });

  // Oreja izquierda (visible en perfil)
  drawOutlined('#ffcfa4', () => {
    ctx.arc(-56, -80, 20, 0, Math.PI * 2);
  }, 8);

  // Cabello oscuro en la nuca
  drawOutlined('#241b1a', () => {
    ctx.arc(-36, -96, 36, Math.PI * 0.65, Math.PI * 1.55);
    ctx.closePath();
  }, 8);

  // Mejilla sonrosada
  ctx.fillStyle = 'rgba(244, 130, 130, 0.65)';
  ctx.beginPath();
  ctx.ellipse(22, -64, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ojos grandes mirando a la derecha
  for (const [ex, rx] of [
    [12, 15],
    [48, 14],
  ] as const) {
    drawOutlined('#ffffff', () => {
      ctx.ellipse(ex, -92, rx, 20, 0, 0, Math.PI * 2);
    }, 6);
    ctx.fillStyle = '#181a24';
    ctx.beginPath();
    ctx.arc(ex + 4, -90, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 7, -95, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cejas expresivas
  ctx.strokeStyle = '#1e1615';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -116);
  ctx.quadraticCurveTo(14, -124, 26, -115);
  ctx.moveTo(38, -116);
  ctx.quadraticCurveTo(50, -124, 62, -114);
  ctx.stroke();

  // Sonrisa alegre
  drawOutlined('#7d1e24', () => {
    ctx.arc(34, -52, 20, 0.05 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
  }, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(20, -50, 26, 7);

  // Bigote negro exuberante
  drawOutlined('#1e1818', () => {
    ctx.moveTo(34, -64);
    ctx.quadraticCurveTo(10, -78, -14, -56);
    ctx.quadraticCurveTo(10, -44, 34, -54);
    ctx.quadraticCurveTo(56, -46, 78, -58);
    ctx.quadraticCurveTo(56, -78, 34, -64);
    ctx.closePath();
  }, 7);

  // Nariz caricaturesca hacia la derecha
  drawOutlined('#ffbe8f', () => {
    ctx.ellipse(42, -72, 16, 13, 0, 0, Math.PI * 2);
  }, 6);

  // Sombrero de paja dorado con cinta roja
  drawOutlined('#f5c847', () => {
    ctx.ellipse(4, -128, 134, 42, -0.06, 0, Math.PI * 2);
  }, 11);
  drawOutlined('#f7d159', () => {
    ctx.moveTo(-72, -130);
    ctx.quadraticCurveTo(-70, -218, 4, -218);
    ctx.quadraticCurveTo(78, -218, 80, -130);
    ctx.quadraticCurveTo(4, -110, -72, -130);
    ctx.closePath();
  }, 11);
  ctx.fillStyle = '#fff0a6';
  ctx.beginPath();
  ctx.ellipse(-10, -186, 32, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();
  drawOutlined('#df3232', () => {
    ctx.moveTo(-71, -144);
    ctx.quadraticCurveTo(4, -122, 79, -144);
    ctx.lineTo(81, -124);
    ctx.quadraticCurveTo(4, -102, -73, -124);
    ctx.closePath();
  }, 8);

  ctx.restore();

  // 5. Pierna delantera (delante del torso)
  drawLimb(-10, 74, p.frontLeg, 84, 46, '#2e6bd0', '#6c3b1d', true);

  // 6. Brazo delantero (delante del torso)
  drawLimb(-16, -2, p.frontArm, 74, 38, '#e63f37', '#ffcfa4', false);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}
