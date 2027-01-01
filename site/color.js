// Fast offscreen-canvas dominant/vibrant accent extractor for both images & video frames

export function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16)
    ];
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(n)) return [217, 45, 56];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

export function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}

function srgbToLinear(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function wcagLuminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function wcagContrast(l1, l2) {
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function getContrastingInk(hex) {
  const bg = wcagLuminance(hex);
  const darkInk = '#0e0c0a';
  const lightInk = '#fffaf5';
  const cDark = wcagContrast(bg, wcagLuminance(darkInk));
  const cLight = wcagContrast(bg, wcagLuminance(lightInk));
  return cDark >= cLight ? darkInk : lightInk;
}

// Deep cinematic dark glass surface tinted subtly toward the wallpaper accent
export function computeGlassTintRgb(hex) {
  const [r, g, b] = hexToRgb(hex);
  const mix = (c, base, t) => Math.round(c * t + base * (1 - t));
  return [mix(r, 12, 0.14), mix(g, 11, 0.14), mix(b, 13, 0.14)];
}

// Warm frosted ivory glass surface tinted subtly toward light/parchment wallpapers
export function computeLightGlassTintRgb(hex) {
  const [r, g, b] = hexToRgb(hex);
  const mix = (c, base, t) => Math.round(c * t + base * (1 - t));
  return [mix(r, 250, 0.08), mix(g, 246, 0.08), mix(b, 239, 0.08)];
}

function relativeLuminance(r, g, b) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function analyzeCanvasPalette(drawable, fallbackHex) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(drawable, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const buckets = Array.from({ length: 24 }, () => ({
    score: 0,
    r: 0,
    g: 0,
    b: 0,
    w: 0
  }));

  let edgeLumSum = 0;
  let edgeSatSum = 0;
  let edgeR = 0;
  let edgeG = 0;
  let edgeB = 0;
  let edgeCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    const px = (i / 4) % size;
    const py = Math.floor(i / 4 / size);

    // Measure luminance & saturation specifically where tabs + left/right cards sit
    const inTopZone = py < size * 0.16;
    const inSideZone = px < size * 0.24 || px > size * 0.76;
    if (inTopZone || inSideZone) {
      edgeLumSum += relativeLuminance(r, g, b);
      edgeSatSum += s;
      edgeR += r;
      edgeG += g;
      edgeB += b;
      edgeCount += 1;
    }

    if (l < 0.10 || l > 0.88 || s < 0.18) continue;

    const dx = (px - size / 2) / (size / 2);
    const dy = (py - size / 2) / (size / 2);
    const centerWeight = 1.25 - Math.min(0.6, dx * dx + dy * dy);
    const lumScore = 1 - Math.abs(l - 0.5) * 1.45;
    const weight = (s * s * 1.8 + 0.2) * Math.max(0.15, lumScore) * centerWeight;

    const idx = Math.floor(h * 24) % 24;
    const bucket = buckets[idx];
    bucket.score += weight;
    bucket.r += r * weight;
    bucket.g += g * weight;
    bucket.b += b * weight;
    bucket.w += weight;
  }

  const edgeLum = edgeCount ? edgeLumSum / edgeCount : 0.2;
  const edgeSat = edgeCount ? edgeSatSum / edgeCount : 0.2;
  const tone = edgeLum > 0.56 ? 'light' : 'dark';
  const highSatBg = edgeSat > 0.48 && edgeLum > 0.18;

  let accent = fallbackHex;
  let best = null;
  for (const bucket of buckets) {
    if (bucket.w > 0 && (!best || bucket.score > best.score)) best = bucket;
  }
  if (best) {
    const [h, s, l] = rgbToHsl(best.r / best.w, best.g / best.w, best.b / best.w);
    const tunedS = Math.min(0.76, Math.max(0.46, s * 0.96));
    const tunedL = tone === 'light'
      ? Math.min(0.46, Math.max(0.32, l * 0.86))
      : Math.min(0.56, Math.max(0.44, l * 0.96));
    const [outR, outG, outB] = hslToRgb(h, tunedS, tunedL);
    accent = rgbToHex(outR, outG, outB);
  }

  // On intense solid-color backgrounds (e.g. vivid red F1 / Porsche), check hue clash
  let activePill = accent;
  if (highSatBg && edgeCount) {
    const [eh] = rgbToHsl(edgeR / edgeCount, edgeG / edgeCount, edgeB / edgeCount);
    const [ah] = rgbToHsl(...hexToRgb(accent));
    const hueDiff = Math.min(Math.abs(eh - ah), 1 - Math.abs(eh - ah));
    if (hueDiff < 0.12) {
      activePill = '#151518'; // crisp high-contrast obsidian pill on vivid red/colored backdrop
    }
  }

  return { accent, activePill, tone, edgeLum: Number(edgeLum.toFixed(3)), highSatBg };
}

function scoreCanvasAccent(drawable, fallbackHex) {
  return analyzeCanvasPalette(drawable, fallbackHex).accent;
}

export function extractPaletteFromUrl(src, fallbackHex = '#b83227') {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        resolve(analyzeCanvasPalette(img, fallbackHex));
      } catch {
        resolve({ accent: fallbackHex, activePill: fallbackHex, tone: 'dark', edgeLum: 0.2, highSatBg: false });
      }
    };
    img.onerror = () =>
      resolve({ accent: fallbackHex, activePill: fallbackHex, tone: 'dark', edgeLum: 0.2, highSatBg: false });
    img.src = src;
  });
}

export function extractAccentFromUrl(src, fallbackHex = '#d92d38') {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        resolve(scoreCanvasAccent(img, fallbackHex));
      } catch {
        resolve(fallbackHex);
      }
    };
    img.onerror = () => resolve(fallbackHex);
    img.src = src;
  });
}

// Captures a lightweight poster frame + accent color from a local/CORS video file
export function extractPosterAndAccentFromVideo(src, fallbackHex = '#d92d38') {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    const timer = setTimeout(() => finish({ accent: fallbackHex, posterDataUrl: null }), 4500);

    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.8, Math.max(0, (video.duration || 0) * 0.15));
    };

    video.onseeked = () => {
      clearTimeout(timer);
      try {
        const palette = analyzeCanvasPalette(video, fallbackHex);
        const w = 320;
        const h = Math.max(1, Math.round((video.videoHeight / (video.videoWidth || 1)) * w)) || 180;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(video, 0, 0, w, h);
        const posterDataUrl = canvas.toDataURL('image/jpeg', 0.72);
        finish({ ...palette, posterDataUrl });
      } catch {
        finish({ accent: fallbackHex, activePill: fallbackHex, tone: 'dark', edgeLum: 0.2, highSatBg: false, posterDataUrl: null });
      }
    };

    video.onerror = () => {
      clearTimeout(timer);
      finish({ accent: fallbackHex, posterDataUrl: null });
    };

    video.src = src;
  });
}

export function monogramColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  const [r, g, b] = hslToRgb(hue / 360, 0.56, 0.44);
  return rgbToHex(r, g, b);
}
