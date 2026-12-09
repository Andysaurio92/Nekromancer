import * as THREE from 'three';

export interface WorldTextureSet {
  groundMap: THREE.CanvasTexture;
  groundNormalMap: THREE.CanvasTexture;
  groundRoughnessMap: THREE.CanvasTexture;
  groundEmissiveMap?: THREE.CanvasTexture;
  platformMap: THREE.CanvasTexture;
  platformNormalMap: THREE.CanvasTexture;
  plazaMap: THREE.CanvasTexture;
  plazaNormalMap: THREE.CanvasTexture;
  plazaEmissiveMap: THREE.CanvasTexture;
}

function createHeightToNormalCanvas(sourceCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const heightAt = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    const idx = (cy * w + cx) * 4;
    return (srcData[idx] * 0.299 + srcData[idx + 1] * 0.587 + srcData[idx + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = heightAt(x - 1, y - 1);
      const t = heightAt(x, y - 1);
      const tr = heightAt(x + 1, y - 1);
      const l = heightAt(x - 1, y);
      const r = heightAt(x + 1, y);
      const bl = heightAt(x - 1, y + 1);
      const b = heightAt(x, y + 1);
      const br = heightAt(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export class ProceduralTextureLibrary {
  private cache = new Map<string, THREE.CanvasTexture>();
  private maxAnisotropy: number;

  constructor(maxAnisotropy: number = 4) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
  }

  private finalizeTexture(
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  }

  private getOrCreate(key: string, builder: () => THREE.CanvasTexture): THREE.CanvasTexture {
    const existing = this.cache.get(key);
    if (existing) return existing;
    const created = builder();
    this.cache.set(key, created);
    return created;
  }

  private getOrCreateWithNormal(
    key: string,
    strength: number,
    repeatX: number,
    repeatY: number,
    drawAlbedo: (ctx: CanvasRenderingContext2D, size: number) => void,
    drawHeight?: (ctx: CanvasRenderingContext2D, size: number) => void,
    size = 512
  ): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
    const mapKey = `${key}_albedo`;
    const normKey = `${key}_normal`;

    const existingMap = this.cache.get(mapKey);
    const existingNorm = this.cache.get(normKey);
    if (existingMap && existingNorm) {
      return { map: existingMap, normalMap: existingNorm };
    }

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const aCtx = albedoCanvas.getContext('2d')!;
    drawAlbedo(aCtx, size);

    let heightSource = albedoCanvas;
    if (drawHeight) {
      const hCanvas = document.createElement('canvas');
      hCanvas.width = size;
      hCanvas.height = size;
      const hCtx = hCanvas.getContext('2d')!;
      drawHeight(hCtx, size);
      heightSource = hCanvas;
    }

    const normalCanvas = createHeightToNormalCanvas(heightSource, strength);
    const map = this.finalizeTexture(albedoCanvas, true, repeatX, repeatY);
    const normalMap = this.finalizeTexture(normalCanvas, false, repeatX, repeatY);
    this.cache.set(mapKey, map);
    this.cache.set(normKey, normalMap);
    return { map, normalMap };
  }

  public getSoftGlowTexture(): THREE.CanvasTexture {
    return this.getOrCreate('soft_glow', () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.28, 'rgba(255,255,255,0.75)');
      grad.addColorStop(0.65, 'rgba(255,255,255,0.18)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const tex = this.finalizeTexture(canvas, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  public getContactShadowTexture(): THREE.CanvasTexture {
    return this.getOrCreate('contact_shadow', () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(0,0,0,0.82)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.36)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const tex = this.finalizeTexture(canvas, true);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  public getBrushedMetalPair(baseHex: string, accentHex: string) {
    return this.getOrCreateWithNormal(
      `metal_v3_${baseHex}_${accentHex}`,
      2.2,
      1,
      1,
      (ctx, size) => {
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, baseHex);
        grad.addColorStop(0.35, accentHex);
        grad.addColorStop(0.68, baseHex);
        grad.addColorStop(1, accentHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        for (let i = 0; i < 460; i++) {
          const y = (i / 460) * size;
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.075)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(size, y + Math.sin(i * 0.25) * 3);
          ctx.stroke();
        }

        // Machined bevel panels + corner fasteners
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 4;
        ctx.strokeRect(14, 14, size - 28, size - 28);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(18, 18, size - 36, size - 36);

        for (const bx of [32, size - 32]) {
          for (const by of [32, size - 32]) {
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath();
            ctx.arc(bx, by, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.beginPath();
            ctx.arc(bx + 1.5, by + 1.5, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    );
  }

  public getBrushedMetalTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
    return this.getBrushedMetalPair(baseHex, accentHex).map;
  }

  public getWoodPlankPair(baseHex = '#5b2c10', grainHex = '#3b1b08') {
    return this.getOrCreateWithNormal(
      `wood_v3_${baseHex}_${grainHex}`,
      2.6,
      1,
      1,
      (ctx, size) => {
        const grad = ctx.createLinearGradient(0, 0, size, 0);
        grad.addColorStop(0, grainHex);
        grad.addColorStop(0.5, baseHex);
        grad.addColorStop(1, grainHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        for (let p = 0; p < 4; p++) {
          const y0 = p * 128;
          ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
          ctx.fillRect(0, y0, size, 128);

          for (let g = 0; g < 18; g++) {
            const gy = y0 + 7 + g * 6.8;
            ctx.strokeStyle = g % 2 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,220,180,0.07)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.bezierCurveTo(170, gy + Math.sin(g + p) * 6, 340, gy - Math.cos(g) * 6, size, gy);
            ctx.stroke();
          }

          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(0, y0, size, 5);
          ctx.fillStyle = 'rgba(255,220,180,0.12)';
          ctx.fillRect(0, y0 + 5, size, 2);
        }
      }
    );
  }

  public getWoodPlankTexture(baseHex = '#5b2c10', grainHex = '#3b1b08'): THREE.CanvasTexture {
    return this.getWoodPlankPair(baseHex, grainHex).map;
  }

  public getFurPair(primaryHex: string, highlightHex: string) {
    return this.getOrCreateWithNormal(
      `fur_v4_${primaryHex}_${highlightHex}`,
      2.05,
      1,
      1,
      (ctx, size) => {
        const grad = ctx.createRadialGradient(size * 0.5, size * 0.34, 24, size * 0.5, size * 0.52, size * 0.78);
        grad.addColorStop(0, highlightHex);
        grad.addColorStop(0.52, primaryHex);
        grad.addColorStop(1, '#09060e');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Soft tabby/brindle undercoat bands for natural coat depth
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 18;
        for (let b = 0; b < 7; b++) {
          const by = 40 + b * 68;
          ctx.beginPath();
          ctx.moveTo(0, by);
          ctx.bezierCurveTo(size * 0.32, by + 22, size * 0.68, by - 22, size, by + 8);
          ctx.stroke();
        }

        // Dense layered directional fur clumps (undercoat + mid + highlight guard hairs)
        ctx.lineCap = 'round';
        for (let i = 0; i < 2100; i++) {
          const x = (Math.sin(i * 12.9898 + 0.4) * 0.5 + 0.5) * size;
          const y = (Math.cos(i * 78.233 + 0.7) * 0.5 + 0.5) * size;
          const len = 11 + (i % 19);
          const layer = i % 5;
          if (layer === 0) {
            ctx.strokeStyle = 'rgba(255,255,255,0.13)';
            ctx.lineWidth = 1.6;
          } else if (layer === 1) {
            ctx.strokeStyle = highlightHex;
            ctx.globalAlpha = 0.2;
            ctx.lineWidth = 1.9;
          } else {
            ctx.strokeStyle = 'rgba(0,0,0,0.14)';
            ctx.globalAlpha = 1;
            ctx.lineWidth = 2.1;
          }
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 3.2, y + len * 0.5, x - 1.8, y + len);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    );
  }

  public getFurTexture(primaryHex: string, highlightHex: string): THREE.CanvasTexture {
    return this.getFurPair(primaryHex, highlightHex).map;
  }

  public getGorillaFurPair(
    primaryHex: string,
    highlightHex: string,
    hasScars = false,
    warpaintHex?: string
  ) {
    const key = `gfur_v4_${primaryHex}_${highlightHex}_${hasScars ? 1 : 0}_${warpaintHex || 'none'}`;
    return this.getOrCreateWithNormal(key, 2.45, 1, 1, (ctx, size) => {
      const grad = ctx.createRadialGradient(size * 0.5, size * 0.34, 24, size * 0.5, size * 0.52, size * 0.78);
      grad.addColorStop(0, highlightHex);
      grad.addColorStop(0.55, primaryHex);
      grad.addColorStop(1, '#070508');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Subtle silverback / muscle ridge shading
      for (let m = 0; m < 2; m++) {
        const mx = size * (m === 0 ? 0.34 : 0.66);
        const mg = ctx.createRadialGradient(mx, size * 0.42, 8, mx, size * 0.42, 110);
        mg.addColorStop(0, 'rgba(255,255,255,0.1)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, size * 0.42, 110, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.lineCap = 'round';
      for (let i = 0; i < 2300; i++) {
        const x = (Math.sin(i * 19.37) * 0.5 + 0.5) * size;
        const y = (Math.cos(i * 61.73) * 0.5 + 0.5) * size;
        const len = 13 + (i % 24);
        ctx.strokeStyle =
          i % 5 === 0
            ? 'rgba(255,255,255,0.14)'
            : i % 5 === 1
            ? 'rgba(203,213,225,0.08)'
            : 'rgba(0,0,0,0.24)';
        ctx.lineWidth = i % 5 === 0 ? 1.7 : 2.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 4.2, y + len * 0.5, x - 2.8, y + len);
        ctx.stroke();
      }

      if (warpaintHex) {
        ctx.fillStyle = warpaintHex;
        ctx.globalAlpha = 0.86;
        for (let s = 0; s < 3; s++) {
          ctx.beginPath();
          ctx.moveTo(90 + s * 115, 68);
          ctx.lineTo(136 + s * 115, 68);
          ctx.lineTo(106 + s * 115, 224);
          ctx.lineTo(66 + s * 115, 224);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (hasScars) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.72)';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(148, 118);
        ctx.lineTo(352, 292);
        ctx.moveTo(175, 210);
        ctx.lineTo(310, 340);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 228, 230, 0.45)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(150, 120);
        ctx.lineTo(350, 290);
        ctx.stroke();
      }
    });
  }

  public getGorillaFurTexture(
    primaryHex: string,
    highlightHex: string,
    hasScars = false,
    warpaintHex?: string
  ): THREE.CanvasTexture {
    return this.getGorillaFurPair(primaryHex, highlightHex, hasScars, warpaintHex).map;
  }

  public getArmorPlatePair(
    baseHex: string,
    accentHex: string,
    style: 'metal' | 'hazard' | 'cyber' | 'gilded' = 'metal'
  ) {
    return this.getOrCreateWithNormal(
      `armor_v4_${baseHex}_${accentHex}_${style}`,
      2.75,
      1,
      1,
      (ctx, size) => {
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, baseHex);
        grad.addColorStop(0.45, accentHex);
        grad.addColorStop(0.75, baseHex);
        grad.addColorStop(1, accentHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Micro ballistic hex weave underlayer
        ctx.strokeStyle = 'rgba(255,255,255,0.065)';
        ctx.lineWidth = 1.25;
        for (let gx = 0; gx < size; gx += 40) {
          for (let gy = 0; gy < size; gy += 40) {
            ctx.strokeRect(gx + 3, gy + 3, 34, 34);
          }
        }

        // Brushed micro scratches
        for (let s = 0; s < 160; s++) {
          const sx = (s * 73) % size;
          const sy = (s * 41) % size;
          ctx.strokeStyle = s % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 28, sy + 6);
          ctx.stroke();
        }

        if (style === 'hazard') {
          ctx.save();
          ctx.fillStyle = 'rgba(245, 158, 11, 0.86)';
          for (let x = -size; x < size * 2; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, size - 96);
            ctx.lineTo(x + 30, size - 96);
            ctx.lineTo(x + 86, size);
            ctx.lineTo(x + 56, size);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        } else if (style === 'cyber') {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
          ctx.lineWidth = 3;
          for (let i = 64; i < size; i += 96) {
            ctx.beginPath();
            ctx.moveTo(24, i);
            ctx.lineTo(size * 0.4, i);
            ctx.lineTo(size * 0.52, i + 32);
            ctx.lineTo(size - 24, i + 32);
            ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(size - 24, i + 32, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (style === 'gilded') {
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.lineWidth = 5;
          ctx.strokeRect(24, 24, size - 48, size - 48);
          ctx.strokeRect(48, 48, size - 96, size - 96);
          for (let a = 0; a < 4; a++) {
            ctx.beginPath();
            ctx.arc(size / 2, size / 2, 70 + a * 34, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        }

        // Chamfered plate borders + sunlit top highlight edge
        ctx.strokeStyle = 'rgba(0,0,0,0.52)';
        ctx.lineWidth = 4.5;
        ctx.strokeRect(14, 14, size - 28, size - 28);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(19, 19, size - 38, size - 38);
        ctx.beginPath();
        ctx.moveTo(14, size / 2);
        ctx.lineTo(size - 14, size / 2);
        ctx.stroke();

        const rivets = [34, size / 2 - 22, size / 2 + 22, size - 34];
        for (const rx of rivets) {
          for (const ry of [34, size - 34]) {
            ctx.fillStyle = 'rgba(255,255,255,0.58)';
            ctx.beginPath();
            ctx.arc(rx, ry, 5.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.beginPath();
            ctx.arc(rx + 1.5, ry + 1.5, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    );
  }

  public getArmorPlateTexture(
    baseHex: string,
    accentHex: string,
    style: 'metal' | 'hazard' | 'cyber' | 'gilded' = 'metal'
  ): THREE.CanvasTexture {
    return this.getArmorPlatePair(baseHex, accentHex, style).map;
  }

  public getRuneClothPair(baseHex: string, runeHex: string) {
    return this.getOrCreateWithNormal(
      `rune_v4_${baseHex}_${runeHex}`,
      2.05,
      1,
      1,
      (ctx, size) => {
        const grad = ctx.createLinearGradient(0, 0, 0, size);
        grad.addColorStop(0, baseHex);
        grad.addColorStop(0.75, baseHex);
        grad.addColorStop(1, '#070512');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Fine silk damask diagonal weave
        ctx.strokeStyle = 'rgba(255,255,255,0.065)';
        ctx.lineWidth = 1.4;
        for (let i = -size; i < size * 2; i += 10) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + size * 0.42, size);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.09)';
        for (let i = -size; i < size * 2; i += 16) {
          ctx.beginPath();
          ctx.moveTo(i + size * 0.42, 0);
          ctx.lineTo(i, size);
          ctx.stroke();
        }

        // Embroidered border trim
        ctx.strokeStyle = runeHex;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 6;
        ctx.strokeRect(18, 18, size - 36, size - 36);
        ctx.lineWidth = 2.2;
        ctx.strokeRect(30, 30, size - 60, size - 60);

        // Central arcane geometric seal
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.86;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, 134, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
        ctx.stroke();

        for (let s = 0; s < 8; s++) {
          const ang = (s / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(size / 2 + Math.cos(ang) * 92, size / 2 + Math.sin(ang) * 92);
          ctx.lineTo(
            size / 2 + Math.cos(ang + Math.PI * 0.5) * 134,
            size / 2 + Math.sin(ang + Math.PI * 0.5) * 134
          );
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    );
  }

  public getRuneClothTexture(baseHex: string, runeHex: string): THREE.CanvasTexture {
    return this.getRuneClothPair(baseHex, runeHex).map;
  }

  public getLeatherBootPair(baseHex = '#451a03', stitchHex = '#fbbf24') {
    return this.getOrCreateWithNormal(
      `leather_v1_${baseHex}_${stitchHex}`,
      2.35,
      1,
      1,
      (ctx, size) => {
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, baseHex);
        grad.addColorStop(0.5, '#2b1003');
        grad.addColorStop(1, baseHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Pebble leather grain
        for (let i = 0; i < 420; i++) {
          const x = (Math.sin(i * 31.7) * 0.5 + 0.5) * size;
          const y = (Math.cos(i * 19.3) * 0.5 + 0.5) * size;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
          ctx.beginPath();
          ctx.arc(x, y, 4 + (i % 5), 0, Math.PI * 2);
          ctx.fill();
        }

        // Belt strap + double stitched seams
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(0, size * 0.44, size, 48);
        ctx.setLineDash([10, 8]);
        ctx.strokeStyle = stitchHex;
        ctx.lineWidth = 3;
        ctx.strokeRect(20, 20, size - 40, size - 40);
        ctx.beginPath();
        ctx.moveTo(0, size * 0.44 + 8);
        ctx.lineTo(size, size * 0.44 + 8);
        ctx.moveTo(0, size * 0.44 + 40);
        ctx.lineTo(size, size * 0.44 + 40);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    );
  }

  public getTunicFabricPair(baseHex: string, trimHex: string) {
    return this.getOrCreateWithNormal(
      `tunic_v1_${baseHex}_${trimHex}`,
      1.75,
      1,
      1,
      (ctx, size) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);

        // Woven linen cross-threads
        for (let i = 0; i < size; i += 8) {
          ctx.fillStyle = i % 16 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
          ctx.fillRect(i, 0, 2, size);
          ctx.fillRect(0, i, size, 2);
        }

        // Fold shadows
        const g = ctx.createLinearGradient(0, 0, size, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.16)');
        g.addColorStop(0.25, 'rgba(255,255,255,0.06)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.12)');
        g.addColorStop(0.82, 'rgba(255,255,255,0.05)');
        g.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);

        // Embroidered trim band at bottom/waist
        ctx.fillStyle = trimHex;
        ctx.fillRect(0, size - 68, size, 42);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, size - 62, size - 20, 30);
      }
    );
  }

  public getWeaponCarbonPair(baseHex = '#111827', weaveHex = '#1e293b') {
    return this.getOrCreateWithNormal(
      `carbon_v3_${baseHex}_${weaveHex}`,
      2.1,
      2,
      2,
      (ctx, size) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);
        const step = 32;
        for (let y = 0; y < size; y += step) {
          for (let x = 0; x < size; x += step) {
            const alt = ((x + y) / step) % 2 === 0;
            const g = ctx.createLinearGradient(x, y, x + step, y + step);
            g.addColorStop(0, alt ? weaveHex : baseHex);
            g.addColorStop(0.5, alt ? '#334155' : weaveHex);
            g.addColorStop(1, baseHex);
            ctx.fillStyle = g;
            ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
          }
        }
      }
    );
  }

  public getDamascusBladePair(baseHex = '#cbd5e1', sheenHex = '#f8fafc') {
    return this.getOrCreateWithNormal(
      `damascus_v3_${baseHex}_${sheenHex}`,
      1.8,
      1,
      1,
      (ctx, size) => {
        const g = ctx.createLinearGradient(0, 0, size, size);
        g.addColorStop(0, baseHex);
        g.addColorStop(0.5, sheenHex);
        g.addColorStop(1, baseHex);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);

        for (let w = 0; w < 22; w++) {
          ctx.strokeStyle = w % 2 === 0 ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          const yBase = w * 24;
          ctx.moveTo(0, yBase);
          for (let x = 0; x <= size; x += 32) {
            ctx.lineTo(x, yBase + Math.sin(x * 0.03 + w * 0.7) * 14);
          }
          ctx.stroke();
        }
      }
    );
  }

  public getMarbleVeinedPair(baseHex = '#fef3c7', veinHex = '#d97706') {
    return this.getOrCreateWithNormal(
      `marble_v3_${baseHex}_${veinHex}`,
      1.6,
      1,
      1,
      (ctx, size) => {
        const g = ctx.createLinearGradient(0, 0, size, size);
        g.addColorStop(0, baseHex);
        g.addColorStop(0.5, '#fffbeb');
        g.addColorStop(1, baseHex);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);

        for (let v = 0; v < 14; v++) {
          ctx.strokeStyle = veinHex;
          ctx.globalAlpha = v % 3 === 0 ? 0.28 : 0.14;
          ctx.lineWidth = v % 2 === 0 ? 3.2 : 1.5;
          ctx.beginPath();
          ctx.moveTo(0, (v * 39) % size);
          ctx.bezierCurveTo(
            size * 0.3,
            ((v * 57 + 45) % size),
            size * 0.65,
            ((v * 83 - 30 + size) % size),
            size,
            ((v * 39 + 20) % size)
          );
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(217,119,6,0.35)';
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, size - 16, size - 16);
      }
    );
  }

  public getVolcanicRockPair(baseHex = '#1f0b09', crackHex = '#f97316') {
    return this.getOrCreateWithNormal(
      `volcanic_v3_${baseHex}_${crackHex}`,
      3.4,
      1,
      1,
      (ctx, size) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 65; i++) {
          const cx = (Math.sin(i * 41.2) * 0.5 + 0.5) * size;
          const cy = (Math.cos(i * 19.7) * 0.5 + 0.5) * size;
          const rad = 22 + (i % 38);
          const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
          rg.addColorStop(0, i % 2 === 0 ? '#3a1510' : '#120504');
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = crackHex;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 2.6;
        for (let v = 0; v < 7; v++) {
          ctx.beginPath();
          ctx.moveTo(0, v * 74 + 18);
          ctx.bezierCurveTo(160, v * 74 + 54, 340, v * 74 - 28, size, v * 74 + 22);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    );
  }

  public getConcreteRuinPair(baseHex = '#2c3a32', accentHex = '#10b981') {
    return this.getOrCreateWithNormal(
      `concrete_v3_${baseHex}_${accentHex}`,
      2.8,
      1,
      1,
      (ctx, size) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            const x = i * 128;
            const y = j * 128;
            ctx.fillStyle = (i + j) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
            ctx.fillRect(x + 4, y + 4, 120, 120);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 4, y + 4, 120, 120);
            ctx.strokeStyle = accentHex;
            ctx.globalAlpha = 0.25;
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 16, y + 16, 96, 96);
            ctx.globalAlpha = 1;
          }
        }
      }
    );
  }

  public getWorldTextures(worldId: number): WorldTextureSet {
    const groundPair = this.getOrCreateWithNormal(
      `world_ground_v3_${worldId}`,
      worldId === 2 ? 3.2 : 2.4,
      2,
      2,
      (ctx, size) => {
        if (worldId === 1) {
          const g = ctx.createLinearGradient(0, 0, size, size);
          g.addColorStop(0, '#111827');
          g.addColorStop(0.5, '#1e293b');
          g.addColorStop(1, '#0f172a');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size, size);

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1.5;
          for (let i = -size; i < size * 2; i += 28) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + size, size);
            ctx.stroke();
          }

          for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
              const x = i * 128;
              const y = j * 128;
              ctx.fillStyle = (i + j) % 2 === 0 ? 'rgba(30, 41, 59, 0.58)' : 'rgba(15, 23, 42, 0.68)';
              ctx.fillRect(x + 4, y + 4, 120, 120);
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
              ctx.lineWidth = 2;
              ctx.strokeRect(x + 4, y + 4, 120, 120);

              ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
              ctx.fillRect(x + 28, y + 52, 72, 24);
              ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
              ctx.fillRect(x + 34, y + 61, 60, 4);
            }
          }
        } else if (worldId === 2) {
          ctx.fillStyle = '#140605';
          ctx.fillRect(0, 0, size, size);

          const r = 64;
          const dx = r * 1.5;
          const dy = r * Math.sqrt(3);
          for (let row = -1; row < 8; row++) {
            for (let col = -1; col < 8; col++) {
              const cx = col * dx;
              const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
              const shade = (row * 5 + col * 3) % 3;
              const hexGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
              hexGrad.addColorStop(0, shade === 0 ? '#331512' : '#240d0b');
              hexGrad.addColorStop(1, '#0e0403');
              ctx.fillStyle = hexGrad;
              ctx.beginPath();
              for (let k = 0; k < 6; k++) {
                const ang = (Math.PI / 3) * k;
                const px = cx + Math.cos(ang) * (r - 4);
                const py = cy + Math.sin(ang) * (r - 4);
                if (k === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = 'rgba(249, 115, 22, 0.68)';
              ctx.lineWidth = 3;
              ctx.stroke();
            }
          }

          ctx.strokeStyle = 'rgba(253, 186, 116, 0.88)';
          ctx.lineWidth = 2.5;
          for (let v = 0; v < 5; v++) {
            ctx.beginPath();
            ctx.moveTo(0, v * 102 + 24);
            ctx.bezierCurveTo(160, v * 102 + 72, 340, v * 102 - 22, size, v * 102 + 24);
            ctx.stroke();
          }
        } else if (worldId === 3) {
          ctx.fillStyle = '#071710';
          ctx.fillRect(0, 0, size, size);

          for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
              const x = i * 128;
              const y = j * 128;
              const sg = ctx.createLinearGradient(x, y, x + 128, y + 128);
              sg.addColorStop(0, (i + j) % 2 === 0 ? '#1d3128' : '#15271f');
              sg.addColorStop(1, '#0c1913');
              ctx.fillStyle = sg;
              ctx.fillRect(x + 4, y + 4, 120, 120);

              ctx.strokeStyle = 'rgba(52, 211, 153, 0.36)';
              ctx.lineWidth = 2;
              ctx.strokeRect(x + 14, y + 14, 100, 100);
              ctx.beginPath();
              ctx.arc(x + 64, y + 64, 22, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          for (let m = 0; m < 22; m++) {
            const mx = (m * 79 + 20) % size;
            const my = (m * 113 + 30) % size;
            const mg = ctx.createRadialGradient(mx, my, 2, mx, my, 42);
            mg.addColorStop(0, 'rgba(52, 211, 153, 0.38)');
            mg.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.arc(mx, my, 42, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (worldId === 4) {
          const g = ctx.createLinearGradient(0, 0, size, size);
          g.addColorStop(0, '#09071a');
          g.addColorStop(0.5, '#131033');
          g.addColorStop(1, '#09071a');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size, size);

          ctx.strokeStyle = 'rgba(139, 92, 246, 0.34)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 8; i++) {
            ctx.beginPath();
            ctx.moveTo(i * 64, 0);
            ctx.lineTo(i * 64, size);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * 64);
            ctx.lineTo(size, i * 64);
            ctx.stroke();
          }

          ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
          ctx.lineWidth = 3;
          ctx.strokeRect(24, 24, size - 48, size - 48);
          ctx.strokeStyle = 'rgba(217, 70, 239, 0.68)';
          ctx.strokeRect(128, 128, size - 256, size - 256);

          for (const [nx, ny] of [
            [128, 128],
            [384, 128],
            [128, 384],
            [384, 384],
            [256, 256],
          ]) {
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(nx, ny, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const g = ctx.createLinearGradient(0, 0, size, size);
          g.addColorStop(0, '#fffbeb');
          g.addColorStop(0.5, '#f5e7c4');
          g.addColorStop(1, '#fef3c7');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size, size);

          ctx.strokeStyle = 'rgba(180, 120, 40, 0.18)';
          ctx.lineWidth = 3;
          for (let v = 0; v < 12; v++) {
            ctx.beginPath();
            ctx.moveTo(0, v * 44);
            ctx.bezierCurveTo(160, v * 44 + 30, 350, v * 44 - 30, size, v * 44 + 10);
            ctx.stroke();
          }

          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 6;
          ctx.strokeRect(12, 12, size - 24, size - 24);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(28, 28, size - 56, size - 56);

          ctx.strokeStyle = 'rgba(217, 119, 6, 0.74)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, 74, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, 42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    );

    const groundRoughnessMap = this.getOrCreate(`world_rough_v3_${worldId}`, () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = worldId === 5 ? '#484848' : worldId === 4 ? '#555555' : '#8d8d8d';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 180; i++) {
        const x = (i * 47) % size;
        const y = (i * 83) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.arc(x, y, 6 + (i % 12), 0, Math.PI * 2);
        ctx.fill();
      }
      return this.finalizeTexture(canvas, false, 2, 2);
    });

    const groundEmissiveMap = this.getOrCreate(`world_emissive_v3_${worldId}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);

      if (worldId === 1) {
        ctx.fillStyle = '#0ea5e9';
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            ctx.fillRect(i * 128 + 38, j * 128 + 61, 52, 3);
          }
        }
      } else if (worldId === 2) {
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.5;
        for (let v = 0; v < 5; v++) {
          ctx.beginPath();
          ctx.moveTo(0, v * 102 + 24);
          ctx.bezierCurveTo(160, v * 102 + 72, 340, v * 102 - 22, size, v * 102 + 24);
          ctx.stroke();
        }
      } else if (worldId === 3) {
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            ctx.beginPath();
            ctx.arc(i * 128 + 64, j * 128 + 64, 22, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (worldId === 4) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 3;
        ctx.strokeRect(24, 24, size - 48, size - 48);
        ctx.strokeStyle = '#c026d3';
        ctx.strokeRect(128, 128, size - 256, size - 256);
      } else {
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, 74, 0, Math.PI * 2);
        ctx.stroke();
      }
      return this.finalizeTexture(canvas, true, 2, 2);
    });

    const platformPair = this.getOrCreateWithNormal(
      `world_plat_v3_${worldId}`,
      2.2,
      2,
      1,
      (ctx, size) => {
        const palettes: Record<number, [string, string, string]> = {
          1: ['#111827', '#1e293b', '#38bdf8'],
          2: ['#2b0b07', '#5c1910', '#fb923c'],
          3: ['#0f2219', '#14532d', '#34d399'],
          4: ['#141036', '#2e1065', '#22d3ee'],
          5: ['#fef3c7', '#fde68a', '#d97706'],
        };
        const [c1, c2, accent] = palettes[worldId] || palettes[1];
        const grad = ctx.createLinearGradient(0, 0, size, 0);
        grad.addColorStop(0, c1);
        grad.addColorStop(0.5, c2);
        grad.addColorStop(1, c1);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 3;
        for (let x = 24; x < size; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 24);
          ctx.lineTo(x, size - 24);
          ctx.stroke();
        }

        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, size, 22);
        ctx.fillRect(0, size - 16, size, 16);
      },
      undefined,
      256
    );

    const plazaPalettes: Record<number, { bg: string; tileA: string; tileB: string; accent: string; glow: string }> = {
      1: { bg: '#0f172a', tileA: '#1e293b', tileB: '#162032', accent: '#38bdf8', glow: '#0284c7' },
      2: { bg: '#1c0906', tileA: '#2f120d', tileB: '#220b08', accent: '#fb923c', glow: '#ea580c' },
      3: { bg: '#091a13', tileA: '#183024', tileB: '#11241b', accent: '#34d399', glow: '#10b981' },
      4: { bg: '#0c0824', tileA: '#1d1647', tileB: '#151036', accent: '#22d3ee', glow: '#a855f7' },
      5: { bg: '#f5e6c3', tileA: '#fffbeb', tileB: '#fde68a', accent: '#d97706', glow: '#f59e0b' },
    };
    const pp = plazaPalettes[worldId] || plazaPalettes[1];

    const plazaPair = this.getOrCreateWithNormal(
      `world_plaza_v3_${worldId}`,
      2.3,
      1,
      1,
      (ctx, size) => {
        ctx.fillStyle = pp.bg;
        ctx.fillRect(0, 0, size, size);

        // Radial plaza cobble / architectural medallion rings
        const cx = size / 2;
        const cy = size / 2;
        const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, size * 0.5);
        grad.addColorStop(0, pp.tileA);
        grad.addColorStop(0.65, pp.tileB);
        grad.addColorStop(1, pp.bg);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Concentric geometric paving stone rings
        for (const r of [68, 128, 188, 236]) {
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = pp.accent;
          ctx.globalAlpha = r === 128 || r === 236 ? 0.72 : 0.35;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Radial spokes
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 68, cy + Math.sin(ang) * 68);
          ctx.lineTo(cx + Math.cos(ang) * 236, cy + Math.sin(ang) * 236);
          ctx.stroke();
        }

        // Central crest star
        ctx.fillStyle = pp.glow;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(cx, cy, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = pp.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = i % 2 === 0 ? 44 : 18;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    );

    const plazaEmissiveMap = this.getOrCreate(`world_plaza_emissive_v3_${worldId}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      ctx.strokeStyle = pp.glow;
      ctx.lineWidth = 3;
      for (const r of [128, 236]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? 44 : 18;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      return this.finalizeTexture(canvas, true, 1, 1);
    });

    return {
      groundMap: groundPair.map,
      groundNormalMap: groundPair.normalMap,
      groundRoughnessMap,
      groundEmissiveMap,
      platformMap: platformPair.map,
      platformNormalMap: platformPair.normalMap,
      plazaMap: plazaPair.map,
      plazaNormalMap: plazaPair.normalMap,
      plazaEmissiveMap,
    };
  }

  public getShopAwningPair(primaryHex: string, stripeHex: string) {
    return this.getOrCreateWithNormal(
      `shop_awning_v1_${primaryHex}_${stripeHex}`,
      2.1,
      2,
      1,
      (ctx, size) => {
        ctx.fillStyle = primaryHex;
        ctx.fillRect(0, 0, size, size);
        const stripeW = size / 8;
        for (let i = 0; i < 8; i++) {
          if (i % 2 === 1) {
            ctx.fillStyle = stripeHex;
            ctx.fillRect(i * stripeW, 0, stripeW, size);
          }
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(i * stripeW, 0, 3, size);
        }
        // Subtle canvas weave
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        for (let y = 0; y < size; y += 8) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(size, y);
          ctx.stroke();
        }
        // Gold stitched lower valance trim
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, size - 44, size, 44);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(0, size - 44, size, 8);
      }
    );
  }

  public getShopFacadePair(kind: 'shop' | 'enchant' | 'alchemy' | 'dojo', accentHex: string) {
    return this.getOrCreateWithNormal(
      `shop_facade_v1_${kind}_${accentHex}`,
      2.5,
      1,
      1,
      (ctx, size) => {
        if (kind === 'shop') {
          ctx.fillStyle = '#291709';
          ctx.fillRect(0, 0, size, size);
          // Oak plank paneling + forged steel braces
          for (let x = 0; x < size; x += 64) {
            ctx.fillStyle = (x / 64) % 2 === 0 ? '#45230b' : '#381b07';
            ctx.fillRect(x + 2, 16, 60, size - 32);
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(x, 0, 4, size);
          }
          ctx.fillStyle = '#334155';
          ctx.fillRect(0, 0, size, 52);
          ctx.fillRect(0, size - 52, size, 52);
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 18, size - 36, size - 36);
        } else if (kind === 'enchant') {
          const g = ctx.createLinearGradient(0, 0, size, size);
          g.addColorStop(0, '#130b29');
          g.addColorStop(0.5, '#27134d');
          g.addColorStop(1, '#120826');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, size, size);
          // Carved arcane slate blocks & glowing geometric runes
          ctx.strokeStyle = 'rgba(0,0,0,0.55)';
          ctx.lineWidth = 5;
          for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
              ctx.strokeRect(c * 128 + 4, r * 128 + 4, 120, 120);
            }
          }
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, 140, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, 95, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === 'alchemy') {
          ctx.fillStyle = '#092219';
          ctx.fillRect(0, 0, size, size);
          // Glazed apothecary tiles + brass cabinet drawers
          for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
              const tx = c * 128 + 5;
              const ty = r * 128 + 5;
              ctx.fillStyle = (r + c) % 2 === 0 ? '#114232' : '#0d3427';
              ctx.fillRect(tx, ty, 118, 118);
              ctx.strokeStyle = accentHex;
              ctx.globalAlpha = 0.45;
              ctx.lineWidth = 2.5;
              ctx.strokeRect(tx + 8, ty + 8, 102, 102);
              ctx.globalAlpha = 1;
              // Brass handle
              ctx.fillStyle = '#fbbf24';
              ctx.fillRect(tx + 46, ty + 54, 26, 10);
            }
          }
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, size, size);
          // Shoji wooden lattice + lacquered navy/crimson frame
          for (let x = 0; x < size; x += 64) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x + 6, 40, 52, size - 80);
          }
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 10;
          for (let x = 0; x <= size; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, size);
            ctx.stroke();
          }
          for (let y = 0; y <= size; y += 85) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(size, y);
            ctx.stroke();
          }
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 5;
          ctx.strokeRect(14, 14, size - 28, size - 28);
        }
      }
    );
  }

  public getShopSignTexture(title: string, badge: string, accentHex: string): THREE.CanvasTexture {
    return this.getOrCreate(`shop_sign_v1_${title}_${accentHex}`, () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 160;
      const ctx = canvas.getContext('2d')!;
      const bg = ctx.createLinearGradient(0, 0, 512, 160);
      bg.addColorStop(0, '#090d1a');
      bg.addColorStop(0.5, '#171f36');
      bg.addColorStop(1, '#090d1a');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(8, 8, 496, 144, 18);
      ctx.fill();
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, 476, 124);

      ctx.textAlign = 'center';
      ctx.fillStyle = accentHex;
      ctx.font = '800 22px Outfit, sans-serif';
      ctx.fillText(badge, 256, 56);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 36px Outfit, sans-serif';
      ctx.fillText(title, 256, 112);

      const tex = this.finalizeTexture(canvas, true, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  public getWorldSkyPanoramaTexture(worldId: number): THREE.CanvasTexture {
    return this.getOrCreate(`world_sky_pano_v1_${worldId}`, () => {
      const w = 1024;
      const h = 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      const palettes: Record<number, [string, string, string, string]> = {
        1: ['#060a14', '#0f172a', '#1e293b', '#38bdf8'],
        2: ['#160303', '#3b0907', '#7c2d12', '#f97316'],
        3: ['#02100a', '#062819', '#0f4c2e', '#34d399'],
        4: ['#050214', '#160a38', '#31105f', '#22d3ee'],
        5: ['#1c1104', '#4a2e08', '#9a6b21', '#fde68a'],
      };
      const [topC, midC, horC, accentC] = palettes[worldId] || palettes[1];
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, topC);
      sky.addColorStop(0.55, midC);
      sky.addColorStop(0.84, horC);
      sky.addColorStop(1, topC);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Stars or spores
      for (let i = 0; i < 140; i++) {
        const sx = ((i * 193) % w);
        const sy = ((i * 97) % (h * 0.56));
        ctx.fillStyle = worldId === 5 ? '#fef08a' : '#f8fafc';
        ctx.globalAlpha = 0.25 + (i % 5) * 0.12;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) + 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Ambient horizon clouds / nebula bands
      for (let c = 0; c < 12; c++) {
        const cx = (c / 12) * w;
        const cy = h * 0.42 + Math.sin(c * 1.4) * 34;
        const cg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 130);
        cg.addColorStop(0, accentC);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = worldId === 5 ? 0.28 : 0.16;
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, 130, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Distant skyline silhouettes per world theme
      const horizonY = h * 0.78;
      if (worldId === 1) {
        // Industrial refinery skyline & smokestacks
        ctx.fillStyle = '#070b14';
        for (let x = 0; x < w; x += 48) {
          const bh = 60 + ((x * 29) % 110);
          ctx.fillRect(x, horizonY - bh, 42, bh + 120);
          if (x % 96 === 0) {
            ctx.fillRect(x + 14, horizonY - bh - 45, 10, 45);
          }
          ctx.fillStyle = '#38bdf8';
          ctx.globalAlpha = 0.42;
          for (let wy = horizonY - bh + 16; wy < horizonY - 12; wy += 18) {
            ctx.fillRect(x + 8, wy, 10, 5);
            ctx.fillRect(x + 24, wy, 10, 5);
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#070b14';
        }
      } else if (worldId === 2) {
        // Jagged volcanic caldera peaks & magma fissures
        ctx.fillStyle = '#140504';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 64) {
          const peakH = 55 + Math.abs(Math.sin(x * 0.02)) * 125;
          ctx.lineTo(x, horizonY - peakH);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.65;
        for (let x = 64; x < w; x += 192) {
          ctx.beginPath();
          ctx.moveTo(x, horizonY - 135);
          ctx.lineTo(x - 16, horizonY - 40);
          ctx.lineTo(x + 12, horizonY + 18);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (worldId === 3) {
        // Dense giant jungle mega-trees + ruined stepped temple pyramids
        ctx.fillStyle = '#03130c';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) {
          const treeH = 70 + Math.abs(Math.cos(x * 0.03)) * 110;
          ctx.lineTo(x, horizonY - treeH);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#34d399';
        ctx.globalAlpha = 0.28;
        for (let x = 24; x < w; x += 80) {
          ctx.beginPath();
          ctx.arc(x, horizonY - 60 - (x % 40), 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (worldId === 4) {
        // Neon cyber-megatowers with holographic windows
        ctx.fillStyle = '#070316';
        for (let x = 0; x < w; x += 42) {
          const bh = 90 + ((x * 37) % 165);
          ctx.fillRect(x, horizonY - bh, 36, bh + 120);
          ctx.strokeStyle = x % 84 === 0 ? '#22d3ee' : '#e879f9';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, horizonY - bh, 32, bh);
        }
      } else {
        // Celestial clouds & distant golden marble peaks
        ctx.fillStyle = '#f5e2b5';
        ctx.globalAlpha = 0.35;
        for (let x = 0; x <= w; x += 72) {
          ctx.beginPath();
          ctx.arc(x, horizonY - 25, 58, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const tex = this.finalizeTexture(canvas, true, 1, 1);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  public getIntroSkyTexture(): THREE.CanvasTexture {
    return this.getOrCreate('intro_sky_panorama_v1', () => {
      const w = 1024;
      const h = 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#04030c');
      grad.addColorStop(0.38, '#110b2e');
      grad.addColorStop(0.72, '#2e1654');
      grad.addColorStop(0.88, '#4c1d6e');
      grad.addColorStop(1, '#090614');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Dramatic mystic nebula clouds across twilight sky
      for (let i = 0; i < 16; i++) {
        const cx = (i / 16) * w + 32;
        const cy = 170 + Math.sin(i * 1.1) * 58;
        const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 145);
        rg.addColorStop(0, i % 3 === 0 ? 'rgba(244, 114, 182, 0.22)' : 'rgba(139, 92, 246, 0.24)');
        rg.addColorStop(0.55, 'rgba(59, 130, 246, 0.08)');
        rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, 145, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm golden-amber horizon bloom behind castle mountain saddle
      const hBloom = ctx.createRadialGradient(w * 0.56, h * 0.72, 12, w * 0.56, h * 0.72, 260);
      hBloom.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      hBloom.addColorStop(0.45, 'rgba(192, 132, 252, 0.18)');
      hBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hBloom;
      ctx.fillRect(0, 0, w, h);

      // Crisp stars
      for (let s = 0; s < 220; s++) {
        const sx = (s * 179 + 41) % w;
        const sy = (s * 83 + 17) % (h * 0.65);
        ctx.fillStyle = s % 5 === 0 ? '#e9d5ff' : '#ffffff';
        ctx.globalAlpha = 0.25 + (s % 4) * 0.18;
        ctx.beginPath();
        ctx.arc(sx, sy, s % 7 === 0 ? 1.8 : 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const tex = this.finalizeTexture(canvas, true, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  public dispose() {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
  }
}
