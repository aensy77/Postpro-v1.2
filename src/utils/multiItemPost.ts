import type { BbTemplate, MediaContext } from '../types';

const IDENTI_SEPARADOR = 'https://www.identi.io/imgpost/Separadori.png';
const IDENTI_MEGAVI = 'https://www.identi.io/imgpost/megavi.png';
const IDENTI_INFO = 'https://www.identi.io/imgpost/info1.png';
const IDENTI_IMAGES = 'https://www.identi.io/imgpost/images1.png';
const IDENTI_LINKS = 'https://www.identi.io/imgpost/links1.png';

const isNonEmptyRealUrl = (val?: string): boolean =>
  Boolean(
    val &&
      val.trim() &&
      val.trim().toUpperCase() !== 'N/A' &&
      !val.startsWith('data:image/svg+xml')
  );

const isPlaceholderCaptureBb = (bb?: string): boolean => {
  const s = (bb || '').trim();
  if (!s) return true;
  if (
    s.includes('SIN%20FOTOGRAMA%20DECODIFICABLE') ||
    s.includes('CAPTURA%2001') ||
    s.includes('SPECTRUM%20ANALYZER') ||
    s.includes('AUDIO%20SPECTRUM') ||
    s.includes('Arrastra%20un%20MP4') ||
    s.includes('Arrastra%20tus%20FLAC')
  ) {
    return true;
  }
  return false;
};

export function isMultiFileTemplate(
  tpl?: BbTemplate | null,
  customBody?: string | null
): boolean {
  const hay = `${tpl?.id || ''} ${tpl?.name || ''} ${tpl?.bodyPattern || ''} ${
    customBody || ''
  }`.toLowerCase();
  return (
    /colecci|collection|versiones|calidades|complete|series|emision|emisi[oó]n|discograf|proyectos|temporada|especiales|anime-aensy77|aensy77/.test(
      hay
    ) ||
    hay.includes('tech_q2') ||
    hay.includes('tech_v2')
  );
}

function secHeading(
  site: 'identi' | 'zinfinal',
  title: string,
  colorHex = '#3366ff'
): string {
  if (site === 'zinfinal') {
    const size = title === 'Capturas' || title === 'Descarga' || title === 'Espectrograma' ? '35' : '22';
    return `[size=${size}][i][b][color=${colorHex}]${title}[/color][/b][/i][/size]`;
  }
  return `[size=5][b][i][color=${colorHex}]${title}[/color][/i][/b][/size]`;
}

export interface BuildItemBlockParams {
  site: 'identi' | 'zinfinal';
  kind: 'video' | 'audio' | 'image' | 'text' | 'unknown';
  itemContext: Partial<MediaContext>;
  fallbackBannerUrl?: string;
  fallbackLogoUrl?: string;
  editionLabel?: string;
  seasonLabel?: string;
}

/**
 * Construye el bloque BBCode completo de un elemento adicional (película, corte alternativo,
 * temporada, OVA o álbum), comenzando estrictamente desde su Logo HD y cerrando con el Banner
 * que cierra el apartado de Audio de ese elemento.
 * No incluye Capturas ni Links (esos se apilan en sus secciones únicas globales).
 */
export function buildItemBlockBbCode(params: BuildItemBlockParams): string {
  const { site, kind, itemContext, fallbackBannerUrl, fallbackLogoUrl } = params;
  const blocks: string[] = [];

  const titleBase = (itemContext.titulo || itemContext.album || 'Elemento Multimedia').trim();
  const yearVal = (itemContext.anio || '').trim();
  const edition = (params.editionLabel || itemContext.edition_label || '').trim();
  const season = (params.seasonLabel || '').trim();

  let displayHeading = titleBase;
  if (yearVal && !displayHeading.includes(yearVal)) {
    displayHeading = `${displayHeading} (${yearVal})`;
  }
  if (edition && !displayHeading.toLowerCase().includes(edition.toLowerCase())) {
    displayHeading = `${displayHeading} — ${edition}`;
  } else if (season && !displayHeading.toLowerCase().includes(season.toLowerCase())) {
    displayHeading = `${displayHeading} — ${season}`;
  }

  // 1. LOGO HD (inicio estricto del nuevo elemento)
  const logoUrl =
    (itemContext.logo_url && itemContext.logo_url.trim()) ||
    (fallbackLogoUrl && fallbackLogoUrl.trim()) ||
    '';

  if (logoUrl) {
    if (site === 'identi') {
      blocks.push(
        `[center][img]${IDENTI_SEPARADOR}[/img]\n[img]${logoUrl}[/img]\n[img]${IDENTI_SEPARADOR}[/img][/center]`
      );
    } else {
      blocks.push(`[center][img size=350]${logoUrl}[/img][/center]`);
    }
  } else {
    const color = site === 'identi' ? '#80ffea' : '#3366ff';
    blocks.push(`[center][b][color=${color}][size=${site === 'zinfinal' ? '22' : '5'}]${displayHeading}[/size][/color][/b][/center]`);
  }

  // 2. PÓSTER / CARÁTULA
  if (itemContext.poster_url?.trim()) {
    blocks.push(`[center][img]${itemContext.poster_url.trim()}[/img][/center]`);
  }

  // 3. TRAILER YOUTUBE (si se encontró)
  if (itemContext.trailer_url?.trim()) {
    if (site === 'identi') {
      blocks.push(
        `[center][img]${IDENTI_MEGAVI}[/img]\n[youtube]${itemContext.trailer_url.trim()}[/youtube][/center]`
      );
    } else {
      blocks.push(`[center][youtube]${itemContext.trailer_url.trim()}[/youtube][/center]`);
    }
  }

  // 4. SINOPSIS / INFO
  const sinopsisText = (itemContext.sinopsis || '').trim();
  const sinopsisHeading = kind === 'audio' ? 'Info del Álbum' : 'Sinopsis';
  const sinopsisColor = kind === 'audio' ? '#bb70d7' : '#3366ff';
  const infoHeaderImg = site === 'identi' ? `[img]${IDENTI_INFO}[/img]\n` : '';
  const metaExtra =
    itemContext.generos?.trim() && itemContext.generos !== 'Multimedia Local'
      ? `\nGéneros: ${itemContext.generos.trim()}`
      : '';
  blocks.push(
    `[center]${infoHeaderImg}${secHeading(site, sinopsisHeading, sinopsisColor)}\n\n[b]${displayHeading}[/b]\n\n${
      sinopsisText || `${displayHeading}.`
    }${metaExtra}[/center]`
  );

  // 5. FICHA TÉCNICA + AUDIO (cerrando en Audio)
  if (kind === 'audio') {
    if (itemContext.tracklist?.trim()) {
      blocks.push(
        `[center]${secHeading(site, 'Tracklist', '#bb70d7')}\n\n[quote]${itemContext.tracklist.trim()}[/quote][/center]`
      );
    }
    const audioHeader = secHeading(site, 'Audio', '#bb70d7');
    const vInfo =
      (site === 'identi' ? itemContext.video_info_identi : itemContext.video_info_bloque) || '';
    const aInfo =
      (site === 'identi' ? itemContext.audio_info_identi : itemContext.audio_info_bloque) || '';
    const audioLines = [
      audioHeader,
      '',
      vInfo.trim(),
      aInfo.trim(),
      itemContext.capitulos ? `Total de Pistas: ${itemContext.capitulos}` : '',
      itemContext.duracion ? `Duración: ${itemContext.duracion}` : '',
      itemContext.peso_archivo ? `Peso Total: ${itemContext.peso_archivo}` : '',
      itemContext.servidores ? `Servidores: ${itemContext.servidores}` : '',
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
    blocks.push(`[center]${audioLines}[/center]`);
  } else {
    const vInfo =
      (site === 'identi' ? itemContext.video_info_identi : itemContext.video_info_bloque) || '';
    const sInfo =
      (site === 'identi' ? itemContext.subtitulos_identi : itemContext.subtitulos_info) || '';
    const aInfo =
      (site === 'identi' ? itemContext.audio_info_identi : itemContext.audio_info_bloque) || '';

    const videoMeta = [
      itemContext.capitulos ? `Capítulos / Episodios: ${itemContext.capitulos}` : '',
      itemContext.duracion && itemContext.duracion !== 'N/D'
        ? `Duración: ${itemContext.duracion}`
        : '',
      itemContext.peso_archivo ? `Peso Total: ${itemContext.peso_archivo}` : '',
      itemContext.servidores ? `Servidores: ${itemContext.servidores}` : '',
      itemContext.fuente ? `Fuente: ${itemContext.fuente}` : '',
      itemContext.creditos ? `Créditos: ${itemContext.creditos}` : '',
      itemContext.notas_uploader ? itemContext.notas_uploader : '',
    ]
      .filter(Boolean)
      .join('\n');

    const techBlock = [
      secHeading(site, 'Vídeo', '#3366ff'),
      '',
      vInfo.trim(),
      videoMeta,
      '',
      secHeading(site, 'Subtítulos', '#3366ff'),
      '',
      sInfo.trim() || 'Sin subtítulos incrustados detectados',
      '',
      secHeading(site, 'Audio', '#3366ff'),
      '',
      aInfo.trim() || itemContext.audio_idiomas || 'Audio detectado',
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    blocks.push(`[center]${techBlock}[/center]`);
  }

  // 6. BANNER QUE CIERRA EL APARTADO DEL AUDIO DE ESTE ELEMENTO
  const closingBanner =
    (isNonEmptyRealUrl(itemContext.banner_url) ? itemContext.banner_url : '') ||
    (isNonEmptyRealUrl(itemContext.background_url) ? itemContext.background_url : '') ||
    (itemContext.banner_url?.trim() || '') ||
    (fallbackBannerUrl?.trim() || '');

  if (closingBanner) {
    blocks.push(`[center][img]${closingBanner}[/img][/center]`);
  }

  return blocks.join('\n\n');
}

const TAIL_SECTION_PATTERNS = [
  /\[img\]\s*https?:\/\/[^\]]*images1\.png\s*\[\/img\]/i,
  /\[img\]\s*https?:\/\/[^\]]*links1\.png\s*\[\/img\]/i,
  /\[center\][^[\n]*(?:\[[a-z0-9=#]+\])*\s*(?:Capturas|Espectrograma|Descarga)\s*(?:\[\/[a-z]+\])*/i,
  /\{\{\s*capturas_bbcode\s*\}\}/i,
  /\{\{\s*espectrograma_bbcode\s*\}\}/i,
  /\{\{\s*enlaces_(?:spoiler|descarga|identi)\s*\}\}/i,
  /\[links\]/i,
];

const AUDIO_MARKERS = [
  /\{\{\s*audio_info_identi\s*\}\}/gi,
  /\{\{\s*audio_info_bloque\s*\}\}/gi,
  /\[center\][^\n]*?\bAudio(?:\s+Info|\s+MediaInfo)?\b[^\n]*?\[\/center\][\s\S]*?(?=\n\s*(?:\[center\]|\[img|\[size|\[links|$))/gi,
  /\bAudio(?:\s+Info|\s+MediaInfo)?\b\[\/color\][\s\S]*?(?=\[\/center\]|$)/gi,
];

const NON_DIVIDER_IMG_RX =
  /Separadori\.png|megavi\.png|info1\.png|images1\.png|links1\.png|\{\{\s*(?:poster_url|logo_url|clearart_url)\s*\}\}/i;

/**
 * Inserta el bloque de un nuevo elemento exactamente debajo del banner que cierra
 * el apartado del Audio del último elemento ya cargado en el post.
 */
export function insertItemBelowLastAudioBanner(
  currentBody: string,
  newItemBbCode: string,
  _site: 'identi' | 'zinfinal',
  item1BannerExpr = '{{banner_url}}'
): string {
  const body = (currentBody || '').trim();
  const trimmedNew = newItemBbCode.trim();
  if (!trimmedNew) return body;
  if (!body) return trimmedNew;

  // 1. Ubicar dónde inician las secciones únicas globales del final (Capturas / Espectrograma / Descarga / Links)
  let tailStartIdx = body.length;
  for (const rx of TAIL_SECTION_PATTERNS) {
    const m = rx.exec(body);
    if (m && m.index < tailStartIdx) {
      tailStartIdx = m.index;
    }
  }

  // En el caso de [center] que envuelve al cabezal de imágenes/capturas o descarga,
  // retroceder al inicio del [center] que contiene el primer marcador tail
  const preTailSlice = body.slice(0, tailStartIdx);
  const lastOpenCenter = preTailSlice.lastIndexOf('[center]');
  if (lastOpenCenter !== -1) {
    const betweenCenterAndTail = body.slice(lastOpenCenter, tailStartIdx);
    if (!/\[\/center\]/i.test(betweenCenterAndTail)) {
      tailStartIdx = lastOpenCenter;
    }
  }

  const headPart = body.slice(0, tailStartIdx);

  // 2. Encontrar el ÚLTIMO apartado de Audio antes del bloque final de Capturas/Descarga
  let lastAudioMatchEnd = -1;
  for (const rx of AUDIO_MARKERS) {
    rx.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rx.exec(headPart)) !== null) {
      const endPos = match.index + match[0].length;
      if (endPos > lastAudioMatchEnd) {
        lastAudioMatchEnd = endPos;
      }
    }
  }

  if (lastAudioMatchEnd === -1) {
    // Fallback si la plantilla no tenía marcador reconocible de Audio: insertar justo antes de Capturas/Descarga
    const before = body.slice(0, tailStartIdx).trimEnd();
    const after = body.slice(tailStartIdx).trimStart();
    return after ? `${before}\n\n${trimmedNew}\n\n${after}` : `${before}\n\n${trimmedNew}`;
  }

  // Avanzar hasta el cierre [/center] del bloque que contiene el último Audio
  const afterAudioMarker = headPart.slice(lastAudioMatchEnd);
  const closeCenterRel = afterAudioMarker.search(/\[\/center\]/i);
  let audioSectionEnd = lastAudioMatchEnd;
  if (closeCenterRel !== -1) {
    const between = afterAudioMarker.slice(0, closeCenterRel);
    // Si no abre otro [center] distinto antes del [/center], ese [/center] cierra el bloque de Audio
    if (!/\[center\]/i.test(between)) {
      audioSectionEnd = lastAudioMatchEnd + closeCenterRel + '[/center]'.length;
    }
  }

  // 3. Buscar si YA existe un banner que cierra el apartado de Audio entre audioSectionEnd y tailStartIdx
  const gapSlice = body.slice(audioSectionEnd, tailStartIdx);
  const imgTagRx = /(?:\[center\]\s*)?\[img(?:=[^\]]+|\s+[^\]]+)?\]([\s\S]*?)\[\/img\](?:\s*\[\/center\])?/gi;
  let lastBannerRelEnd = -1;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgTagRx.exec(gapSlice)) !== null) {
    const wholeTag = imgMatch[0];
    if (!NON_DIVIDER_IMG_RX.test(wholeTag)) {
      lastBannerRelEnd = imgMatch.index + wholeTag.length;
    }
  }

  if (lastBannerRelEnd !== -1) {
    const insertAt = audioSectionEnd + lastBannerRelEnd;
    const before = body.slice(0, insertAt).trimEnd();
    const after = body.slice(insertAt).trimStart();
    return after ? `${before}\n\n${trimmedNew}\n\n${after}` : `${before}\n\n${trimmedNew}`;
  }

  // Si no había banner tras el último Audio, colocamos el banner de cierre del Audio actual y debajo el nuevo elemento
  const before = body.slice(0, audioSectionEnd).trimEnd();
  const after = body.slice(audioSectionEnd).trimStart();
  const closingBannerTag = `[center][img]${item1BannerExpr}[/img][/center]`;
  return after
    ? `${before}\n\n${closingBannerTag}\n\n${trimmedNew}\n\n${after}`
    : `${before}\n\n${closingBannerTag}\n\n${trimmedNew}`;
}

/**
 * Apila todas las capturas en una única cadena para la sección global {{capturas_bbcode}}.
 */
export function stackCapturesInContext(
  existingCapturasBb: string | undefined,
  newCapturasBb: string | undefined,
  itemLabel?: string
): string {
  const prev = (existingCapturasBb || '').trim();
  const next = (newCapturasBb || '').trim();
  const prevIsPlaceholder = isPlaceholderCaptureBb(prev);
  const nextIsPlaceholder = isPlaceholderCaptureBb(next);

  if (!next || nextIsPlaceholder) {
    return prev && !prevIsPlaceholder ? prev : next || prev;
  }
  if (!prev || prevIsPlaceholder) {
    return itemLabel ? `[b]${itemLabel}[/b]\n${next}` : next;
  }
  if (prev.includes(next)) return prev;

  return itemLabel
    ? `${prev}\n\n[b]${itemLabel}[/b]\n${next}`
    : `${prev}\n\n${next}`;
}

/**
 * Apila espectrogramas de audio en una única cadena para {{espectrograma_bbcode}}.
 */
export function stackSpectrogramsInContext(
  existingSpecBb: string | undefined,
  newSpecBb: string | undefined,
  itemLabel?: string
): string {
  return stackCapturesInContext(existingSpecBb, newSpecBb, itemLabel);
}

/**
 * Garantiza que exista una sola sección de Capturas / Espectrograma (si aplica) y que
 * la sección única de Links / Descarga permanezca al final del post.
 */
export function ensureSingleCapturesAndLinksAtEnd(
  body: string,
  site: 'identi' | 'zinfinal',
  options?: { hasCapturas?: boolean; hasEspectrograma?: boolean }
): string {
  let out = (body || '').trim();
  if (!out) return out;

  const hasCapturasVar = /\{\{\s*capturas_bbcode\s*\}\}/i.test(out);
  const hasSpecVar = /\{\{\s*espectrograma_bbcode\s*\}\}/i.test(out);
  const hasLinksMarker =
    /\{\{\s*enlaces_(?:spoiler|descarga|identi)\s*\}\}|\[links\]|https?:\/\/[^\]]*links1\.png/i.test(
      out
    );

  // Localizar inicio de Descarga / Links para insertar Capturas/Espectrograma justo arriba si faltan
  const linksIdx = out.search(
    /(?:\[center\][^\n]*?)?(?:\[img\]https?:\/\/[^\]]*links1\.png\[\/img\]|\[size=[^\]]+\][^\n]*Descarga|(?:\{\{\s*enlaces_(?:spoiler|descarga|identi)\s*\}\}))/i
  );

  const extraSections: string[] = [];
  if (options?.hasCapturas && !hasCapturasVar) {
    extraSections.push(
      site === 'identi'
        ? `[center][img]${IDENTI_IMAGES}[/img]\n\n{{capturas_bbcode}}[/center]`
        : `[center][size=35][i][b][color=#3366ff]Capturas[/color][/b][/i][/size]\n\n{{capturas_bbcode}}[/center]`
    );
  }
  if (options?.hasEspectrograma && !hasSpecVar) {
    extraSections.push(
      site === 'identi'
        ? `[center][size=5][b][i][color=#9933ff]Espectrograma[/color][/i][/b][/size]\n\n{{espectrograma_bbcode}}[/center]`
        : `[center][size=35][i][b][color=#bb70d7]Espectrograma[/color][/b][/i][/size]\n\n{{espectrograma_bbcode}}[/center]`
    );
  }

  if (extraSections.length > 0) {
    const joined = extraSections.join('\n\n');
    if (linksIdx !== -1) {
      out = `${out.slice(0, linksIdx).trimEnd()}\n\n${joined}\n\n${out.slice(linksIdx).trimStart()}`;
    } else {
      out = `${out}\n\n${joined}`;
    }
  }

  if (!hasLinksMarker) {
    const linksBlock =
      site === 'identi'
        ? `[center][img]${IDENTI_LINKS}[/img]\n\n[color=#33ccff][size=5]{{servidores}}[/size][/color]\n[links]{{enlaces_descarga}}[/links][/center]`
        : `[center][size=35][i][b][color=#3366ff]Descarga[/color][/b][/i][/size][/center]\n\n{{enlaces_spoiler}}`;
    out = `${out}\n\n${linksBlock}`;
  }

  return out;
}
