import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'assets');
const ANDROID_RES_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');

// CRC32 lookup table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Distance from point (px, py) to segment (ax, ay)-(bx, by)
function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : clamp01((wx * vx + wy * vy) / lenSq);
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.sqrt(dx * dx + dy * dy);
}

// Signed distance to rounded box centered at (0, 0) with half-extents (bx, by) and corner radius r
function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  const outX = Math.max(qx, 0);
  const outY = Math.max(qy, 0);
  return Math.sqrt(outX * outX + outY * outY) + Math.min(Math.max(qx, qy), 0) - r;
}

// Distance to circular arc centered at (0,0) with radius R from startDeg to endDeg (degrees)
function distArc(px, py, r, startDeg, endDeg) {
  let ang = (Math.atan2(py, px) * 180) / Math.PI;
  if (ang < 0) ang += 360;
  // Normalize relative to startDeg
  const span = (endDeg - startDeg + 360) % 360;
  const rel = (ang - startDeg + 360) % 360;
  if (rel <= span) {
    return Math.abs(Math.sqrt(px * px + py * py) - r);
  }
  const sRad = (startDeg * Math.PI) / 180;
  const eRad = (endDeg * Math.PI) / 180;
  const d1 = Math.hypot(px - r * Math.cos(sRad), py - r * Math.sin(sRad));
  const d2 = Math.hypot(px - r * Math.cos(eRad), py - r * Math.sin(eRad));
  return Math.min(d1, d2);
}

/**
 * Renders WorkTrack icon at `size x size`.
 * mode: 'square' | 'round' | 'foreground'
 */
// Sample cubic Bezier curve into polyline segments in WorkTrackLogo 64x64 viewBox space
function sampleCubicBezier(p0, p1, p2, p3, steps = 64) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0[0] +
      3 * mt * mt * t * p1[0] +
      3 * mt * t * t * p2[0] +
      t * t * t * p3[0];
    const y =
      mt * mt * mt * p0[1] +
      3 * mt * mt * t * p1[1] +
      3 * mt * t * t * p2[1] +
      t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
}

// Exact paths from src/components/WorkTrackLogo.tsx (viewBox="0 0 64 64")
const CLOCK_ARC_POINTS = [
  ...sampleCubicBezier([15, 21.5], [18.5, 14.8], [25.5, 11], [33, 11], 48),
  ...sampleCubicBezier([33, 11], [44.5, 11], [53, 19.5], [53, 31], 64).slice(1),
  ...sampleCubicBezier([53, 31], [53, 35.8], [51.4, 40.3], [48.5, 43.9], 36).slice(1),
];

const W_POINTS = [
  [14.5, 23],
  [19.2, 40.5],
  [24.5, 27.5],
  [29.8, 40.5],
  [34.5, 23],
];

const T_SEGMENTS = [
  [37.5, 23.5, 49.5, 23.5],
  [43.5, 23.5, 43.5, 40.5],
];

const CHECK_POINTS = [
  [27.5, 48.5],
  [32.2, 52.5],
  [41.5, 44],
];

function distPolyline(px, py, pts) {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < minD) minD = d;
  }
  return minD;
}

function compositeOver(dstR, dstG, dstB, dstA, srcR, srcG, srcB, srcA) {
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 1e-6) return [0, 0, 0, 0];
  const outR = (srcR * srcA + dstR * dstA * (1 - srcA)) / outA;
  const outG = (srcG * srcA + dstG * dstA * (1 - srcA)) / outA;
  const outB = (srcB * srcA + dstB * dstA * (1 - srcA)) / outA;
  return [outR, outG, outB, outA];
}

/**
 * Renders the exact in-app WorkTrackLogo SVG graphic at `size x size`.
 * mode: 'square' | 'round' | 'foreground'
 */
function renderIconRgba(size, mode) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = mode === 'foreground' ? 1.0 : 1.0;
  const aa = (64 / size) * 0.8;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Map pixel center to WorkTrackLogo viewBox (0..64, 0..64)
      const vx = (((x + 0.5) / size) - 0.5) * (64 / scale) + 32;
      const vy = (((y + 0.5) / size) - 0.5) * (64 / scale) + 32;

      let outR = 5;
      let outG = 8;
      let outB = 7;
      let outA = 1;

      if (mode === 'round') {
        const nx = ((x + 0.5) / size) * 2 - 1;
        const ny = ((y + 0.5) / size) * 2 - 1;
        const circSd = Math.hypot(nx, ny) - 0.99;
        outA = 1 - smoothstep(-1.6 / size, 1.6 / size, circSd);
      } else if (mode === 'foreground') {
        outR = 0;
        outG = 0;
        outB = 0;
        outA = 0;
      }

      // 1. Exact clock arc framing the WT monogram (stroke="#00ff88" strokeOpacity="0.45" strokeWidth="2.2")
      const arcDist = distPolyline(vx, vy, CLOCK_ARC_POINTS);
      const arcAlpha = (1 - smoothstep(1.1 - aa, 1.1 + aa, arcDist)) * 0.45;
      if (arcAlpha > 0.001) {
        [outR, outG, outB, outA] = compositeOver(outR, outG, outB, outA, 0, 255, 136, arcAlpha);
      }

      // 2. Soft neon emerald drop shadow matching filter="url(#wt-neon)" on W (stdDeviation="1.8")
      const wDist = distPolyline(vx, vy, W_POINTS);
      const wCenterDist = Math.max(0, wDist - 1.8);
      const wGlowAlpha = Math.exp(-(wCenterDist * wCenterDist) / (2 * 2.1 * 2.1)) * 0.34;
      if (wGlowAlpha > 0.002 && mode !== 'foreground') {
        [outR, outG, outB, outA] = compositeOver(outR, outG, outB, outA, 0, 255, 136, wGlowAlpha);
      }

      // 3. Exact stylized W monogram (stroke="#00ff88" strokeWidth="3.6")
      const wAlpha = 1 - smoothstep(1.8 - aa, 1.8 + aa, wDist);
      if (wAlpha > 0.001) {
        [outR, outG, outB, outA] = compositeOver(outR, outG, outB, outA, 0, 255, 136, wAlpha);
      }

      // 4. Exact stylized T monogram (stroke="#ffffff" strokeWidth="3.6")
      const tDist = Math.min(
        distSegment(vx, vy, T_SEGMENTS[0][0], T_SEGMENTS[0][1], T_SEGMENTS[0][2], T_SEGMENTS[0][3]),
        distSegment(vx, vy, T_SEGMENTS[1][0], T_SEGMENTS[1][1], T_SEGMENTS[1][2], T_SEGMENTS[1][3])
      );
      const tAlpha = 1 - smoothstep(1.8 - aa, 1.8 + aa, tDist);
      if (tAlpha > 0.001) {
        [outR, outG, outB, outA] = compositeOver(outR, outG, outB, outA, 255, 255, 255, tAlpha);
      }

      // 5. Exact clock-checkmark tick (stroke="#00ff88" strokeWidth="3.0")
      const cDist = distPolyline(vx, vy, CHECK_POINTS);
      const cAlpha = 1 - smoothstep(1.5 - aa, 1.5 + aa, cDist);
      if (cAlpha > 0.001) {
        [outR, outG, outB, outA] = compositeOver(outR, outG, outB, outA, 0, 255, 136, cAlpha);
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(clamp01(outR / 255) * 255);
      rgba[idx + 1] = Math.round(clamp01(outG / 255) * 255);
      rgba[idx + 2] = Math.round(clamp01(outB / 255) * 255);
      rgba[idx + 3] = Math.round(clamp01(outA) * 255);
    }
  }

  return encodePngRgba(size, size, rgba);
}

function writePng(filePath, size, mode) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const pngBuffer = renderIconRgba(size, mode);
  fs.writeFileSync(filePath, pngBuffer);
}

function main() {
  console.log('Generating WorkTrack Neon Green icons from exact WorkTrackLogo SVG...');

  // 1. High-resolution 512x512 master assets
  const publicDir = path.join(ROOT, 'public');
  writePng(path.join(ASSETS_DIR, 'icon.png'), 512, 'square');
  writePng(path.join(ASSETS_DIR, 'icon-foreground.png'), 512, 'foreground');
  writePng(path.join(publicDir, 'icon-512.png'), 512, 'square');
  writePng(path.join(publicDir, 'icon-foreground-512.png'), 512, 'foreground');
  console.log('Generated assets/icon.png, assets/icon-foreground.png, public/icon-512.png, and public/icon-foreground-512.png (512x512)');

  // 2. Android mipmaps (if android directory exists)
  if (!fs.existsSync(ANDROID_RES_DIR)) {
    console.log('android/app/src/main/res not found yet; skipping mipmap copy.');
    return;
  }

  const densities = [
    { dir: 'mipmap-mdpi', launcher: 48, foreground: 108 },
    { dir: 'mipmap-hdpi', launcher: 72, foreground: 162 },
    { dir: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
    { dir: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
    { dir: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
  ];

  for (const d of densities) {
    const mipDir = path.join(ANDROID_RES_DIR, d.dir);
    writePng(path.join(mipDir, 'ic_launcher.png'), d.launcher, 'square');
    writePng(path.join(mipDir, 'ic_launcher_round.png'), d.launcher, 'round');
    writePng(path.join(mipDir, 'ic_launcher_foreground.png'), d.foreground, 'foreground');
  }

  // 3. Adaptive icon XML & #050807 background color
  const valuesDir = path.join(ANDROID_RES_DIR, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#050807</color>\n</resources>\n`
  );

  const anydpiDir = path.join(ANDROID_RES_DIR, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpiDir, { recursive: true });
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml);
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml);

  console.log('Updated all Android mipmap icons and adaptive icon background (#050807).');
}

main();
