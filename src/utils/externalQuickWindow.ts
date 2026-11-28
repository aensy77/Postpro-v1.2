import type {
  BbTemplate,
  ExternalQuickWindowConfig,
  OpenDocument,
  TemplateSite,
  ThemePlugin,
} from '../types';
import {
  applySiteStructureToBbCode,
  compileTemplateText,
  toCleanBbCode,
} from './bbcode';

export const SAFE_QUICK_WINDOW_HOTKEYS: Array<{ combo: string; label: string }> = [
  { combo: 'Ctrl+Alt+Shift+P', label: 'Ctrl + Alt + Shift + P (Recomendado)' },
  { combo: 'Ctrl+Alt+Shift+O', label: 'Ctrl + Alt + Shift + O' },
  { combo: 'Ctrl+Alt+Shift+B', label: 'Ctrl + Alt + Shift + B' },
  { combo: 'Ctrl+Alt+F9', label: 'Ctrl + Alt + F9' },
  { combo: 'Alt+Shift+Space', label: 'Alt + Shift + Espacio' },
];

const RESERVED_SINGLE_OR_DUAL_COMBOS = new Set([
  'ctrl+c',
  'ctrl+v',
  'ctrl+x',
  'ctrl+a',
  'ctrl+z',
  'ctrl+y',
  'ctrl+s',
  'ctrl+n',
  'ctrl+t',
  'ctrl+w',
  'ctrl+r',
  'ctrl+f',
  'ctrl+p',
  'ctrl+k',
  'ctrl+tab',
  'ctrl+shift+tab',
  'ctrl+alt+delete',
  'ctrl+shift+esc',
  'ctrl+esc',
  'alt+tab',
  'alt+f4',
  'alt+space',
  'alt+shift',
  'ctrl+shift',
  'win+d',
  'win+e',
  'win+r',
  'win+l',
  'win+tab',
  'win+x',
  'win+i',
  'win+a',
  'win+s',
  'f11',
  'printscreen',
  'ctrl+shift+i',
  'ctrl+shift+j',
]);

export function normalizeHotkeyCombo(combo: string): string {
  const parts = (combo || '')
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  const hasCtrl = parts.some((p) => /^(ctrl|control|mod)$/i.test(p));
  const hasAlt = parts.some((p) => /^alt$/i.test(p));
  const hasShift = parts.some((p) => /^shift$/i.test(p));
  const key = parts.find((p) => !/^(ctrl|control|mod|alt|shift|meta|win|super)$/i.test(p));

  const out: string[] = [];
  if (hasCtrl) out.push('Ctrl');
  if (hasAlt) out.push('Alt');
  if (hasShift) out.push('Shift');
  if (key) {
    const up = key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1);
    out.push(up === ' ' || /^spacebar$/i.test(up) ? 'Space' : up);
  }
  return out.join('+');
}

export function validateExternalHotkey(combo: string): {
  ok: boolean;
  normalized: string;
  reason?: string;
} {
  const normalized = normalizeHotkeyCombo(combo);
  const parts = normalized.split('+').filter(Boolean);
  if (parts.length < 3) {
    return {
      ok: false,
      normalized,
      reason:
        'Usa al menos 2 teclas modificadoras (ej. Ctrl+Alt+..., Ctrl+Alt+Shift+... o Alt+Shift+...) para no chocar con atajos de Windows o del navegador.',
    };
  }
  const hasMod = parts.includes('Ctrl') || parts.includes('Alt');
  if (!hasMod) {
    return {
      ok: false,
      normalized,
      reason: 'Incluye Ctrl o Alt para que funcione como combinación especial externa.',
    };
  }
  const low = normalized.toLowerCase();
  if (RESERVED_SINGLE_OR_DUAL_COMBOS.has(low)) {
    return {
      ok: false,
      normalized,
      reason: `La combinación "${normalized}" está reservada por Windows o el navegador.`,
    };
  }
  return { ok: true, normalized };
}

export function formatHotkeyFromKeyboardEvent(e: KeyboardEvent): string | null {
  if (e.metaKey) return null; // Never bind Windows/Super key combos
  const rawKey = e.key;
  if (
    rawKey === 'Control' ||
    rawKey === 'Alt' ||
    rawKey === 'Shift' ||
    rawKey === 'Meta' ||
    rawKey === 'OS'
  ) {
    return null;
  }

  const mods: string[] = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');

  let keyName = rawKey;
  if (rawKey === ' ' || e.code === 'Space') keyName = 'Space';
  else if (rawKey.length === 1) keyName = rawKey.toUpperCase();
  else if (/^f\d{1,2}$/i.test(rawKey)) keyName = rawKey.toUpperCase();

  return [...mods, keyName].join('+');
}

export function matchesExternalHotkey(e: KeyboardEvent, combo: string): boolean {
  const normalized = normalizeHotkeyCombo(combo);
  if (!normalized) return false;
  const parts = normalized.split('+');
  const targetKey = parts[parts.length - 1];
  const needsCtrl = parts.includes('Ctrl');
  const needsAlt = parts.includes('Alt');
  const needsShift = parts.includes('Shift');

  if ((e.ctrlKey || e.metaKey) !== needsCtrl) return false;
  if (e.altKey !== needsAlt) return false;
  if (e.shiftKey !== needsShift) return false;

  const pressedKey =
    e.key === ' ' || e.code === 'Space'
      ? 'space'
      : e.key.toLowerCase();
  return pressedKey === targetKey.toLowerCase();
}

export function toElectronAccelerator(combo: string): string {
  const norm = normalizeHotkeyCombo(combo);
  return norm
    .split('+')
    .map((part) => (part === 'Ctrl' ? 'CommandOrControl' : part))
    .join('+');
}

export function inferSiteFromTemplate(
  tpl?: Pick<BbTemplate, 'id' | 'name' | 'site' | 'bodyPattern'> | null
): TemplateSite {
  if (!tpl) return 'zinfinal';
  if (tpl.site === 'identi' || tpl.site === 'zinfinal' || tpl.site === 'custom') {
    return tpl.site;
  }
  const lowerName = `${tpl.id} ${tpl.name}`.toLowerCase();
  if (lowerName.includes('identi')) return 'identi';
  if (lowerName.includes('zinfinal') || lowerName.includes('aensy')) return 'zinfinal';
  if (
    tpl.bodyPattern.includes('#80ffea') ||
    tpl.bodyPattern.includes('{{enlaces_identi}}')
  ) {
    return 'identi';
  }
  return 'zinfinal';
}

export interface CompiledOverlayDoc {
  docId: string;
  docName: string;
  dotColor: string;
  templateId: string;
  templateName: string;
  site: TemplateSite;
  compiledTitle: string;
  cleanBbCode: string;
  technicalInfo: string;
  context: Record<string, string>;
}

export function buildDocumentTechnicalInfoText(doc: OpenDocument): string {
  const rawReport = doc.mediainfoDetails?.rawReport?.trim();
  if (rawReport) return rawReport;

  const ctx = doc.context || {};
  const explicit = ctx.mediainfo_completo?.trim();
  if (explicit) return explicit;

  const lines: string[] = [];
  const pushLine = (label: string, val?: string) => {
    const trimmed = (val || '').trim();
    if (trimmed) lines.push(`${label}: ${trimmed}`);
  };

  if (ctx.media_type === 'game' || ctx.nombre_juego || ctx.plataforma) {
    pushLine('Juego', ctx.nombre_juego || ctx.titulo);
    pushLine('Plataforma', ctx.plataforma);
    pushLine('Fecha de lanzamiento', ctx.fecha_lanzamiento);
    pushLine('Chipeo / Hack', ctx.chipeo_hack);
    pushLine('Peso', ctx.peso_archivo);
    pushLine('Requisitos mínimos', ctx.requisitos_minimos);
    pushLine('Requisitos recomendados', ctx.requisitos_recomendados);
  } else {
    pushLine('Título', ctx.titulo);
    pushLine('Formato / Fuente', ctx.fuente);
    pushLine('Resolución', ctx.resolucion);
    pushLine('Códec de Video', ctx.codec_video);
    pushLine('Duración', ctx.duracion);
    pushLine('Peso', ctx.peso_archivo);
    pushLine('Audio / Idiomas', ctx.audio_idiomas);
    pushLine('Subtítulos', ctx.subtitulos_info);
    if (ctx.video_info_bloque?.trim()) {
      lines.push('', '--- VIDEO ---', ctx.video_info_bloque.trim());
    }
    if (ctx.audio_info_bloque?.trim()) {
      lines.push('', '--- AUDIO ---', ctx.audio_info_bloque.trim());
    }
  }

  return lines.join('\n').trim();
}

export function compileDocumentForExternalOverlay(
  doc: OpenDocument,
  templates: BbTemplate[]
): CompiledOverlayDoc {
  const tpl = templates.find((t) => t.id === doc.templateId) || templates[0];
  const site = inferSiteFromTemplate(tpl);
  const rawTitle = doc.customTitle ?? tpl?.titlePattern ?? '{{titulo}}';
  const rawBody = doc.customBody ?? tpl?.bodyPattern ?? '';
  const styledBody = applySiteStructureToBbCode(rawBody, site, doc.context);
  const compiledTitle = compileTemplateText(rawTitle, doc.context)
    .replace(/\s{2,}/g, ' ')
    .trim();
  const compiledBody = compileTemplateText(styledBody, doc.context);
  const cleanBbCode = toCleanBbCode(compiledBody);
  const technicalInfo = buildDocumentTechnicalInfoText(doc);

  const contextSubset: Record<string, string> = {};
  for (const [k, v] of Object.entries(doc.context || {})) {
    if (typeof v === 'string' && v.trim() && v.length <= 24000) {
      contextSubset[k] = v;
    }
  }

  return {
    docId: doc.id,
    docName: doc.name,
    dotColor: doc.dotColor,
    templateId: doc.templateId,
    templateName: tpl?.name || 'Plantilla',
    site,
    compiledTitle,
    cleanBbCode,
    technicalInfo,
    context: contextSubset,
  };
}

export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export interface OverlaySnapshotPayload {
  updatedAt: number;
  activeDocId: string;
  docs: CompiledOverlayDoc[];
  theme: ThemePlugin;
  soundsMuted: boolean;
  config: ExternalQuickWindowConfig;
}

export const MINI_OVERLAY_CHANNEL = 'postpro_mini_overlay_sync_v1';

export function isElectronAppEnvironment(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /electron/i.test(navigator.userAgent || '');
}

export async function syncOverlaySnapshotToBackend(
  snapshot: OverlaySnapshotPayload
): Promise<void> {
  try {
    await fetch('/api/mini-overlay/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
    });
  } catch {
    // Silent if backend unreachable in static mode
  }
}

export async function fetchOverlaySnapshotFromBackend(): Promise<OverlaySnapshotPayload | null> {
  try {
    const res = await fetch('/api/mini-overlay/state');
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; state?: OverlaySnapshotPayload | null };
    return json?.ok && json.state ? json.state : null;
  } catch {
    return null;
  }
}

export async function sendOverlayCommandToBackend(command: {
  type: 'set-config' | 'select-doc' | 'expand' | 'collapse' | 'close-manual' | 'focus-main';
  payload?: Record<string, unknown>;
}): Promise<void> {
  try {
    await fetch('/api/mini-overlay/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...command, ts: Date.now() }),
    });
  } catch {
    // ignore
  }
}

export async function fetchPendingOverlayCommands(): Promise<
  Array<{ type: string; payload?: Record<string, unknown>; ts: number }>
> {
  try {
    const res = await fetch('/api/mini-overlay/commands');
    if (!res.ok) return [];
    const json = (await res.json()) as {
      ok?: boolean;
      commands?: Array<{ type: string; payload?: Record<string, unknown>; ts: number }>;
    };
    return Array.isArray(json?.commands) ? json.commands : [];
  } catch {
    return [];
  }
}
