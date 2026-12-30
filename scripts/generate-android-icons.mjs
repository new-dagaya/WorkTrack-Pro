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
function renderIconRgba(size, mode) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.6 / size; // normalized anti-aliasing width in [-1, 1] space
  const emblemScale = mode === 'foreground' ? 0.60 : 0.88;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Normalized coordinate in [-1, 1]
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;

      let bgAlpha = 0;
      let r = 5;
      let g = 8;
      let b = 7;

      if (mode === 'square') {
        const boxSd = sdRoundedBox(nx, ny, 0.94, 0.94, 0.36);
        bgAlpha = 1 - smoothstep(-aa, aa, boxSd);

        // Subtle emerald radial glow inside background
        const rad = Math.hypot(nx, ny + 0.08);
        const glow = Math.max(0, 1 - rad / 1.1) * 0.14;
        r = 5;
        g = 8 + glow * 210;
        b = 7 + glow * 115;

        // Glowing #00ff88 border ring
        const borderDist = Math.abs(boxSd + 0.025);
        const borderAlpha = 1 - smoothstep(0.014 - aa, 0.014 + aa, borderDist);
        const borderGlow = Math.exp(-borderDist * 28) * 0.35;
        const mixB = Math.min(1, borderAlpha + borderGlow);
        r = r * (1 - mixB) + 0 * mixB;
        g = g * (1 - mixB) + 255 * mixB;
        b = b * (1 - mixB) + 136 * mixB;
      } else if (mode === 'round') {
        const circSd = Math.hypot(nx, ny) - 0.95;
        bgAlpha = 1 - smoothstep(-aa, aa, circSd);

        const rad = Math.hypot(nx, ny + 0.08);
        const glow = Math.max(0, 1 - rad / 1.1) * 0.14;
        r = 5;
        g = 8 + glow * 210;
        b = 7 + glow * 115;

        const borderDist = Math.abs(circSd + 0.025);
        const borderAlpha = 1 - smoothstep(0.014 - aa, 0.014 + aa, borderDist);
        const borderGlow = Math.exp(-borderDist * 28) * 0.35;
        const mixB = Math.min(1, borderAlpha + borderGlow);
        r = r * (1 - mixB) + 0 * mixB;
        g = g * (1 - mixB) + 255 * mixB;
        b = b * (1 - mixB) + 136 * mixB;
      }

      // Emblem coordinates scaled to [-1, 1]
      const ex = nx / emblemScale;
      const ey = ny / emblemScale;
      const eaa = aa / emblemScale;

      // Clock arc framing the WT monogram (from 208 deg to 35 deg clockwise)
      const arcDist = distArc(ex, ey, 0.68, 205, 38);
      const arcAlpha = (1 - smoothstep(0.032 - eaa, 0.032 + eaa, arcDist)) * 0.45;

      // Bold "W" monogram in Neon Green #00ff88
      const dW1 = distSegment(ex, ey, -0.58, -0.26, -0.42, 0.28);
      const dW2 = distSegment(ex, ey, -0.42, 0.28, -0.24, -0.11);
      const dW3 = distSegment(ex, ey, -0.24, -0.11, -0.06, 0.28);
      const dW4 = distSegment(ex, ey, -0.06, 0.28, 0.10, -0.26);
      const wDist = Math.min(dW1, dW2, dW3, dW4);
      const wAlpha = 1 - smoothstep(0.062 - eaa, 0.062 + eaa, wDist);
      const wGlow = Math.exp(-wDist * 16) * 0.22;

      // Bold "T" monogram in crisp White #ffffff
      const dT1 = distSegment(ex, ey, 0.20, -0.26, 0.60, -0.26);
      const dT2 = distSegment(ex, ey, 0.40, -0.26, 0.40, 0.28);
      const tDist = Math.min(dT1, dT2);
      const tAlpha = 1 - smoothstep(0.062 - eaa, 0.062 + eaa, tDist);

      // Clock-checkmark pulse tick below WT in #00ff88
      const dC1 = distSegment(ex, ey, -0.15, 0.52, -0.01, 0.65);
      const dC2 = distSegment(ex, ey, -0.01, 0.65, 0.28, 0.38);
      const cDist = Math.min(dC1, dC2);
      const cAlpha = 1 - smoothstep(0.048 - eaa, 0.048 + eaa, cDist);

      const greenStroke = Math.max(wAlpha, cAlpha, arcAlpha);

      let outR = r;
      let outG = g;
      let outB = b;
      let outA = bgAlpha;

      if (mode === 'foreground') {
        // Transparent background, crisp emblem layers
        const fgGreen = Math.max(wAlpha, cAlpha, arcAlpha);
        const fgAlpha = Math.max(fgGreen, tAlpha);
        if (fgAlpha > 0) {
          const tRatio = tAlpha / Math.max(fgAlpha, 1e-5);
          outR = 255 * tRatio;
          outG = 255;
          outB = 136 * (1 - tRatio) + 255 * tRatio;
          outA = fgAlpha;
        }
      } else {
        // Composite soft neon green bloom over dark background
        outG = Math.min(255, outG + wGlow * 255);
        outB = Math.min(255, outB + wGlow * 136);

        // Composite green emblem strokes
        if (greenStroke > 0) {
          outR = outR * (1 - greenStroke) + 0 * greenStroke;
          outG = outG * (1 - greenStroke) + 255 * greenStroke;
          outB = outB * (1 - greenStroke) + 136 * greenStroke;
        }
        // Composite white "T" stroke
        if (tAlpha > 0) {
          outR = outR * (1 - tAlpha) + 255 * tAlpha;
          outG = outG * (1 - tAlpha) + 255 * tAlpha;
          outB = outB * (1 - tAlpha) + 255 * tAlpha;
        }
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
  console.log('Generating WorkTrack Neon Green icons...');

  // 1. High-resolution 512x512 master assets
  const publicDir = path.join(ROOT, 'public');
  writePng(path.join(ASSETS_DIR, 'icon.png'), 512, 'square');
  writePng(path.join(ASSETS_DIR, 'icon-foreground.png'), 512, 'foreground');
  writePng(path.join(publicDir, 'icon-512.png'), 512, 'square');
  console.log('Generated assets/icon.png, assets/icon-foreground.png, and public/icon-512.png (512x512)');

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
