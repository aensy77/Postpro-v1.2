import type { BbCodeColorPalette } from '../types';

export const SUGGESTED_COLOR_PALETTES: BbCodeColorPalette[] = [
  {
    id: 'pal-cyberpunk',
    name: 'Cyberpunk Neón',
    subtitle: 'Cian eléctrico, magenta vivo y verde terminal',
    source: 'suggested',
    title: '#00f0ff',
    heading: '#ff0055',
    accent: '#80ffea',
    footer: '#00ff9d',
    swatches: ['#00f0ff', '#ff0055', '#80ffea', '#00ff9d', '#a855f7'],
  },
  {
    id: 'pal-zinfinal',
    name: 'Zinfinal Clásico',
    subtitle: 'Azul acero elegante, azul real y verde cierre',
    source: 'suggested',
    title: '#3b82f6',
    heading: '#3366ff',
    accent: '#38bdf8',
    footer: '#33cc33',
    swatches: ['#244061', '#3366ff', '#3b82f6', '#38bdf8', '#33cc33'],
  },
  {
    id: 'pal-identi',
    name: 'Identi Aqua & Violeta',
    subtitle: 'Turquesa luminoso con violeta neón',
    source: 'suggested',
    title: '#80ffea',
    heading: '#a855f7',
    accent: '#33ccff',
    footer: '#33cc33',
    swatches: ['#80ffea', '#a855f7', '#9933ff', '#33ccff', '#33cc33'],
  },
  {
    id: 'pal-cinema-gold',
    name: 'Cine Dorado / Noir',
    subtitle: 'Ámbar cinematográfico y bronce cálido',
    source: 'suggested',
    title: '#fbbf24',
    heading: '#f59e0b',
    accent: '#fb923c',
    footer: '#fde047',
    swatches: ['#fbbf24', '#f59e0b', '#fb923c', '#fde047', '#fcd34d'],
  },
  {
    id: 'pal-crimson',
    name: 'Crimson / Thriller',
    subtitle: 'Rojo intenso y coral de alto impacto',
    source: 'suggested',
    title: '#f87171',
    heading: '#ef4444',
    accent: '#fb7185',
    footer: '#fda4af',
    swatches: ['#ef4444', '#f87171', '#f43f5e', '#fb7185', '#fda4af'],
  },
  {
    id: 'pal-emerald',
    name: 'Esmeralda / Sci-Fi',
    subtitle: 'Verde esmeralda y cian atmosférico',
    source: 'suggested',
    title: '#34d399',
    heading: '#10b981',
    accent: '#22d3ee',
    footer: '#6ee7b7',
    swatches: ['#10b981', '#34d399', '#06b6d4', '#22d3ee', '#6ee7b7'],
  },
  {
    id: 'pal-sakura',
    name: 'Anime Sakura & Índigo',
    subtitle: 'Rosa sakura vibrante con púrpura anime',
    source: 'suggested',
    title: '#f472b6',
    heading: '#ec4899',
    accent: '#a78bfa',
    footer: '#c084fc',
    swatches: ['#ec4899', '#f472b6', '#8b5cf6', '#a78bfa', '#c084fc'],
  },
  {
    id: 'pal-hires-audio',
    name: 'Audio Hi-Res / Studio',
    subtitle: 'Azul estudio, violeta master y verde lossless',
    source: 'suggested',
    title: '#38bdf8',
    heading: '#818cf8',
    accent: '#22d3ee',
    footer: '#4ade80',
    swatches: ['#38bdf8', '#818cf8', '#a855f7', '#22d3ee', '#4ade80'],
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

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
    h *= 60;
  }

  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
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
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

function normalizeReadableTextColor(
  r: number,
  g: number,
  b: number,
  minL: number,
  maxL: number,
  minSatIfChromatic = 0.48
): string {
  const { h, s, l } = rgbToHsl(r, g, b);
  const nextS = s >= 0.14 ? clamp(Math.max(s, minSatIfChromatic), 0, 0.95) : clamp(s, 0, 0.25);
  const nextL = clamp(l, minL, maxL);
  return hslToHex(h, nextS, nextL);
}

function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

function loadHtmlImage(src: string, useCrossOrigin: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => {
      reject(new Error('Tiempo de espera agotado al cargar portada'));
    }, 8500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('No se pudo cargar imagen'));
    };
    img.src = src;
  });
}

async function resolveReadableImageElement(url: string): Promise<HTMLImageElement | null> {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed.startsWith('data:image/svg+xml')) return null;

  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    try {
      return await loadHtmlImage(trimmed, false);
    } catch {
      return null;
    }
  }

  // Intentar carga directa con CORS anonymous primero
  try {
    const directImg = await loadHtmlImage(trimmed, true);
    const probe = document.createElement('canvas');
    probe.width = 4;
    probe.height = 4;
    const pCtx = probe.getContext('2d');
    if (pCtx) {
      pCtx.drawImage(directImg, 0, 0, 4, 4);
      pCtx.getImageData(0, 0, 4, 4);
      return directImg;
    }
  } catch {
    // Fallback al proxy local del servidor si el host remoto bloquea CORS
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const resp = await fetch('/api/image-data-uri', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { ok?: boolean; dataUri?: string };
        if (json.ok && json.dataUri) {
          return await loadHtmlImage(json.dataUri, false);
        }
      }
    } catch {
      // Ignorar fallo de proxy
    }
  }

  return null;
}

interface ColorBucket {
  sumR: number;
  sumG: number;
  sumB: number;
  count: number;
  avgH: number;
  avgS: number;
  avgL: number;
  score: number;
}

/**
 * Extrae una paleta armónica y legible para letras BBCode a partir de la portada del medio.
 */
export async function extractPaletteFromCoverUrl(
  coverUrl: string
): Promise<BbCodeColorPalette | null> {
  if (typeof document === 'undefined') return null;
  const img = await resolveReadableImageElement(coverUrl);
  if (!img) return null;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Map<string, { sumR: number; sumG: number; sumB: number; count: number }>();
    const fallbackNeutralBuckets = new Map<
      string,
      { sumR: number; sumG: number; sumB: number; count: number }
    >();

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const { h, s, l } = rgbToHsl(r, g, b);

      // Recolectar respaldo neutro por si la portada es totalmente blanco y negro
      if (l >= 0.22 && l <= 0.88) {
        const nKey = `${Math.floor(l * 6)}`;
        const prevN = fallbackNeutralBuckets.get(nKey) || { sumR: 0, sumG: 0, sumB: 0, count: 0 };
        prevN.sumR += r;
        prevN.sumG += g;
        prevN.sumB += b;
        prevN.count += 1;
        fallbackNeutralBuckets.set(nKey, prevN);
      }

      // Excluir negros casi puros y blancos quemados para priorizar los tonos de la portada
      if (l < 0.12 || l > 0.92) continue;

      const hBin = Math.floor(h / 15) % 24;
      const sBin = s < 0.2 ? 0 : s < 0.5 ? 1 : 2;
      const lBin = l < 0.38 ? 0 : l < 0.68 ? 1 : 2;
      const key = `${hBin}-${sBin}-${lBin}`;

      const prev = buckets.get(key) || { sumR: 0, sumG: 0, sumB: 0, count: 0 };
      prev.sumR += r;
      prev.sumG += g;
      prev.sumB += b;
      prev.count += 1;
      buckets.set(key, prev);
    }

    const candidates: ColorBucket[] = [];
    for (const bkt of buckets.values()) {
      const avgR = bkt.sumR / bkt.count;
      const avgG = bkt.sumG / bkt.count;
      const avgB = bkt.sumB / bkt.count;
      const { h, s, l } = rgbToHsl(avgR, avgG, avgB);
      const chromBoost = s < 0.14 ? 0.18 : 0.45 + s * 1.85;
      const lightBalance = 1 - Math.abs(l - 0.54) * 0.45;
      const score = bkt.count * chromBoost * lightBalance;
      candidates.push({
        sumR: avgR,
        sumG: avgG,
        sumB: avgB,
        count: bkt.count,
        avgH: h,
        avgS: s,
        avgL: l,
        score,
      });
    }

    candidates.sort((a, b) => b.score - a.score);

    const chosen: ColorBucket[] = [];
    for (const cand of candidates) {
      if (chosen.length >= 5) break;
      const tooClose = chosen.some((picked) => {
        const rgbDist = Math.hypot(
          cand.sumR - picked.sumR,
          cand.sumG - picked.sumG,
          cand.sumB - picked.sumB
        );
        const hDist = hueDistance(cand.avgH, picked.avgH);
        const bothChromatic = cand.avgS >= 0.18 && picked.avgS >= 0.18;
        return rgbDist < 62 || (bothChromatic && hDist < 26 && Math.abs(cand.avgL - picked.avgL) < 0.22);
      });
      if (!tooClose) {
        chosen.push(cand);
      }
    }

    // Si la portada es muy monocromática, completar con variaciones armónicas de la dominante
    if (chosen.length === 0) {
      const neutralSorted = Array.from(fallbackNeutralBuckets.values()).sort(
        (a, b) => b.count - a.count
      );
      if (neutralSorted.length === 0) return null;
      const base = neutralSorted[0];
      const avgR = base.sumR / base.count;
      const avgG = base.sumG / base.count;
      const avgB = base.sumB / base.count;
      const baseHex = normalizeReadableTextColor(avgR, avgG, avgB, 0.56, 0.78, 0.15);
      return {
        id: 'pal-cover-auto',
        name: 'Adaptada de la Portada',
        subtitle: 'Tonos Noir / Monocromo extraídos del póster',
        source: 'cover',
        title: '#e2e8f0',
        heading: baseHex,
        accent: '#94a3b8',
        footer: '#cbd5e1',
        swatches: ['#e2e8f0', baseHex, '#94a3b8', '#cbd5e1', '#64748b'],
      };
    }

    const primary = chosen[0];
    const secondary = chosen[1];
    const tertiary = chosen[2];
    const quaternary = chosen[3];

    const titleColor = normalizeReadableTextColor(
      primary.sumR,
      primary.sumG,
      primary.sumB,
      0.5,
      0.72,
      0.55
    );

    const headingColor = secondary
      ? normalizeReadableTextColor(
          secondary.sumR,
          secondary.sumG,
          secondary.sumB,
          0.54,
          0.76,
          0.62
        )
      : hslToHex(primary.avgH + 34, clamp(Math.max(primary.avgS, 0.65), 0.55, 0.92), 0.64);

    const accentColor = tertiary
      ? normalizeReadableTextColor(
          tertiary.sumR,
          tertiary.sumG,
          tertiary.sumB,
          0.56,
          0.8,
          0.55
        )
      : hslToHex(primary.avgH + 175, clamp(Math.max(primary.avgS, 0.6), 0.5, 0.88), 0.66);

    const footerColor = quaternary
      ? normalizeReadableTextColor(
          quaternary.sumR,
          quaternary.sumG,
          quaternary.sumB,
          0.58,
          0.82,
          0.58
        )
      : hslToHex(
          (secondary ? secondary.avgH : primary.avgH) + 120,
          clamp(Math.max(primary.avgS, 0.62), 0.55, 0.9),
          0.68
        );

    const swatches = Array.from(
      new Set([
        titleColor,
        headingColor,
        accentColor,
        footerColor,
        ...chosen.map((c) => normalizeReadableTextColor(c.sumR, c.sumG, c.sumB, 0.48, 0.78, 0.45)),
      ])
    ).slice(0, 5);

    while (swatches.length < 5) {
      swatches.push(
        hslToHex(primary.avgH + swatches.length * 48, 0.7, 0.65)
      );
    }

    return {
      id: 'pal-cover-auto',
      name: 'Adaptada de la Portada',
      subtitle: 'Colores armónicos extraídos automáticamente de la portada actual',
      source: 'cover',
      title: titleColor,
      heading: headingColor,
      accent: accentColor,
      footer: footerColor,
      swatches,
    };
  } catch {
    return null;
  }
}

/**
 * Aplica una paleta de 4 roles (título, encabezados, acentos, cierre) a todas las etiquetas
 * [color=...] existentes en el cuerpo BBCode, preservando bloques literales [code] y [jd].
 */
export function applyColorPaletteToBbCode(
  rawBody: string,
  palette: BbCodeColorPalette
): { nextBody: string; replacedCount: number } {
  if (!rawBody) return { nextBody: rawBody, replacedCount: 0 };

  // Proteger bloques [code]...[/code] y [jd]...[/jd] para no alterar contenido literal
  const placeholders: string[] = [];
  const maskedBody = rawBody.replace(
    /(\[code\][\s\S]*?\[\/code\]|\[(?:jd|jdownloader)(?:\s+[^\]]*)?\][\s\S]*?\[\/(?:jd|jdownloader)\])/gi,
    (match) => {
      const idx = placeholders.length;
      placeholders.push(match);
      return `__BB_PALETTE_LITERAL_${idx}__`;
    }
  );

  // Detectar el índice del bloque principal de encabezados para identificar el título inicial
  const firstSectionIdx = maskedBody.search(
    /\b(sinopsis|descripci[óo]n|info del [áa]lbum|info del artista|tracklist|ficha t[ée]cnica|v[íi]deo)\b/i
  );

  let replacedCount = 0;
  let seenFirstColor = false;

  const updated = maskedBody.replace(
    /\[color\s*=\s*([^\]]+)\]([\s\S]*?)\[\/color\]/gi,
    (full, _oldColor: string, inner: string, offset: number) => {
      const plainInner = inner
        .replace(/\[[^\]]+\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      let targetColor = palette.heading;

      if (
        /\{\{\s*call_to_action\s*\}\}|si te encant|si te gust|comparte y comenta|punt[úu]a el post|gracias por/i.test(
          plainInner
        )
      ) {
        targetColor = palette.footer;
      } else if (
        /\{\{\s*(?:servidores|enlaces_identi|enlaces_spoiler|enlaces_descarga|password)\s*\}\}|servidores|fuente:|cr[ée]ditos/i.test(
          plainInner
        ) &&
        !/^password$/i.test(plainInner)
      ) {
        targetColor = palette.accent;
      } else if (
        !seenFirstColor &&
        (firstSectionIdx === -1 || offset < firstSectionIdx) &&
        (/\{\{\s*(?:titulo|artista|album)\s*\}\}/i.test(plainInner) ||
          /\[size=(?:24|22|6|5)\]/i.test(full) ||
          offset < 260)
      ) {
        targetColor = palette.title;
      }

      seenFirstColor = true;
      replacedCount += 1;
      return `[color=${targetColor}]${inner}[/color]`;
    }
  );

  const restored = updated.replace(/__BB_PALETTE_LITERAL_(\d+)__/g, (_m, idxStr: string) => {
    const idx = Number(idxStr);
    return placeholders[idx] ?? '';
  });

  return { nextBody: restored, replacedCount };
}

/**
 * Ordena y etiqueta paletas sugeridas según el tipo de contenido y géneros del post.
 */
export function recommendPalettesForContext(params: {
  mediaType?: string;
  genres?: string;
  title?: string;
}): Array<BbCodeColorPalette & { recommended?: boolean }> {
  const hint = `${params.mediaType || ''} ${params.genres || ''} ${params.title || ''}`.toLowerCase();

  let topIds: string[] = ['pal-cyberpunk', 'pal-zinfinal'];

  if (params.mediaType === 'music' || /music|flac|mp3|album|álbum|soundtrack|ost|rock|pop|jazz/.test(hint)) {
    topIds = ['pal-hires-audio', 'pal-identi', 'pal-cyberpunk'];
  } else if (/anime|animaci[óo]n|animation|manga|shounen|isekai/.test(hint)) {
    topIds = ['pal-sakura', 'pal-cyberpunk', 'pal-identi'];
  } else if (/terror|horror|thriller|suspense|misterio|crimen|crime|accion|acción|action/.test(hint)) {
    topIds = ['pal-crimson', 'pal-cinema-gold', 'pal-cyberpunk'];
  } else if (/ciencia ficci[óo]n|sci-fi|fantas[íi]a|fantasy|aventura|adventure/.test(hint)) {
    topIds = ['pal-emerald', 'pal-cyberpunk', 'pal-identi'];
  } else if (/drama|romance|historia|history|cl[áa]sic|documental/.test(hint)) {
    topIds = ['pal-cinema-gold', 'pal-zinfinal', 'pal-emerald'];
  }

  const ordered = [
    ...topIds
      .map((id) => SUGGESTED_COLOR_PALETTES.find((p) => p.id === id))
      .filter((p): p is BbCodeColorPalette => Boolean(p))
      .map((p, idx) => ({ ...p, recommended: idx < 2 })),
    ...SUGGESTED_COLOR_PALETTES.filter((p) => !topIds.includes(p.id)).map((p) => ({
      ...p,
      recommended: false,
    })),
  ];

  return ordered;
}
