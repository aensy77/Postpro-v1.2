import type {
  BbTemplate,
  DockState,
  DynamicEditorDisposition,
  DynamicMediaProfileKind,
  MediaContext,
  OpenDocument,
  SplitRatios,
} from '../types';

export const DYNAMIC_EDITOR_PROFILES: Record<DynamicMediaProfileKind, DynamicEditorDisposition> = {
  movie: {
    profile: 'movie',
    label: 'Película',
    shortLabel: 'Película',
    icon: '🎬',
    description:
      'Prioriza Póster, Logo HD, Banner y Capturas en el panel inferior con balance 50/50 entre Editor BBCode y Visor.',
    recommendedTool: 'covers',
    recommendedCoverSlot: 'poster_url',
    preferredBottomTab: 'covers',
    openSpekInMediaInfo: false,
    preferredLayersSubTab: 'quality',
    dockState: {
      slots: {
        'left-top': { panels: ['editor'], active: 'editor' },
        'left-bottom': { panels: ['compiled'], active: 'compiled' },
        'center-main': { panels: [], active: null },
        'right-top': { panels: ['webview'], active: 'webview' },
        'right-bottom': { panels: ['covers', 'mediainfo', 'layers'], active: 'covers' },
        'bottom-main': { panels: [], active: null },
      },
      floating: [],
    },
    splitRatios: {
      leftColPct: 50,
      centerColPct: 26,
      leftTopPct: 65,
      rightTopPct: 56,
      bottomDockPct: 28,
    },
    recommendedTemplateBySite: {
      zinfinal: 'tpl-zinfinal-main',
      identi: 'tpl-identi-main',
    },
    editorQuickVariables: [
      { key: 'titulo', label: 'Título' },
      { key: 'anio', label: 'Año' },
      { key: 'sinopsis', label: 'Sinopsis' },
      { key: 'trailer_url', label: 'Trailer' },
      { key: 'video_info_bloque', label: 'Info Video' },
      { key: 'audio_info_bloque', label: 'Info Audio' },
      { key: 'subtitulos_info', label: 'Subtítulos' },
      { key: 'capturas_bbcode', label: 'Capturas' },
      { key: 'enlaces_spoiler', label: 'Enlaces' },
    ],
  },
  music: {
    profile: 'music',
    label: 'Álbum de Música',
    shortLabel: 'Álbum',
    icon: '🎵',
    description:
      'Amplía el Editor para Tracklists, destaca MediaInfo + Espectrograma Spek en la zona inferior y prepara variables de audio.',
    recommendedTool: 'media',
    recommendedCoverSlot: 'poster_url',
    preferredBottomTab: 'mediainfo',
    openSpekInMediaInfo: true,
    preferredLayersSubTab: 'streams',
    dockState: {
      slots: {
        'left-top': { panels: ['editor'], active: 'editor' },
        'left-bottom': { panels: ['compiled'], active: 'compiled' },
        'center-main': { panels: [], active: null },
        'right-top': { panels: ['webview'], active: 'webview' },
        'right-bottom': { panels: ['mediainfo', 'covers', 'layers'], active: 'mediainfo' },
        'bottom-main': { panels: [], active: null },
      },
      floating: [],
    },
    splitRatios: {
      leftColPct: 52,
      centerColPct: 26,
      leftTopPct: 68,
      rightTopPct: 44,
      bottomDockPct: 28,
    },
    recommendedTemplateBySite: {
      zinfinal: 'tpl-zinfinal-music',
      identi: 'tpl-identi-music',
    },
    editorQuickVariables: [
      { key: 'artista', label: 'Artista' },
      { key: 'album', label: 'Álbum' },
      { key: 'anio', label: 'Año' },
      { key: 'tracklist', label: 'Tracklist' },
      { key: 'espectrograma_bbcode', label: 'Espectrograma' },
      { key: 'audio_info_bloque', label: 'Audio Info' },
      { key: 'capitulos', label: 'Pistas' },
      { key: 'enlaces_spoiler', label: 'Enlaces' },
    ],
  },
  series: {
    profile: 'series',
    label: 'Serie / Anime',
    shortLabel: 'Serie',
    icon: '📺',
    description:
      'Configura el inspector de Streams/Episodios al frente, activa variables de temporada/capítulos y facilita añadir más episodios.',
    recommendedTool: 'ingest',
    recommendedCoverSlot: 'banner_url',
    preferredBottomTab: 'layers',
    openSpekInMediaInfo: false,
    preferredLayersSubTab: 'streams',
    dockState: {
      slots: {
        'left-top': { panels: ['editor'], active: 'editor' },
        'left-bottom': { panels: ['compiled'], active: 'compiled' },
        'center-main': { panels: [], active: null },
        'right-top': { panels: ['webview'], active: 'webview' },
        'right-bottom': { panels: ['layers', 'mediainfo', 'covers'], active: 'layers' },
        'bottom-main': { panels: [], active: null },
      },
      floating: [],
    },
    splitRatios: {
      leftColPct: 52,
      centerColPct: 26,
      leftTopPct: 64,
      rightTopPct: 50,
      bottomDockPct: 28,
    },
    recommendedTemplateBySite: {
      zinfinal: 'tpl-zinfinal-series',
      identi: 'tpl-identi-main',
    },
    editorQuickVariables: [
      { key: 'titulo', label: 'Título' },
      { key: 'episodio', label: 'Episodio/Temp' },
      { key: 'capitulos', label: 'Capítulos' },
      { key: 'anio', label: 'Año' },
      { key: 'sinopsis', label: 'Sinopsis' },
      { key: 'video_info_bloque', label: 'Info Video' },
      { key: 'subtitulos_info', label: 'Subtítulos' },
      { key: 'audio_info_bloque', label: 'Info Audio' },
      { key: 'capturas_bbcode', label: 'Capturas' },
      { key: 'enlaces_spoiler', label: 'Enlaces' },
    ],
  },
};

export function cloneDockState(dock: DockState): DockState {
  return {
    slots: {
      'left-top': {
        panels: [...dock.slots['left-top'].panels],
        active: dock.slots['left-top'].active,
      },
      'left-bottom': {
        panels: [...dock.slots['left-bottom'].panels],
        active: dock.slots['left-bottom'].active,
      },
      'center-main': {
        panels: [...dock.slots['center-main'].panels],
        active: dock.slots['center-main'].active,
      },
      'right-top': {
        panels: [...dock.slots['right-top'].panels],
        active: dock.slots['right-top'].active,
      },
      'right-bottom': {
        panels: [...dock.slots['right-bottom'].panels],
        active: dock.slots['right-bottom'].active,
      },
      'bottom-main': {
        panels: [...dock.slots['bottom-main'].panels],
        active: dock.slots['bottom-main'].active,
      },
    },
    floating: dock.floating.map((f) => ({ ...f })),
  };
}

export function cloneSplitRatios(ratios: SplitRatios): SplitRatios {
  return { ...ratios };
}

/**
 * Detecta la categoría dinámica del contenido ('movie' | 'music' | 'series')
 * a partir del resultado del análisis multimedia y las pistas del archivo/lote.
 */
export function detectDynamicProfileFromMediaAnalysis(params: {
  kind: 'video' | 'audio' | 'image' | 'text' | 'unknown';
  updates?: Partial<MediaContext>;
  fileNames?: string[];
  batchCount?: number;
  hasSeasonLabels?: boolean;
  isCollectionTemplate?: boolean;
}): DynamicMediaProfileKind | null {
  if (params.kind === 'audio') return 'music';
  if (params.kind === 'text') {
    if (params.updates?.tracklist?.trim()) return 'music';
    return null;
  }
  if (params.kind === 'image' || params.kind === 'unknown') return null;

  const updates = params.updates || {};
  const namesJoined = (params.fileNames || []).join(' ');
  const epHint = `${updates.episodio || ''} ${updates.capitulos || ''}`.trim();

  const seriesPattern =
    /\b(s\d{1,2}e\d{1,3}|s\d{1,2}\b|e\d{2,3}\b|ep\.?\s*\d{1,3}|\d{1,2}x\d{2}|temporada\s*\d+|season\s*\d+|temp\.?\s*\d+|episodios?|cap[ií]tulos?|ovas?|specials?)\b/i;

  if (
    params.hasSeasonLabels ||
    updates.media_type === 'tv' ||
    seriesPattern.test(namesJoined) ||
    (epHint && !/^pel[ií]cula$/i.test(epHint) && seriesPattern.test(epHint))
  ) {
    return 'series';
  }

  // Varios archivos de video en el mismo drop/lote (no colección de películas) -> Serie/Episodios
  if ((params.batchCount ?? params.fileNames?.length ?? 0) > 1 && !params.isCollectionTemplate) {
    return 'series';
  }

  return 'movie';
}

/**
 * Infere el perfil dinámico activo de un documento ya abierto en el editor.
 */
export function inferDynamicProfileFromDocument(
  doc: OpenDocument,
  template?: BbTemplate
): DynamicMediaProfileKind {
  if (doc.dynamicProfile) return doc.dynamicProfile;

  const ctx = doc.context;
  if (ctx.media_type === 'music') return 'music';
  if (ctx.media_type === 'tv') return 'series';

  const tplText = `${template?.id || doc.templateId} ${template?.name || ''} ${
    template?.category || ''
  }`.toLowerCase();

  if (
    tplText.includes('music') ||
    tplText.includes('música') ||
    tplText.includes('musica') ||
    tplText.includes('flac') ||
    tplText.includes('mp3') ||
    Boolean(ctx.tracklist?.trim() && !ctx.video_info_bloque?.includes('Resolución:')) ||
    (Boolean(ctx.espectrograma_bbcode?.trim()) &&
      !ctx.espectrograma_bbcode.includes('data:image/svg+xml') &&
      !ctx.video_info_bloque?.includes('Códec: HEVC') &&
      !ctx.video_info_bloque?.includes('Códec: H264'))
  ) {
    return 'music';
  }

  if (
    tplText.includes('series') ||
    tplText.includes('serie') ||
    tplText.includes('anime') ||
    /\b(s\d{1,2}e\d{1,3}|temporada|episodio|\d+\/\d+)\b/i.test(
      `${ctx.episodio || ''} ${ctx.capitulos || ''}`
    )
  ) {
    return 'series';
  }

  return 'movie';
}

/**
 * Resuelve el ID de plantilla BBCode más adecuado para el perfil dinámico preservando el sitio activo.
 */
export function resolveTemplateIdForDynamicProfile(params: {
  profile: DynamicMediaProfileKind;
  site: 'zinfinal' | 'identi' | 'custom';
  templates: BbTemplate[];
  currentTemplateId: string;
}): string {
  const { profile, site, templates, currentTemplateId } = params;
  const effectiveSite: 'zinfinal' | 'identi' = site === 'identi' ? 'identi' : 'zinfinal';
  const preferredId = DYNAMIC_EDITOR_PROFILES[profile].recommendedTemplateBySite[effectiveSite];

  if (templates.some((t) => t.id === preferredId)) {
    return preferredId;
  }

  const bySiteAndCategory = templates.find((t) => {
    const tSite = t.site || 'custom';
    if (tSite !== effectiveSite) return false;
    if (profile === 'music') return t.category === 'music' || /music|música|flac/i.test(t.name);
    if (profile === 'series') {
      return (
        t.category === 'anime' || /series?|anime|temporada/i.test(t.name)
      );
    }
    return t.category === 'video' && !/series?|anime/i.test(t.name);
  });

  return bySiteAndCategory?.id || currentTemplateId;
}
