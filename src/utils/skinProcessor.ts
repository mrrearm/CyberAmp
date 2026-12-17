import { SkinConfig } from '../types/player';

export const DEFAULT_SKIN_IMAGE = './assets/aistudio/alienware_hud_antenne_04f42bb2.png';

export const DEFAULT_SKIN_CONFIG: SkinConfig = {
  imageUrl: DEFAULT_SKIN_IMAGE,
  imageName: 'Alienware HUD CyberMind',
  isDefaultSkin: true,
  bgRemovalMode: 'none',
  tolerance: 28,
  feather: 2.5,
  mindZone: {
    cx: 0.5,
    cy: 0.36,
    rx: 0.31,
    ry: 0.148,
    rotation: 0,
    cyberPreset: 'neural',
    intensity: 1.05,
    layerMode: 'hologram-overlay',
    cavityThreshold: 0,
  },
};

export interface ProcessedSkinResult {
  dataUrl: string;
  width: number;
  height: number;
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function sampleCornerBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number
): [number, number, number] {
  const pts = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w / 2), 2],
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  for (const [x, y] of pts) {
    if (x >= 0 && x < w && y >= 0 && y < h) {
      const idx = (y * w + x) * 4;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      count++;
    }
  }
  return [
    Math.round(rSum / Math.max(1, count)),
    Math.round(gSum / Math.max(1, count)),
    Math.round(bSum / Math.max(1, count)),
  ];
}

export async function processSkinImage(config: SkinConfig): Promise<ProcessedSkinResult> {
  const img = await loadImage(config.imageUrl);
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  // Fast path: preserve 100% lossless native transparent PNG when no removal/cutout is requested
  if (
    config.bgRemovalMode === 'none' &&
    (config.mindZone.layerMode === 'hologram-overlay' || config.mindZone.cavityThreshold <= 0)
  ) {
    return {
      dataUrl: config.imageUrl,
      width: natW,
      height: natH,
    };
  }

  // Cap max processing size to keep pixel processing <40ms while preserving crisp retina detail
  const maxDim = 920;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D non disponibile');
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const [bgR, bgG, bgB] = sampleCornerBackground(data, w, h);
  const tolDist = config.tolerance * 2.2;
  const featherDist = tolDist + config.feather * 14;

  // Step 1: Outer background removal
  if (config.bgRemovalMode === 'flood-fill') {
    const visited = new Uint8Array(w * h);
    const isBg = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const trySeed = (x: number, y: number) => {
      const p = y * w + x;
      if (visited[p]) return;
      const idx = p * 4;
      if (data[idx + 3] < 10) {
        visited[p] = 1;
        isBg[p] = 1;
        queue[tail++] = p;
        return;
      }
      const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
      if (dist <= featherDist) {
        visited[p] = 1;
        isBg[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x, 0);
      trySeed(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;

      const neighbors = [
        x > 0 ? p - 1 : -1,
        x < w - 1 ? p + 1 : -1,
        y > 0 ? p - w : -1,
        y < h - 1 ? p + w : -1,
      ];

      for (let i = 0; i < 4; i++) {
        const np = neighbors[i];
        if (np < 0 || visited[np]) continue;
        visited[np] = 1;
        const nIdx = np * 4;
        if (data[nIdx + 3] < 10) {
          isBg[np] = 1;
          queue[tail++] = np;
          continue;
        }
        const dist = colorDistance(data[nIdx], data[nIdx + 1], data[nIdx + 2], bgR, bgG, bgB);
        if (dist <= featherDist) {
          isBg[np] = 1;
          queue[tail++] = np;
        }
      }
    }

    for (let p = 0; p < w * h; p++) {
      if (!isBg[p]) continue;
      const idx = p * 4;
      const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
      if (dist <= tolDist) {
        data[idx + 3] = 0;
      } else {
        const alphaRatio = Math.min(1, Math.max(0, (dist - tolDist) / Math.max(1, featherDist - tolDist)));
        data[idx + 3] = Math.round(data[idx + 3] * alphaRatio);
      }
    }
  } else if (config.bgRemovalMode === 'chroma-key') {
    for (let p = 0; p < w * h; p++) {
      const idx = p * 4;
      const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
      if (dist <= tolDist) {
        data[idx + 3] = 0;
      } else if (dist < featherDist) {
        const alphaRatio = (dist - tolDist) / Math.max(1, featherDist - tolDist);
        data[idx + 3] = Math.round(data[idx + 3] * alphaRatio);
      }
    }
  }

  // Step 2: Optional Inner Mind Cavity Cutout so animated brain shines through dark skull interior
  const { mindZone } = config;
  if (
    (mindZone.layerMode === 'cavity-cutout' || mindZone.layerMode === 'dual-depth') &&
    mindZone.cavityThreshold > 0
  ) {
    const cxPx = mindZone.cx * w;
    const cyPx = mindZone.cy * h;
    const rxPx = Math.max(8, mindZone.rx * w);
    const ryPx = Math.max(8, mindZone.ry * h);
    const rad = (-mindZone.rotation * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    const minX = Math.max(0, Math.floor(cxPx - Math.max(rxPx, ryPx) * 1.15));
    const maxX = Math.min(w - 1, Math.ceil(cxPx + Math.max(rxPx, ryPx) * 1.15));
    const minY = Math.max(0, Math.floor(cyPx - Math.max(rxPx, ryPx) * 1.15));
    const maxY = Math.min(h - 1, Math.ceil(cyPx + Math.max(rxPx, ryPx) * 1.15));

    const lumThresh = mindZone.cavityThreshold;
    const lumFeather = 14;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cxPx;
        const dy = y - cyPx;
        const tx = dx * cosR - dy * sinR;
        const ty = dx * sinR + dy * cosR;
        const normSq = (tx * tx) / (rxPx * rxPx) + (ty * ty) / (ryPx * ryPx);
        if (normSq > 1.0) continue;

        const idx = (y * w + x) * 4;
        if (data[idx + 3] === 0) continue;

        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        // Soft radial falloff near ellipse border so rim armor never clips
        const edgeProtection = Math.max(0, Math.min(1, (1.0 - normSq) / 0.18));

        if (lum < lumThresh + lumFeather) {
          const lumAlpha =
            lum <= lumThresh
              ? 0
              : (lum - lumThresh) / lumFeather;
          const targetAlpha = data[idx + 3] * (1 - edgeProtection * (1 - lumAlpha));
          data[idx + 3] = Math.round(targetAlpha);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: w,
    height: h,
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}
