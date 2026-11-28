import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const BUILD_DIR = path.join(ROOT_DIR, 'build');
fs.mkdirSync(BUILD_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Pure-Node PNG & Multi-Size Windows ICO Binary Encoder
// ---------------------------------------------------------------------------
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaToPng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = width * 4;
  const raw = Buffer.alloc((rowStride + 1) * height);
  for (let y = 0; y < height; y++) {
    const outOffset = y * (rowStride + 1);
    raw[outOffset] = 0; // Filter None
    rgba.copy(raw, outOffset + 1, y * rowStride, (y + 1) * rowStride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodePngsToIco(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // 32-bit RGBA
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

// ---------------------------------------------------------------------------
// SDF Vector Helpers (normalized 0..64 design coordinate space)
// ---------------------------------------------------------------------------
function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(a, b, t) {
  const cl = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * cl,
    a[1] + (b[1] - a[1]) * cl,
    a[2] + (b[2] - a[2]) * cl,
  ];
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inn = Math.min(Math.max(dx, dy), 0);
  return out + inn - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay || 1e-6;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sdTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const cross = (x1, y1, x2, y2) => x1 * y2 - y1 * x2;
  const d1 = cross(px - bx, py - by, ax - bx, ay - by);
  const d2 = cross(px - cx, py - cy, bx - cx, by - cy);
  const d3 = cross(px - ax, py - ay, cx - ax, cy - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  const inside = !(hasNeg && hasPos);
  const dist = Math.min(
    sdSegment(px, py, ax, ay, bx, by),
    sdSegment(px, py, bx, by, cx, cy),
    sdSegment(px, py, cx, cy, ax, ay)
  );
  return inside ? -dist : dist;
}

function sdArcP(px, py, cx, cy, r, thickness) {
  // Right-facing semicircle of the "P" bowl
  if (px >= cx) {
    return Math.abs(Math.hypot(px - cx, py - cy) - r) - thickness * 0.5;
  }
  const topD = Math.hypot(px - cx, py - (cy - r));
  const botD = Math.hypot(px - cx, py - (cy + r));
  return Math.min(topD, botD) - thickness * 0.5;
}

function blendOver(dstR, dstG, dstB, dstA, srcR, srcG, srcB, srcA) {
  const a = Math.max(0, Math.min(1, srcA));
  if (a <= 0) return [dstR, dstG, dstB, dstA];
  const outA = a + dstA * (1 - a);
  if (outA <= 1e-6) return [0, 0, 0, 0];
  const outR = (srcR * a + dstR * dstA * (1 - a)) / outA;
  const outG = (srcG * a + dstG * dstA * (1 - a)) / outA;
  const outB = (srcB * a + dstB * dstA * (1 - a)) / outA;
  return [outR, outG, outB, outA];
}

// Mini 3x5 bitmap font for crisp document extension labels inside .ico badges
const MINI_FONT = {
  P: ['111', '101', '111', '100', '100'],
  O: ['111', '101', '101', '101', '111'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  H: ['101', '101', '111', '101', '101'],
  E: ['111', '100', '110', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  U: ['101', '101', '101', '101', '111'],
  G: ['111', '100', '101', '101', '111'],
  I: ['111', '010', '010', '010', '111'],
  N: ['111', '101', '101', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['111', '100', '100', '100', '111'],
  D: ['110', '101', '101', '101', '110'],
  '.': ['000', '000', '000', '000', '010'],
};

function sampleBitmapText(x, y, text, boxLeft, boxTop, boxW, boxH) {
  const chars = text.split('');
  const colsPerChar = 3;
  const gapCols = 1;
  const totalCols = chars.length * colsPerChar + (chars.length - 1) * gapCols;
  const cellW = (boxW * 0.84) / totalCols;
  const cellH = (boxH * 0.62) / 5;
  const cell = Math.min(cellW, cellH);
  const startX = boxLeft + (boxW - totalCols * cell) * 0.5;
  const startY = boxTop + (boxH - 5 * cell) * 0.5;

  const relX = x - startX;
  const relY = y - startY;
  if (relX < 0 || relY < 0 || relY >= 5 * cell) return false;
  const colGlobal = Math.floor(relX / cell);
  const row = Math.floor(relY / cell);
  const charIdx = Math.floor(colGlobal / (colsPerChar + gapCols));
  const localCol = colGlobal % (colsPerChar + gapCols);
  if (charIdx < 0 || charIdx >= chars.length || localCol >= colsPerChar) return false;
  const glyph = MINI_FONT[chars[charIdx]];
  if (!glyph) return false;
  return glyph[row]?.[localCol] === '1';
}

const DEFAULT_PALETTE = {
  bgElevated: hexToRgb('#182030'),
  bgCanvas: hexToRgb('#07090d'),
  bgPanel: hexToRgb('#111622'),
  cyan: hexToRgb('#00f0ff'),
  purple: hexToRgb('#9d4edd'),
  magenta: hexToRgb('#ff0055'),
  green: hexToRgb('#00ff9d'),
  text: hexToRgb('#f8fafc'),
};

function sampleLogoGlyph(x, y, palette, aa) {
  let r = 0, g = 0, b = 0, a = 0;
  const tGrad = Math.max(0, Math.min(1, ((x - 6) + (y - 6)) / 104));
  const strokeCol = tGrad < 0.52
    ? lerpColor(palette.cyan, palette.purple, tGrad / 0.52)
    : lerpColor(palette.purple, palette.magenta, (tGrad - 0.52) / 0.48);

  // Squircle base
  const dSquircle = sdRoundedBox(x, y, 32, 32, 29, 29, 14);
  const covBase = Math.max(0, Math.min(1, 0.5 - dSquircle / aa));
  if (covBase > 0) {
    const fillT = Math.max(0, Math.min(1, ((x - 8) + (y - 6)) / 100));
    const fillCol = lerpColor(palette.bgElevated, palette.bgCanvas, fillT);
    [r, g, b, a] = blendOver(r, g, b, a, fillCol[0], fillCol[1], fillCol[2], covBase);
  }

  // Squircle border
  const dBorder = Math.abs(sdRoundedBox(x, y, 32, 32, 28.25, 28.25, 13.25)) - 1.1;
  const covBorder = Math.max(0, Math.min(1, 0.5 - dBorder / aa));
  if (covBorder > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, strokeCol[0], strokeCol[1], strokeCol[2], covBorder);
  }

  // Left bracket [
  const dLeftBracket = Math.min(
    sdSegment(x, y, 19, 14, 13.5, 14),
    sdSegment(x, y, 13.5, 14, 13.5, 50),
    sdSegment(x, y, 13.5, 50, 19, 50)
  ) - 1.4;
  const covLB = Math.max(0, Math.min(1, 0.5 - dLeftBracket / aa));
  if (covLB > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, palette.cyan[0], palette.cyan[1], palette.cyan[2], covLB);
  }

  // "P" stem + top bar + bottom bar + right bowl arc
  const dP = Math.min(
    sdSegment(x, y, 22, 48, 22, 16),
    sdSegment(x, y, 22, 16, 36.5, 16),
    sdSegment(x, y, 27.5, 37.6, 36.5, 37.6),
    sdArcP(x, y, 36.5, 26.8, 10.8, 4.2)
  ) - 2.1;
  const covP = Math.max(0, Math.min(1, 0.5 - dP / aa));
  if (covP > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, palette.text[0], palette.text[1], palette.text[2], covP);
  }

  // Prism Play triangle inside bowl
  const dTri = sdTriangle(x, y, 31, 22.2, 40.4, 26.8, 31, 31.4);
  const covTri = Math.max(0, Math.min(1, 0.5 - dTri / aa));
  if (covTri > 0) {
    const prismT = Math.max(0, Math.min(1, (x - 31) / 9.4));
    const prismCol = lerpColor(palette.cyan, palette.green, prismT);
    [r, g, b, a] = blendOver(r, g, b, a, prismCol[0], prismCol[1], prismCol[2], covTri);
  }

  // Right closing bracket ]
  const dRightBracket = Math.min(
    sdSegment(x, y, 46, 42, 50.8, 42),
    sdSegment(x, y, 50.8, 42, 50.8, 50),
    sdSegment(x, y, 50.8, 50, 46, 50)
  ) - 1.3;
  const covRB = Math.max(0, Math.min(1, 0.5 - dRightBracket / aa));
  if (covRB > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, palette.magenta[0], palette.magenta[1], palette.magenta[2], covRB);
  }

  // Bottom baseline bar
  const dBase = sdSegment(x, y, 28.5, 46.5, 41.5, 46.5) - 1.5;
  const covLine = Math.max(0, Math.min(1, 0.5 - dBase / aa));
  if (covLine > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, palette.magenta[0], palette.magenta[1], palette.magenta[2], covLine);
  }

  return [r, g, b, a];
}

function samplePixel(x, y, variant, palette, aa) {
  if (variant === 'app') {
    return sampleLogoGlyph(x, y, palette, aa);
  }

  if (variant === 'installer' || variant === 'uninstaller') {
    // App logo slightly scaled/lifted + crisp bottom-right setup/uninstall badge
    const lx = (x - 29) / 0.82 + 32;
    const ly = (y - 28) / 0.82 + 32;
    let [r, g, b, a] = [0, 0, 0, 0];
    if (lx >= 0 && lx <= 64 && ly >= 0 && ly <= 64) {
      [r, g, b, a] = sampleLogoGlyph(lx, ly, palette, aa / 0.82);
    }

    const badgeCx = 47;
    const badgeCy = 47;
    const badgeCol = variant === 'installer' ? palette.green : palette.magenta;
    const dBadge = sdRoundedBox(x, y, badgeCx, badgeCy, 13.5, 13.5, 7);
    const covBadgeBg = Math.max(0, Math.min(1, 0.5 - dBadge / aa));
    if (covBadgeBg > 0) {
      [r, g, b, a] = blendOver(r, g, b, a, palette.bgCanvas[0], palette.bgCanvas[1], palette.bgCanvas[2], covBadgeBg);
    }
    const dBadgeRing = Math.abs(dBadge + 0.8) - 1.0;
    const covRing = Math.max(0, Math.min(1, 0.5 - dBadgeRing / aa));
    if (covRing > 0) {
      [r, g, b, a] = blendOver(r, g, b, a, badgeCol[0], badgeCol[1], badgeCol[2], covRing);
    }

    if (variant === 'installer') {
      // Crisp downward setup arrow
      const dArrow = Math.min(
        sdSegment(x, y, badgeCx, badgeCy - 6, badgeCx, badgeCy + 4.5) - 1.5,
        sdSegment(x, y, badgeCx - 5, badgeCy + 0.5, badgeCx, badgeCy + 5.5) - 1.5,
        sdSegment(x, y, badgeCx + 5, badgeCy + 0.5, badgeCx, badgeCy + 5.5) - 1.5,
        sdSegment(x, y, badgeCx - 6, badgeCy + 8, badgeCx + 6, badgeCy + 8) - 1.2
      );
      const covArrow = Math.max(0, Math.min(1, 0.5 - dArrow / aa));
      if (covArrow > 0) {
        [r, g, b, a] = blendOver(r, g, b, a, badgeCol[0], badgeCol[1], badgeCol[2], covArrow);
      }
    } else {
      // Crisp X uninstall glyph
      const dCross = Math.min(
        sdSegment(x, y, badgeCx - 5.5, badgeCy - 5.5, badgeCx + 5.5, badgeCy + 5.5) - 1.7,
        sdSegment(x, y, badgeCx + 5.5, badgeCy - 5.5, badgeCx - 5.5, badgeCy + 5.5) - 1.7
      );
      const covCross = Math.max(0, Math.min(1, 0.5 - dCross / aa));
      if (covCross > 0) {
        [r, g, b, a] = blendOver(r, g, b, a, badgeCol[0], badgeCol[1], badgeCol[2], covCross);
      }
    }
    return [r, g, b, a];
  }

  // Document icon for .Post / .Themes / .psplugin / .bbcode
  const docMeta = {
    'file-post': { label: '.POST', accent: palette.cyan },
    'file-themes': { label: '.THEMES', accent: palette.magenta },
    'file-psplugin': { label: '.PLUGIN', accent: palette.green },
    'file-bbcode': { label: '.BBCODE', accent: palette.purple },
  }[variant];

  let [r, g, b, a] = [0, 0, 0, 0];

  // Document page body (chamfered top-right fold)
  const inPageRect = sdRoundedBox(x, y, 32, 32, 23, 28, 5);
  const cutCorner = (x - 41) + (20 - y); // > 0 means in cut triangle
  const dPage = Math.max(inPageRect, cutCorner * 0.707);
  const covPage = Math.max(0, Math.min(1, 0.5 - dPage / aa));
  if (covPage > 0) {
    const pageT = Math.max(0, Math.min(1, y / 64));
    const pageFill = lerpColor(palette.bgElevated, palette.bgCanvas, pageT);
    [r, g, b, a] = blendOver(r, g, b, a, pageFill[0], pageFill[1], pageFill[2], covPage);
  }

  // Border around page
  const dPageBorder = Math.abs(dPage + 0.6) - 0.9;
  const covBorder = Math.max(0, Math.min(1, 0.5 - dPageBorder / aa));
  if (covBorder > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, docMeta.accent[0], docMeta.accent[1], docMeta.accent[2], covBorder);
  }

  // Folded dog-ear corner
  const dFold = sdTriangle(x, y, 41, 4, 41, 18, 55, 18);
  const covFold = Math.max(0, Math.min(1, 0.5 - dFold / aa));
  if (covFold > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, docMeta.accent[0], docMeta.accent[1], docMeta.accent[2], covFold * 0.38);
  }

  // Mini App Logo centered inside upper document area
  const lx = (x - 32) / 0.48 + 32;
  const ly = (y - 25.5) / 0.48 + 32;
  if (lx >= 0 && lx <= 64 && ly >= 0 && ly <= 64) {
    const [lr, lg, lb, la] = sampleLogoGlyph(lx, ly, palette, aa / 0.48);
    if (la > 0) {
      [r, g, b, a] = blendOver(r, g, b, a, lr, lg, lb, la);
    }
  }

  // Bottom extension pill ribbon
  const pillX = 32;
  const pillY = 50.5;
  const pillHW = 24;
  const pillHH = 7.5;
  const dPill = sdRoundedBox(x, y, pillX, pillY, pillHW, pillHH, 4);
  const covPill = Math.max(0, Math.min(1, 0.5 - dPill / aa));
  if (covPill > 0) {
    [r, g, b, a] = blendOver(r, g, b, a, docMeta.accent[0], docMeta.accent[1], docMeta.accent[2], covPill);
  }

  if (sampleBitmapText(x, y, docMeta.label, pillX - pillHW, pillY - pillHH, pillHW * 2, pillHH * 2)) {
    [r, g, b, a] = blendOver(r, g, b, a, palette.bgCanvas[0], palette.bgCanvas[1], palette.bgCanvas[2], 1);
  }

  return [r, g, b, a];
}

function renderIconRgba(size, variant, palette = DEFAULT_PALETTE) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 32 ? 4 : size <= 64 ? 3 : 2; // Supersampling
  const aa = (64 / size) * 0.75;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let accR = 0, accG = 0, accB = 0, accA = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((px + (sx + 0.5) / ss) / size) * 64;
          const v = ((py + (sy + 0.5) / ss) / size) * 64;
          const [r, g, b, a] = samplePixel(u, v, variant, palette, aa);
          accR += r * a;
          accG += g * a;
          accB += b * a;
          accA += a;
        }
      }
      const samples = ss * ss;
      const outA = accA / samples;
      const idx = (py * size + px) * 4;
      if (outA > 1e-4) {
        rgba[idx] = Math.round(Math.max(0, Math.min(255, accR / accA)));
        rgba[idx + 1] = Math.round(Math.max(0, Math.min(255, accG / accA)));
        rgba[idx + 2] = Math.round(Math.max(0, Math.min(255, accB / accA)));
        rgba[idx + 3] = Math.round(Math.max(0, Math.min(255, outA * 255)));
      }
    }
  }
  return rgba;
}

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

function buildVariantIco(variant) {
  const entries = [];
  let png256 = null;
  for (const size of ICO_SIZES) {
    const rgba = renderIconRgba(size, variant, DEFAULT_PALETTE);
    const png = encodeRgbaToPng(size, size, rgba);
    entries.push({ size, png });
    if (size === 256) png256 = png;
  }
  return { ico: encodePngsToIco(entries), png256 };
}

const VARIANTS = [
  { variant: 'app', icoName: 'icon.ico', extraPng: 'icon.png' },
  { variant: 'installer', icoName: 'installerIcon.ico' },
  { variant: 'uninstaller', icoName: 'uninstallerIcon.ico' },
  { variant: 'file-post', icoName: 'file-post.ico' },
  { variant: 'file-themes', icoName: 'file-themes.ico' },
  { variant: 'file-psplugin', icoName: 'file-psplugin.ico' },
  { variant: 'file-bbcode', icoName: 'file-bbcode.ico' },
];

for (const item of VARIANTS) {
  const { ico, png256 } = buildVariantIco(item.variant);
  fs.writeFileSync(path.join(BUILD_DIR, item.icoName), ico);
  if (item.extraPng && png256) {
    fs.writeFileSync(path.join(BUILD_DIR, item.extraPng), png256);
  }
  console.log(`[win-icons] Generated build/${item.icoName} (${ico.length} bytes)`);
}

// NSIS custom script for file associations & Windows icon cache refresh
const nsisScript = `; PostPro Studio - NSIS Windows File Associations & Theme Icon Refresh
!macro customInstall
  ; Registrar asociaciones de extensiones unicas con su icono personalizado
  WriteRegStr HKCU "Software\\Classes\\.Post" "" "PostProStudio.PostTemplate"
  WriteRegStr HKCU "Software\\Classes\\.Post" "Content Type" "application/x-postpro-template"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.PostTemplate" "" "Plantilla BBCode PostPro Studio (.Post)"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.PostTemplate\\DefaultIcon" "" "$INSTDIR\\resources\\icons\\file-post.ico,0"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.PostTemplate\\shell\\open\\command" "" '"$INSTDIR\\\${APP_EXECUTABLE_FILENAME}" "%1"'

  WriteRegStr HKCU "Software\\Classes\\.Themes" "" "PostProStudio.ThemePackage"
  WriteRegStr HKCU "Software\\Classes\\.Themes" "Content Type" "application/x-postpro-theme"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.ThemePackage" "" "Paquete Visual de Tema PostPro (.Themes)"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.ThemePackage\\DefaultIcon" "" "$INSTDIR\\resources\\icons\\file-themes.ico,0"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.ThemePackage\\shell\\open\\command" "" '"$INSTDIR\\\${APP_EXECUTABLE_FILENAME}" "%1"'

  WriteRegStr HKCU "Software\\Classes\\.psplugin" "" "PostProStudio.PluginPackage"
  WriteRegStr HKCU "Software\\Classes\\.psplugin" "Content Type" "application/x-postpro-plugin"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.PluginPackage" "" "Extensión PostPro Studio (.psplugin)"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.PluginPackage\\DefaultIcon" "" "$INSTDIR\\resources\\icons\\file-psplugin.ico,0"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.PluginPackage\\shell\\open\\command" "" '"$INSTDIR\\\${APP_EXECUTABLE_FILENAME}" "%1"'

  WriteRegStr HKCU "Software\\Classes\\.bbcode" "" "PostProStudio.BbCodeDocument"
  WriteRegStr HKCU "Software\\Classes\\.bbcode" "Content Type" "text/x-bbcode"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.BbCodeDocument" "" "Documento BBCode PostPro Studio (.bbcode)"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.BbCodeDocument\\DefaultIcon" "" "$INSTDIR\\resources\\icons\\file-bbcode.ico,0"
  WriteRegStr HKCU "Software\\Classes\\PostProStudio.BbCodeDocument\\shell\\open\\command" "" '"$INSTDIR\\\${APP_EXECUTABLE_FILENAME}" "%1"'

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\\Classes\\.Post"
  DeleteRegKey HKCU "Software\\Classes\\PostProStudio.PostTemplate"
  DeleteRegKey HKCU "Software\\Classes\\.Themes"
  DeleteRegKey HKCU "Software\\Classes\\PostProStudio.ThemePackage"
  DeleteRegKey HKCU "Software\\Classes\\.psplugin"
  DeleteRegKey HKCU "Software\\Classes\\PostProStudio.PluginPackage"
  DeleteRegKey HKCU "Software\\Classes\\.bbcode"
  DeleteRegKey HKCU "Software\\Classes\\PostProStudio.BbCodeDocument"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
`;
fs.writeFileSync(path.join(BUILD_DIR, 'installer.nsh'), nsisScript, 'utf8');
console.log('[win-icons] Generated build/installer.nsh');
