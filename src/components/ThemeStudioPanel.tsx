import React, { useEffect, useState } from 'react';
import type {
  ThemeBackgroundPattern,
  ThemeBorderRadiusMode,
  ThemeEmbeddedFont,
  ThemeGlowIntensity,
  ThemeIconPack,
  ThemeLogoAnimation,
  ThemeLogoStyle,
  ThemePlugin,
  ThemeSoundPack,
} from '../types';
import {
  buildFontStackFromSystemFamily,
  buildSignedThemeFilePayload,
  DEFAULT_THEME_VARS,
  FONT_DISPLAY_PRESETS,
  FONT_MONO_PRESETS,
  FONT_SANS_PRESETS,
  injectEmbeddedFontsStyle,
  isSafeBackgroundImageUrl,
  MAX_EMBEDDED_FONT_BYTES,
  MAX_THEME_FILE_BYTES,
  readFontFileAsEmbeddedFont,
  resolveThemeEffectiveBackgroundSlides,
  sanitizeCssGradient,
  sanitizeFontFamilyToken,
  scanWindowsInstalledFonts,
  WINDOWS_SYSTEM_FONT_CATALOG,
  type WindowsFontCategory,
  type WindowsSystemFontEntry,
} from '../utils/themeEngine';
import {
  playClickSound,
  playConfirmSound,
  playCopySound,
  playErrorSound,
  playThemeActivatedSound,
} from '../utils/themeSounds';
import { PostProLogo } from './PostProLogo';
import { ThemeIcon } from './ThemeIcon';

interface ThemeStudioPanelProps {
  initialTheme: ThemePlugin;
  soundsMuted: boolean;
  onSaveAndActivate: (theme: ThemePlugin) => void;
  onToast: (
    msg: string,
    type?: 'info' | 'success' | 'warning' | 'error',
    options?: { silent?: boolean }
  ) => void;
}

const COLOR_FIELDS: Array<{ key: string; label: string }> = [
  { key: '--bg-void', label: 'Fondo Principal' },
  { key: '--bg-panel', label: 'Fondo Paneles' },
  { key: '--bg-elevated', label: 'Barra Superior' },
  { key: '--bg-canvas', label: 'Fondo Lienzo' },
  { key: '--border-color', label: 'Bordes' },
  { key: '--accent-cyan', label: 'Acento Primario' },
  { key: '--accent-magenta', label: 'Acento Secundario' },
  { key: '--accent-green', label: 'Acento Éxito' },
  { key: '--accent-purple', label: 'Acento Púrpura' },
  { key: '--text-primary', label: 'Texto Principal' },
  { key: '--text-muted', label: 'Texto Atenuado' },
];

const GRADIENT_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Sin gradiente', value: '' },
  {
    label: 'Aura Cian / Magenta',
    value: 'radial-gradient(circle at 80% 15%, rgba(0, 240, 255, 0.16), transparent 55%)',
  },
  {
    label: 'Neón Sunset',
    value: 'linear-gradient(155deg, rgba(247, 37, 133, 0.16) 0%, rgba(76, 201, 240, 0.14) 100%)',
  },
  {
    label: 'Matrix Top Glow',
    value: 'radial-gradient(circle at 50% 0%, rgba(0, 255, 157, 0.14), transparent 65%)',
  },
  {
    label: 'Crimson Laser',
    value: 'radial-gradient(circle at 18% 12%, rgba(255, 42, 85, 0.16), transparent 55%)',
  },
  {
    label: 'Vice VI Leonida Sunset',
    value:
      'linear-gradient(155deg, rgba(255, 92, 168, 0.22) 0%, rgba(168, 85, 247, 0.16) 48%, rgba(255, 183, 3, 0.14) 100%)',
  },
];

export const ThemeStudioPanel: React.FC<ThemeStudioPanelProps> = ({
  initialTheme,
  soundsMuted,
  onSaveAndActivate,
  onToast,
}) => {
  const makeDraft = (src: ThemePlugin): ThemePlugin => ({
    ...src,
    id: src.builtIn ? `theme-custom-${Date.now()}` : src.id,
    name: src.builtIn ? `${src.name} (Personalizado)` : src.name,
    builtIn: false,
    version: src.version || '1.1.0',
    vars: { ...DEFAULT_THEME_VARS, ...(src.vars || {}) },
    typography: {
      sans: src.typography?.sans || src.fontFamily || FONT_SANS_PRESETS[0].value,
      display: src.typography?.display || src.typography?.sans || FONT_DISPLAY_PRESETS[0].value,
      mono: src.typography?.mono || FONT_MONO_PRESETS[0].value,
      scale: src.typography?.scale || 'normal',
      systemFontFamilies: src.typography?.systemFontFamilies
        ? [...src.typography.systemFontFamilies]
        : undefined,
      embeddedFonts: src.typography?.embeddedFonts
        ? src.typography.embeddedFonts.map((f) => ({ ...f }))
        : undefined,
    },
    background: {
      imageUrl: src.background?.imageUrl || src.customBackgroundUrl || '',
      slideshowImages: resolveThemeEffectiveBackgroundSlides(src),
      slideshowIntervalSec:
        typeof src.background?.slideshowIntervalSec === 'number'
          ? src.background.slideshowIntervalSec
          : 7,
      slideshowInWorkspace: Boolean(src.background?.slideshowInWorkspace),
      gradient: src.background?.gradient || '',
      pattern: src.background?.pattern || 'cad',
      opacity: typeof src.background?.opacity === 'number' ? src.background.opacity : 0.3,
      blurPx: typeof src.background?.blurPx === 'number' ? src.background.blurPx : 0,
      size: src.background?.size || 'cover',
    },
    sounds: {
      pack: src.sounds?.pack || src.soundPack || 'cyber',
      enabled: (src.sounds?.pack || src.soundPack || 'cyber') !== 'none',
      volume: typeof src.sounds?.volume === 'number' ? src.sounds.volume : 0.35,
    },
    icons: {
      pack: src.icons?.pack || 'classic-emoji',
      logoStyle: src.icons?.logoStyle || 'adaptive',
      overrides: src.icons?.overrides ? { ...src.icons.overrides } : undefined,
    },
    effects: {
      borderRadius: src.effects?.borderRadius || 'rounded',
      glowIntensity: src.effects?.glowIntensity || 'normal',
      panelOpacity: typeof src.effects?.panelOpacity === 'number' ? src.effects.panelOpacity : 0.96,
      scanlines: Boolean(src.effects?.scanlines),
      logoAnimation: src.effects?.logoAnimation || 'none',
    },
  });

  const [draft, setDraft] = useState<ThemePlugin>(() => makeDraft(initialTheme));
  const [newSlideUrl, setNewSlideUrl] = useState('');
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  // Windows System Fonts & .Themes packaging state
  const [systemFontsOpen, setSystemFontsOpen] = useState(true);
  const [systemFontsList, setSystemFontsList] = useState<WindowsSystemFontEntry[]>(
    () => WINDOWS_SYSTEM_FONT_CATALOG
  );
  const [systemFontsMode, setSystemFontsMode] = useState<'windows-catalog' | 'local-api'>(
    'windows-catalog'
  );
  const [scanningFonts, setScanningFonts] = useState(false);
  const [fontSearchQuery, setFontSearchQuery] = useState('');
  const [fontCategoryFilter, setFontCategoryFilter] = useState<'all' | WindowsFontCategory>('all');
  const [customWinFontName, setCustomWinFontName] = useState('');
  const [exportingThemes, setExportingThemes] = useState(false);

  useEffect(() => {
    setDraft(makeDraft(initialTheme));
    setPreviewSlideIdx(0);
    setNewSlideUrl('');
  }, [initialTheme.id]);

  // Inject @font-face preview for embedded system fonts while editing in Studio
  useEffect(() => {
    injectEmbeddedFontsStyle(
      draft.typography?.embeddedFonts,
      'postpro-theme-studio-preview-fonts'
    );
    return () => {
      injectEmbeddedFontsStyle([], 'postpro-theme-studio-preview-fonts');
    };
  }, [draft.typography?.embeddedFonts]);

  const draftSlides = resolveThemeEffectiveBackgroundSlides(draft);
  const safePreviewIdx = draftSlides.length > 0 ? previewSlideIdx % draftSlides.length : 0;

  useEffect(() => {
    if (draftSlides.length <= 1) return;
    const ms = Math.max(3, Math.min(30, draft.background?.slideshowIntervalSec ?? 7)) * 1000;
    const id = window.setInterval(() => {
      setPreviewSlideIdx((p) => (p + 1) % draftSlides.length);
    }, Math.min(ms, 5000));
    return () => window.clearInterval(id);
  }, [draftSlides.length, draft.background?.slideshowIntervalSec]);

  const updateVar = (key: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      vars: { ...prev.vars, [key]: value },
    }));
  };

  const addSlidesToDraft = (urls: string[]) => {
    const validUrls = urls.filter((u) => isSafeBackgroundImageUrl(u)).map((u) => u.trim());
    if (validUrls.length === 0) return;
    setDraft((prev) => {
      const existing = resolveThemeEffectiveBackgroundSlides(prev);
      const merged = [...existing];
      for (const u of validUrls) {
        if (!merged.includes(u) && merged.length < 12) merged.push(u);
      }
      const primary = prev.background?.imageUrl?.trim() || merged[0] || '';
      return {
        ...prev,
        customBackgroundUrl: primary,
        background: {
          ...prev.background,
          imageUrl: primary,
          slideshowImages: merged,
        },
      };
    });
  };

  const handleLocalBackgroundUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.currentTarget.value = '';
    if (files.length === 0) return;

    const validFiles: File[] = [];
    for (const file of files) {
      if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
        onToast(`Formato rechazado (${file.name}): solo PNG, JPG, WEBP o GIF.`, 'error');
        continue;
      }
      if (file.size > 1_200_000) {
        onToast(`"${file.name}" supera 1.2 MB. Usa una imagen más ligera o URL https://.`, 'warning');
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    const loadedDataUrls = await Promise.all(
      validFiles.map(
        (file) =>
          new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = typeof reader.result === 'string' ? reader.result : '';
              resolve(isSafeBackgroundImageUrl(dataUrl) ? dataUrl : null);
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    );

    const safeUrls = loadedDataUrls.filter((u): u is string => Boolean(u));
    if (safeUrls.length === 0) {
      onToast('Las imágenes no superaron el filtro de seguridad.', 'error');
      return;
    }

    addSlidesToDraft(safeUrls);
    onToast(
      safeUrls.length === 1
        ? 'Imagen añadida y verificada en la galería del tema'
        : `${safeUrls.length} imágenes añadidas y verificadas en la galería`,
      'success'
    );
  };

  const handleAddSlideUrl = () => {
    const trimmed = newSlideUrl.trim();
    if (!trimmed) return;
    if (!isSafeBackgroundImageUrl(trimmed)) {
      onToast(
        'URL rechazada por seguridad (usa https://, http://, /src/assets/... o sube un archivo local).',
        'error'
      );
      return;
    }
    addSlidesToDraft([trimmed]);
    setNewSlideUrl('');
    onToast('Imagen añadida a las diapositivas del tema', 'success');
  };

  const handleRemoveSlide = (idx: number) => {
    setDraft((prev) => {
      const current = resolveThemeEffectiveBackgroundSlides(prev);
      const next = current.filter((_, i) => i !== idx);
      const nextPrimary = next[0] || '';
      return {
        ...prev,
        customBackgroundUrl: nextPrimary || undefined,
        background: {
          ...prev.background,
          imageUrl: nextPrimary,
          slideshowImages: next,
        },
      };
    });
  };

  const handleSetPrimarySlide = (idx: number) => {
    setDraft((prev) => {
      const current = resolveThemeEffectiveBackgroundSlides(prev);
      const picked = current[idx];
      if (!picked) return prev;
      const reordered = [picked, ...current.filter((_, i) => i !== idx)];
      return {
        ...prev,
        customBackgroundUrl: picked,
        background: {
          ...prev.background,
          imageUrl: picked,
          slideshowImages: reordered,
        },
      };
    });
    setPreviewSlideIdx(0);
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    setDraft((prev) => {
      const current = [...resolveThemeEffectiveBackgroundSlides(prev)];
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= current.length) return prev;
      [current[idx], current[targetIdx]] = [current[targetIdx], current[idx]];
      const nextPrimary = current[0] || '';
      return {
        ...prev,
        customBackgroundUrl: nextPrimary,
        background: {
          ...prev.background,
          imageUrl: nextPrimary,
          slideshowImages: current,
        },
      };
    });
  };

  const handleScanWindowsFonts = async () => {
    if (scanningFonts) return;
    setScanningFonts(true);
    try {
      const res = await scanWindowsInstalledFonts();
      setSystemFontsList(res.fonts);
      setSystemFontsMode(res.mode);
      setSystemFontsOpen(true);
      if (res.mode === 'local-api') {
        onToast(
          `Detectadas ${res.fonts.length} tipografías instaladas en tu Windows (listas para usar y empaquetar en .Themes).`,
          'success'
        );
      } else if (res.error) {
        onToast(res.error, 'warning');
      } else {
        onToast(
          `Mostrando catálogo Windows (${res.fonts.length} fuentes). También puedes cargar archivos .ttf/.otf desde C:\\Windows\\Fonts.`,
          'info'
        );
      }
    } finally {
      setScanningFonts(false);
    }
  };

  const applySystemFontToSlot = async (
    rawFamily: string,
    slot: 'sans' | 'display' | 'mono',
    entry?: WindowsSystemFontEntry
  ) => {
    const family = sanitizeFontFamilyToken(rawFamily);
    if (!family) {
      onToast('Nombre de tipografía no válido.', 'error');
      return;
    }
    const stack = buildFontStackFromSystemFamily(family, slot);

    setDraft((prev) => {
      const prevFamilies = prev.typography?.systemFontFamilies || [];
      const exists = prevFamilies.some((f) => f.toLowerCase() === family.toLowerCase());
      const nextFamilies = exists ? prevFamilies : [...prevFamilies, family].slice(0, 12);
      return {
        ...prev,
        ...(slot === 'sans' ? { fontFamily: stack } : {}),
        typography: {
          ...prev.typography,
          [slot]: stack,
          systemFontFamilies: nextFamilies,
        },
      };
    });

    const slotLabel = slot === 'sans' ? 'UI Principal' : slot === 'display' ? 'Logo / Títulos' : 'Código';
    const alreadyEmbedded = (draft.typography?.embeddedFonts || []).some(
      (f) => f.family.toLowerCase() === family.toLowerCase()
    );

    if (!alreadyEmbedded && entry?.extractBinary) {
      const embeddedCount = draft.typography?.embeddedFonts?.length || 0;
      if (embeddedCount >= 6) {
        onToast(
          `Fuente "${family}" aplicada a ${slotLabel}. Límite de 6 fuentes binarias empaquetadas alcanzado (se guardará como referencia del sistema).`,
          'warning'
        );
        return;
      }
      const extracted = await entry.extractBinary();
      if (extracted) {
        setDraft((prev) => {
          const curEmbedded = prev.typography?.embeddedFonts || [];
          if (
            curEmbedded.length >= 6 ||
            curEmbedded.some((f) => f.id === extracted.id || f.family.toLowerCase() === extracted.family.toLowerCase())
          ) {
            return prev;
          }
          return {
            ...prev,
            typography: {
              ...prev.typography,
              embeddedFonts: [...curEmbedded, extracted],
            },
          };
        });
        onToast(
          `Fuente "${family}" aplicada a ${slotLabel} y empaquetada (.${extracted.format}) para exportar en .Themes.`,
          'success'
        );
        return;
      }
    }

    onToast(`Fuente del sistema "${family}" asignada a ${slotLabel}.`, 'success');
  };

  const handleApplyCustomWinFont = (slot: 'sans' | 'display' | 'mono') => {
    const clean = sanitizeFontFamilyToken(customWinFontName);
    if (!clean) {
      onToast('Escribe el nombre de una fuente instalada en Windows (ej: "Bahnschrift" o "Segoe Print").', 'warning');
      return;
    }
    const matchedEntry = systemFontsList.find(
      (e) => e.family.toLowerCase() === clean.toLowerCase()
    );
    void applySystemFontToSlot(clean, slot, matchedEntry);
  };

  const handleUploadSystemFontFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.currentTarget.value = '';
    if (files.length === 0) return;

    const currentEmbedded = draft.typography?.embeddedFonts || [];
    const remainingSlots = Math.max(0, 6 - currentEmbedded.length);
    if (remainingSlots === 0) {
      onToast('Máximo 6 archivos de fuente empaquetados por archivo .Themes.', 'warning');
      return;
    }

    const added: ThemeEmbeddedFont[] = [];
    for (const file of files.slice(0, remainingSlots)) {
      const res = await readFontFileAsEmbeddedFont(file);
      if (!res.ok || !res.font) {
        onToast(res.error || `No se pudo cargar "${file.name}".`, 'error');
        continue;
      }
      added.push(res.font);
    }

    if (added.length === 0) return;

    setDraft((prev) => {
      const prevEmbedded = prev.typography?.embeddedFonts || [];
      const mergedEmbedded = [...prevEmbedded];
      for (const f of added) {
        if (mergedEmbedded.length >= 6) break;
        if (!mergedEmbedded.some((ex) => ex.id === f.id || ex.family.toLowerCase() === f.family.toLowerCase())) {
          mergedEmbedded.push(f);
        }
      }
      const prevFamilies = prev.typography?.systemFontFamilies || [];
      const mergedFamilies = [...prevFamilies];
      for (const f of added) {
        if (!mergedFamilies.some((fam) => fam.toLowerCase() === f.family.toLowerCase()) && mergedFamilies.length < 12) {
          mergedFamilies.push(f.family);
        }
      }
      return {
        ...prev,
        typography: {
          ...prev.typography,
          systemFontFamilies: mergedFamilies,
          embeddedFonts: mergedEmbedded,
        },
      };
    });

    onToast(
      added.length === 1
        ? `Fuente "${added[0].family}" cargada y lista para empaquetar en .Themes (usa los botones UI / Título / Código para aplicarla).`
        : `${added.length} fuentes cargadas y listas para empaquetar en .Themes.`,
      'success'
    );
  };

  const handleRemoveSystemFontPackage = (family: string) => {
    const lower = family.toLowerCase();
    setDraft((prev) => {
      const nextFamilies = (prev.typography?.systemFontFamilies || []).filter(
        (f) => f.toLowerCase() !== lower
      );
      const nextEmbedded = (prev.typography?.embeddedFonts || []).filter(
        (f) => f.family.toLowerCase() !== lower
      );
      const startsWithFamily = (val?: string) => {
        if (!val) return false;
        const primary = val.split(',')[0].replace(/["']/g, '').trim().toLowerCase();
        return primary === lower;
      };
      const nextSans = startsWithFamily(prev.typography?.sans)
        ? FONT_SANS_PRESETS[0].value
        : prev.typography?.sans;
      const nextDisplay = startsWithFamily(prev.typography?.display)
        ? FONT_DISPLAY_PRESETS[0].value
        : prev.typography?.display;
      const nextMono = startsWithFamily(prev.typography?.mono)
        ? FONT_MONO_PRESETS[0].value
        : prev.typography?.mono;
      return {
        ...prev,
        fontFamily: nextSans,
        typography: {
          ...prev.typography,
          sans: nextSans,
          display: nextDisplay,
          mono: nextMono,
          systemFontFamilies: nextFamilies.length > 0 ? nextFamilies : undefined,
          embeddedFonts: nextEmbedded.length > 0 ? nextEmbedded : undefined,
        },
      };
    });
  };

  const buildCleanThemeForAction = (
    overrideEmbeddedFonts?: ThemeEmbeddedFont[],
    overrideSystemFamilies?: string[]
  ): ThemePlugin | null => {
    const bgUrl = draft.background?.imageUrl?.trim() || '';
    if (bgUrl && !isSafeBackgroundImageUrl(bgUrl)) {
      onToast(
        'La URL de fondo no es segura (solo https://, http://, /assets/ o PNG/JPG/WEBP/GIF).',
        'error'
      );
      return null;
    }
    const cleanSlides = resolveThemeEffectiveBackgroundSlides(draft).slice(0, 12);
    const effectivePrimary = bgUrl || cleanSlides[0] || '';
    const rawGrad = draft.background?.gradient?.trim() || '';
    const safeGrad = rawGrad ? sanitizeCssGradient(rawGrad) : undefined;
    if (rawGrad && !safeGrad) {
      onToast('El gradiente CSS contiene sintaxis no permitida.', 'error');
      return null;
    }

    const pack = draft.sounds?.pack || 'cyber';
    const finalEmbedded =
      overrideEmbeddedFonts !== undefined
        ? overrideEmbeddedFonts
        : draft.typography?.embeddedFonts;
    const finalSystemFamilies =
      overrideSystemFamilies !== undefined
        ? overrideSystemFamilies
        : draft.typography?.systemFontFamilies;

    return {
      ...draft,
      name: draft.name.trim() || 'Tema Personalizado',
      author: draft.author.trim() || 'Usuario PostPro',
      version: draft.version?.trim() || '1.1.0',
      desc: draft.desc.trim() || 'Tema personalizado creado en PostPro Theme Studio.',
      fontFamily: draft.typography?.sans,
      typography: {
        ...draft.typography,
        systemFontFamilies:
          finalSystemFamilies && finalSystemFamilies.length > 0
            ? finalSystemFamilies
            : undefined,
        embeddedFonts:
          finalEmbedded && finalEmbedded.length > 0 ? finalEmbedded : undefined,
      },
      soundPack: pack,
      customBackgroundUrl: effectivePrimary || undefined,
      background: {
        ...draft.background,
        imageUrl: effectivePrimary || undefined,
        slideshowImages: cleanSlides.length > 0 ? cleanSlides : undefined,
        slideshowIntervalSec: Math.max(3, Math.min(30, draft.background?.slideshowIntervalSec ?? 7)),
        slideshowInWorkspace: Boolean(draft.background?.slideshowInWorkspace),
        gradient: safeGrad,
      },
      sounds: {
        pack,
        enabled: pack !== 'none',
        volume: draft.sounds?.volume ?? 0.35,
      },
    };
  };

  const handleExportSignedThemesFile = async () => {
    if (exportingThemes) return;
    setExportingThemes(true);
    try {
      // Try auto-extracting binaries for any selected Windows system font that still lacks an embedded binary
      const workingEmbedded = [...(draft.typography?.embeddedFonts || [])];
      const workingFamilies = [...(draft.typography?.systemFontFamilies || [])];

      const candidateFamilies = new Set<string>(workingFamilies);
      for (const stackVal of [
        draft.typography?.sans,
        draft.typography?.display,
        draft.typography?.mono,
      ]) {
        if (!stackVal) continue;
        const primary = sanitizeFontFamilyToken(stackVal.split(',')[0].replace(/["']/g, '').trim());
        if (
          primary &&
          systemFontsList.some(
            (e) => e.installedInWindows && e.family.toLowerCase() === primary.toLowerCase()
          )
        ) {
          candidateFamilies.add(primary);
          if (!workingFamilies.some((f) => f.toLowerCase() === primary.toLowerCase())) {
            workingFamilies.push(primary);
          }
        }
      }

      for (const fam of candidateFamilies) {
        if (workingEmbedded.length >= 6) break;
        if (workingEmbedded.some((e) => e.family.toLowerCase() === fam.toLowerCase())) continue;
        const entry = systemFontsList.find(
          (item) => item.family.toLowerCase() === fam.toLowerCase() && item.extractBinary
        );
        if (entry?.extractBinary) {
          const extracted = await entry.extractBinary();
          if (extracted) {
            workingEmbedded.push(extracted);
          }
        }
      }

      if (
        workingEmbedded.length !== (draft.typography?.embeddedFonts?.length || 0) ||
        workingFamilies.length !== (draft.typography?.systemFontFamilies?.length || 0)
      ) {
        setDraft((prev) => ({
          ...prev,
          typography: {
            ...prev.typography,
            systemFontFamilies: workingFamilies.length > 0 ? workingFamilies : undefined,
            embeddedFonts: workingEmbedded.length > 0 ? workingEmbedded : undefined,
          },
        }));
      }

      const clean = buildCleanThemeForAction(workingEmbedded, workingFamilies);
      if (!clean) return;
      const payload = buildSignedThemeFilePayload(clean);
      const jsonStr = JSON.stringify(payload, null, 2);
      if (jsonStr.length > MAX_THEME_FILE_BYTES) {
        onToast(
          `El paquete .Themes supera el límite máximo (${Math.round(MAX_THEME_FILE_BYTES / 1_000_000)} MB). Quita alguna fuente pesada o imagen de fondo.`,
          'error'
        );
        return;
      }

      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = clean.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      a.download = `${safeName}.Themes`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      playCopySound(clean, soundsMuted);

      const embeddedCount = clean.typography?.embeddedFonts?.length || 0;
      const systemCount = clean.typography?.systemFontFamilies?.length || 0;
      if (embeddedCount > 0) {
        onToast(
          `Tema firmado y exportado como "${safeName}.Themes" con ${embeddedCount} fuente(s) del sistema empaquetadas.`,
          'success',
          { silent: true }
        );
      } else if (systemCount > 0) {
        onToast(
          `Tema firmado y exportado como "${safeName}.Themes" (${systemCount} fuente(s) del sistema referenciadas).`,
          'success',
          { silent: true }
        );
      } else {
        onToast(`Tema firmado y exportado como "${safeName}.Themes"`, 'success', { silent: true });
      }
    } finally {
      setExportingThemes(false);
    }
  };

  const handleSave = () => {
    const clean = buildCleanThemeForAction();
    if (!clean) return;
    onSaveAndActivate(clean);
  };

  const selectedSystemFamilies = Array.from(
    new Set([
      ...(draft.typography?.systemFontFamilies || []),
      ...(draft.typography?.embeddedFonts || []).map((f) => f.family),
    ])
  );

  const buildSystemOptionsForSlot = (
    slot: 'sans' | 'display' | 'mono',
    presets: Array<{ label: string; value: string }>,
    currentVal?: string
  ) => {
    const items = selectedSystemFamilies.map((fam) => ({
      family: fam,
      value: buildFontStackFromSystemFamily(fam, slot),
    }));
    if (
      currentVal &&
      !presets.some((p) => p.value === currentVal) &&
      !items.some((i) => i.value === currentVal)
    ) {
      const labelFam = currentVal.split(',')[0].replace(/["']/g, '').trim() || currentVal;
      items.unshift({ family: labelFam, value: currentVal });
    }
    return items;
  };

  const filteredSystemFonts = systemFontsList.filter((item) => {
    if (fontCategoryFilter !== 'all' && item.category !== fontCategoryFilter) return false;
    if (fontSearchQuery.trim()) {
      return item.family.toLowerCase().includes(fontSearchQuery.trim().toLowerCase());
    }
    return true;
  });

  return (
    <div className="space-y-4 min-w-0 overflow-x-hidden">
      {/* LIVE MINI PREVIEW */}
      <div
        className="rounded-xl border p-3.5 relative overflow-hidden"
        style={{
          backgroundColor: draft.vars['--bg-void'],
          borderColor: draft.vars['--border-color'],
          fontFamily: draft.typography?.sans,
          color: draft.vars['--text-primary'] || '#e2e8f0',
        }}
      >
        {draft.background?.gradient && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundImage: draft.background.gradient }}
          />
        )}
        {draftSlides.length > 0 && (
          <div
            className="absolute inset-0 bg-center bg-cover pointer-events-none transition-all duration-700"
            style={{
              backgroundImage: `url("${draftSlides[safePreviewIdx]}")`,
              opacity: draft.background?.opacity ?? 0.3,
              filter: draft.background?.blurPx ? `blur(${draft.background.blurPx}px)` : undefined,
            }}
          />
        )}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PostProLogo
              size={34}
              logoStyle={draft.icons?.logoStyle || 'adaptive'}
              logoAnimation={draft.effects?.logoAnimation || 'none'}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-mono" style={{ color: draft.vars['--accent-cyan'] }}>
                Vista Previa en Vivo · {draft.icons?.pack} · Audio: {draft.sounds?.pack}
              </div>
              <div
                className="text-sm font-extrabold mt-0.5 truncate"
                style={{ fontFamily: draft.typography?.display || draft.typography?.sans }}
              >
                {draft.name || 'Mi Tema'}
              </div>
              <div className="text-[11px] truncate" style={{ color: draft.vars['--text-muted'] || '#94a3b8' }}>
                {draft.desc}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border" style={{ backgroundColor: draft.vars['--bg-panel'], borderColor: draft.vars['--border-color'] }}>
            {(['covers', 'media', 'links', 'plugins', 'settings'] as const).map((slot) => (
              <span
                key={slot}
                className="w-6 h-6 rounded flex items-center justify-center border text-[11px]"
                style={{
                  backgroundColor: draft.vars['--bg-elevated'],
                  borderColor: draft.vars['--border-color'],
                  color: draft.vars['--accent-cyan'],
                }}
              >
                <ThemeIcon slot={slot} theme={draft} size={12} />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* METADATA */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-void border border-cyberBorder rounded-xl p-3">
        <div>
          <label className="block text-[10px] font-mono text-slate-400 mb-1">Nombre del Tema</label>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="w-full bg-panel text-white font-mono text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono text-slate-400 mb-1">Autor</label>
          <input
            type="text"
            value={draft.author}
            onChange={(e) => setDraft({ ...draft, author: e.target.value })}
            className="w-full bg-panel text-white font-mono text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono text-slate-400 mb-1">Versión</label>
          <input
            type="text"
            value={draft.version || '1.1.0'}
            onChange={(e) => setDraft({ ...draft, version: e.target.value })}
            className="w-full bg-panel text-white font-mono text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[10px] font-mono text-slate-400 mb-1">Descripción</label>
          <input
            type="text"
            value={draft.desc}
            onChange={(e) => setDraft({ ...draft, desc: e.target.value })}
            className="w-full bg-panel text-white text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
          />
        </div>
      </div>

      {/* COLORS */}
      <div className="bg-void border border-cyberBorder rounded-xl p-3 space-y-2">
        <div className="text-[10px] font-mono font-bold text-cyberCyan uppercase">
          🎨 Paleta de Colores
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {COLOR_FIELDS.map((cf) => {
            const val = draft.vars[cf.key] || '#00f0ff';
            const hexForPicker = /^#[0-9a-f]{6}$/i.test(val) ? val : '#00f0ff';
            return (
              <label
                key={cf.key}
                className="flex items-center gap-2 bg-panel border border-cyberBorder rounded-lg px-2 py-1.5 cursor-pointer"
              >
                <input
                  type="color"
                  value={hexForPicker}
                  onChange={(e) => updateVar(cf.key, e.target.value)}
                  className="w-5 h-5 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-200 font-semibold truncate">{cf.label}</div>
                  <div className="text-[9px] font-mono text-slate-400 truncate">{val}</div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* TYPOGRAPHY & ICONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="bg-void border border-cyberBorder rounded-xl p-3 space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[10px] font-mono font-bold text-cyberMagenta uppercase">
              🔤 Tipografía & Escala
            </div>
            <button
              type="button"
              onClick={() => setSystemFontsOpen((v) => !v)}
              className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold cursor-pointer shrink-0 ${
                systemFontsOpen
                  ? 'bg-cyberCyan/15 border-cyberCyan text-cyberCyan'
                  : 'bg-panel border-cyberBorder text-slate-300 hover:text-white'
              }`}
            >
              🖥️ Tipografías del sistema ({systemFontsList.length}) {systemFontsOpen ? '▾' : '▸'}
            </button>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Fuente Principal (UI)</label>
            <select
              value={draft.typography?.sans || FONT_SANS_PRESETS[0].value}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  fontFamily: e.target.value,
                  typography: { ...draft.typography, sans: e.target.value },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              {(() => {
                const sysOpts = buildSystemOptionsForSlot(
                  'sans',
                  FONT_SANS_PRESETS,
                  draft.typography?.sans
                );
                return sysOpts.length > 0 ? (
                  <optgroup label="🖥️ Tipografías del Sistema Seleccionadas">
                    {sysOpts.map((opt) => (
                      <option key={`sys-sans-${opt.family}`} value={opt.value}>
                        {opt.family} (Sistema)
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })()}
              <optgroup label="Presets de PostPro">
                {FONT_SANS_PRESETS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Fuente de Logo / Títulos (Display)</label>
            <select
              value={draft.typography?.display || FONT_DISPLAY_PRESETS[0].value}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  typography: { ...draft.typography, display: e.target.value },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              {(() => {
                const sysOpts = buildSystemOptionsForSlot(
                  'display',
                  FONT_DISPLAY_PRESETS,
                  draft.typography?.display
                );
                return sysOpts.length > 0 ? (
                  <optgroup label="🖥️ Tipografías del Sistema Seleccionadas">
                    {sysOpts.map((opt) => (
                      <option key={`sys-display-${opt.family}`} value={opt.value}>
                        {opt.family} (Sistema)
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })()}
              <optgroup label="Presets Display">
                {FONT_DISPLAY_PRESETS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Fuente Monoespaciada (Código/BBCode)</label>
            <select
              value={draft.typography?.mono || FONT_MONO_PRESETS[0].value}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  typography: { ...draft.typography, mono: e.target.value },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              {(() => {
                const sysOpts = buildSystemOptionsForSlot(
                  'mono',
                  FONT_MONO_PRESETS,
                  draft.typography?.mono
                );
                return sysOpts.length > 0 ? (
                  <optgroup label="🖥️ Tipografías del Sistema Seleccionadas">
                    {sysOpts.map((opt) => (
                      <option key={`sys-mono-${opt.family}`} value={opt.value}>
                        {opt.family} (Sistema)
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })()}
              <optgroup label="Presets Monoespaciados">
                {FONT_MONO_PRESETS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Tamaño Base</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['compact', 'normal', 'comfortable'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, typography: { ...draft.typography, scale: sc } })
                  }
                  className={`py-1 rounded border text-[10px] font-mono cursor-pointer ${
                    (draft.typography?.scale || 'normal') === sc
                      ? 'bg-cyberMagenta/20 border-cyberMagenta text-cyberMagenta font-bold'
                      : 'bg-panel border-cyberBorder text-slate-300'
                  }`}
                >
                  {sc === 'compact' ? 'Compacto' : sc === 'comfortable' ? 'Amplio' : 'Normal'}
                </button>
              ))}
            </div>
          </div>

        </div>

        <div className="bg-void border border-cyberBorder rounded-xl p-3 space-y-2.5 min-w-0">
          <div className="text-[10px] font-mono font-bold text-cyberGreen uppercase">
            🔊 Sonidos, Iconos & Logo Principal
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Pack de Sonidos</label>
              <select
                value={draft.sounds?.pack || 'cyber'}
                onChange={(e) => {
                  const pack = e.target.value as ThemeSoundPack;
                  const nextDraft = {
                    ...draft,
                    soundPack: pack,
                    sounds: { ...draft.sounds, pack, enabled: pack !== 'none' },
                  };
                  setDraft(nextDraft);
                  playThemeActivatedSound(nextDraft, false);
                }}
                className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
              >
                <option value="vice">Vice VI Sunset Synth (Exclusivo)</option>
                <option value="cyber">Cyberpunk Neon (Sintetizador)</option>
                <option value="retro">Retro 8-Bit Arcade</option>
                <option value="matrix">Matrix Terminal</option>
                <option value="synth">Synthwave Analógico</option>
                <option value="minimal">Minimal Suave</option>
                <option value="none">Silenciado (Sin sonido)</option>
              </select>
            </div>
            <button
              type="button"
              data-sound-custom="true"
              onClick={() => playConfirmSound(draft, false)}
              className="px-2.5 py-1.5 rounded-lg bg-cyberGreen/15 hover:bg-cyberGreen/25 border border-cyberGreen/60 text-cyberGreen font-mono text-[10px] font-bold cursor-pointer shrink-0"
            >
              🔊 Probar
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-sound-custom="true"
              onClick={() => playClickSound(draft, false)}
              className="px-2 py-1 rounded bg-panel hover:bg-elevated border border-cyberBorder text-slate-300 font-mono text-[10px] cursor-pointer"
            >
              • Click
            </button>
            <button
              type="button"
              data-sound-custom="true"
              onClick={() => playConfirmSound(draft, false)}
              className="px-2 py-1 rounded bg-panel hover:bg-elevated border border-cyberGreen/40 text-cyberGreen font-mono text-[10px] cursor-pointer"
            >
              ✔ Confirmar
            </button>
            <button
              type="button"
              data-sound-custom="true"
              onClick={() => playErrorSound(draft, false)}
              className="px-2 py-1 rounded bg-panel hover:bg-elevated border border-rose-500/40 text-rose-400 font-mono text-[10px] cursor-pointer"
            >
              ✕ Error
            </button>
            <button
              type="button"
              data-sound-custom="true"
              onClick={() => playThemeActivatedSound(draft, false)}
              className="px-2 py-1 rounded bg-panel hover:bg-elevated border border-cyberMagenta/40 text-cyberMagenta font-mono text-[10px] cursor-pointer"
            >
              ♪ Tema
            </button>
          </div>
          <div>
            <label className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
              <span>Volumen de Sonidos</span>
              <span className="text-cyberCyan">{Math.round((draft.sounds?.volume ?? 0.35) * 100)}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((draft.sounds?.volume ?? 0.35) * 100)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sounds: {
                    ...draft.sounds,
                    pack: draft.sounds?.pack || 'cyber',
                    volume: Number(e.target.value) / 100,
                  },
                })
              }
              className="w-full accent-[var(--accent-cyan)] cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Pack de Iconos</label>
            <select
              value={draft.icons?.pack || 'classic-emoji'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  icons: { ...draft.icons, pack: e.target.value as ThemeIconPack },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              <option value="vice-leonida">Vice VI Leonida (Vector Sunset)</option>
              <option value="classic-emoji">Clásico Emoji (Original)</option>
              <option value="cyber-vector">Cyber Vector (Lucide HD)</option>
              <option value="neon-hud">Neon HUD (Vector Luminoso)</option>
              <option value="minimal-mono">Minimalista Monoespaciado (◈ ⌘)</option>
              <option value="retro-pixel">Retro Terminal Tags ([IMG] [API])</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Icono Principal App</label>
              <select
                value={draft.icons?.logoStyle || 'adaptive'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    icons: {
                      ...draft.icons,
                      pack: draft.icons?.pack || 'classic-emoji',
                      logoStyle: e.target.value as ThemeLogoStyle,
                    },
                  })
                }
                className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2 py-1.5 border border-cyberBorder cursor-pointer"
              >
                <option value="adaptive">PostPro Adaptativo</option>
                <option value="vice-vi">Vice VI Leonida</option>
                <option value="cyber">Cyber Prism</option>
                <option value="crimson">Crimson Core</option>
                <option value="matrix">Matrix Node</option>
                <option value="violet">Synth Violet</option>
                <option value="gold">Cyber Gold</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Animación Logo Superior</label>
              <select
                value={draft.effects?.logoAnimation || 'none'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    effects: { ...draft.effects, logoAnimation: e.target.value as ThemeLogoAnimation },
                  })
                }
                className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2 py-1.5 border border-cyberBorder cursor-pointer"
              >
                <option value="none">Sin animación</option>
                <option value="vice-shimmer">Vice Sunset Shimmer</option>
                <option value="pulse-neon">Pulso Neón Suave</option>
                <option value="orbit-glow">Órbita Luminosa</option>
              </select>
            </div>
          </div>
        </div>

        {systemFontsOpen && (
          <div className="md:col-span-2 bg-void border border-cyberCyan/45 rounded-xl p-3 space-y-2.5 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono font-bold text-cyberCyan uppercase">
                  🖥️ Tipografías del Sistema (Windows)
                </span>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-panel border border-cyberBorder text-slate-300">
                  {systemFontsMode === 'local-api'
                    ? `✔ ${systemFontsList.length} fuentes Windows detectadas`
                    : `Catálogo Windows (${systemFontsList.length})`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={scanningFonts}
                  onClick={handleScanWindowsFonts}
                  className="px-2.5 py-1 rounded-lg bg-cyberCyan/15 hover:bg-cyberCyan/25 border border-cyberCyan/60 text-cyberCyan font-mono text-[10px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {scanningFonts ? '⏳ Escaneando Windows...' : '🔍 Detectar Fuentes de Mi Windows'}
                </button>
                <label
                  title={`Carga archivos .ttf, .otf, .woff o .woff2 desde C:\\Windows\\Fonts (máx. ${Math.round(
                    MAX_EMBEDDED_FONT_BYTES / 100_000
                  ) / 10} MB c/u)`}
                  className="px-2.5 py-1 rounded-lg bg-cyberMagenta/15 hover:bg-cyberMagenta/25 border border-cyberMagenta/60 text-cyberMagenta font-mono text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <span>📁 Cargar .ttf / .otf / .woff2</span>
                  <input
                    type="file"
                    multiple
                    accept=".ttf,.otf,.woff,.woff2"
                    onChange={handleUploadSystemFontFiles}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-snug">
              Las fuentes detectadas o cargadas desde <code className="text-slate-300">C:\Windows\Fonts</code> se empaquetan dentro del archivo <code className="text-cyberMagenta">.Themes</code> al exportar para verse igual en cualquier equipo.
            </p>

            <div className="flex flex-col md:flex-row md:items-center gap-2 min-w-0">
              <input
                type="text"
                value={fontSearchQuery}
                onChange={(e) => setFontSearchQuery(e.target.value)}
                placeholder="Buscar fuente (Segoe UI, Impact, Consolas, Bahnschrift...)"
                className="w-full md:flex-1 min-w-0 bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
              />
              <div className="flex flex-wrap gap-1 shrink-0">
                {(
                  [
                    { id: 'all', label: 'Todas' },
                    { id: 'sans', label: 'Sans' },
                    { id: 'display', label: 'Título' },
                    { id: 'mono', label: 'Mono' },
                    { id: 'serif', label: 'Serif' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFontCategoryFilter(cat.id)}
                    className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                      fontCategoryFilter === cat.id
                        ? 'bg-cyberCyan/20 border-cyberCyan text-cyberCyan font-bold'
                        : 'bg-panel border-cyberBorder text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-52 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-1.5 pr-1">
              {filteredSystemFonts.length > 0 ? (
                filteredSystemFonts.map((entry) => {
                  const isEmbedded = (draft.typography?.embeddedFonts || []).some(
                    (ef) => ef.family.toLowerCase() === entry.family.toLowerCase()
                  );
                  const isSelected = selectedSystemFamilies.some(
                    (f) => f.toLowerCase() === entry.family.toLowerCase()
                  );
                  return (
                    <div
                      key={entry.family}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 min-w-0 ${
                        isSelected
                          ? 'bg-cyberCyan/10 border-cyberCyan/50'
                          : 'bg-panel/80 border-cyberBorder/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className="text-xs text-white truncate"
                          style={{ fontFamily: `"${entry.family}", sans-serif` }}
                        >
                          {entry.family}
                        </div>
                        <div className="text-[9px] font-mono text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span>{entry.category}</span>
                          {entry.installedInWindows && (
                            <span className="text-cyberGreen">· Windows local</span>
                          )}
                          {isEmbedded && (
                            <span className="text-cyberMagenta font-bold">· 📦 Empaquetada</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void applySystemFontToSlot(entry.family, 'sans', entry)}
                          title="Aplicar como Fuente Principal (UI)"
                          className="px-1.5 py-0.5 rounded bg-void hover:bg-cyberCyan/20 border border-cyberBorder hover:border-cyberCyan text-[9px] font-mono text-cyberCyan cursor-pointer"
                        >
                          UI
                        </button>
                        <button
                          type="button"
                          onClick={() => void applySystemFontToSlot(entry.family, 'display', entry)}
                          title="Aplicar a Logo y Títulos"
                          className="px-1.5 py-0.5 rounded bg-void hover:bg-cyberMagenta/20 border border-cyberBorder hover:border-cyberMagenta text-[9px] font-mono text-cyberMagenta cursor-pointer"
                        >
                          Título
                        </button>
                        <button
                          type="button"
                          onClick={() => void applySystemFontToSlot(entry.family, 'mono', entry)}
                          title="Aplicar a Código / BBCode"
                          className="px-1.5 py-0.5 rounded bg-void hover:bg-cyberGreen/20 border border-cyberBorder hover:border-cyberGreen text-[9px] font-mono text-cyberGreen cursor-pointer"
                        >
                          Código
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="md:col-span-2 text-[10px] text-slate-400 py-3 text-center">
                  No hay fuentes que coincidan con "{fontSearchQuery}". Puedes escribir el nombre exacto abajo.
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 pt-2 border-t border-cyberBorder/60 min-w-0">
              <input
                type="text"
                value={customWinFontName}
                onChange={(e) => setCustomWinFontName(e.target.value)}
                placeholder="Nombre exacto de fuente Windows (ej: Bahnschrift, Segoe Print)..."
                className="w-full sm:flex-1 min-w-0 bg-panel text-slate-100 font-mono text-[11px] rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleApplyCustomWinFont('sans')}
                  className="px-2.5 py-1 rounded-lg bg-panel hover:bg-elevated border border-cyberBorder hover:border-cyberCyan text-[10px] font-mono text-cyberCyan cursor-pointer"
                >
                  + UI
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyCustomWinFont('display')}
                  className="px-2.5 py-1 rounded-lg bg-panel hover:bg-elevated border border-cyberBorder hover:border-cyberMagenta text-[10px] font-mono text-cyberMagenta cursor-pointer"
                >
                  + Título
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyCustomWinFont('mono')}
                  className="px-2.5 py-1 rounded-lg bg-panel hover:bg-elevated border border-cyberBorder hover:border-cyberGreen text-[10px] font-mono text-cyberGreen cursor-pointer"
                >
                  + Código
                </button>
              </div>
            </div>

            {selectedSystemFamilies.length > 0 && (
              <div className="pt-2 border-t border-cyberBorder/60 space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-300 font-bold">
                  <span>📦 Fuentes incluidas para .Themes ({selectedSystemFamilies.length}):</span>
                  <span className="text-cyberMagenta">
                    {draft.typography?.embeddedFonts?.length || 0}/6 binarios empaquetados
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedSystemFamilies.map((fam) => {
                    const embedded = (draft.typography?.embeddedFonts || []).find(
                      (ef) => ef.family.toLowerCase() === fam.toLowerCase()
                    );
                    const matchedEntry = systemFontsList.find(
                      (e) => e.family.toLowerCase() === fam.toLowerCase()
                    );
                    return (
                      <div
                        key={`pkg-${fam}`}
                        className="flex flex-wrap items-center gap-1.5 rounded-lg bg-panel border border-cyberBorder px-2 py-1 text-[10px] font-mono max-w-full"
                      >
                        <span className="text-white font-semibold truncate max-w-[180px]">{fam}</span>
                        {embedded ? (
                          <span className="text-cyberGreen">
                            (.{embedded.format}
                            {embedded.sizeBytes ? ` ${Math.round(embedded.sizeBytes / 1024)}KB` : ''})
                          </span>
                        ) : (
                          <span className="text-slate-400">(sistema)</span>
                        )}
                        <button
                          type="button"
                          onClick={() => void applySystemFontToSlot(fam, 'sans', matchedEntry)}
                          title="Usar en UI"
                          className="text-cyberCyan hover:underline cursor-pointer"
                        >
                          UI
                        </button>
                        <button
                          type="button"
                          onClick={() => void applySystemFontToSlot(fam, 'display', matchedEntry)}
                          title="Usar en Títulos"
                          className="text-cyberMagenta hover:underline cursor-pointer"
                        >
                          Tít
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSystemFontPackage(fam)}
                          title="Quitar fuente del paquete"
                          className="text-rose-400 hover:text-rose-300 cursor-pointer ml-0.5"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BACKGROUNDS & EFFECTS */}
      <div className="bg-void border border-cyberBorder rounded-xl p-3 space-y-2.5">
        <div className="text-[10px] font-mono font-bold text-cyberCyan uppercase">
          🖼️ Backgrounds, Patrones & Efectos Visuales
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Patrón de Fondo</label>
            <select
              value={draft.background?.pattern || 'cad'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  background: { ...draft.background, pattern: e.target.value as ThemeBackgroundPattern },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              <option value="vice-sunset">Horizonte Sunset Art-Deco (Vice VI)</option>
              <option value="cad">Rejilla CAD Técnica</option>
              <option value="dots">Matriz de Puntos</option>
              <option value="scanlines">Líneas CRT</option>
              <option value="diagonal">Trama Diagonal</option>
              <option value="none">Fondo Sólido Limpio</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Gradiente Ambiental</label>
            <select
              value={
                GRADIENT_PRESETS.some((g) => g.value === (draft.background?.gradient || ''))
                  ? draft.background?.gradient || ''
                  : ''
              }
              onChange={(e) =>
                setDraft({
                  ...draft,
                  background: { ...draft.background, gradient: e.target.value },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              {GRADIENT_PRESETS.map((g) => (
                <option key={g.label} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[10px] font-mono text-slate-300 font-bold">
                Galería de Fondos y Diapositivas ({draftSlides.length}/12)
              </label>
              <label className="px-3 py-1 rounded-lg bg-panel hover:bg-elevated border border-cyberCyan/50 text-cyberCyan font-mono text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-1">
                <span>📁 Añadir Imágenes Locales</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleLocalBackgroundUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSlideUrl}
                onChange={(e) => setNewSlideUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSlideUrl();
                  }
                }}
                placeholder="Pegar URL segura (https://... o /src/assets/...) para añadir a diapositivas"
                className="flex-1 bg-panel text-slate-100 font-mono text-[11px] rounded-lg px-2.5 py-1.5 border border-cyberBorder focus:border-cyberCyan focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSlideUrl}
                className="px-3 py-1.5 rounded-lg bg-cyberMagenta/15 hover:bg-cyberMagenta/25 border border-cyberMagenta/60 text-cyberMagenta font-mono text-[10px] font-bold cursor-pointer shrink-0"
              >
                + Añadir URL
              </button>
            </div>

            {draftSlides.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {draftSlides.map((slideUrl, idx) => (
                  <div
                    key={`${slideUrl.slice(0, 48)}-${idx}`}
                    className={`rounded-lg border overflow-hidden bg-panel flex flex-col ${
                      idx === 0 ? 'border-cyberCyan/80' : 'border-cyberBorder'
                    }`}
                  >
                    <div className="relative h-16 bg-void overflow-hidden">
                      <img
                        src={slideUrl}
                        alt={`Diapositiva ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[9px] tabular-nums">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 px-1.5 py-1 bg-elevated/80 border-t border-cyberBorder text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={() => handleSetPrimarySlide(idx)}
                        title={idx === 0 ? 'Imagen principal del estudio' : 'Establecer como principal (#1)'}
                        className={`px-1 rounded cursor-pointer ${
                          idx === 0 ? 'text-cyberCyan font-bold' : 'text-slate-400 hover:text-cyberCyan'
                        }`}
                      >
                        ★
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSlide(idx, -1)}
                          title="Mover antes"
                          className="px-1 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftSlides.length - 1}
                          onClick={() => handleMoveSlide(idx, 1)}
                          title="Mover después"
                          className="px-1 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlide(idx)}
                          title="Quitar imagen"
                          className="px-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-cyberBorder bg-panel/50 px-3 py-2 text-[11px] text-slate-400">
                Sin imágenes añadidas. Sube imágenes locales o añade URLs para activar las diapositivas estilo pantalla de carga.
              </div>
            )}

            {/* AMBIENTACIÓN MULTIMEDIA (VIDEO MP4 & AUDIO FLAC PARA BIENVENIDA) */}
            <div className="rounded-xl bg-void border border-cyberBorder p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white text-xs">
                    🎬 Ambientación Multimedia (Video MP4 & Audio FLAC)
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Permite importar archivos de video (.mp4) como fondo dinámico de bienvenida y pistas de audio (.flac / .mp3) para el ambiente sonoro.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-cyberBorder/60">
                {/* VIDEO MP4 */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono text-slate-400">
                    VIDEO DE FONDO (URL o archivo .mp4):
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draft.background?.videoUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: { ...draft.background, videoUrl: e.target.value.trim() },
                        })
                      }
                      placeholder="https://... o sube un archivo .mp4"
                      className="flex-1 bg-panel text-cyberCyan font-mono text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder"
                    />
                    <label className="px-2.5 py-1.5 bg-elevated hover:bg-cyberCyan/20 text-cyberCyan border border-cyberCyan/50 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center shrink-0">
                      <span>📁 MP4</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const res = reader.result as string;
                            setDraft({
                              ...draft,
                              background: { ...draft.background, videoUrl: res },
                            });
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  </div>
                  {draft.background?.videoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          background: { ...draft.background, videoUrl: '' },
                        })
                      }
                      className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Quitar video MP4
                    </button>
                  )}
                </div>

                {/* AUDIO FLAC / MP3 */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono text-slate-400">
                    MÚSICA AMBIENTAL (URL o archivo .flac/.mp3):
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draft.background?.audioUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          background: { ...draft.background, audioUrl: e.target.value.trim() },
                        })
                      }
                      placeholder="https://... o sube un archivo .flac/.mp3"
                      className="flex-1 bg-panel text-cyberMagenta font-mono text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder"
                    />
                    <label className="px-2.5 py-1.5 bg-elevated hover:bg-cyberMagenta/20 text-cyberMagenta border border-cyberMagenta/50 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center shrink-0">
                      <span>🎵 FLAC</span>
                      <input
                        type="file"
                        accept="audio/flac,audio/mp3,audio/wav,audio/ogg"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const res = reader.result as string;
                            setDraft({
                              ...draft,
                              background: { ...draft.background, audioUrl: res },
                            });
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  </div>
                  {draft.background?.audioUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          background: { ...draft.background, audioUrl: '' },
                        })
                      }
                      className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Quitar audio FLAC/MP3
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* INTERRUPTOR PARA VISUALIZAR DIAPOSITIVAS TAMBIÉN EN EL FONDO DEL ESTUDIO */}
            <div className="rounded-xl bg-panel/90 border border-cyberBorder p-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white">
                  Visualizar diapositivas también en el fondo del Estudio
                </div>
                <p className="text-[10px] text-slate-400 leading-snug mt-0.5">
                  Las diapositivas cambian automáticamente en la Pantalla de Bienvenida. Activa este interruptor si deseas ver la transición continua también dentro del Estudio.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(draft.background?.slideshowInWorkspace)}
                onClick={() =>
                  setDraft({
                    ...draft,
                    background: {
                      ...draft.background,
                      slideshowInWorkspace: !draft.background?.slideshowInWorkspace,
                    },
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  draft.background?.slideshowInWorkspace
                    ? 'bg-cyberGreen/30 border-cyberGreen'
                    : 'bg-void border-cyberBorder'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                    draft.background?.slideshowInWorkspace
                      ? 'translate-x-5 bg-cyberGreen'
                      : 'translate-x-1 bg-slate-400'
                  }`}
                />
              </button>
            </div>

            {draftSlides.length > 1 && (
              <div>
                <label className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>Duración de cada Diapositiva</span>
                  <span className="text-cyberCyan tabular-nums">
                    {draft.background?.slideshowIntervalSec ?? 7}s
                  </span>
                </label>
                <input
                  type="range"
                  min={3}
                  max={25}
                  value={draft.background?.slideshowIntervalSec ?? 7}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      background: {
                        ...draft.background,
                        slideshowIntervalSec: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[var(--accent-cyan)] cursor-pointer"
                />
              </div>
            )}
          </div>
          <div>
            <label className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
              <span>Opacidad Imagen Fondo</span>
              <span className="text-cyberCyan">{Math.round((draft.background?.opacity ?? 0.3) * 100)}%</span>
            </label>
            <input
              type="range"
              min={5}
              max={85}
              value={Math.round((draft.background?.opacity ?? 0.3) * 100)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  background: { ...draft.background, opacity: Number(e.target.value) / 100 },
                })
              }
              className="w-full accent-[var(--accent-cyan)] cursor-pointer"
            />
          </div>
          <div>
            <label className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
              <span>Desenfoque Fondo</span>
              <span className="text-cyberCyan">{draft.background?.blurPx ?? 0}px</span>
            </label>
            <input
              type="range"
              min={0}
              max={20}
              value={draft.background?.blurPx ?? 0}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  background: { ...draft.background, blurPx: Number(e.target.value) },
                })
              }
              className="w-full accent-[var(--accent-cyan)] cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Bordes / Esquinas</label>
            <select
              value={draft.effects?.borderRadius || 'rounded'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  effects: { ...draft.effects, borderRadius: e.target.value as ThemeBorderRadiusMode },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              <option value="sharp">Rectos (CAD Sharp)</option>
              <option value="rounded">Redondeados (Estándar)</option>
              <option value="pill">Suaves (Glass Pill)</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 mb-1">Intensidad Brillo Neón</label>
            <select
              value={draft.effects?.glowIntensity || 'normal'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  effects: { ...draft.effects, glowIntensity: e.target.value as ThemeGlowIntensity },
                })
              }
              className="w-full bg-panel text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-cyberBorder cursor-pointer"
            >
              <option value="none">Sin brillo</option>
              <option value="subtle">Sutil</option>
              <option value="normal">Normal</option>
              <option value="overdrive">Overdrive Neón</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
              <span>Opacidad de Paneles (Transparencia del fondo)</span>
              <span className="text-cyberCyan">{Math.round((draft.effects?.panelOpacity ?? 0.96) * 100)}%</span>
            </label>
            <input
              type="range"
              min={74}
              max={100}
              value={Math.round((draft.effects?.panelOpacity ?? 0.96) * 100)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  effects: { ...draft.effects, panelOpacity: Number(e.target.value) / 100 },
                })
              }
              className="w-full accent-[var(--accent-cyan)] cursor-pointer"
            />
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={Boolean(draft.effects?.scanlines)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  effects: { ...draft.effects, scanlines: e.target.checked },
                })
              }
              className="accent-[var(--accent-cyan)] cursor-pointer"
            />
            <span>Activar capa sutil de Scanlines CRT sobre el entorno</span>
          </label>
        </div>
      </div>

      {/* ACTIONS */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={exportingThemes}
          onClick={() => void handleExportSignedThemesFile()}
          className="px-3.5 py-2 rounded-xl bg-panel hover:bg-elevated border border-cyberMagenta/60 text-cyberMagenta font-bold text-xs cursor-pointer disabled:opacity-50"
        >
          {exportingThemes
            ? '📦 Empaquetando .Themes...'
            : `📥 Exportar como .Themes (Firmado${
                (draft.typography?.embeddedFonts?.length || 0) > 0
                  ? ` + ${draft.typography?.embeddedFonts?.length} fuente(s)`
                  : ''
              })`}
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="neon-btn-cyan px-4 py-2 rounded-xl font-extrabold text-xs cursor-pointer"
        >
          ⚡ Guardar en Plugins y Activar
        </button>
      </div>
    </div>
  );
};
