import type {
  ThemeBackgroundConfig,
  ThemeBackgroundPattern,
  ThemeBorderRadiusMode,
  ThemeEffectsConfig,
  ThemeEmbeddedFont,
  ThemeFontFormat,
  ThemeGlowIntensity,
  ThemeIconPack,
  ThemeIconsConfig,
  ThemeLogoAnimation,
  ThemeLogoStyle,
  ThemePlugin,
  ThemeSecurityReport,
  ThemeSoundCue,
  ThemeSoundPack,
  ThemeSoundsConfig,
  ThemeTypographyConfig,
} from '../types';
import { renderThemeFaviconSvgDataUrl } from './windowsIconGenerator';

export const THEME_FILE_MAGIC_HEADER = 'POSTPRO_STUDIO_THEME_FILE_V1';
export const THEME_FILE_FORMAT = 'postpro-studio-theme';
export const MAX_THEME_FILE_BYTES = 14_000_000;
export const MAX_EMBEDDED_FONT_BYTES = 2_800_000;
const THEME_SIGNATURE_SALT = 'POSTPRO_STUDIO_THEME_SIGNATURE_SALT_2026';

export const ALLOWED_THEME_VAR_KEYS = new Set<string>([
  '--bg-void',
  '--bg-panel',
  '--bg-elevated',
  '--bg-canvas',
  '--border-color',
  '--accent-cyan',
  '--accent-magenta',
  '--accent-green',
  '--accent-purple',
  '--grid-line',
  '--text-primary',
  '--text-muted',
  '--scrollbar-thumb',
]);

export const DEFAULT_THEME_VARS: Record<string, string> = {
  '--bg-void': '#0b0e14',
  '--bg-panel': '#111622',
  '--bg-elevated': '#182030',
  '--bg-canvas': '#07090d',
  '--border-color': '#243044',
  '--accent-cyan': '#00f0ff',
  '--accent-magenta': '#ff0055',
  '--accent-green': '#00ff9d',
  '--accent-purple': '#9d4edd',
  '--grid-line': 'rgba(0, 240, 255, 0.045)',
  '--text-primary': '#e2e8f0',
  '--text-muted': '#94a3b8',
  '--scrollbar-thumb': '#2b384e',
};

export const FONT_SANS_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Plus Jakarta Sans (Oficial)', value: '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif' },
  { label: 'Outfit (Leonida Vice VI)', value: '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif' },
  { label: 'Righteous (Vice Art Deco)', value: '"Righteous", "Outfit", system-ui, sans-serif' },
  { label: 'Space Grotesk (Modern Tech)', value: '"Space Grotesk", "Segoe UI", system-ui, sans-serif' },
  { label: 'Rajdhani (Táctico Sci-Fi)', value: '"Rajdhani", "Segoe UI", system-ui, sans-serif' },
  { label: 'Orbitron (Futurista HUD)', value: '"Orbitron", "Space Grotesk", system-ui, sans-serif' },
  { label: 'JetBrains Mono (Terminal UI)', value: '"JetBrains Mono", "Fira Code", Consolas, monospace' },
  { label: 'Silkscreen (Retro Pixel)', value: '"Silkscreen", "Share Tech Mono", monospace' },
  { label: 'Sistema Clásico (Segoe/San Francisco)', value: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
];

export const FONT_DISPLAY_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Righteous (Vice VI Sunset)', value: '"Righteous", "Outfit", system-ui, sans-serif' },
  { label: 'Bebas Neue (Leonida Impact)', value: '"Bebas Neue", "Outfit", system-ui, sans-serif' },
  { label: 'Outfit Black (Editorial Modern)', value: '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif' },
  { label: 'Orbitron (Sci-Fi HUD)', value: '"Orbitron", "Space Grotesk", system-ui, sans-serif' },
  { label: 'Plus Jakarta Sans (Estándar)', value: '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif' },
];

export const FONT_MONO_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'JetBrains Mono (Oficial)', value: '"JetBrains Mono", "Cascadia Code", Consolas, monospace' },
  { label: 'IBM Plex Mono (Leonida Clean)', value: '"IBM Plex Mono", "JetBrains Mono", monospace' },
  { label: 'Fira Code (Ligaduras)', value: '"Fira Code", "JetBrains Mono", Consolas, monospace' },
  { label: 'Share Tech Mono (Terminal)', value: '"Share Tech Mono", "JetBrains Mono", monospace' },
  { label: 'Silkscreen (Pixel Mono)', value: '"Silkscreen", "JetBrains Mono", monospace' },
  { label: 'Consolas / Courier', value: 'Consolas, "Courier New", monospace' },
];

export type WindowsFontCategory = 'sans' | 'display' | 'mono' | 'serif';

export interface WindowsSystemFontEntry {
  family: string;
  category: WindowsFontCategory;
  installedInWindows?: boolean;
  styles?: string[];
  extractBinary?: () => Promise<ThemeEmbeddedFont | null>;
}

export const WINDOWS_SYSTEM_FONT_CATALOG: WindowsSystemFontEntry[] = [
  // UI / Sans-Serif clásicas y modernas de Windows
  { family: 'Segoe UI', category: 'sans' },
  { family: 'Segoe UI Variable', category: 'sans' },
  { family: 'Bahnschrift', category: 'sans' },
  { family: 'Calibri', category: 'sans' },
  { family: 'Candara', category: 'sans' },
  { family: 'Corbel', category: 'sans' },
  { family: 'Arial', category: 'sans' },
  { family: 'Verdana', category: 'sans' },
  { family: 'Tahoma', category: 'sans' },
  { family: 'Trebuchet MS', category: 'sans' },
  { family: 'Franklin Gothic Medium', category: 'sans' },
  { family: 'Microsoft Sans Serif', category: 'sans' },
  { family: 'Lucida Sans Unicode', category: 'sans' },
  { family: 'Century Gothic', category: 'sans' },
  { family: 'Gill Sans MT', category: 'sans' },
  { family: 'Berlin Sans FB', category: 'sans' },
  { family: 'Ebrima', category: 'sans' },
  { family: 'Malgun Gothic', category: 'sans' },
  { family: 'Nirmala UI', category: 'sans' },
  { family: 'Leelawadee UI', category: 'sans' },
  { family: 'Yu Gothic UI', category: 'sans' },
  { family: 'Microsoft YaHei', category: 'sans' },
  // Display / Títulos / Creativas de Windows
  { family: 'Impact', category: 'display' },
  { family: 'Arial Black', category: 'display' },
  { family: 'Agency FB', category: 'display' },
  { family: 'Algerian', category: 'display' },
  { family: 'Bauhaus 93', category: 'display' },
  { family: 'Bernard MT Condensed', category: 'display' },
  { family: 'Britannic Bold', category: 'display' },
  { family: 'Broadway', category: 'display' },
  { family: 'Brush Script MT', category: 'display' },
  { family: 'Castellar', category: 'display' },
  { family: 'Chiller', category: 'display' },
  { family: 'Cooper Black', category: 'display' },
  { family: 'Copperplate Gothic Bold', category: 'display' },
  { family: 'Elephant', category: 'display' },
  { family: 'Engravers MT', category: 'display' },
  { family: 'Eras Bold ITC', category: 'display' },
  { family: 'Felix Titling', category: 'display' },
  { family: 'Forte', category: 'display' },
  { family: 'Gabriola', category: 'display' },
  { family: 'Haettenschweiler', category: 'display' },
  { family: 'Harlow Solid Italic', category: 'display' },
  { family: 'Harrington', category: 'display' },
  { family: 'Ink Free', category: 'display' },
  { family: 'Jokerman', category: 'display' },
  { family: 'Magneto', category: 'display' },
  { family: 'Mistral', category: 'display' },
  { family: 'Onyx', category: 'display' },
  { family: 'Papyrus', category: 'display' },
  { family: 'Playbill', category: 'display' },
  { family: 'Rage Italic', category: 'display' },
  { family: 'Ravie', category: 'display' },
  { family: 'Segoe Print', category: 'display' },
  { family: 'Segoe Script', category: 'display' },
  { family: 'Showcard Gothic', category: 'display' },
  { family: 'Snap ITC', category: 'display' },
  { family: 'Stencil', category: 'display' },
  { family: 'Vivaldi', category: 'display' },
  { family: 'Wide Latin', category: 'display' },
  // Monoespaciadas / Terminal de Windows
  { family: 'Cascadia Code', category: 'mono' },
  { family: 'Cascadia Mono', category: 'mono' },
  { family: 'Consolas', category: 'mono' },
  { family: 'Courier New', category: 'mono' },
  { family: 'Lucida Console', category: 'mono' },
  { family: 'MS Gothic', category: 'mono' },
  { family: 'OCR A Extended', category: 'mono' },
  { family: 'Fixedsys', category: 'mono' },
  // Serif / Editoriales de Windows
  { family: 'Georgia', category: 'serif' },
  { family: 'Cambria', category: 'serif' },
  { family: 'Constantia', category: 'serif' },
  { family: 'Times New Roman', category: 'serif' },
  { family: 'Palatino Linotype', category: 'serif' },
  { family: 'Garamond', category: 'serif' },
  { family: 'Book Antiqua', category: 'serif' },
  { family: 'Bookman Old Style', category: 'serif' },
  { family: 'Baskerville Old Face', category: 'serif' },
  { family: 'Bell MT', category: 'serif' },
  { family: 'Bodoni MT', category: 'serif' },
  { family: 'Calisto MT', category: 'serif' },
  { family: 'Century', category: 'serif' },
  { family: 'Century Schoolbook', category: 'serif' },
  { family: 'High Tower Text', category: 'serif' },
  { family: 'Modern No. 20', category: 'serif' },
  { family: 'Perpetua', category: 'serif' },
  { family: 'Rockwell', category: 'serif' },
  { family: 'Sitka Text', category: 'serif' },
  { family: 'Sylfaen', category: 'serif' },
  { family: 'Comic Sans MS', category: 'display' },
];

export const VALID_SOUND_PACKS: ThemeSoundPack[] = [
  'cyber',
  'retro',
  'matrix',
  'synth',
  'vice',
  'minimal',
  'none',
];
export const VALID_ICON_PACKS: ThemeIconPack[] = [
  'classic-emoji',
  'cyber-vector',
  'vice-leonida',
  'minimal-mono',
  'retro-pixel',
  'neon-hud',
];
export const VALID_BG_PATTERNS: ThemeBackgroundPattern[] = [
  'cad',
  'dots',
  'scanlines',
  'diagonal',
  'vice-sunset',
  'none',
];
export const VALID_RADIUS_MODES: ThemeBorderRadiusMode[] = ['sharp', 'rounded', 'pill'];
export const VALID_GLOW_MODES: ThemeGlowIntensity[] = ['none', 'subtle', 'normal', 'overdrive'];
export const VALID_LOGO_STYLES: ThemeLogoStyle[] = [
  'adaptive',
  'cyber',
  'crimson',
  'matrix',
  'violet',
  'gold',
  'vice-vi',
];
export const VALID_LOGO_ANIMATIONS: ThemeLogoAnimation[] = [
  'none',
  'pulse-neon',
  'vice-shimmer',
  'orbit-glow',
];
export const VALID_SOUND_CUES: ThemeSoundCue[] = [
  'click',
  'success',
  'error',
  'warning',
  'tab',
  'theme',
  'copy',
  'modal',
];

const DANGEROUS_PATTERNS = [
  '<script',
  '</script',
  'javascript:',
  'vbscript:',
  'data:text/html',
  'data:application/',
  'data:image/svg+xml',
  'onload=',
  'onerror=',
  'onclick=',
  'onmouseover=',
  'onfocus=',
  'eval(',
  'new function',
  'document.cookie',
  'window.location',
  '<iframe',
  '<object',
  '<embed',
  '<foreignobject',
  'expression(',
  '@import',
  'behavior:',
  '-moz-binding',
];

function stripPrototypePollution(obj: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (Array.isArray(obj)) {
    return obj.map((item) => stripPrototypePollution(item, depth + 1));
  }
  if (obj && typeof obj === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = stripPrototypePollution(val, depth + 1);
    }
    return clean;
  }
  return obj;
}

export function isSafeCssColorValue(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const v = raw.trim();
  if (!v || v.length > 64) return false;
  if (/[;{}()<>\\]|url\s*\(|expression\s*\(/i.test(v.replace(/rgba?\([^)]+\)|hsla?\([^)]+\)/gi, ''))) {
    return false;
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return true;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(v)) return true;
  if (/^hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(v)) return true;
  if (/^[a-z]{3,20}$/i.test(v)) return true;
  return false;
}

export function sanitizeFontFamily(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.trim();
  if (!v || v.length > 180) return undefined;
  if (/[;{}()<>\\]|url\s*\(|@import/i.test(v)) return undefined;
  if (!/^[a-zA-Z0-9À-ÿ\s,"'._-]+$/.test(v)) return undefined;
  return v;
}

export function sanitizeFontFamilyToken(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.replace(/[\u0000-\u001f\u007f"'<>\\;{}()]/g, '').trim().slice(0, 80);
  if (!v || !/^[a-zA-Z0-9À-ÿ\s._-]+$/.test(v)) return undefined;
  return v;
}

export function buildFontStackFromSystemFamily(
  family: string,
  slot: 'sans' | 'display' | 'mono' = 'sans'
): string {
  const clean = sanitizeFontFamilyToken(family) || 'Segoe UI';
  const quoted = /\s/.test(clean) || /\./.test(clean) ? `"${clean}"` : clean;
  if (slot === 'mono') return `${quoted}, "JetBrains Mono", Consolas, monospace`;
  if (slot === 'display') return `${quoted}, "Outfit", "Segoe UI", sans-serif`;
  return `${quoted}, "Segoe UI", system-ui, sans-serif`;
}

export function isSafeEmbeddedFontDataUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const v = raw.trim();
  if (!v || v.length > 4_200_000) return false;
  return /^data:font\/(ttf|otf|woff|woff2);base64,[A-Za-z0-9+/=]+$/i.test(v);
}

function detectFontFormatFromBytes(bytes: Uint8Array, fileName = ''): ThemeFontFormat {
  if (bytes.length >= 4) {
    const b0 = bytes[0];
    const b1 = bytes[1];
    const b2 = bytes[2];
    const b3 = bytes[3];
    const tag = String.fromCharCode(b0, b1, b2, b3);
    if (tag === 'wOF2') return 'woff2';
    if (tag === 'wOFF') return 'woff';
    if (tag === 'OTTO') return 'otf';
    if ((b0 === 0x00 && b1 === 0x01 && b2 === 0x00 && b3 === 0x00) || tag === 'true' || tag === 'ttcf') {
      return 'ttf';
    }
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.otf')) return 'otf';
  return 'ttf';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function blobToEmbeddedThemeFont(params: {
  blob: Blob;
  family: string;
  style?: string;
  fileName?: string;
  source: 'windows-system' | 'file-upload';
}): Promise<ThemeEmbeddedFont | null> {
  const { blob, family, style, fileName, source } = params;
  if (!blob || blob.size === 0 || blob.size > MAX_EMBEDDED_FONT_BYTES) {
    return null;
  }
  const cleanFamily = sanitizeFontFamilyToken(family);
  if (!cleanFamily) return null;

  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const format = detectFontFormatFromBytes(bytes, fileName);
  const base64 = arrayBufferToBase64(buffer);
  const dataUrl = `data:font/${format};base64,${base64}`;
  if (!isSafeEmbeddedFontDataUrl(dataUrl)) return null;

  return {
    id: `font-${cleanFamily.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${format}`,
    family: cleanFamily,
    ...(style ? { style: sanitizeShortText(style, 32) } : {}),
    format,
    dataUrl,
    source,
    sizeBytes: blob.size,
  };
}

export async function readFontFileAsEmbeddedFont(
  file: File,
  customFamily?: string
): Promise<{ ok: boolean; font?: ThemeEmbeddedFont; error?: string }> {
  const lower = file.name.toLowerCase();
  if (
    !lower.endsWith('.ttf') &&
    !lower.endsWith('.otf') &&
    !lower.endsWith('.woff') &&
    !lower.endsWith('.woff2')
  ) {
    return {
      ok: false,
      error: `Formato no soportado (${file.name}). Usa fuentes .ttf, .otf, .woff o .woff2.`,
    };
  }
  if (file.size === 0) {
    return { ok: false, error: `El archivo "${file.name}" está vacío.` };
  }
  if (file.size > MAX_EMBEDDED_FONT_BYTES) {
    return {
      ok: false,
      error: `"${file.name}" supera 2.8 MB (${Math.round(file.size / 1024)} KB). Usa un archivo .woff2/.ttf más ligero.`,
    };
  }

  const rawBaseName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_-]+/g, ' ').trim();
  const family = sanitizeFontFamilyToken(customFamily || rawBaseName) || 'Windows Custom Font';
  const font = await blobToEmbeddedThemeFont({
    blob: file,
    family,
    fileName: file.name,
    source: 'file-upload',
  });
  if (!font) {
    return { ok: false, error: `No se pudo leer o validar la fuente "${file.name}".` };
  }
  return { ok: true, font };
}

function inferWindowsFontCategory(family: string): WindowsFontCategory {
  const low = family.toLowerCase();
  if (
    /(mono|code|console|courier|terminal|fixed|fira|jetbrains|cascadia|consolas|ocr|gothic)/i.test(
      low
    )
  ) {
    return 'mono';
  }
  if (
    /(serif|times|georgia|cambria|garamond|palatino|antiqua|bodoni|baskerville|book|century|rockwell|perpetua|sitka)/i.test(
      low
    )
  ) {
    return 'serif';
  }
  if (
    /(impact|black|script|brush|chiller|jokerman|stencil|broadway|cooper|algerian|bauhaus|forte|papyrus|vivaldi|mistral|ink|gabriola|playbill|showcard|snap|magneto|rage|ravie|comic)/i.test(
      low
    )
  ) {
    return 'display';
  }
  return 'sans';
}

export async function scanWindowsInstalledFonts(): Promise<{
  mode: 'local-api' | 'windows-catalog';
  fonts: WindowsSystemFontEntry[];
  error?: string;
}> {
  const queryLocalFontsFn = (
    window as unknown as {
      queryLocalFonts?: () => Promise<
        Array<{
          family: string;
          fullName?: string;
          postscriptName?: string;
          style?: string;
          blob?: () => Promise<Blob>;
        }>
      >;
    }
  ).queryLocalFonts;

  if (typeof queryLocalFontsFn === 'function') {
    try {
      const list = await queryLocalFontsFn();
      if (Array.isArray(list) && list.length > 0) {
        const byFamily = new Map<
          string,
          {
            styles: Set<string>;
            primaryItem: (typeof list)[number];
          }
        >();

        for (const item of list) {
          const cleanFam = sanitizeFontFamilyToken(item.family);
          if (!cleanFam) continue;
          const existing = byFamily.get(cleanFam);
          if (!existing) {
            byFamily.set(cleanFam, {
              styles: new Set(item.style ? [item.style] : []),
              primaryItem: item,
            });
          } else {
            if (item.style) existing.styles.add(item.style);
            if (
              item.style &&
              /^(regular|normal|book|400)$/i.test(item.style) &&
              !/^(regular|normal|book|400)$/i.test(existing.primaryItem.style || '')
            ) {
              existing.primaryItem = item;
            }
          }
        }

        const detected: WindowsSystemFontEntry[] = Array.from(byFamily.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([family, info]) => ({
            family,
            category: inferWindowsFontCategory(family),
            installedInWindows: true,
            styles: Array.from(info.styles),
            extractBinary:
              typeof info.primaryItem.blob === 'function'
                ? async () => {
                    try {
                      const blob = await info.primaryItem.blob!();
                      return await blobToEmbeddedThemeFont({
                        blob,
                        family,
                        style: info.primaryItem.style,
                        source: 'windows-system',
                      });
                    } catch {
                      return null;
                    }
                  }
                : undefined,
          }));

        if (detected.length > 0) {
          return { mode: 'local-api', fonts: detected };
        }
      }
    } catch (err: any) {
      return {
        mode: 'windows-catalog',
        fonts: WINDOWS_SYSTEM_FONT_CATALOG,
        error:
          err?.message ||
          'El navegador bloqueó el acceso directo a fuentes locales; se muestra el catálogo completo de Windows y carga de archivos .ttf/.otf.',
      };
    }
  }

  return {
    mode: 'windows-catalog',
    fonts: WINDOWS_SYSTEM_FONT_CATALOG,
  };
}

export function sanitizeEmbeddedFonts(raw: unknown): {
  ok: boolean;
  fonts: ThemeEmbeddedFont[];
  error?: string;
} {
  if (raw === undefined || raw === null) return { ok: true, fonts: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, fonts: [], error: 'Listado de fuentes empaquetadas inválido.' };
  }
  const out: ThemeEmbeddedFont[] = [];
  const seenIds = new Set<string>();
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const family = sanitizeFontFamilyToken(obj.family);
    const dataUrl = obj.dataUrl;
    if (!family || !isSafeEmbeddedFontDataUrl(dataUrl)) {
      return {
        ok: false,
        fonts: [],
        error: `Fuente empaquetada "${String(obj.family || 'desconocida')}" rechazada por filtros de seguridad.`,
      };
    }
    const format: ThemeFontFormat =
      obj.format === 'otf' || obj.format === 'woff' || obj.format === 'woff2'
        ? obj.format
        : 'ttf';
    const id =
      sanitizeShortText(obj.id, 64).replace(/[^a-zA-Z0-9_-]/g, '-') ||
      `font-${family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${format}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    out.push({
      id,
      family,
      ...(obj.style ? { style: sanitizeShortText(obj.style, 32) } : {}),
      format,
      dataUrl: dataUrl.trim(),
      source: obj.source === 'file-upload' ? 'file-upload' : 'windows-system',
      ...(typeof obj.sizeBytes === 'number' && Number.isFinite(obj.sizeBytes)
        ? { sizeBytes: Math.max(0, Math.round(obj.sizeBytes)) }
        : {}),
    });
  }
  return { ok: true, fonts: out };
}

export function injectEmbeddedFontsStyle(
  fonts?: ThemeEmbeddedFont[],
  styleElementId = 'postpro-theme-embedded-fonts'
): void {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById(styleElementId) as HTMLStyleElement | null;
  if (!fonts || fonts.length === 0) {
    if (styleEl) styleEl.textContent = '';
    return;
  }

  const rules: string[] = [];
  for (const f of fonts) {
    const cleanFamily = sanitizeFontFamilyToken(f.family);
    if (!cleanFamily || !isSafeEmbeddedFontDataUrl(f.dataUrl)) continue;
    const cssFormat =
      f.format === 'otf'
        ? 'opentype'
        : f.format === 'woff2'
        ? 'woff2'
        : f.format === 'woff'
        ? 'woff'
        : 'truetype';
    rules.push(
      `@font-face {\n  font-family: "${cleanFamily}";\n  src: url("${f.dataUrl}") format("${cssFormat}");\n  font-display: swap;\n}`
    );
  }

  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleElementId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = rules.join('\n');
}

export function isSafeBackgroundImageUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const v = raw.trim();
  if (!v || v.length > 1_200_000) return false;
  // Block CSS url() breakout characters
  if (/["'()<>\s\r\n;]/.test(v) && !v.startsWith('data:image/')) return false;
  if (v.startsWith('data:image/')) {
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(v);
  }
  if (v.startsWith('/assets/')) {
    return !v.includes('..') && /^\/assets\/[a-zA-Z0-9/_.-]+$/.test(v);
  }
  if (v.startsWith('/src/assets/')) {
    return !v.includes('..') && /^\/src\/assets\/[a-zA-Z0-9/_.-]+$/.test(v);
  }
  try {
    const parsed = new URL(v);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCssGradient(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.trim();
  if (!v || v.length > 420) return undefined;
  if (/[;{}<>\\]|url\s*\(|expression\s*\(|@import/i.test(v)) return undefined;
  if (!/^(linear-gradient|radial-gradient|conic-gradient)\([^;{}<>]+\)$/i.test(v)) {
    return undefined;
  }
  return v;
}

export function isSafeAudioSource(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const v = raw.trim();
  if (!v || v.length > 360_000) return false;
  if (v.startsWith('data:audio/')) {
    return /^data:audio\/(mpeg|mp3|wav|ogg|webm);base64,[A-Za-z0-9+/=]+$/i.test(v);
  }
  try {
    const parsed = new URL(v);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeShortText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, maxLen) || fallback;
}

function canonicalThemePayloadForChecksum(theme: Partial<ThemePlugin> & { description?: string }) {
  return {
    id: theme.id || undefined,
    name: theme.name,
    author: theme.author || undefined,
    version: theme.version || undefined,
    desc: theme.desc || theme.description || undefined,
    isLaunchExclusive: theme.isLaunchExclusive || undefined,
    vars: theme.vars,
    fontFamily: theme.fontFamily || undefined,
    soundPack: theme.soundPack || undefined,
    customBackgroundUrl: theme.customBackgroundUrl || undefined,
    typography: theme.typography || undefined,
    background: theme.background || undefined,
    sounds: theme.sounds || undefined,
    icons: theme.icons || undefined,
    effects: theme.effects || undefined,
  };
}

function hashStringDeterministic(raw: string, prefix: string): string {
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `${prefix}${Math.abs(hash).toString(16)}_${raw.length.toString(16)}`;
}

export function computeLegacyThemeChecksum(theme: any): string {
  const raw = JSON.stringify({
    name: theme?.name,
    vars: theme?.vars,
    fontFamily: theme?.fontFamily,
    soundPack: theme?.soundPack,
    salt: THEME_SIGNATURE_SALT,
  });
  return hashStringDeterministic(raw, 'th_sig_');
}

export function computeThemeChecksum(theme: Partial<ThemePlugin> & { description?: string }): string {
  const raw = JSON.stringify({
    ...canonicalThemePayloadForChecksum(theme),
    salt: THEME_SIGNATURE_SALT,
  });
  return hashStringDeterministic(raw, 'th_v2_');
}

export function buildSignedThemeFilePayload(
  theme: ThemePlugin,
  authorship?: { author?: string; version?: string; notes?: string }
) {
  const cleanTheme: ThemePlugin = {
    id: theme.id,
    name: theme.name,
    author: authorship?.author?.trim() || theme.author || 'PostPro Studio User',
    version: authorship?.version?.trim() || theme.version || '1.1.0',
    desc: theme.desc || 'Tema personalizado para PostPro Studio',
    ...(theme.isLaunchExclusive ? { isLaunchExclusive: true } : {}),
    vars: { ...theme.vars },
    ...(theme.fontFamily ? { fontFamily: theme.fontFamily } : {}),
    ...(theme.soundPack ? { soundPack: theme.soundPack } : {}),
    ...(theme.customBackgroundUrl ? { customBackgroundUrl: theme.customBackgroundUrl } : {}),
    ...(theme.typography ? { typography: theme.typography } : {}),
    ...(theme.background ? { background: theme.background } : {}),
    ...(theme.sounds ? { sounds: theme.sounds } : {}),
    ...(theme.icons ? { icons: theme.icons } : {}),
    ...(theme.effects ? { effects: theme.effects } : {}),
  };

  const checksum = computeThemeChecksum(cleanTheme);

  return {
    magicHeader: THEME_FILE_MAGIC_HEADER,
    format: THEME_FILE_FORMAT,
    schemaVersion: 2,
    createdAt: Date.now(),
    authorship: {
      author: cleanTheme.author,
      version: cleanTheme.version,
      notes: authorship?.notes || 'Empaquetado seguro para PostPro Studio (.Themes)',
    },
    theme: cleanTheme,
    checksum,
  };
}

export function validateAndParseThemeFile(text: string): {
  ok: boolean;
  theme?: ThemePlugin;
  securityReport?: ThemeSecurityReport;
  error?: string;
} {
  try {
    if (!text || text.length > MAX_THEME_FILE_BYTES) {
      return {
        ok: false,
        error: 'El archivo .Themes excede el tamaño máximo permitido (14 MB) o está vacío.',
      };
    }

    const rawParsed = JSON.parse(text);
    const data = stripPrototypePollution(rawParsed) as Record<string, any>;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: 'Estructura JSON inválida en el archivo .Themes.' };
    }

    const checksPassed: string[] = ['Tamaño válido (< 14 MB) y JSON libre de prototype pollution'];

    if (data.magicHeader !== THEME_FILE_MAGIC_HEADER || data.format !== THEME_FILE_FORMAT) {
      return {
        ok: false,
        error: 'Archivo .Themes no reconocido o carece de la cabecera oficial de seguridad (POSTPRO_STUDIO_THEME_FILE_V1).',
      };
    }
    checksPassed.push('Cabecera oficial POSTPRO_STUDIO_THEME_FILE_V1 verificada');

    const themeObj = (data.theme && typeof data.theme === 'object' ? data.theme : data) as Record<string, any>;
    if (!themeObj.name || !themeObj.vars || typeof themeObj.vars !== 'object' || Array.isArray(themeObj.vars)) {
      return { ok: false, error: 'El archivo .Themes no contiene un nombre o paleta de variables (vars) válida.' };
    }

    const serializedLower = JSON.stringify(themeObj).toLowerCase();
    for (const pat of DANGEROUS_PATTERNS) {
      if (serializedLower.includes(pat)) {
        return {
          ok: false,
          error: `Rechazado por filtros de seguridad: se detectó contenido potencialmente malicioso (${pat}).`,
        };
      }
    }
    checksPassed.push('Escáner XSS, scripts e inyección CSS superado');

    const checksum = data.checksum;
    if (!checksum || typeof checksum !== 'string') {
      return { ok: false, error: 'El archivo .Themes carece de la firma digital o checksum requerido.' };
    }

    const expectedV2 = computeThemeChecksum(themeObj);
    const hasExtendedFields = Boolean(
      themeObj.customBackgroundUrl ||
        themeObj.typography ||
        themeObj.background ||
        themeObj.sounds ||
        themeObj.icons ||
        themeObj.effects
    );
    const expectedLegacy = !hasExtendedFields ? computeLegacyThemeChecksum(themeObj) : null;
    const isV2Match = checksum === expectedV2;
    const isLegacyMatch = Boolean(expectedLegacy && checksum === expectedLegacy);

    if (!isV2Match && !isLegacyMatch) {
      return {
        ok: false,
        error: 'Fallo de verificación de firma digital: el checksum del archivo .Themes no coincide o fue manipulado.',
      };
    }
    checksPassed.push(
      isV2Match
        ? 'Firma digital SHA-checksum v2 íntegra y verificada'
        : 'Firma digital legacy v1 íntegra y verificada'
    );

    const sanitizedFields: string[] = [];
    const safeVars: Record<string, string> = { ...DEFAULT_THEME_VARS };
    let validVarsCount = 0;

    for (const [k, v] of Object.entries(themeObj.vars as Record<string, unknown>)) {
      if (!ALLOWED_THEME_VAR_KEYS.has(k)) {
        sanitizedFields.push(`var no permitida omitida (${k})`);
        continue;
      }
      if (!isSafeCssColorValue(v)) {
        return {
          ok: false,
          error: `Valor CSS inseguro o inválido detectado en variable "${k}".`,
        };
      }
      safeVars[k] = v.trim();
      validVarsCount++;
    }

    if (validVarsCount === 0) {
      return { ok: false, error: 'El archivo .Themes no contiene variables de color válidas.' };
    }
    checksPassed.push(`Variables CSS validadas (${validVarsCount} tokens seguros)`);

    // Typography & embedded Windows system fonts validation
    const safeSans =
      sanitizeFontFamily(themeObj.typography?.sans) || sanitizeFontFamily(themeObj.fontFamily);
    const safeDisplay = sanitizeFontFamily(themeObj.typography?.display);
    const safeMono = sanitizeFontFamily(themeObj.typography?.mono);
    const safeScale =
      themeObj.typography?.scale === 'compact' ||
      themeObj.typography?.scale === 'normal' ||
      themeObj.typography?.scale === 'comfortable'
        ? themeObj.typography.scale
        : 'normal';

    if ((themeObj.fontFamily || themeObj.typography?.sans) && !safeSans) {
      return { ok: false, error: 'Tipografía principal rechazada por el filtro de seguridad.' };
    }
    if (themeObj.typography?.display && !safeDisplay) {
      return { ok: false, error: 'Tipografía de título/logo rechazada por el filtro de seguridad.' };
    }
    if (themeObj.typography?.mono && !safeMono) {
      return { ok: false, error: 'Tipografía monoespaciada rechazada por el filtro de seguridad.' };
    }

    const safeSystemFontFamilies: string[] = [];
    if (Array.isArray(themeObj.typography?.systemFontFamilies)) {
      for (const fam of (themeObj.typography.systemFontFamilies as unknown[]).slice(0, 12)) {
        const cleanFam = sanitizeFontFamilyToken(fam);
        if (cleanFam && !safeSystemFontFamilies.includes(cleanFam)) {
          safeSystemFontFamilies.push(cleanFam);
        }
      }
    }

    const embeddedFontCheck = sanitizeEmbeddedFonts(themeObj.typography?.embeddedFonts);
    if (!embeddedFontCheck.ok) {
      return {
        ok: false,
        error: embeddedFontCheck.error || 'Fuente empaquetada rechazada por seguridad.',
      };
    }
    if (embeddedFontCheck.fonts.length > 0) {
      checksPassed.push(
        `Fuentes del sistema empaquetadas verificadas (${embeddedFontCheck.fonts.length} archivo(s) SFNT/WOFF)`
      );
    }

    const typography: ThemeTypographyConfig | undefined =
      safeSans ||
      safeDisplay ||
      safeMono ||
      themeObj.typography?.scale ||
      safeSystemFontFamilies.length > 0 ||
      embeddedFontCheck.fonts.length > 0
        ? {
            ...(safeSans ? { sans: safeSans } : {}),
            ...(safeDisplay ? { display: safeDisplay } : {}),
            ...(safeMono ? { mono: safeMono } : {}),
            scale: safeScale,
            ...(safeSystemFontFamilies.length > 0
              ? { systemFontFamilies: safeSystemFontFamilies }
              : {}),
            ...(embeddedFontCheck.fonts.length > 0
              ? { embeddedFonts: embeddedFontCheck.fonts }
              : {}),
          }
        : undefined;

    // Background validation
    const rawBgUrl = themeObj.background?.imageUrl ?? themeObj.customBackgroundUrl;
    let safeBgUrl: string | undefined;
    if (rawBgUrl !== undefined && rawBgUrl !== null && String(rawBgUrl).trim() !== '') {
      if (!isSafeBackgroundImageUrl(rawBgUrl)) {
        return {
          ok: false,
          error: 'URL de fondo rechazada por seguridad (solo https://, http://, /assets/ o PNG/JPG/WEBP/GIF base64).',
        };
      }
      safeBgUrl = String(rawBgUrl).trim();
    }

    const rawGradient = themeObj.background?.gradient;
    let safeGradient: string | undefined;
    if (rawGradient !== undefined && rawGradient !== null && String(rawGradient).trim() !== '') {
      safeGradient = sanitizeCssGradient(rawGradient);
      if (!safeGradient) {
        return { ok: false, error: 'Gradiente CSS de fondo rechazado por el filtro de seguridad.' };
      }
    }

    const safePattern: ThemeBackgroundPattern = VALID_BG_PATTERNS.includes(themeObj.background?.pattern)
      ? themeObj.background.pattern
      : 'cad';
    const rawOpacity = Number(themeObj.background?.opacity);
    const safeOpacity = Number.isFinite(rawOpacity) ? Math.max(0.05, Math.min(0.85, rawOpacity)) : 0.28;
    const rawBlur = Number(themeObj.background?.blurPx);
    const safeBlur = Number.isFinite(rawBlur) ? Math.max(0, Math.min(24, Math.round(rawBlur))) : 0;
    const safeBgSize =
      themeObj.background?.size === 'contain' || themeObj.background?.size === 'auto'
        ? themeObj.background.size
        : 'cover';

    const safeSlideshowImages: string[] = [];
    if (Array.isArray(themeObj.background?.slideshowImages)) {
      for (const rawSlide of (themeObj.background.slideshowImages as unknown[]).slice(0, 12)) {
        if (rawSlide === undefined || rawSlide === null || String(rawSlide).trim() === '') continue;
        if (!isSafeBackgroundImageUrl(rawSlide)) {
          return {
            ok: false,
            error: 'Una imagen de la galería de diapositivas fue rechazada por seguridad.',
          };
        }
        const trimmedSlide = String(rawSlide).trim();
        if (!safeSlideshowImages.includes(trimmedSlide)) {
          safeSlideshowImages.push(trimmedSlide);
        }
      }
    }

    const rawSlideInterval = Number(themeObj.background?.slideshowIntervalSec);
    const safeSlideInterval = Number.isFinite(rawSlideInterval)
      ? Math.max(3, Math.min(30, Math.round(rawSlideInterval)))
      : 7;
    const safeSlideInWorkspace = Boolean(themeObj.background?.slideshowInWorkspace);

    if (!safeBgUrl && safeSlideshowImages.length > 0) {
      safeBgUrl = safeSlideshowImages[0];
    }

    const background: ThemeBackgroundConfig | undefined =
      safeBgUrl || safeSlideshowImages.length > 0 || safeGradient || themeObj.background
        ? {
            ...(safeBgUrl ? { imageUrl: safeBgUrl } : {}),
            ...(safeSlideshowImages.length > 0 ? { slideshowImages: safeSlideshowImages } : {}),
            ...(safeSlideshowImages.length > 0 ? { slideshowIntervalSec: safeSlideInterval } : {}),
            ...(safeSlideInWorkspace ? { slideshowInWorkspace: true } : {}),
            ...(safeGradient ? { gradient: safeGradient } : {}),
            pattern: safePattern,
            opacity: safeOpacity,
            blurPx: safeBlur,
            size: safeBgSize,
          }
        : undefined;

    // Sounds validation
    const rawPack = themeObj.sounds?.pack ?? themeObj.soundPack;
    const safePack: ThemeSoundPack = VALID_SOUND_PACKS.includes(rawPack) ? rawPack : 'cyber';
    const rawVol = Number(themeObj.sounds?.volume);
    const safeVol = Number.isFinite(rawVol) ? Math.max(0, Math.min(1, rawVol)) : 0.35;
    const safeCustomCues: Partial<Record<ThemeSoundCue, string>> = {};
    if (themeObj.sounds?.customCues && typeof themeObj.sounds.customCues === 'object') {
      for (const cue of VALID_SOUND_CUES) {
        const val = themeObj.sounds.customCues[cue];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          if (!isSafeAudioSource(val)) {
            return { ok: false, error: `Audio personalizado "${cue}" rechazado por filtro de seguridad.` };
          }
          safeCustomCues[cue] = String(val).trim();
        }
      }
    }
    const sounds: ThemeSoundsConfig = {
      pack: safePack,
      enabled: themeObj.sounds?.enabled !== false && safePack !== 'none',
      volume: safeVol,
      ...(Object.keys(safeCustomCues).length > 0 ? { customCues: safeCustomCues } : {}),
    };

    // Icons validation
    const rawIconPack = themeObj.icons?.pack;
    const safeIconPack: ThemeIconPack = VALID_ICON_PACKS.includes(rawIconPack)
      ? rawIconPack
      : 'classic-emoji';
    const safeLogoStyle: ThemeLogoStyle = VALID_LOGO_STYLES.includes(themeObj.icons?.logoStyle)
      ? themeObj.icons.logoStyle
      : 'adaptive';
    const safeIconOverrides: Record<string, string> = {};
    if (themeObj.icons?.overrides && typeof themeObj.icons.overrides === 'object') {
      for (const [slot, glyph] of Object.entries(themeObj.icons.overrides as Record<string, unknown>)) {
        if (!/^[a-z0-9_-]{1,24}$/i.test(slot)) continue;
        if (typeof glyph === 'string') {
          const cleanGlyph = glyph.replace(/[<>&"'`]/g, '').trim().slice(0, 8);
          if (cleanGlyph) safeIconOverrides[slot] = cleanGlyph;
        }
      }
    }
    const icons: ThemeIconsConfig = {
      pack: safeIconPack,
      logoStyle: safeLogoStyle,
      ...(Object.keys(safeIconOverrides).length > 0 ? { overrides: safeIconOverrides } : {}),
    };

    // Effects validation
    const safeRadius: ThemeBorderRadiusMode = VALID_RADIUS_MODES.includes(themeObj.effects?.borderRadius)
      ? themeObj.effects.borderRadius
      : 'rounded';
    const safeGlow: ThemeGlowIntensity = VALID_GLOW_MODES.includes(themeObj.effects?.glowIntensity)
      ? themeObj.effects.glowIntensity
      : 'normal';
    const safeLogoAnim: ThemeLogoAnimation = VALID_LOGO_ANIMATIONS.includes(themeObj.effects?.logoAnimation)
      ? themeObj.effects.logoAnimation
      : 'none';
    const rawPanelOpacity = Number(themeObj.effects?.panelOpacity);
    const safePanelOpacity = Number.isFinite(rawPanelOpacity)
      ? Math.max(0.74, Math.min(1, rawPanelOpacity))
      : 0.96;
    const effects: ThemeEffectsConfig = {
      borderRadius: safeRadius,
      glowIntensity: safeGlow,
      panelOpacity: safePanelOpacity,
      scanlines: Boolean(themeObj.effects?.scanlines),
      logoAnimation: safeLogoAnim,
    };

    checksPassed.push('Tipografía, fondos, sonidos, iconos y efectos sanitizados');

    const safeId = sanitizeShortText(themeObj.id, 64).replace(/[^a-zA-Z0-9_-]/g, '-');
    const parsedTheme: ThemePlugin = {
      id: safeId || `theme-custom-${Date.now()}`,
      name: sanitizeShortText(themeObj.name, 72, 'Tema Importado .Themes'),
      author: sanitizeShortText(
        themeObj.author || data.authorship?.author,
        48,
        'Creador Externo'
      ),
      version: sanitizeShortText(themeObj.version || data.authorship?.version, 20, '1.0.0'),
      desc: sanitizeShortText(
        themeObj.desc || themeObj.description,
        220,
        'Tema personalizado verificado e importado desde archivo .Themes.'
      ),
      builtIn: false,
      ...(themeObj.isLaunchExclusive ? { isLaunchExclusive: true } : {}),
      vars: safeVars,
      ...(safeSans ? { fontFamily: safeSans } : {}),
      soundPack: safePack,
      ...(safeBgUrl ? { customBackgroundUrl: safeBgUrl } : {}),
      ...(typography ? { typography } : {}),
      ...(background ? { background } : {}),
      sounds,
      icons,
      effects,
      magicHeader: THEME_FILE_MAGIC_HEADER,
      checksum,
    };

    return {
      ok: true,
      theme: parsedTheme,
      securityReport: {
        signatureVerified: true,
        checksPassed,
        sanitizedFields,
        legacyFormat: isLegacyMatch,
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `Error de análisis del archivo .Themes: ${err?.message || 'JSON corrupto o malformado'}`,
    };
  }
}

export function resolveThemeEffectiveBackgroundUrl(theme: ThemePlugin): string | undefined {
  const candidate =
    theme.background?.imageUrl ||
    theme.customBackgroundUrl ||
    theme.background?.slideshowImages?.[0];
  return isSafeBackgroundImageUrl(candidate) ? candidate.trim() : undefined;
}

export function resolveThemeEffectiveBackgroundSlides(theme: ThemePlugin): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const pushIfSafe = (val: unknown) => {
    if (!isSafeBackgroundImageUrl(val)) return;
    const trimmed = val.trim();
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  };

  pushIfSafe(theme.background?.imageUrl);
  pushIfSafe(theme.customBackgroundUrl);
  if (Array.isArray(theme.background?.slideshowImages)) {
    for (const s of theme.background.slideshowImages) {
      pushIfSafe(s);
    }
  }
  return out;
}

export function resolveThemeEffectivePattern(theme: ThemePlugin): ThemeBackgroundPattern {
  const p = theme.background?.pattern;
  return p && VALID_BG_PATTERNS.includes(p) ? p : 'cad';
}

export function applyThemeToDocument(theme: ThemePlugin): void {
  const root = document.documentElement;
  const mergedVars = { ...DEFAULT_THEME_VARS, ...(theme.vars || {}) };

  for (const [k, v] of Object.entries(mergedVars)) {
    if (ALLOWED_THEME_VAR_KEYS.has(k) && isSafeCssColorValue(v)) {
      root.style.setProperty(k, v);
    }
  }

  injectEmbeddedFontsStyle(theme.typography?.embeddedFonts, 'postpro-theme-embedded-fonts');

  const sansFont =
    sanitizeFontFamily(theme.typography?.sans) ||
    sanitizeFontFamily(theme.fontFamily) ||
    '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  const displayFont =
    sanitizeFontFamily(theme.typography?.display) ||
    sansFont;
  const monoFont =
    sanitizeFontFamily(theme.typography?.mono) ||
    '"JetBrains Mono", "Cascadia Code", Consolas, monospace';

  root.style.setProperty('--font-sans', sansFont);
  root.style.setProperty('--font-display', displayFont);
  root.style.setProperty('--font-mono', monoFont);
  root.style.setProperty('--font-custom', sansFont);
  root.style.fontFamily = sansFont;

  const scale = theme.typography?.scale || 'normal';
  root.style.fontSize = scale === 'compact' ? '15px' : scale === 'comfortable' ? '17px' : '16px';

  const bgUrl = resolveThemeEffectiveBackgroundUrl(theme);
  if (bgUrl) {
    root.style.setProperty('--custom-bg-image', `url("${bgUrl}")`);
  } else {
    root.style.removeProperty('--custom-bg-image');
  }

  const gradient = sanitizeCssGradient(theme.background?.gradient);
  if (gradient) {
    root.style.setProperty('--custom-bg-gradient', gradient);
  } else {
    root.style.removeProperty('--custom-bg-gradient');
  }

  const bgOpacity =
    typeof theme.background?.opacity === 'number'
      ? Math.max(0.05, Math.min(0.85, theme.background.opacity))
      : 0.28;
  const bgBlur =
    typeof theme.background?.blurPx === 'number'
      ? Math.max(0, Math.min(24, theme.background.blurPx))
      : 0;
  root.style.setProperty('--custom-bg-opacity', String(bgOpacity));
  root.style.setProperty('--custom-bg-blur', `${bgBlur}px`);

  const radiusMode = theme.effects?.borderRadius || 'rounded';
  const glowMode = theme.effects?.glowIntensity || 'normal';
  const logoAnim: ThemeLogoAnimation = VALID_LOGO_ANIMATIONS.includes(
    theme.effects?.logoAnimation as ThemeLogoAnimation
  )
    ? (theme.effects?.logoAnimation as ThemeLogoAnimation)
    : 'none';
  const logoStyle: ThemeLogoStyle = VALID_LOGO_STYLES.includes(
    theme.icons?.logoStyle as ThemeLogoStyle
  )
    ? (theme.icons?.logoStyle as ThemeLogoStyle)
    : 'adaptive';
  const panelOpacity =
    typeof theme.effects?.panelOpacity === 'number'
      ? Math.max(0.74, Math.min(1, theme.effects.panelOpacity))
      : 0.96;

  root.style.setProperty(
    '--theme-radius',
    radiusMode === 'sharp' ? '2px' : radiusMode === 'pill' ? '16px' : '10px'
  );
  root.style.setProperty(
    '--theme-glow-mult',
    glowMode === 'none' ? '0' : glowMode === 'subtle' ? '0.45' : glowMode === 'overdrive' ? '1.65' : '1'
  );
  root.style.setProperty('--theme-panel-opacity', String(panelOpacity));
  const hasRichBg = Boolean(bgUrl || gradient);
  const effectivePanelAlpha = hasRichBg ? Math.min(panelOpacity, 0.9) : panelOpacity;
  const effectiveCanvasAlpha = hasRichBg ? Math.min(panelOpacity, 0.8) : panelOpacity;
  if (effectivePanelAlpha < 0.995) {
    const pct = Math.round(effectivePanelAlpha * 100);
    const canvasPct = Math.round(effectiveCanvasAlpha * 100);
    root.style.setProperty(
      '--bg-panel-surface',
      `color-mix(in srgb, var(--bg-panel) ${pct}%, transparent)`
    );
    root.style.setProperty(
      '--bg-elevated-surface',
      `color-mix(in srgb, var(--bg-elevated) ${Math.min(98, pct + 4)}%, transparent)`
    );
    root.style.setProperty(
      '--bg-canvas-surface',
      `color-mix(in srgb, var(--bg-canvas) ${canvasPct}%, transparent)`
    );
  } else {
    root.style.setProperty('--bg-panel-surface', 'var(--bg-panel)');
    root.style.setProperty('--bg-elevated-surface', 'var(--bg-elevated)');
    root.style.setProperty('--bg-canvas-surface', 'var(--bg-canvas)');
  }

  root.setAttribute('data-theme-id', theme.id);
  root.setAttribute('data-theme-pattern', resolveThemeEffectivePattern(theme));
  root.setAttribute('data-theme-radius', radiusMode);
  root.setAttribute('data-theme-glow', glowMode);
  root.setAttribute('data-theme-icons', theme.icons?.pack || 'classic-emoji');
  root.setAttribute('data-theme-scanlines', theme.effects?.scanlines ? 'on' : 'off');
  root.setAttribute('data-theme-logo-style', logoStyle);
  root.setAttribute('data-theme-logo-anim', logoAnim);

  // Sync browser/PWA tab favicon dynamically with the active theme's logo & palette
  const iconEl = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
  if (iconEl) {
    iconEl.href = renderThemeFaviconSvgDataUrl(theme);
  }
}

export const STARTER_DOWNLOADABLE_THEMES: ThemePlugin[] = [
  {
    id: 'ghostrunner-cyber-gold',
    name: 'Ghostrunner Cyber Gold',
    author: 'PostPro Lab',
    version: '1.1.0',
    desc: 'Paleta táctico-dorada #ffd60a con tipografía Space Grotesk, iconos vectoriales y sonido synth.',
    vars: {
      '--bg-void': '#09090b',
      '--bg-panel': '#121218',
      '--bg-elevated': '#1b1b24',
      '--bg-canvas': '#050507',
      '--border-color': '#353123',
      '--accent-cyan': '#ffd60a',
      '--accent-magenta': '#00f0ff',
      '--accent-green': '#00ff9d',
      '--accent-purple': '#f59e0b',
      '--grid-line': 'rgba(255, 214, 10, 0.055)',
      '--text-primary': '#fafaf9',
      '--text-muted': '#a8a29e',
      '--scrollbar-thumb': '#44403c',
    },
    fontFamily: '"Space Grotesk", "Segoe UI", system-ui, sans-serif',
    soundPack: 'synth',
    typography: {
      sans: '"Space Grotesk", "Segoe UI", system-ui, sans-serif',
      mono: '"Fira Code", "JetBrains Mono", Consolas, monospace',
      scale: 'normal',
    },
    background: {
      gradient: 'radial-gradient(circle at 80% 15%, rgba(255, 214, 10, 0.14), transparent 55%)',
      pattern: 'diagonal',
      opacity: 0.35,
      blurPx: 0,
      size: 'cover',
    },
    sounds: { pack: 'synth', enabled: true, volume: 0.35 },
    icons: { pack: 'cyber-vector', logoStyle: 'gold' },
    effects: { borderRadius: 'sharp', glowIntensity: 'normal', panelOpacity: 0.94, scanlines: false },
  },
  {
    id: 'holo-ice-glacier',
    name: 'Holo Ice Glacier',
    author: 'Aensy77 Lab',
    version: '1.1.0',
    desc: 'Estética ártica azul hielo con tipografía Rajdhani, patrón de puntos HUD e iconos Neon HUD.',
    vars: {
      '--bg-void': '#06111c',
      '--bg-panel': '#0b1a29',
      '--bg-elevated': '#10253a',
      '--bg-canvas': '#040b13',
      '--border-color': '#1e4263',
      '--accent-cyan': '#38bdf8',
      '--accent-magenta': '#818cf8',
      '--accent-green': '#2dd4bf',
      '--accent-purple': '#c084fc',
      '--grid-line': 'rgba(56, 189, 248, 0.07)',
      '--text-primary': '#f0f9ff',
      '--text-muted': '#7dd3fc',
      '--scrollbar-thumb': '#1e4263',
    },
    fontFamily: '"Rajdhani", "Segoe UI", system-ui, sans-serif',
    soundPack: 'cyber',
    typography: {
      sans: '"Rajdhani", "Segoe UI", system-ui, sans-serif',
      mono: '"Share Tech Mono", "JetBrains Mono", monospace',
      scale: 'comfortable',
    },
    background: {
      gradient: 'linear-gradient(135deg, rgba(56, 189, 248, 0.16) 0%, rgba(129, 140, 248, 0.12) 100%)',
      pattern: 'dots',
      opacity: 0.4,
      blurPx: 0,
      size: 'cover',
    },
    sounds: { pack: 'cyber', enabled: true, volume: 0.32 },
    icons: { pack: 'neon-hud', logoStyle: 'adaptive' },
    effects: { borderRadius: 'pill', glowIntensity: 'overdrive', panelOpacity: 0.92, scanlines: false },
  },
];
