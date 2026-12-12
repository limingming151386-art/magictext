import type { AppliedInpaintMethod, BBox, InpaintAlgorithm, InpaintPatch } from '../../types/editor';

type RGB = [number, number, number];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function medianOfSorted(arr: number[]): number {
  const n = arr.length;
  if (n === 0) return 0;
  const mid = n >> 1;
  return n % 2 === 0 ? (arr[mid - 1] + arr[mid]) * 0.5 : arr[mid];
}

function robustMedianRgb(samples: RGB[]): RGB {
  if (samples.length === 0) return [245, 245, 245];
  if (samples.length === 1) return samples[0];
  const rs = samples.map((s) => s[0]).sort((a, b) => a - b);
  const gs = samples.map((s) => s[1]).sort((a, b) => a - b);
  const bs = samples.map((s) => s[2]).sort((a, b) => a - b);
  return [medianOfSorted(rs), medianOfSorted(gs), medianOfSorted(bs)];
}

/**
 * 1D median + box smooth along a sampled border profile to eliminate
 * stray neighboring letters or border artifacts touching the sampling ring.
 */
function smoothBorderProfile(edge: RGB[], radius = 4): RGB[] {
  const n = edge.length;
  if (n <= 2) return edge;
  const out: RGB[] = new Array(n);
  const winR: number[] = [];
  const winG: number[] = [];
  const winB: number[] = [];

  for (let i = 0; i < n; i++) {
    winR.length = 0;
    winG.length = 0;
    winB.length = 0;
    const s = Math.max(0, i - radius);
    const e = Math.min(n - 1, i + radius);
    for (let k = s; k <= e; k++) {
      winR.push(edge[k][0]);
      winG.push(edge[k][1]);
      winB.push(edge[k][2]);
    }
    winR.sort((a, b) => a - b);
    winG.sort((a, b) => a - b);
    winB.sort((a, b) => a - b);
    out[i] = [medianOfSorted(winR), medianOfSorted(winG), medianOfSorted(winB)];
  }
  return out;
}

interface BorderSamples {
  top: RGB[];
  bottom: RGB[];
  left: RGB[];
  right: RGB[];
  noiseStd: number;
  allMean: RGB;
}

function sampleBorders(
  ctx: CanvasRenderingContext2D,
  imgW: number,
  imgH: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): BorderSamples {
  const ring = 5;
  const cx0 = clamp(rx - ring, 0, imgW - 1);
  const cy0 = clamp(ry - ring, 0, imgH - 1);
  const cx1 = clamp(rx + rw + ring, cx0 + 1, imgW);
  const cy1 = clamp(ry + rh + ring, cy0 + 1, imgH);
  const cw = cx1 - cx0;
  const ch = cy1 - cy0;
  const data = ctx.getImageData(cx0, cy0, cw, ch).data;

  const getPx = (absX: number, absY: number): RGB => {
    const lx = clamp(absX - cx0, 0, cw - 1);
    const ly = clamp(absY - cy0, 0, ch - 1);
    const idx = (ly * cw + lx) * 4;
    return [data[idx], data[idx + 1], data[idx + 2]];
  };

  const hasTop = ry > 1;
  const hasBottom = ry + rh < imgH - 1;
  const hasLeft = rx > 1;
  const hasRight = rx + rw < imgW - 1;

  const rawTop: RGB[] = new Array(rw);
  const rawBottom: RGB[] = new Array(rw);
  const rawLeft: RGB[] = new Array(rh);
  const rawRight: RGB[] = new Array(rh);
  const lumas: number[] = [];

  for (let x = 0; x < rw; x++) {
    const absX = rx + x;
    const tSamples: RGB[] = [];
    const bSamples: RGB[] = [];
    for (let d = 1; d <= ring; d++) {
      if (hasTop && ry - d >= 0) {
        const c = getPx(absX, ry - d);
        tSamples.push(c);
        if (d <= 2) lumas.push(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
      }
      if (hasBottom && ry + rh - 1 + d < imgH) {
        const c = getPx(absX, ry + rh - 1 + d);
        bSamples.push(c);
        if (d <= 2) lumas.push(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
      }
    }
    rawTop[x] = tSamples.length ? robustMedianRgb(tSamples) : [0, 0, 0];
    rawBottom[x] = bSamples.length ? robustMedianRgb(bSamples) : [0, 0, 0];
  }

  for (let y = 0; y < rh; y++) {
    const absY = ry + y;
    const lSamples: RGB[] = [];
    const rSamples: RGB[] = [];
    for (let d = 1; d <= ring; d++) {
      if (hasLeft && rx - d >= 0) {
        const c = getPx(rx - d, absY);
        lSamples.push(c);
        if (d <= 2) lumas.push(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
      }
      if (hasRight && rx + rw - 1 + d < imgW) {
        const c = getPx(rx + rw - 1 + d, absY);
        rSamples.push(c);
        if (d <= 2) lumas.push(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
      }
    }
    rawLeft[y] = lSamples.length ? robustMedianRgb(lSamples) : [0, 0, 0];
    rawRight[y] = rSamples.length ? robustMedianRgb(rSamples) : [0, 0, 0];
  }

  // Gather fallback color in case an edge touches the very border of the image
  const allValid: RGB[] = [];
  if (hasTop) allValid.push(...rawTop);
  if (hasBottom) allValid.push(...rawBottom);
  if (hasLeft) allValid.push(...rawLeft);
  if (hasRight) allValid.push(...rawRight);
  const allMean = robustMedianRgb(allValid);

  const fillEdge = (present: boolean, primary: RGB[], opposite: RGB[], oppositePresent: boolean) => {
    if (present) return smoothBorderProfile(primary, Math.min(6, Math.max(2, Math.floor(primary.length / 18))));
    if (oppositePresent) return smoothBorderProfile(opposite, 4);
    return primary.map(() => allMean);
  };

  const top = fillEdge(hasTop, rawTop, rawBottom, hasBottom);
  const bottom = fillEdge(hasBottom, rawBottom, rawTop, hasTop);
  const left = fillEdge(hasLeft, rawLeft, rawRight, hasRight);
  const right = fillEdge(hasRight, rawRight, rawLeft, hasLeft);

  // Measure high-frequency local noise (adjacent border luminance diff) for natural grain matching
  let diffSum = 0;
  let diffCount = 0;
  for (let i = 1; i < lumas.length; i++) {
    const d = Math.abs(lumas[i] - lumas[i - 1]);
    if (d < 40) {
      diffSum += d * d;
      diffCount++;
    }
  }
  const noiseStd = diffCount > 8 ? Math.sqrt(diffSum / diffCount) * 0.707 : 0;

  return { top, bottom, left, right, noiseStd, allMean };
}

/**
 * Coons Patch 4-edge transfinite interpolation:
 * Reproduces solid colors, horizontal/vertical gradients, and 2D diagonal gradients seamlessly.
 */
function renderCoonsPatch(
  out: Uint8ClampedArray,
  rw: number,
  rh: number,
  borders: BorderSamples,
  addGrain: boolean,
) {
  const { top, bottom, left, right, noiseStd } = borders;

  const cTL: RGB = [(top[0][0] + left[0][0]) * 0.5, (top[0][1] + left[0][1]) * 0.5, (top[0][2] + left[0][2]) * 0.5];
  const cTR: RGB = [
    (top[rw - 1][0] + right[0][0]) * 0.5,
    (top[rw - 1][1] + right[0][1]) * 0.5,
    (top[rw - 1][2] + right[0][2]) * 0.5,
  ];
  const cBL: RGB = [
    (bottom[0][0] + left[rh - 1][0]) * 0.5,
    (bottom[0][1] + left[rh - 1][1]) * 0.5,
    (bottom[0][2] + left[rh - 1][2]) * 0.5,
  ];
  const cBR: RGB = [
    (bottom[rw - 1][0] + right[rh - 1][0]) * 0.5,
    (bottom[rw - 1][1] + right[rh - 1][1]) * 0.5,
    (bottom[rw - 1][2] + right[rh - 1][2]) * 0.5,
  ];

  // Subtle deterministic grain only if border actually has photo/paper texture
  const grainAmp = addGrain && noiseStd > 1.8 ? Math.min(noiseStd * 1.15, 11) : 0;
  let seed = (rw * 73856093) ^ (rh * 19349663) ^ 0x5bd1e995;

  for (let y = 0; y < rh; y++) {
    const v = rh > 1 ? y / (rh - 1) : 0.5;
    const invV = 1 - v;
    const lPx = left[y];
    const rPx = right[y];

    for (let x = 0; x < rw; x++) {
      const u = rw > 1 ? x / (rw - 1) : 0.5;
      const invU = 1 - u;
      const tPx = top[x];
      const bPx = bottom[x];

      let noise = 0;
      if (grainAmp > 0) {
        seed = (seed * 1664525 + 1013904223) & 0xffffffff;
        const n1 = ((seed >>> 24) / 255) - 0.5;
        seed = (seed * 1664525 + 1013904223) & 0xffffffff;
        const n2 = ((seed >>> 24) / 255) - 0.5;
        noise = (n1 + n2) * grainAmp;
      }

      const idx = (y * rw + x) * 4;
      for (let c = 0; c < 3; c++) {
        const horiz = invU * lPx[c] + u * rPx[c];
        const vert = invV * tPx[c] + v * bPx[c];
        const corner =
          invU * invV * cTL[c] +
          u * invV * cTR[c] +
          invU * v * cBL[c] +
          u * v * cBR[c];
        out[idx + c] = clamp(Math.round(horiz + vert - corner + noise), 0, 255);
      }
      out[idx + 3] = 255;
    }
  }
}

/**
 * Iterative Gauss-Seidel harmonic diffusion with inward initialization:
 * Better suited for uneven / curved / textured backgrounds without requiring an external API.
 */
function renderHarmonicDiffusion(
  out: Uint8ClampedArray,
  rw: number,
  rh: number,
  borders: BorderSamples,
) {
  // Start from Coons Patch as an already-optimal initial guess so relaxation converges rapidly
  renderCoonsPatch(out, rw, rh, borders, false);

  // Downsample working grid if very large so mobile stays < 30ms
  const maxDim = 180;
  const scale = Math.max(1, Math.max(rw, rh) / maxDim);
  const gw = Math.max(3, Math.round(rw / scale));
  const gh = Math.max(3, Math.round(rh / scale));

  const gridR = new Float32Array(gw * gh);
  const gridG = new Float32Array(gw * gh);
  const gridB = new Float32Array(gw * gh);

  for (let y = 0; y < gh; y++) {
    const sy = clamp(Math.round((y / Math.max(1, gh - 1)) * (rh - 1)), 0, rh - 1);
    for (let x = 0; x < gw; x++) {
      const sx = clamp(Math.round((x / Math.max(1, gw - 1)) * (rw - 1)), 0, rw - 1);
      const gi = y * gw + x;
      const si = (sy * rw + sx) * 4;
      gridR[gi] = out[si];
      gridG[gi] = out[si + 1];
      gridB[gi] = out[si + 2];
    }
  }

  // Pin boundary rows/cols strictly to exact sampled border pixels
  for (let x = 0; x < gw; x++) {
    const sx = clamp(Math.round((x / Math.max(1, gw - 1)) * (rw - 1)), 0, rw - 1);
    gridR[x] = borders.top[sx][0];
    gridG[x] = borders.top[sx][1];
    gridB[x] = borders.top[sx][2];

    const bi = (gh - 1) * gw + x;
    gridR[bi] = borders.bottom[sx][0];
    gridG[bi] = borders.bottom[sx][1];
    gridB[bi] = borders.bottom[sx][2];
  }
  for (let y = 0; y < gh; y++) {
    const sy = clamp(Math.round((y / Math.max(1, gh - 1)) * (rh - 1)), 0, rh - 1);
    const li = y * gw;
    gridR[li] = borders.left[sy][0];
    gridG[li] = borders.left[sy][1];
    gridB[li] = borders.left[sy][2];

    const ri = y * gw + (gw - 1);
    gridR[ri] = borders.right[sy][0];
    gridG[ri] = borders.right[sy][1];
    gridB[ri] = borders.right[sy][2];
  }

  // Successive over-relaxation (SOR) solving Laplace equation ∇²I = 0
  const omega = 1.65;
  const iterations = 26;
  for (let iter = 0; iter < iterations; iter++) {
    for (let y = 1; y < gh - 1; y++) {
      const row = y * gw;
      for (let x = 1; x < gw - 1; x++) {
        const i = row + x;
        const avgR = (gridR[i - 1] + gridR[i + 1] + gridR[i - gw] + gridR[i + gw]) * 0.25;
        const avgG = (gridG[i - 1] + gridG[i + 1] + gridG[i - gw] + gridG[i + gw]) * 0.25;
        const avgB = (gridB[i - 1] + gridB[i + 1] + gridB[i - gw] + gridB[i + gw]) * 0.25;
        gridR[i] = gridR[i] + omega * (avgR - gridR[i]);
        gridG[i] = gridG[i] + omega * (avgG - gridG[i]);
        gridB[i] = gridB[i] + omega * (avgB - gridB[i]);
      }
    }
  }

  // Bilinearly upsample diffused field back to full patch + match natural texture micro-grain
  const grainAmp = borders.noiseStd > 1.2 ? Math.min(borders.noiseStd * 1.35, 14) : 0;
  let seed = (rw * 2654435761) ^ (rh * 2246822519);

  for (let y = 0; y < rh; y++) {
    const gy = (y / Math.max(1, rh - 1)) * (gh - 1);
    const y0 = Math.floor(gy);
    const y1 = Math.min(gh - 1, y0 + 1);
    const ty = gy - y0;

    for (let x = 0; x < rw; x++) {
      const gx = (x / Math.max(1, rw - 1)) * (gw - 1);
      const x0 = Math.floor(gx);
      const x1 = Math.min(gw - 1, x0 + 1);
      const tx = gx - x0;

      const i00 = y0 * gw + x0;
      const i10 = y0 * gw + x1;
      const i01 = y1 * gw + x0;
      const i11 = y1 * gw + x1;

      const sample = (arr: Float32Array) =>
        (arr[i00] * (1 - tx) + arr[i10] * tx) * (1 - ty) +
        (arr[i01] * (1 - tx) + arr[i11] * tx) * ty;

      let noise = 0;
      if (grainAmp > 0) {
        seed = (seed * 1664525 + 1013904223) & 0xffffffff;
        const n1 = ((seed >>> 24) / 255) - 0.5;
        seed = (seed * 1664525 + 1013904223) & 0xffffffff;
        const n2 = ((seed >>> 24) / 255) - 0.5;
        noise = (n1 + n2) * grainAmp;
      }

      const idx = (y * rw + x) * 4;
      out[idx] = clamp(Math.round(sample(gridR) + noise), 0, 255);
      out[idx + 1] = clamp(Math.round(sample(gridG) + noise), 0, 255);
      out[idx + 2] = clamp(Math.round(sample(gridB) + noise), 0, 255);
      out[idx + 3] = 255;
    }
  }
}

/**
 * Apply soft 2px outer alpha feathering so the patch blends invisibly into original pixels.
 */
function applyOuterFeather(data: Uint8ClampedArray, rw: number, rh: number, featherPx = 2) {
  if (rw <= featherPx * 2 || rh <= featherPx * 2) return;
  for (let y = 0; y < rh; y++) {
    const dy = Math.min(y + 1, rh - y);
    for (let x = 0; x < rw; x++) {
      const dx = Math.min(x + 1, rw - x);
      const edgeDist = Math.min(dx, dy);
      if (edgeDist <= featherPx) {
        const alphaFactor = edgeDist / (featherPx + 0.5);
        data[(y * rw + x) * 4 + 3] = clamp(Math.round(alphaFactor * 255), 80, 255);
      }
    }
  }
}

export function runLocalInpaint(
  sourceCanvas: HTMLCanvasElement,
  bbox: BBox,
  padding: number,
  requestedMode: InpaintAlgorithm,
): InpaintPatch {
  const imgW = sourceCanvas.width;
  const imgH = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;

  const rx = clamp(Math.floor(bbox.x - padding), 0, imgW - 1);
  const ry = clamp(Math.floor(bbox.y - padding), 0, imgH - 1);
  const rx2 = clamp(Math.ceil(bbox.x + bbox.width + padding), rx + 2, imgW);
  const ry2 = clamp(Math.ceil(bbox.y + bbox.height + padding), ry + 2, imgH);
  const rw = Math.max(2, rx2 - rx);
  const rh = Math.max(2, ry2 - ry);

  const borders = sampleBorders(ctx, imgW, imgH, rx, ry, rw, rh);

  // Resolve effective local method
  let method: AppliedInpaintMethod;
  if (requestedMode === 'blur') {
    method = 'blur';
  } else if (requestedMode === 'diffusion') {
    method = 'diffusion';
  } else if (requestedMode === 'bilinear') {
    method = 'bilinear';
  } else {
    // 'auto' (or fallback from 'api'): choose diffusion for higher-variance textured borders
    method = borders.noiseStd >= 6.5 ? 'diffusion' : 'bilinear';
  }

  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = rw;
  patchCanvas.height = rh;
  const pCtx = patchCanvas.getContext('2d')!;
  const imgData = pCtx.createImageData(rw, rh);

  if (method === 'diffusion') {
    renderHarmonicDiffusion(imgData.data, rw, rh, borders);
    applyOuterFeather(imgData.data, rw, rh, 2);
    pCtx.putImageData(imgData, 0, 0);
  } else if (method === 'blur') {
    renderCoonsPatch(imgData.data, rw, rh, borders, false);
    pCtx.putImageData(imgData, 0, 0);

    // Soft Gaussian blur pass using offscreen filter
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = rw;
    blurCanvas.height = rh;
    const bCtx = blurCanvas.getContext('2d')!;
    const blurRadius = clamp(Math.round(Math.min(rw, rh) * 0.14), 2, 14);
    bCtx.filter = `blur(${blurRadius}px)`;
    bCtx.drawImage(patchCanvas, -blurRadius, -blurRadius, rw + blurRadius * 2, rh + blurRadius * 2);
    bCtx.filter = 'none';

    const blurred = bCtx.getImageData(0, 0, rw, rh);
    applyOuterFeather(blurred.data, rw, rh, 2);
    pCtx.clearRect(0, 0, rw, rh);
    pCtx.putImageData(blurred, 0, 0);
  } else {
    renderCoonsPatch(imgData.data, rw, rh, borders, true);
    applyOuterFeather(imgData.data, rw, rh, 2);
    pCtx.putImageData(imgData, 0, 0);
  }

  return {
    x: rx,
    y: ry,
    width: rw,
    height: rh,
    dataUrl: patchCanvas.toDataURL('image/png'),
    method,
    padding,
  };
}
