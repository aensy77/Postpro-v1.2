import type { ThemeLogoStyle, ThemePlugin } from '../types';

export type WindowsIconRole =
  | 'app'
  | 'installer'
  | 'uninstaller'
  | 'file-post'
  | 'file-themes'
  | 'file-psplugin'
  | 'file-bbcode';

export interface WindowsIconSpec {
  role: WindowsIconRole;
  fileName: string;
  title: string;
  usage: string;
  badgeText?: string;
  extension?: string;
  progId?: string;
  mimeType?: string;
  accentVar: '--accent-cyan' | '--accent-magenta' | '--accent-green' | '--accent-purple';
}

export const ASSOCIATED_APP_EXTENSIONS: Array<{
  ext: string;
  progId: string;
  description: string;
  mimeType: string;
  iconFile: string;
  role: WindowsIconRole;
}> = [
  {
    ext: '.Post',
    progId: 'PostProStudio.PostTemplate',
    description: 'Plantilla BBCode firmada de PostPro Studio',
    mimeType: 'application/x-postpro-template',
    iconFile: 'file-post.ico',
    role: 'file-post',
  },
  {
    ext: '.Themes',
    progId: 'PostProStudio.ThemePackage',
    description: 'Paquete visual de tema firmado de PostPro Studio',
    mimeType: 'application/x-postpro-theme',
    iconFile: 'file-themes.ico',
    role: 'file-themes',
  },
  {
    ext: '.psplugin',
    progId: 'PostProStudio.PluginPackage',
    description: 'Extensión funcional de PostPro Studio',
    mimeType: 'application/x-postpro-plugin',
    iconFile: 'file-psplugin.ico',
    role: 'file-psplugin',
  },
  {
    ext: '.bbcode',
    progId: 'PostProStudio.BbCodeDocument',
    description: 'Documento de trabajo BBCode de PostPro Studio',
    mimeType: 'text/x-bbcode',
    iconFile: 'file-bbcode.ico',
    role: 'file-bbcode',
  },
];

export const WINDOWS_ICON_SPECS: WindowsIconSpec[] = [
  {
    role: 'app',
    fileName: 'icon.ico',
    title: 'Aplicación y Barra de Tareas',
    usage: 'Ejecutable .exe, barra de tareas, Alt+Tab y accesos directos',
    accentVar: '--accent-cyan',
  },
  {
    role: 'installer',
    fileName: 'installerIcon.ico',
    title: 'Instalador de Windows (NSIS)',
    usage: 'Setup .exe, asistente de instalación y UAC',
    badgeText: 'SETUP',
    accentVar: '--accent-green',
  },
  {
    role: 'uninstaller',
    fileName: 'uninstallerIcon.ico',
    title: 'Desinstalador de Windows',
    usage: 'Uninstall.exe y Panel de Programas y Características',
    badgeText: 'UNINST',
    accentVar: '--accent-magenta',
  },
  {
    role: 'file-post',
    fileName: 'file-post.ico',
    title: 'Archivos .Post',
    usage: 'Explorador de Windows · Plantillas BBCode únicas (.Post)',
    badgeText: '.POST',
    extension: '.Post',
    progId: 'PostProStudio.PostTemplate',
    mimeType: 'application/x-postpro-template',
    accentVar: '--accent-cyan',
  },
  {
    role: 'file-themes',
    fileName: 'file-themes.ico',
    title: 'Archivos .Themes',
    usage: 'Explorador de Windows · Paquetes de temas firmados (.Themes)',
    badgeText: '.THEMES',
    extension: '.Themes',
    progId: 'PostProStudio.ThemePackage',
    mimeType: 'application/x-postpro-theme',
    accentVar: '--accent-magenta',
  },
  {
    role: 'file-psplugin',
    fileName: 'file-psplugin.ico',
    title: 'Archivos .psplugin',
    usage: 'Explorador de Windows · Extensiones de PostPro (.psplugin)',
    badgeText: '.PLUGIN',
    extension: '.psplugin',
    progId: 'PostProStudio.PluginPackage',
    mimeType: 'application/x-postpro-plugin',
    accentVar: '--accent-green',
  },
  {
    role: 'file-bbcode',
    fileName: 'file-bbcode.ico',
    title: 'Archivos .bbcode',
    usage: 'Explorador de Windows · Documentos de post BBCode (.bbcode)',
    badgeText: '.BBCODE',
    extension: '.bbcode',
    progId: 'PostProStudio.BbCodeDocument',
    mimeType: 'text/x-bbcode',
    accentVar: '--accent-purple',
  },
];

export const WINDOWS_ICO_SIZES = [16, 24, 32, 48, 64, 128, 256] as const;

export interface ThemeIconPalette {
  bgVoid: string;
  bgPanel: string;
  bgElevated: string;
  bgCanvas: string;
  border: string;
  cyan: string;
  magenta: string;
  green: string;
  purple: string;
  textPrimary: string;
  logoStyle: ThemeLogoStyle;
}

export interface GeneratedWinIconAsset {
  spec: WindowsIconSpec;
  icoBytes: Uint8Array;
  icoBlob: Blob;
  icoBase64: string;
  png256Bytes: Uint8Array;
  png256DataUrl: string;
}

export interface GeneratedWindowsIconPack {
  themeId: string;
  themeName: string;
  palette: ThemeIconPalette;
  assets: GeneratedWinIconAsset[];
  ps1Script: string;
  regScript: string;
  readmeTxt: string;
  generatedAt: number;
}

export function extractThemeIconPalette(theme: ThemePlugin): ThemeIconPalette {
  const v = theme.vars || {};
  return {
    bgVoid: v['--bg-void'] || '#0b0e14',
    bgPanel: v['--bg-panel'] || '#111622',
    bgElevated: v['--bg-elevated'] || '#182030',
    bgCanvas: v['--bg-canvas'] || '#07090d',
    border: v['--border-color'] || '#243044',
    cyan: v['--accent-cyan'] || '#00f0ff',
    magenta: v['--accent-magenta'] || '#ff0055',
    green: v['--accent-green'] || '#00ff9d',
    purple: v['--accent-purple'] || '#9d4edd',
    textPrimary: v['--text-primary'] || '#f8fafc',
    logoStyle: theme.icons?.logoStyle || 'adaptive',
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderThemeFaviconSvgDataUrl(theme: ThemePlugin): string {
  const p = extractThemeIconPalette(theme);
  let svg = '';
  if (p.logoStyle === 'vice-vi') {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="s" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${escapeXml(p.cyan)}"/>
          <stop offset="52%" stop-color="${escapeXml(p.purple)}"/>
          <stop offset="100%" stop-color="${escapeXml(p.magenta)}"/>
        </linearGradient>
        <linearGradient id="f" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${escapeXml(p.bgElevated)}"/>
          <stop offset="100%" stop-color="${escapeXml(p.bgCanvas)}"/>
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="58" height="58" rx="14" fill="url(#f)" stroke="url(#s)" stroke-width="2.5"/>
      <circle cx="32" cy="30" r="17" fill="url(#s)" fill-opacity="0.24"/>
      <path d="M17.5 46V16H28.5C33.8 16 37.5 19.3 37.5 24.4C37.5 29.5 33.8 32.8 28.5 32.8H22" fill="none" stroke="${escapeXml(p.textPrimary)}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M33.5 31L38.2 46L42.9 31" fill="none" stroke="url(#s)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="47.5" y1="31" x2="47.5" y2="46" stroke="${escapeXml(p.green)}" stroke-width="3.4" stroke-linecap="round"/>
    </svg>`;
  } else {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="s" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${escapeXml(p.cyan)}"/>
          <stop offset="52%" stop-color="${escapeXml(p.purple)}"/>
          <stop offset="100%" stop-color="${escapeXml(p.magenta)}"/>
        </linearGradient>
        <linearGradient id="f" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${escapeXml(p.bgElevated)}"/>
          <stop offset="100%" stop-color="${escapeXml(p.bgCanvas)}"/>
        </linearGradient>
        <linearGradient id="pr" x1="24" y1="18" x2="48" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${escapeXml(p.cyan)}"/>
          <stop offset="100%" stop-color="${escapeXml(p.green)}"/>
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="58" height="58" rx="14" fill="url(#f)" stroke="url(#s)" stroke-width="2.4"/>
      <path d="M19 14H14.5C13.4 14 12.5 14.9 12.5 16V48C12.5 49.1 13.4 50 14.5 50H19" fill="none" stroke="${escapeXml(p.cyan)}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M22 48V16H36.5C43.4 16 48.5 20.5 48.5 26.8C48.5 33.1 43.4 37.6 36.5 37.6H27.5" fill="none" stroke="${escapeXml(p.textPrimary)}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M31 22.2L40.2 26.8L31 31.4V22.2Z" fill="url(#pr)"/>
      <path d="M46 42H49.5C50.6 42 51.5 42.9 51.5 44V48C51.5 49.1 50.6 50 49.5 50H46" fill="none" stroke="${escapeXml(p.magenta)}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="28.5" y1="46.5" x2="41.5" y2="46.5" stroke="${escapeXml(p.magenta)}" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ---------------------------------------------------------------------------
// Canvas 2D Vector Renderer (normalized 64x64 coordinate space)
// ---------------------------------------------------------------------------
function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawAppLogoVector(ctx: CanvasRenderingContext2D, p: ThemeIconPalette) {
  const gradFill = ctx.createLinearGradient(8, 6, 56, 58);
  gradFill.addColorStop(0, p.bgElevated);
  gradFill.addColorStop(1, p.bgCanvas);

  const gradStroke = ctx.createLinearGradient(6, 6, 58, 58);
  gradStroke.addColorStop(0, p.cyan);
  gradStroke.addColorStop(0.52, p.purple);
  gradStroke.addColorStop(1, p.magenta);

  drawRoundedRectPath(ctx, 3, 3, 58, 58, 14);
  ctx.fillStyle = gradFill;
  ctx.fill();

  drawRoundedRectPath(ctx, 3.8, 3.8, 56.4, 56.4, 13.2);
  ctx.strokeStyle = gradStroke;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (p.logoStyle === 'vice-vi') {
    const gradSun = ctx.createLinearGradient(18, 12, 46, 52);
    gradSun.addColorStop(0, p.magenta);
    gradSun.addColorStop(0.55, p.cyan);
    gradSun.addColorStop(1, p.green);

    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.beginPath();
    ctx.arc(32, 30, 17.5, 0, Math.PI * 2);
    ctx.fillStyle = gradSun;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.cyan;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(15, 36);
    ctx.lineTo(49, 36);
    ctx.stroke();

    ctx.strokeStyle = p.magenta;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(18, 40.5);
    ctx.lineTo(46, 40.5);
    ctx.stroke();

    // Palms
    ctx.strokeStyle = p.green;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(9, 21);
    ctx.quadraticCurveTo(14, 16, 19, 17.5);
    ctx.moveTo(9, 21);
    ctx.lineTo(10.5, 34);
    ctx.moveTo(55, 21);
    ctx.quadraticCurveTo(50, 16, 45, 17.5);
    ctx.moveTo(55, 21);
    ctx.lineTo(53.5, 34);
    ctx.stroke();
    ctx.restore();

    // "P"
    ctx.strokeStyle = p.textPrimary;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(17.5, 46);
    ctx.lineTo(17.5, 16);
    ctx.lineTo(28.5, 16);
    ctx.bezierCurveTo(35, 16, 37.5, 19.3, 37.5, 24.4);
    ctx.bezierCurveTo(37.5, 29.5, 35, 32.8, 28.5, 32.8);
    ctx.lineTo(22, 32.8);
    ctx.stroke();

    // "VI"
    ctx.strokeStyle = gradSun;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(33.5, 31);
    ctx.lineTo(38.2, 46);
    ctx.lineTo(42.9, 31);
    ctx.stroke();

    ctx.strokeStyle = p.green;
    ctx.beginPath();
    ctx.moveTo(47.5, 31);
    ctx.lineTo(47.5, 46);
    ctx.stroke();
    return;
  }

  // Standard PostPro [ P ▶ ]_ emblem
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left bracket [
  ctx.strokeStyle = p.cyan;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(19, 14);
  ctx.lineTo(14.5, 14);
  ctx.quadraticCurveTo(12.5, 14, 12.5, 16);
  ctx.lineTo(12.5, 48);
  ctx.quadraticCurveTo(12.5, 50, 14.5, 50);
  ctx.lineTo(19, 50);
  ctx.stroke();

  // "P" stem + bowl
  ctx.strokeStyle = p.textPrimary;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(22, 48);
  ctx.lineTo(22, 16);
  ctx.lineTo(36.5, 16);
  ctx.bezierCurveTo(44.2, 16, 48.5, 20.5, 48.5, 26.8);
  ctx.bezierCurveTo(48.5, 33.1, 44.2, 37.6, 36.5, 37.6);
  ctx.lineTo(27.5, 37.6);
  ctx.stroke();

  // Prism play triangle
  const gradPrism = ctx.createLinearGradient(31, 22, 40.5, 31.4);
  gradPrism.addColorStop(0, p.cyan);
  gradPrism.addColorStop(1, p.green);
  ctx.fillStyle = gradPrism;
  ctx.beginPath();
  ctx.moveTo(31, 22.2);
  ctx.lineTo(40.2, 26.8);
  ctx.lineTo(31, 31.4);
  ctx.closePath();
  ctx.fill();

  // Right closing bracket ]
  ctx.strokeStyle = p.magenta;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(46, 42);
  ctx.lineTo(49.5, 42);
  ctx.quadraticCurveTo(51.5, 42, 51.5, 44);
  ctx.lineTo(51.5, 48);
  ctx.quadraticCurveTo(51.5, 50, 49.5, 50);
  ctx.lineTo(46, 50);
  ctx.stroke();

  // Bottom baseline bar
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28.5, 46.5);
  ctx.lineTo(41.5, 46.5);
  ctx.stroke();
}

function getSpecAccentColor(spec: WindowsIconSpec, p: ThemeIconPalette): string {
  switch (spec.accentVar) {
    case '--accent-magenta':
      return p.magenta;
    case '--accent-green':
      return p.green;
    case '--accent-purple':
      return p.purple;
    default:
      return p.cyan;
  }
}

function renderRoleToCanvas(size: number, spec: WindowsIconSpec, p: ThemeIconPalette): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.scale(size / 64, size / 64);

  const accent = getSpecAccentColor(spec, p);

  if (spec.role === 'app') {
    drawAppLogoVector(ctx, p);
    ctx.restore();
    return canvas;
  }

  if (spec.role === 'installer' || spec.role === 'uninstaller') {
    // Draw main theme logo scaled top-left
    ctx.save();
    ctx.translate(2, 2);
    ctx.scale(0.82, 0.82);
    drawAppLogoVector(ctx, p);
    ctx.restore();

    // Crisp action badge on bottom-right
    const bx = 34;
    const by = 34;
    const bw = 27;
    const bh = 27;
    drawRoundedRectPath(ctx, bx, by, bw, bh, 7.5);
    ctx.fillStyle = p.bgCanvas;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (spec.role === 'installer') {
      // Download/Setup arrow
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(47.5, 40.5);
      ctx.lineTo(47.5, 51);
      ctx.moveTo(42.5, 46.5);
      ctx.lineTo(47.5, 51.5);
      ctx.lineTo(52.5, 46.5);
      ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(41, 55);
      ctx.lineTo(54, 55);
      ctx.stroke();
    } else {
      // Uninstall X mark
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(42, 42);
      ctx.lineTo(53, 53);
      ctx.moveTo(53, 42);
      ctx.lineTo(42, 53);
      ctx.stroke();
    }
    ctx.restore();
    return canvas;
  }

  // File Association Document Sheet (.Post / .Themes / .psplugin / .bbcode)
  const docGrad = ctx.createLinearGradient(10, 4, 54, 60);
  docGrad.addColorStop(0, p.bgElevated);
  docGrad.addColorStop(1, p.bgCanvas);

  // Folded page polygon
  ctx.beginPath();
  ctx.moveTo(13, 4);
  ctx.lineTo(41, 4);
  ctx.lineTo(55, 18);
  ctx.lineTo(55, 56);
  ctx.quadraticCurveTo(55, 60, 51, 60);
  ctx.lineTo(13, 60);
  ctx.quadraticCurveTo(9, 60, 9, 56);
  ctx.lineTo(9, 8);
  ctx.quadraticCurveTo(9, 4, 13, 4);
  ctx.closePath();
  ctx.fillStyle = docGrad;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Folded corner dog-ear
  ctx.beginPath();
  ctx.moveTo(41, 4);
  ctx.lineTo(41, 18);
  ctx.lineTo(55, 18);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.28;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // App logo centered inside document sheet
  ctx.save();
  ctx.translate(16.5, 10.5);
  ctx.scale(0.48, 0.48);
  drawAppLogoVector(ctx, p);
  ctx.restore();

  // Extension ribbon badge at bottom
  drawRoundedRectPath(ctx, 7, 43.5, 50, 14.5, 4.5);
  ctx.fillStyle = accent;
  ctx.fill();

  const label = spec.badgeText || spec.extension?.toUpperCase() || '.POST';
  ctx.fillStyle = p.bgCanvas;
  ctx.font = `900 ${label.length > 6 ? 8.2 : 9.6}px "JetBrains Mono", Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 32, 51.2);

  ctx.restore();
  return canvas;
}

// ---------------------------------------------------------------------------
// PNG -> Windows .ICO Encoder + Store ZIP Builder
// ---------------------------------------------------------------------------
async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<{ bytes: Uint8Array; dataUrl: string }> {
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas toBlob falló'))), 'image/png');
  });
  const ab = await blob.arrayBuffer();
  return { bytes: new Uint8Array(ab), dataUrl };
}

export function encodePngFramesToIco(frames: Array<{ size: number; pngBytes: Uint8Array }>): Uint8Array {
  const count = frames.length;
  const headerSize = 6 + count * 16;
  let totalSize = headerSize;
  for (const f of frames) totalSize += f.pngBytes.length;

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = 1 (ICO)
  view.setUint16(4, count, true);

  let dataOffset = headerSize;
  frames.forEach((frame, i) => {
    const entryOffset = 6 + i * 16;
    out[entryOffset] = frame.size >= 256 ? 0 : frame.size;
    out[entryOffset + 1] = frame.size >= 256 ? 0 : frame.size;
    out[entryOffset + 2] = 0; // palette count
    out[entryOffset + 3] = 0; // reserved
    view.setUint16(entryOffset + 4, 1, true); // planes
    view.setUint16(entryOffset + 6, 32, true); // bpp
    view.setUint32(entryOffset + 8, frame.pngBytes.length, true);
    view.setUint32(entryOffset + 12, dataOffset, true);
    out.set(frame.pngBytes, dataOffset);
    dataOffset += frame.pngBytes.length;
  });

  return out;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32Bytes(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function createStoreZipBlob(files: Array<{ name: string; data: Uint8Array }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = encoder.encode(f.name);
    const crc = crc32Bytes(f.data);
    const len = f.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, len, true);
    lv.setUint32(22, len, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, f.data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, len, true);
    cv.setUint32(24, len, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + len;
  }

  let centralSize = 0;
  for (const c of centralParts) centralSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], { type: 'application/zip' });
}

// ---------------------------------------------------------------------------
// Windows PowerShell + .REG File Association Script Generators
// ---------------------------------------------------------------------------
export function buildWindowsAssociationPowerShell(themeName: string): string {
  return `# ============================================================================
# PostPro Studio - Instalador de Iconos de Tema y Asociaciones en Windows
# Tema activo: ${themeName}
# Sin privilegios de Administrador requeridos (HKCU\\Software\\Classes)
# ============================================================================
$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetIconsDir = Join-Path $env:LOCALAPPDATA "PostProStudio\\icons"
New-Item -ItemType Directory -Force -Path $TargetIconsDir | Out-Null

# Copiar todos los archivos .ico del tema seleccionado
Get-ChildItem -Path $ScriptDir -Filter "*.ico" | ForEach-Object {
  Copy-Item $_.FullName -Destination (Join-Path $TargetIconsDir $_.Name) -Force
}

# Detectar ejecutable de PostPro Studio (instalado o portable)
$ExeCandidates = @(
  (Join-Path $env:LOCALAPPDATA "Programs\\PostPro Studio\\PostPro Studio.exe"),
  (Join-Path $env:ProgramFiles "PostPro Studio\\PostPro Studio.exe"),
  (Join-Path $ScriptDir "PostPro Studio.exe")
)
$AppExe = $ExeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $AppExe) {
  $AppExe = Join-Path $env:LOCALAPPDATA "Programs\\PostPro Studio\\PostPro Studio.exe"
}

$Associations = @(
  @{ Ext = ".Post"; ProgId = "PostProStudio.PostTemplate"; Desc = "Plantilla BBCode PostPro Studio (.Post)"; Mime = "application/x-postpro-template"; Icon = "file-post.ico" },
  @{ Ext = ".Themes"; ProgId = "PostProStudio.ThemePackage"; Desc = "Paquete Visual de Tema PostPro (.Themes)"; Mime = "application/x-postpro-theme"; Icon = "file-themes.ico" },
  @{ Ext = ".psplugin"; ProgId = "PostProStudio.PluginPackage"; Desc = "Extensión Funcional PostPro Studio (.psplugin)"; Mime = "application/x-postpro-plugin"; Icon = "file-psplugin.ico" },
  @{ Ext = ".bbcode"; ProgId = "PostProStudio.BbCodeDocument"; Desc = "Documento BBCode PostPro Studio (.bbcode)"; Mime = "text/x-bbcode"; Icon = "file-bbcode.ico" }
)

foreach ($item in $Associations) {
  $ExtKey = "HKCU:\\Software\\Classes\\$($item.Ext)"
  $ProgKey = "HKCU:\\Software\\Classes\\$($item.ProgId)"
  New-Item -Path $ExtKey -Force | Out-Null
  Set-ItemProperty -Path $ExtKey -Name "(Default)" -Value $item.ProgId
  Set-ItemProperty -Path $ExtKey -Name "Content Type" -Value $item.Mime

  New-Item -Path $ProgKey -Force | Out-Null
  Set-ItemProperty -Path $ProgKey -Name "(Default)" -Value $item.Desc

  New-Item -Path "$ProgKey\\DefaultIcon" -Force | Out-Null
  $IconPath = Join-Path $TargetIconsDir $item.Icon
  Set-ItemProperty -Path "$ProgKey\\DefaultIcon" -Name "(Default)" -Value "$IconPath,0"

  New-Item -Path "$ProgKey\\shell\\open\\command" -Force | Out-Null
  Set-ItemProperty -Path "$ProgKey\\shell\\open\\command" -Name "(Default)" -Value "\`"$AppExe\`" \`"%1\`""
}

# Actualizar icono de accesos directos en Escritorio y Menú Inicio con el tema seleccionado
$AppIconPath = Join-Path $TargetIconsDir "icon.ico"
$WshShell = New-Object -ComObject WScript.Shell
$ShortcutFolders = @(
  [Environment]::GetFolderPath("Desktop"),
  (Join-Path ([Environment]::GetFolderPath("StartMenu")) "Programs")
)
foreach ($folder in $ShortcutFolders) {
  if (Test-Path $folder) {
    Get-ChildItem -Path $folder -Filter "*PostPro*.lnk" -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
      $sc = $WshShell.CreateShortcut($_.FullName)
      $sc.IconLocation = "$AppIconPath,0"
      $sc.Save()
    }
  }
}

# Notificar al Explorador de Windows (refresco inmediato de caché de iconos)
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class WinShellRefresh {
  [DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
  public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
"@
[WinShellRefresh]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)

Write-Host "✔ Iconos del tema '$themeName' y asociaciones (.Post, .Themes, .psplugin, .bbcode) aplicados correctamente." -ForegroundColor Cyan
`;
}

export function buildWindowsRegistryFile(themeName: string): string {
  return `Windows Registry Editor Version 5.00

; PostPro Studio - Asociaciones de Archivos Únicas (.Post, .Themes, .psplugin, .bbcode)
; Tema: ${themeName}
; Nota: Reemplaza %LOCALAPPDATA% si importas manualmente o ejecuta Asociar-Extensiones-PostPro.ps1 para rutas automáticas.

[HKEY_CURRENT_USER\\Software\\Classes\\.Post]
@="PostProStudio.PostTemplate"
"Content Type"="application/x-postpro-template"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.PostTemplate]
@="Plantilla BBCode PostPro Studio (.Post)"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.PostTemplate\\DefaultIcon]
@="%LOCALAPPDATA%\\\\PostProStudio\\\\icons\\\\file-post.ico,0"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.PostTemplate\\shell\\open\\command]
@="\\"%LOCALAPPDATA%\\\\Programs\\\\PostPro Studio\\\\PostPro Studio.exe\\" \\"%1\\""

[HKEY_CURRENT_USER\\Software\\Classes\\.Themes]
@="PostProStudio.ThemePackage"
"Content Type"="application/x-postpro-theme"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.ThemePackage]
@="Paquete Visual de Tema PostPro (.Themes)"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.ThemePackage\\DefaultIcon]
@="%LOCALAPPDATA%\\\\PostProStudio\\\\icons\\\\file-themes.ico,0"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.ThemePackage\\shell\\open\\command]
@="\\"%LOCALAPPDATA%\\\\Programs\\\\PostPro Studio\\\\PostPro Studio.exe\\" \\"%1\\""

[HKEY_CURRENT_USER\\Software\\Classes\\.psplugin]
@="PostProStudio.PluginPackage"
"Content Type"="application/x-postpro-plugin"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.PluginPackage]
@="Extensión Funcional PostPro Studio (.psplugin)"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.PluginPackage\\DefaultIcon]
@="%LOCALAPPDATA%\\\\PostProStudio\\\\icons\\\\file-psplugin.ico,0"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.PluginPackage\\shell\\open\\command]
@="\\"%LOCALAPPDATA%\\\\Programs\\\\PostPro Studio\\\\PostPro Studio.exe\\" \\"%1\\""

[HKEY_CURRENT_USER\\Software\\Classes\\.bbcode]
@="PostProStudio.BbCodeDocument"
"Content Type"="text/x-bbcode"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.BbCodeDocument]
@="Documento BBCode PostPro Studio (.bbcode)"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.BbCodeDocument\\DefaultIcon]
@="%LOCALAPPDATA%\\\\PostProStudio\\\\icons\\\\file-bbcode.ico,0"

[HKEY_CURRENT_USER\\Software\\Classes\\PostProStudio.BbCodeDocument\\shell\\open\\command]
@="\\"%LOCALAPPDATA%\\\\Programs\\\\PostPro Studio\\\\PostPro Studio.exe\\" \\"%1\\""
`;
}

export async function generateThemeWindowsIconPack(
  theme: ThemePlugin
): Promise<GeneratedWindowsIconPack> {
  const palette = extractThemeIconPalette(theme);
  const assets: GeneratedWinIconAsset[] = [];

  for (const spec of WINDOWS_ICON_SPECS) {
    const frames: Array<{ size: number; pngBytes: Uint8Array }> = [];
    let png256Bytes: Uint8Array = new Uint8Array(0);
    let png256DataUrl = '';

    for (const size of WINDOWS_ICO_SIZES) {
      const canvas = renderRoleToCanvas(size, spec, palette);
      const { bytes, dataUrl } = await canvasToPngBytes(canvas);
      frames.push({ size, pngBytes: bytes });
      if (size === 256) {
        png256Bytes = bytes;
        png256DataUrl = dataUrl;
      }
    }

    const icoBytes = encodePngFramesToIco(frames);
    const icoCopy = new Uint8Array(icoBytes.byteLength);
    icoCopy.set(icoBytes);
    const icoBlob = new Blob([icoCopy.buffer], { type: 'image/x-icon' });

    assets.push({
      spec,
      icoBytes,
      icoBlob,
      icoBase64: uint8ToBase64(icoBytes),
      png256Bytes,
      png256DataUrl,
    });
  }

  const ps1Script = buildWindowsAssociationPowerShell(theme.name);
  const regScript = buildWindowsRegistryFile(theme.name);
  const readmeTxt = `POSTPRO STUDIO - PACK DE ICONOS WINDOWS Y ASOCIACIONES
Tema aplicado: ${theme.name} (${theme.id})
Generado: ${new Date().toISOString()}

ARCHIVOS INCLUIDOS:
- icon.ico              -> Icono principal de la App, Barra de Tareas y Accesos Directos
- installerIcon.ico     -> Icono para Instalador de Windows (NSIS Setup)
- uninstallerIcon.ico   -> Icono para Desinstalador
- file-post.ico         -> Icono asociado a plantillas .Post
- file-themes.ico       -> Icono asociado a paquetes de tema .Themes
- file-psplugin.ico     -> Icono asociado a extensiones .psplugin
- file-bbcode.ico       -> Icono asociado a documentos .bbcode
- icon.png              -> Logo en alta resolución 256x256 PNG

CÓMO APLICAR EN WINDOWS (SIN ADMIN):
1. Extrae este ZIP en una carpeta.
2. Haz clic derecho en "Asociar-Extensiones-PostPro.ps1" -> "Ejecutar con PowerShell".
3. El Explorador de Windows, barra de tareas y archivos .Post / .Themes / .psplugin / .bbcode adoptarán instantáneamente los iconos del tema "${theme.name}".
`;

  return {
    themeId: theme.id,
    themeName: theme.name,
    palette,
    assets,
    ps1Script,
    regScript,
    readmeTxt,
    generatedAt: Date.now(),
  };
}

export function buildWindowsIconsBundleZip(pack: GeneratedWindowsIconPack): Blob {
  const encoder = new TextEncoder();
  const files: Array<{ name: string; data: Uint8Array }> = [];

  for (const asset of pack.assets) {
    files.push({
      name: asset.spec.fileName,
      data: asset.icoBytes,
    });
    if (asset.spec.role === 'app') {
      files.push({
        name: 'icon.png',
        data: asset.png256Bytes,
      });
    }
  }

  files.push({
    name: 'Asociar-Extensiones-PostPro.ps1',
    data: encoder.encode(pack.ps1Script),
  });
  files.push({
    name: 'Asociar-Extensiones-PostPro.reg',
    data: encoder.encode(pack.regScript),
  });
  files.push({
    name: 'LEEME-Iconos-Windows.txt',
    data: encoder.encode(pack.readmeTxt),
  });

  return createStoreZipBlob(files);
}

export async function syncThemeWindowsIconsToBackend(
  theme: ThemePlugin,
  options?: { applyWindowsRegistry?: boolean }
): Promise<{
  ok: boolean;
  pack?: GeneratedWindowsIconPack;
  platform?: string;
  registryApplied?: boolean;
  savedDir?: string;
  error?: string;
}> {
  try {
    const pack = await generateThemeWindowsIconPack(theme);
    const filesPayload: Record<string, string> = {};
    for (const asset of pack.assets) {
      filesPayload[asset.spec.fileName] = asset.icoBase64;
      if (asset.spec.role === 'app') {
        filesPayload['icon.png'] = uint8ToBase64(asset.png256Bytes);
      }
    }

    const resp = await fetch('/api/windows-icons/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        themeId: theme.id,
        themeName: theme.name,
        files: filesPayload,
        ps1Script: pack.ps1Script,
        regScript: pack.regScript,
        applyWindowsRegistry: Boolean(options?.applyWindowsRegistry),
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok) {
      return {
        ok: false,
        pack,
        error: data.error || `HTTP ${resp.status}`,
      };
    }

    return {
      ok: true,
      pack,
      platform: data.platform,
      registryApplied: Boolean(data.registryApplied),
      savedDir: data.savedDir,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error sincronizando iconos Windows',
    };
  }
}
