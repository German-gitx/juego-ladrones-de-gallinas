import * as THREE from 'three';

function createCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export interface FarmMaterialLibrary {
  readonly toonGradient: THREE.DataTexture;
  readonly terrainDetailTexture: THREE.CanvasTexture;
  readonly woodPlank: THREE.MeshToonMaterial;
  readonly woodWarm: THREE.MeshToonMaterial;
  readonly woodDark: THREE.MeshToonMaterial;
  readonly barnRed: THREE.MeshToonMaterial;
  readonly barnTrim: THREE.MeshToonMaterial;
  readonly barnRoof: THREE.MeshToonMaterial;
  readonly hay: THREE.MeshToonMaterial;
  readonly stone: THREE.MeshToonMaterial;
  readonly cobblestone: THREE.MeshToonMaterial;
  readonly waterShader: THREE.ShaderMaterial;
  readonly treeBark: THREE.MeshToonMaterial;
  readonly foliageLight: THREE.MeshToonMaterial;
  readonly foliageMid: THREE.MeshToonMaterial;
  readonly foliageWarm: THREE.MeshToonMaterial;
  readonly cornLeaf: THREE.MeshToonMaterial;
  readonly cornCob: THREE.MeshToonMaterial;
  readonly pumpkin: THREE.MeshToonMaterial;
  readonly carrot: THREE.MeshToonMaterial;
  readonly tomato: THREE.MeshToonMaterial;
  readonly lettuce: THREE.MeshToonMaterial;
  readonly wheat: THREE.MeshToonMaterial;
  readonly metal: THREE.MeshToonMaterial;
  readonly rope: THREE.MeshToonMaterial;
  readonly shingleTexture: THREE.CanvasTexture;
  updateWaterTime(elapsed: number): void;
  dispose(): void;
}

export function createFarmMaterials(): FarmMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Textura estilizada de detalle para el terreno (mezclada con vertex colors)
  const terrainDetailTexture = trackTex(
    createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2f2ee';
        ctx.fillRect(0, 0, w, h);

        // Pinceladas orgánicas sutiles para romper uniformidad
        for (let i = 0; i < 420; i++) {
          const x = (i * 73) % w;
          const y = (i * 41) % h;
          const r = 4 + (i % 9);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,245,0.12)' : 'rgba(195,210,175,0.12)';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Pequeñas briznas y motas estilizadas
        ctx.strokeStyle = 'rgba(130, 165, 110, 0.24)';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 180; i++) {
          const x = (i * 53 + 11) % w;
          const y = (i * 89 + 7) % h;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 2, y - 5, x + 5, y - 7);
          ctx.stroke();
        }
      },
      18,
      18
    )
  );

  // Textura de madera pintada cartoon con vetas y nudos
  const woodTex = trackTex(
    createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#c8884b';
        ctx.fillRect(0, 0, w, h);
        const planks = 5;
        const ph = h / planks;
        const shades = ['#d19052', '#be7d42', '#ca884b', '#b9763c', '#d59659'];
        for (let i = 0; i < planks; i++) {
          const y = i * ph;
          ctx.fillStyle = shades[i % shades.length]!;
          ctx.fillRect(0, y, w, ph - 3);
          ctx.fillStyle = '#734520';
          ctx.fillRect(0, y + ph - 3, w, 3);

          // Vetas curvas
          ctx.strokeStyle = 'rgba(105, 58, 22, 0.22)';
          ctx.lineWidth = 2;
          for (let g = 0; g < 4; g++) {
            const gy = y + 8 + g * 10;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.bezierCurveTo(w * 0.3, gy + 3, w * 0.7, gy - 3, w, gy);
            ctx.stroke();
          }

          // Nudo estilizado
          const kx = (i * 67 + 44) % (w - 30) + 15;
          const ky = y + ph * 0.45;
          ctx.fillStyle = 'rgba(92, 48, 18, 0.28)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, 9, 4.5, 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      2,
      2
    )
  );

  // Textura de tejas redondeadas estilizadas (se tiñe con el color de cada gallinero/granero)
  const shingleTexture = trackTex(
    createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#d8d8d8';
        ctx.fillRect(0, 0, w, h);
        const rows = 6;
        const cols = 6;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + offset;
            const y = r * rh;
            const grad = ctx.createLinearGradient(x, y, x, y + rh);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.75, '#e2e2e2');
            grad.addColorStop(1, '#b6b6b6');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x + 2, y + 2, cw - 4, rh - 3, [4, 4, 14, 14]);
            ctx.fill();
            ctx.strokeStyle = 'rgba(40, 30, 25, 0.28)';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      },
      3,
      2
    )
  );

  // Textura de tablas verticales rojas para el granero
  const barnTex = trackTex(
    createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#d43d35';
        ctx.fillRect(0, 0, w, h);
        const cols = 8;
        const cw = w / cols;
        for (let i = 0; i < cols; i++) {
          const x = i * cw;
          ctx.fillStyle = i % 2 === 0 ? '#df453d' : '#c9362f';
          ctx.fillRect(x, 0, cw - 3, h);
          ctx.fillStyle = '#8d1f1a';
          ctx.fillRect(x + cw - 3, 0, 3, h);
        }
      },
      3,
      2
    )
  );

  // Textura fibrosa dorada de heno
  const hayTex = trackTex(
    createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2c44c';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
          const x = (i * 31) % w;
          const y = (i * 19) % h;
          ctx.strokeStyle =
            i % 3 === 0 ? '#ffe078' : i % 3 === 1 ? '#d79e2a' : '#f7cf5b';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 22, y + ((i % 7) - 3));
          ctx.stroke();
        }
      },
      2,
      2
    )
  );

  // Piedra estilizada para la base del molino y rocas
  const stoneTex = trackTex(
    createCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#8b8f96';
        ctx.fillRect(0, 0, w, h);
        const rows = 5;
        const rh = h / rows;
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * 28;
          for (let c = -1; c < 5; c++) {
            const x = c * 56 + offset;
            const y = r * rh;
            ctx.fillStyle = (r + c) % 2 === 0 ? '#b7bcc4' : '#a3a9b3';
            ctx.beginPath();
            ctx.roundRect(x + 3, y + 3, 50, rh - 6, 10);
            ctx.fill();
            ctx.strokeStyle = '#6c727a';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      },
      3,
      2
    )
  );

  // Shader estilizado de agua turquesa cartoon (ligero y compatible con móviles)
  const waterShader = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x1b9ec8) },
        uShallowColor: { value: new THREE.Color(0x5ae2f0) },
        uFoamColor: { value: new THREE.Color(0xffffff) },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave = sin(pos.x * 0.45 + uTime * 2.2) * 0.045 + cos(pos.z * 0.7 - uTime * 1.6) * 0.035;
          pos.y += wave;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          // Distancia al borde del río usando vUv.y (0 y 1 son las orillas)
          float edgeDist = min(vUv.y, 1.0 - vUv.y);
          float centerFactor = smoothstep(0.04, 0.36, edgeDist);
          vec3 col = mix(uShallowColor, uDeepColor, centerFactor);

          // Corriente y ondas estilizadas
          vec2 flowUv1 = vec2(vWorldPos.x * 0.24 - uTime * 0.55, vWorldPos.z * 0.42);
          vec2 flowUv2 = vec2(vWorldPos.x * 0.38 - uTime * 0.32, vWorldPos.z * 0.55 + 2.1);
          float n1 = noise(flowUv1);
          float n2 = noise(flowUv2);
          float ripple = smoothstep(0.66, 0.84, (n1 + n2) * 0.5);

          // Espuma en las orillas
          float shoreWave = sin(vWorldPos.x * 0.9 - uTime * 2.4) * 0.025;
          float shoreFoam = 1.0 - smoothstep(0.03, 0.13 + shoreWave, edgeDist);

          // Brillos suaves sobre el agua
          float sparkle = smoothstep(0.86, 0.95, noise(flowUv1 * 2.1 + uTime * 0.25));

          col = mix(col, uFoamColor, clamp(shoreFoam * 0.78 + ripple * 0.34 + sparkle * 0.45, 0.0, 0.92));
          float alpha = mix(0.76, 0.92, centerFactor) + shoreFoam * 0.12;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
        }
      `,
    })
  );

  // Mapa de gradiente de 3 bandas cálidas para Cel-Shading estilo caricatura
  const gradData = new Uint8Array([145, 215, 255]);
  const toonGradient = new THREE.DataTexture(gradData, 3, 1, THREE.RedFormat);
  toonGradient.minFilter = THREE.NearestFilter;
  toonGradient.magFilter = THREE.NearestFilter;
  toonGradient.generateMipmaps = false;
  toonGradient.needsUpdate = true;
  textures.push(toonGradient);

  const toon = (params: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial =>
    trackMat(new THREE.MeshToonMaterial({ gradientMap: toonGradient, ...params }));

  return {
    toonGradient,
    terrainDetailTexture,
    shingleTexture,
    woodPlank: toon({ map: woodTex }),
    woodWarm: toon({ map: woodTex, color: 0xf6d5a8 }),
    woodDark: toon({ color: 0x734623 }),
    barnRed: toon({ map: barnTex }),
    barnTrim: toon({ color: 0xfffaf0 }),
    barnRoof: toon({ map: shingleTexture, color: 0x9b3c2c }),
    hay: toon({ map: hayTex }),
    stone: toon({ color: 0xa4aeb8 }),
    cobblestone: toon({ map: stoneTex }),
    waterShader,
    treeBark: toon({ color: 0x82512e }),
    foliageLight: toon({ color: 0x6cd649 }),
    foliageMid: toon({ color: 0x48b03c }),
    foliageWarm: toon({ color: 0x92e04a }),
    cornLeaf: toon({ color: 0x5cc23d, side: THREE.DoubleSide }),
    cornCob: toon({ color: 0xffd53d }),
    pumpkin: toon({ color: 0xf77b1e }),
    carrot: toon({ color: 0xff6e1a }),
    tomato: toon({ color: 0xeb3b46 }),
    lettuce: toon({ color: 0x7fe655 }),
    wheat: toon({ color: 0xf7cd45 }),
    metal: toon({ color: 0x5a6573 }),
    rope: toon({ color: 0xe0ba75 }),
    updateWaterTime(elapsed: number): void {
      waterShader.uniforms.uTime!.value = elapsed;
    },
    dispose(): void {
      for (const tex of textures) tex.dispose();
      for (const mat of materials) mat.dispose();
    },
  };
}
