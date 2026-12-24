interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  gold: boolean;
  life: number;
  maxLife: number;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

/**
 * Recorta el fondo blanco de los sprites .jpg para dibujarlos limpios sobre el canvas 2D.
 */
function loadCutoutSprite(url: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Redimensionar a máx 280px antes del flood-fill: 16x más rápido en móviles y Render
      const maxDim = 280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      const px = data.data;
      const w = c.width;
      const h = c.height;

      // Flood-fill desde los 4 bordes para quitar únicamente el fondo blanco exterior
      const visited = new Uint8Array(w * h);
      const stack: number[] = [];
      const pushIfBg = (x: number, y: number): void => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (visited[idx]) return;
        const p = idx * 4;
        const r = px[p]!;
        const g = px[p + 1]!;
        const b = px[p + 2]!;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        // Detectar tanto fondo magenta chroma-key (#FF00FF) como fondo blanco/claro
        const isMagenta = r > 150 && b > 150 && g < Math.min(r, b) * 0.78;
        const isWhite = minC > 218 && maxC - minC < 32;
        if (isMagenta || isWhite) {
          visited[idx] = 1;
          stack.push(idx);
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

      while (stack.length > 0) {
        const idx = stack.pop()!;
        px[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        pushIfBg(x + 1, y);
        pushIfBg(x - 1, y);
        pushIfBg(x, y + 1);
        pushIfBg(x, y - 1);
      }

      // Limpieza de halo magenta residual en bordes de compresión JPG
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue;
        const r = px[i]!;
        const g = px[i + 1]!;
        const b = px[i + 2]!;
        if (r > 160 && b > 160 && g < Math.min(r, b) * 0.68) {
          px[i + 3] = 0;
        }
      }

      ctx.putImageData(data, 0, 0);
      resolve(c);
    };
    img.onerror = () => {
      const fallback = document.createElement('canvas');
      fallback.width = 64;
      fallback.height = 64;
      resolve(fallback);
    };
    img.src = url;
  });
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class IntroPlayer {
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private startTime = 0;
  private lastFrameTime = 0;
  private running = false;
  private readonly studioSplashSec = 2.6;
  private readonly durationSec = 11.2;

  private sprites: Record<string, HTMLCanvasElement> = {};
  private spritesLoaded = false;
  private feathers: FeatherParticle[] = [];
  private dust: DustPuff[] = [];
  private burstSpawned = false;
  private stampedeSpawned = false;
  private titleBurstSpawned = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onComplete: () => void
  ) {
    this.ctx = canvas.getContext('2d')!;
    void this.preloadSprites();
  }

  private async preloadSprites(): Promise<void> {
    if (this.spritesLoaded) return;
    this.spritesLoaded = true;
    const entries: readonly [string, string][] = [
      ['pancho1', '/sprites/pancho.jpg'],
      ['pancho2', '/sprites/pancho_run2.jpg'],
      ['chickIdle', '/sprites/chicken_white.jpg'],
      ['chickPeck', '/sprites/chicken_white_peck.jpg'],
      ['chickFlap', '/sprites/chicken_white_flap.jpg'],
      ['chickGold', '/sprites/chicken_golden.jpg'],
      ['lola', '/sprites/lola.jpg'],
      ['billy', '/sprites/billy.jpg'],
      ['kuro', '/sprites/kuro.jpg'],
    ];
    // Asignar cada sprite de inmediato al terminar de cargar (sin bloquearse mutuamente en redes lentas)
    await Promise.all(
      entries.map(([key, url]) =>
        loadCutoutSprite(url).then((canvas) => {
          this.sprites[key] = canvas;
        })
      )
    );
  }

  public start(): void {
    this.stop();
    this.running = true;
    this.feathers = [];
    this.dust = [];
    this.burstSpawned = false;
    this.stampedeSpawned = false;
    this.titleBurstSpawned = false;
    this.resize();
    window.addEventListener('resize', this.resize);
    this.startTime = performance.now();
    this.lastFrameTime = this.startTime;
    this.rafId = requestAnimationFrame(this.frame);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.resize);
  }

  private readonly resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private spawnFeathers(x: number, y: number, count: number, gold = false): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 90 + Math.random() * 240;
      this.feathers.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 90,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        size: 10 + Math.random() * 10,
        gold,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.9,
      });
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 90 - 40,
        vy: -25 - Math.random() * 55,
        r: 12 + Math.random() * 16,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
      });
    }
  }

  private drawSprite(
    key: string,
    x: number,
    y: number,
    size: number,
    flipX = false,
    rot = 0,
    scaleY = 1
  ): void {
    const img = this.sprites[key];
    if (!img) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(flipX ? -1 : 1, scaleY);
    // Sombra cartoon en el suelo
    ctx.drawImage(img, -size * 0.5, -size * 0.85, size, size);
    ctx.restore();
  }

  private drawShadow(x: number, y: number, rx: number, ry: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(42, 24, 10, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawComicBurst(
    x: number,
    y: number,
    radius: number,
    text: string,
    fill: string,
    textColor: string,
    scale = 1
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const spikes = 12;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.62;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2c1508';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.font = `900 ${Math.round(radius * 0.42)}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2c1508';
    ctx.strokeText(text, 0, 2);
    ctx.fillStyle = textColor;
    ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  private drawBackdrop(w: number, h: number, t: number): void {
    const ctx = this.ctx;
    const groundY = h * 0.72;

    // 1. Cielo cálido de caricatura
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#4bb8ff');
    sky.addColorStop(0.65, '#8ee1ff');
    sky.addColorStop(1, '#fff3b8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Rayos radiales giratorios estilo caricatura de sábado por la mañana
    const sunX = w * 0.5;
    const sunY = h * 0.44;
    const rayLen = Math.hypot(w, h);
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(t * 0.14);
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2;
      const a1 = a0 + Math.PI / rays;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rayLen, a0, a1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 248, 196, 0.22)';
      ctx.fill();
    }
    ctx.restore();

    // 3. Nubes esponjosas deslizándose
    const drawCloud = (cx: number, cy: number, s: number): void => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(54, 114, 166, 0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-34, 8, 24, 0, Math.PI * 2);
      ctx.arc(0, -6, 34, 0, Math.PI * 2);
      ctx.arc(36, 8, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawCloud(((w * 0.18 + t * 18) % (w + 180)) - 90, h * 0.16, 1.15);
    drawCloud(((w * 0.74 + t * 12) % (w + 180)) - 90, h * 0.21, 0.95);
    drawCloud(((w * 0.48 + t * 9) % (w + 180)) - 90, h * 0.11, 0.78);

    // 4. Colinas verdes en capas + silueta del granero rojo y molino giratorio
    ctx.fillStyle = '#73c94d';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(w * 0.26, groundY - h * 0.18, w * 0.56, groundY - h * 0.04);
    ctx.quadraticCurveTo(w * 0.82, groundY - h * 0.16, w, groundY - h * 0.03);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Silueta del Granero Rojo a la izquierda
    const bx = w * 0.14;
    const by = groundY - h * 0.07;
    const bs = Math.min(w, h) * 0.13;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = '#d63b2f';
    ctx.strokeStyle = '#3b1c0c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-bs * 0.7, 0);
    ctx.lineTo(-bs * 0.7, -bs * 0.65);
    ctx.lineTo(0, -bs * 1.1);
    ctx.lineTo(bs * 0.7, -bs * 0.65);
    ctx.lineTo(bs * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Puerta en X blanca
    ctx.strokeStyle = '#fff8e8';
    ctx.lineWidth = 4;
    ctx.strokeRect(-bs * 0.26, -bs * 0.45, bs * 0.52, bs * 0.45);
    ctx.beginPath();
    ctx.moveTo(-bs * 0.26, -bs * 0.45);
    ctx.lineTo(bs * 0.26, 0);
    ctx.moveTo(bs * 0.26, -bs * 0.45);
    ctx.lineTo(-bs * 0.26, 0);
    ctx.stroke();
    ctx.restore();

    // Silueta del Molino giratorio a la derecha
    const mx = w * 0.86;
    const my = groundY - h * 0.06;
    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = '#e7d5b8';
    ctx.strokeStyle = '#3b1c0c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-bs * 0.34, 0);
    ctx.lineTo(-bs * 0.22, -bs * 1.05);
    ctx.lineTo(bs * 0.22, -bs * 1.05);
    ctx.lineTo(bs * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Aspas girando
    ctx.translate(0, -bs * 0.96);
    ctx.rotate(t * 1.35);
    ctx.fillStyle = '#c27a34';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath();
      ctx.roundRect(-6, -bs * 0.72, 12, bs * 0.68, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 5. Pradera frontal y camino de tierra
    ctx.fillStyle = '#5ab83a';
    ctx.fillRect(0, groundY - 12, w, h - groundY + 12);

    // Cerca de madera cartoon detrás del camino
    const fenceY = groundY - 6;
    ctx.fillStyle = '#b97336';
    ctx.strokeStyle = '#4a260f';
    ctx.lineWidth = 3;
    ctx.fillRect(0, fenceY - 26, w, 9);
    ctx.strokeRect(0, fenceY - 26, w, 9);
    ctx.fillRect(0, fenceY - 10, w, 9);
    ctx.strokeRect(0, fenceY - 10, w, 9);
    for (let fx = 28; fx < w; fx += 72) {
      ctx.fillStyle = '#c8803c';
      ctx.beginPath();
      ctx.roundRect(fx - 7, fenceY - 38, 14, 44, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Camino de tierra cálido
    const pathGrad = ctx.createLinearGradient(0, groundY + 10, 0, h);
    pathGrad.addColorStop(0, '#e5b869');
    pathGrad.addColorStop(1, '#c89242');
    ctx.fillStyle = pathGrad;
    ctx.fillRect(0, groundY + 10, w, h - groundY);
    ctx.strokeStyle = '#996422';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 10);
    ctx.lineTo(w, groundY + 10);
    ctx.stroke();
  }

  private drawSpeedLines(w: number, h: number, intensity: number, t: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * intensity})`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 14; i++) {
      const ly = ((i * 67 + t * 240) % (h * 0.78)) + h * 0.08;
      const lx = ((i * 193 - t * 1400) % (w + 260) + (w + 260)) % (w + 260) - 130;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 110 + (i % 3) * 45, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTitleSign(w: number, h: number, progress: number, t: number): void {
    const ctx = this.ctx;
    const scale = easeOutBack(Math.min(1, progress));
    const cx = w * 0.5;
    const cy = h * 0.43;
    const signW = Math.min(w * 0.86, 650);
    const signH = Math.min(h * 0.28, 178);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Resplandor dorado detrás del letrero
    const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, signW * 0.56);
    glow.addColorStop(0, 'rgba(255, 232, 110, 0.75)');
    glow.addColorStop(1, 'rgba(255, 232, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, signW * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Tablero de madera cartoon con clavos
    ctx.fillStyle = '#9e531d';
    ctx.strokeStyle = '#3b1906';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(-signW * 0.5, -signH * 0.5, signW, signH, 28);
    ctx.fill();
    ctx.stroke();

    // Borde interno claro
    ctx.fillStyle = '#c46f2b';
    ctx.beginPath();
    ctx.roundRect(-signW * 0.47, -signH * 0.43, signW * 0.94, signH * 0.86, 20);
    ctx.fill();

    // Clavos dorados en las esquinas
    ctx.fillStyle = '#ffd966';
    for (const [nx, ny] of [
      [-signW * 0.42, -signH * 0.34],
      [signW * 0.42, -signH * 0.34],
      [-signW * 0.42, signH * 0.34],
      [signW * 0.42, signH * 0.34],
    ] as const) {
      ctx.beginPath();
      ctx.arc(nx, ny, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Título principal ¡LADRONES DE GALLINAS!
    const titleSize = Math.max(24, Math.min(signW * 0.088, 54));
    ctx.font = `900 ${titleSize}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#3b1906';
    ctx.strokeText('¡LADRONES DE GALLINAS!', 0, -signH * 0.07);
    const txtGrad = ctx.createLinearGradient(0, -signH * 0.25, 0, signH * 0.12);
    txtGrad.addColorStop(0, '#fff7b0');
    txtGrad.addColorStop(0.55, '#ffd43b');
    txtGrad.addColorStop(1, '#ff922b');
    ctx.fillStyle = txtGrad;
    ctx.fillText('¡LADRONES DE GALLINAS!', 0, -signH * 0.07);

    // Cinta roja con subtítulo
    const ribW = signW * 0.56;
    const ribH = 38;
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#4a0d12';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-ribW * 0.5, signH * 0.32 - ribH * 0.5, ribW, ribH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = `900 ${Math.max(14, Math.min(signW * 0.036, 21))}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('¡Atrapa, roba y corre!', 0, signH * 0.32 + 1);

    ctx.restore();

    // Gallina dorada aterrizando encima del tablero con rebote
    const goldProg = Math.max(0, Math.min(1, (progress - 0.25) / 0.75));
    if (goldProg > 0) {
      const dropY = cy - signH * 0.48 - (1 - easeOutBack(goldProg)) * 180;
      const flutter = Math.sin(t * 16) * 0.08;
      this.drawSprite('chickGold', cx, dropY + 12, Math.min(w, h) * 0.2, false, flutter);
    }
  }

  private drawStudioSplash(w: number, h: number, st: number): void {
    const ctx = this.ctx;
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.65);
    bg.addColorStop(0, '#243a73');
    bg.addColorStop(1, '#0d152a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Partículas doradas sutiles del estudio
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + st * 0.55;
      const dist = 90 + (i % 5) * 38 + st * 22;
      const px = w * 0.5 + Math.cos(a) * dist;
      const py = h * 0.46 + Math.sin(a) * dist * 0.6;
      const alpha = Math.max(0, 0.75 - Math.abs(st - 1.3) * 0.45);
      ctx.fillStyle = i % 3 === 0 ? `rgba(92, 225, 230, ${alpha})` : `rgba(255, 228, 94, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 3 + (i % 3) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const pop = easeOutBack(Math.min(1, st / 0.65));
    const fadeOut = st > 2.1 ? Math.max(0, 1 - (st - 2.1) / 0.5) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(w * 0.5, h * 0.44);
    ctx.scale(pop, pop);

    // Emblema Yermain Games con perrito French Poodle animado
    ctx.fillStyle = '#19274d';
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-64, -124, 128, 128, 30);
    ctx.fill();
    ctx.stroke();

    // Animación alegre del perrito French Poodle: saltito + meneo de colita + orejas + parpadeo
    const hopCycle = Math.abs(Math.sin(st * 5.2));
    const hopY = -hopCycle * 11;
    const squashX = 1 + (0.5 - hopCycle) * 0.08;
    const squashY = 1 - (0.5 - hopCycle) * 0.08;
    const tailWag = Math.sin(st * 19) * 0.38;
    const earBounce = -hopCycle * 3.2;
    const isBlinking = (st > 1.25 && st < 1.38) || (st > 2.05 && st < 2.16);

    // Sombra bajo las patitas
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, -14, 28 - hopCycle * 6, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -24 + hopY);
    ctx.scale(squashX, squashY);

    // Colita con pompón meneándose
    ctx.save();
    ctx.translate(22, -10);
    ctx.rotate(tailWag);
    ctx.strokeStyle = '#efe6d8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(12, -10, 15, -22);
    ctx.stroke();
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(16, -24, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Patitas con pompones en tobillos
    ctx.strokeStyle = '#efe6d8';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-16, 10);
    ctx.moveTo(14, -6);
    ctx.lineTo(16, 10);
    ctx.stroke();
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(-16, 5, 5.5, 0, Math.PI * 2);
    ctx.arc(16, 5, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo y pecho esponjoso de caniche
    ctx.fillStyle = '#f5eee2';
    ctx.beginPath();
    ctx.ellipse(4, -12, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(-9, -16, 14, 0, Math.PI * 2);
    ctx.arc(3, -18, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // Collar rojo + medalla dorada
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-16, -28);
    ctx.quadraticCurveTo(-1, -20, 15, -28);
    ctx.stroke();
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath();
    ctx.arc(-1, -21, 5, 0, Math.PI * 2);
    ctx.fill();

    // Orejas esponjosas laterales rebotando
    ctx.fillStyle = '#f3ece0';
    ctx.beginPath();
    ctx.ellipse(-25, -40 + earBounce, 9, 15, 0.12, 0, Math.PI * 2);
    ctx.ellipse(23, -40 + earBounce, 9, 15, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(-26, -30 + earBounce, 6.5, 0, Math.PI * 2);
    ctx.arc(24, -30 + earBounce, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza + copete rizado clásico de French Poodle
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(-1, -43, 18.5, 0, Math.PI * 2);
    ctx.arc(-12, -62, 9.5, 0, Math.PI * 2);
    ctx.arc(-1, -66, 11.5, 0, Math.PI * 2);
    ctx.arc(10, -62, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Ojos expresivos (con parpadeo)
    ctx.fillStyle = '#1e2433';
    if (isBlinking) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1e2433';
      ctx.beginPath();
      ctx.moveTo(-12, -45);
      ctx.lineTo(-5, -45);
      ctx.moveTo(3, -45);
      ctx.lineTo(10, -45);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-8.5, -45, 4.2, 0, Math.PI * 2);
      ctx.arc(6.5, -45, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-9.8, -46.5, 1.5, 0, Math.PI * 2);
      ctx.arc(5.2, -46.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Naricita y lengüita rosada feliz
    ctx.fillStyle = '#231f20';
    ctx.beginPath();
    ctx.ellipse(-1, -38.5, 4.8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7597';
    ctx.beginPath();
    ctx.moveTo(-4.8, -34);
    ctx.quadraticCurveTo(-1, -26.5, 2.8, -34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Texto oficial Yermain Games + PRESENTA
    const titlePx = Math.max(28, Math.min(w * 0.065, 54));
    ctx.font = `900 ${titlePx}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe45e';
    ctx.fillText('Yermain Games', 0, 48);

    ctx.font = `800 ${Math.max(13, Math.min(w * 0.022, 18))}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.fillStyle = '#b9d6ff';
    ctx.fillText('PRESENTA', 0, 88);
    ctx.restore();
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const rawT = (now - this.startTime) / 1000;

    if (rawT >= this.durationSec) {
      this.stop();
      this.onComplete();
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;

    // Fase 0 (0.0 – 2.6s): Presentación oficial del estudio Yermain Games
    // Si la conexión es lenta (p. ej. Render móvil) y aún no llegan Pancho/gallina, esperamos brevemente en el splash (máx +2.5s)
    const coreSpritesReady = Boolean(this.sprites['pancho1'] && this.sprites['chickIdle']);
    if (rawT < this.studioSplashSec || (!coreSpritesReady && rawT < this.studioSplashSec + 2.5)) {
      if (rawT >= this.studioSplashSec && !coreSpritesReady) {
        this.startTime += dt * 1000;
      }
      this.drawStudioSplash(w, h, Math.min(rawT, this.studioSplashSec - 0.15));
      this.rafId = requestAnimationFrame(this.frame);
      return;
    }

    const t = rawT - this.studioSplashSec;
    const floorY = h * 0.81;
    const actorSize = Math.max(96, Math.min(w, h) * 0.23);
    const chickSize = actorSize * 0.72;

    this.drawBackdrop(w, h, t);

    // ESCENA 1 (0.0 – 3.0s): Gallina picoteando + Pancho acechando + alerta ¡CLUCK!
    if (t < 3.0) {
      const cx = w * 0.58;
      const peckFrame = Math.sin(t * 10) > 0 && t < 1.9 ? 'chickPeck' : 'chickIdle';
      const jumpAlert = t >= 1.9 && t < 2.4 ? Math.sin(((t - 1.9) / 0.5) * Math.PI) * 38 : 0;
      this.drawShadow(cx, floorY, chickSize * 0.34, 12);
      this.drawSprite(peckFrame, cx, floorY - jumpAlert, chickSize, true);

      // Pancho asomándose sigiloso desde la izquierda
      const sneakP = Math.max(0, Math.min(1, (t - 0.7) / 1.3));
      const px = -actorSize * 0.5 + sneakP * (w * 0.26 + actorSize * 0.5);
      const bob = Math.abs(Math.sin(t * 8)) * 10;
      this.drawShadow(px, floorY, actorSize * 0.34, 14);
      this.drawSprite(Math.sin(t * 8) > 0 ? 'pancho1' : 'pancho2', px, floorY - bob, actorSize, false);

      if (t >= 1.9) {
        if (!this.burstSpawned) {
          this.burstSpawned = true;
          this.spawnFeathers(cx, floorY - chickSize * 0.6, 8, false);
        }
        const pop = easeOutBack(Math.min(1, (t - 1.9) / 0.35));
        this.drawComicBurst(cx + 12, floorY - chickSize * 1.08, 46, '¡CLUCK!', '#ffe047', '#d62828', pop);
      }
    }

    // ESCENA 2 (3.0 – 4.8s): Persecución a toda velocidad con líneas de acción y ¡ZAS!
    if (t >= 3.0 && t < 4.8) {
      const p = (t - 3.0) / 1.8;
      this.drawSpeedLines(w, h, 0.9, t);
      const cx = w * 0.56 + p * (w * 0.7);
      const px = w * 0.24 + p * (w * 0.82);
      const runHop = Math.abs(Math.sin(t * 22)) * 22;

      if (Math.random() < 0.45) {
        this.spawnDust(px - 24, floorY, 1);
        this.spawnFeathers(cx - 10, floorY - chickSize * 0.5, 1, false);
      }

      this.drawShadow(cx, floorY, chickSize * 0.32, 11);
      this.drawSprite('chickFlap', cx, floorY - runHop, chickSize, false, -0.12);

      this.drawShadow(px, floorY, actorSize * 0.35, 14);
      this.drawSprite(
        Math.sin(t * 22) > 0 ? 'pancho1' : 'pancho2',
        px,
        floorY - Math.abs(Math.sin(t * 20)) * 18,
        actorSize,
        false,
        0.08
      );

      if (p > 0.35 && p < 0.85) {
        const pop = easeOutBack(Math.min(1, (p - 0.35) / 0.2));
        this.drawComicBurst(w * 0.5, h * 0.38, 62, '¡ZAS!', '#ff595e', '#fff7b0', pop);
      }
    }

    // ESCENA 3 (4.8 – 6.2s): Estampida de gallinas + Lola, Billy y Kuro
    if (t >= 4.8 && t < 6.4) {
      if (!this.stampedeSpawned) {
        this.stampedeSpawned = true;
        this.spawnFeathers(w * 0.5, floorY - 60, 18, false);
      }
      const p = (t - 4.8) / 1.6;
      this.drawSpeedLines(w, h, 1.0, t);

      const runners: readonly { key: string; delay: number; yOff: number; sz: number }[] = [
        { key: 'chickFlap', delay: 0.0, yOff: -12, sz: chickSize * 0.9 },
        { key: 'chickFlap', delay: 0.09, yOff: 16, sz: chickSize * 0.85 },
        { key: 'lola', delay: 0.18, yOff: 0, sz: actorSize * 0.95 },
        { key: 'chickFlap', delay: 0.25, yOff: -18, sz: chickSize * 0.95 },
        { key: 'billy', delay: 0.33, yOff: 10, sz: actorSize * 0.95 },
        { key: 'kuro', delay: 0.44, yOff: -6, sz: actorSize * 0.92 },
      ];
      for (const r of runners) {
        const rp = (p - r.delay) / 0.72;
        if (rp < -0.1 || rp > 1.2) continue;
        const rx = w + 140 - rp * (w + 300);
        const hop = Math.abs(Math.sin(t * 20 + r.delay * 14)) * 20;
        this.drawShadow(rx, floorY + r.yOff, r.sz * 0.3, 11);
        this.drawSprite(r.key, rx, floorY + r.yOff - hop, r.sz, true);
      }
    }

    // ESCENA 4 (6.0 – 8.6s): Gran tablero de madera + Gallina Dorada con destellos
    if (t >= 6.0) {
      if (!this.titleBurstSpawned) {
        this.titleBurstSpawned = true;
        this.spawnFeathers(w * 0.5, h * 0.38, 22, true);
      }
      const titleProg = Math.min(1, (t - 6.0) / 0.75);
      this.drawTitleSign(w, h, titleProg, t);
    }

    // Actualizar y dibujar nubes de polvo y plumas flotantes
    const ctx = this.ctx;
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i]!;
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.dust.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const a = 1 - d.life / d.maxLife;
      ctx.fillStyle = `rgba(255, 245, 224, ${a * 0.82})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (0.7 + (1 - a) * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = this.feathers.length - 1; i >= 0; i--) {
      const f = this.feathers[i]!;
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.feathers.splice(i, 1);
        continue;
      }
      f.vy += 260 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vrot * dt;
      const a = 1 - f.life / f.maxLife;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.gold ? '#ffd43b' : '#ffffff';
      ctx.strokeStyle = '#3b1c0c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, f.size, f.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(this.frame);
  };
}
