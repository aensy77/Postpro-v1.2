import type { BbTemplate, MediaContext } from '../types';
import { validateAndParsePostTemplateFile } from './bbcode';

export type AutomationConversionCategory =
  | 'syntax'
  | 'metadata'
  | 'media'
  | 'links'
  | 'arts'
  | 'post';

export interface AutomationConversionItem {
  id: string;
  label: string;
  targetVar: string;
  category: AutomationConversionCategory;
  beforePreview: string;
  afterPreview: string;
  enabled: boolean;
}

export interface TemplateAutomationAnalysis {
  alreadyCompatibleVars: string[];
  suggestions: AutomationConversionItem[];
  recommendedMissingBlocks: Array<{
    id: string;
    label: string;
    targetVar: string;
    snippet: string;
  }>;
}

export interface ParsedImportedTemplatesResult {
  ok: boolean;
  sourceFormat: 'post' | 'json' | 'text';
  templates: BbTemplate[];
  authorship?: { name: string; author: string; version: string; description: string };
  error?: string;
}

export interface MissingRequiredField {
  key:
    | 'titulo'
    | 'sinopsis'
    | 'fuente'
    | 'anio'
    | 'generos'
    | 'poster_url'
    | 'artista'
    | 'album'
    | 'tracklist'
    | 'mediainfo_completo';
  label: string;
  hint: string;
  actionType: 'inline' | 'fuente' | 'cover' | 'ingest';
  priority: 'primary' | 'secondary';
}

export interface RequiredFieldsCheckResult {
  missingFields: MissingRequiredField[];
  checkedCount: number;
  isComplete: boolean;
}

const DANGEROUS_PATTERNS = [
  '<script',
  'javascript:',
  'onload=',
  'onerror=',
  'eval(',
  'document.cookie',
  '<iframe',
  '<object',
  '<embed',
  'vbscript:',
  'expression(',
];

function containsDangerousContent(text: string): string | null {
  const lower = (text || '').toLowerCase();
  for (const pat of DANGEROUS_PATTERNS) {
    if (lower.includes(pat)) return pat;
  }
  return null;
}

function inferSiteFromText(raw: string, hintSite?: string): 'identi' | 'zinfinal' | 'custom' {
  if (hintSite === 'identi' || hintSite === 'zinfinal' || hintSite === 'custom') {
    return hintSite;
  }
  const lower = raw.toLowerCase();
  if (lower.includes('[jd]') || lower.includes('identi') || lower.includes('enlaces_identi')) {
    return 'identi';
  }
  if (lower.includes('zinfinal') || lower.includes('[size=350px]') || lower.includes('clearart')) {
    return 'zinfinal';
  }
  return 'custom';
}

function inferCategoryFromText(
  raw: string,
  hintCat?: string
): 'video' | 'music' | 'anime' | 'general' {
  if (hintCat === 'video' || hintCat === 'music' || hintCat === 'anime' || hintCat === 'general') {
    return hintCat;
  }
  const lower = raw.toLowerCase();
  if (
    lower.includes('tracklist') ||
    lower.includes('espectrograma') ||
    lower.includes('discograf') ||
    lower.includes('álbum') ||
    lower.includes('album')
  ) {
    return 'music';
  }
  if (lower.includes('anime') || lower.includes('anilist') || lower.includes('capítulos')) {
    return 'anime';
  }
  return 'video';
}

/**
 * Parsea plantillas importadas desde .Post (oficial firmado), .Json o texto plano/BBCode.
 */
export function parseTemplateFromRawInput(
  rawText: string,
  fileName = ''
): ParsedImportedTemplatesResult {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { ok: false, sourceFormat: 'text', templates: [], error: 'El archivo o texto está vacío.' };
  }
  if (trimmed.length > 3_000_000) {
    return {
      ok: false,
      sourceFormat: 'text',
      templates: [],
      error: 'El contenido supera el límite máximo permitido (3 MB).',
    };
  }

  const lowerName = fileName.toLowerCase();
  const looksJson = trimmed.startsWith('{') || trimmed.startsWith('[');

  if (looksJson) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown> | Array<Record<string, unknown>>;

      // Formato oficial .Post firmado
      if (
        !Array.isArray(parsed) &&
        parsed &&
        typeof parsed === 'object' &&
        (parsed.magicHeader === 'POSTPRO_STUDIO_POST_TEMPLATE_V1' ||
          parsed.format === 'postpro-studio-template')
      ) {
        const postRes = validateAndParsePostTemplateFile(trimmed);
        if (!postRes.ok || !postRes.template) {
          return {
            ok: false,
            sourceFormat: 'post',
            templates: [],
            error: postRes.error || 'Archivo .Post inválido.',
          };
        }
        return {
          ok: true,
          sourceFormat: 'post',
          templates: [postRes.template],
          authorship: postRes.authorship,
        };
      }

      // Formato .json estándar (objeto único, { templates: [...] } o arreglo)
      let items: Array<Record<string, unknown>> = [];
      if (Array.isArray(parsed)) {
        items = parsed.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'));
      } else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.templates)) {
          items = parsed.templates.filter(
            (x): x is Record<string, unknown> => Boolean(x && typeof x === 'object')
          );
        } else {
          items = [parsed];
        }
      }

      const validTemplates: BbTemplate[] = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const rawBody =
          typeof it.bodyPattern === 'string'
            ? it.bodyPattern
            : typeof it.body === 'string'
            ? it.body
            : typeof it.template === 'string'
            ? it.template
            : typeof it.bbcode === 'string'
            ? it.bbcode
            : typeof it.content === 'string'
            ? it.content
            : '';

        if (!rawBody.trim()) continue;

        const rawTitle =
          typeof it.titlePattern === 'string'
            ? it.titlePattern
            : typeof it.title === 'string'
            ? it.title
            : '{{titulo}} ({{anio}})';

        const bad = containsDangerousContent(`${rawTitle}\n${rawBody}`);
        if (bad) {
          return {
            ok: false,
            sourceFormat: 'json',
            templates: [],
            error: `Bloqueado por seguridad: se detectó contenido peligroso (${bad}).`,
          };
        }

        const baseName = fileName
          ? fileName.replace(/\.[^.]+$/, '')
          : `Plantilla JSON ${i + 1}`;

        validTemplates.push({
          id:
            typeof it.id === 'string' && it.id.trim()
              ? it.id.trim()
              : `tpl-json-${Date.now()}-${i}`,
          name:
            typeof it.name === 'string' && it.name.trim()
              ? it.name.trim()
              : items.length > 1
              ? `${baseName} #${i + 1}`
              : baseName,
          site: inferSiteFromText(
            `${rawTitle}\n${rawBody}`,
            typeof it.site === 'string' ? it.site : undefined
          ),
          category: inferCategoryFromText(
            `${rawTitle}\n${rawBody}`,
            typeof it.category === 'string' ? it.category : undefined
          ),
          titlePattern: rawTitle,
          bodyPattern: rawBody,
        });
      }

      if (validTemplates.length > 0) {
        return {
          ok: true,
          sourceFormat: lowerName.endsWith('.post') ? 'post' : 'json',
          templates: validTemplates,
        };
      }

      if (lowerName.endsWith('.post')) {
        return {
          ok: false,
          sourceFormat: 'post',
          templates: [],
          error: 'El archivo .Post no contiene una estructura de plantilla válida.',
        };
      }

      return {
        ok: false,
        sourceFormat: 'json',
        templates: [],
        error: 'El JSON no contiene campos de plantilla reconocidos (bodyPattern / body / bbcode).',
      };
    } catch (err: unknown) {
      if (lowerName.endsWith('.post') || lowerName.endsWith('.json')) {
        return {
          ok: false,
          sourceFormat: lowerName.endsWith('.post') ? 'post' : 'json',
          templates: [],
          error: `JSON corrupto o inválido: ${err instanceof Error ? err.message : 'Error de formato'}`,
        };
      }
    }
  }

  // Texto plano / BBCode (.txt, .bbcode o pegado directo)
  const bad = containsDangerousContent(trimmed);
  if (bad) {
    return {
      ok: false,
      sourceFormat: 'text',
      templates: [],
      error: `Bloqueado por seguridad: se detectó contenido peligroso (${bad}).`,
    };
  }

  const lines = trimmed.split(/\r?\n/);
  let inferredTitle = '{{titulo}} ({{anio}})';
  let bodyContent = trimmed;

  const firstLine = (lines[0] || '').trim();
  const titlePrefixMatch = firstLine.match(/^(?:t[ií]tulo|title)\s*:\s*(.+)$/i);
  if (titlePrefixMatch && titlePrefixMatch[1].trim()) {
    inferredTitle = titlePrefixMatch[1].trim();
    bodyContent = lines.slice(1).join('\n').trim() || trimmed;
  }

  const cleanName = fileName ? fileName.replace(/\.[^.]+$/, '') : 'Plantilla Importada';
  return {
    ok: true,
    sourceFormat: 'text',
    templates: [
      {
        id: `tpl-txt-${Date.now()}`,
        name: cleanName,
        site: inferSiteFromText(bodyContent),
        category: inferCategoryFromText(bodyContent),
        titlePattern: inferredTitle,
        bodyPattern: bodyContent,
      },
    ],
  };
}

const FOREIGN_VAR_MAP: Array<{ aliases: string[]; canonical: string; label: string }> = [
  { aliases: ['title', 'nombre', 'titulo_pelicula', 'titulo_anime', 'movie_title', 'name'], canonical: 'titulo', label: 'Título' },
  { aliases: ['year', 'año', 'anio_estreno', 'release_year'], canonical: 'anio', label: 'Año' },
  { aliases: ['synopsis', 'overview', 'plot', 'descripcion', 'descripción', 'resumen', 'storyline'], canonical: 'sinopsis', label: 'Sinopsis' },
  { aliases: ['genre', 'genres', 'genero', 'género', 'géneros'], canonical: 'generos', label: 'Géneros' },
  { aliases: ['poster', 'portada', 'cover', 'cover_url', 'caratula', 'carátula', 'imagen_principal'], canonical: 'poster_url', label: 'Portada / Poster' },
  { aliases: ['banner', 'banner_img'], canonical: 'banner_url', label: 'Banner' },
  { aliases: ['logo', 'logo_img'], canonical: 'logo_url', label: 'Logo' },
  { aliases: ['clearart'], canonical: 'clearart_url', label: 'ClearArt' },
  { aliases: ['fondo', 'background', 'backdrop', 'fanart'], canonical: 'background_url', label: 'Fondo' },
  { aliases: ['trailer', 'video_trailer', 'youtube_url'], canonical: 'trailer_url', label: 'Tráiler' },
  { aliases: ['mediainfo', 'media_info', 'info_tecnica'], canonical: 'mediainfo_completo', label: 'MediaInfo' },
  { aliases: ['capturas', 'screenshots', 'screens', 'captures'], canonical: 'capturas_bbcode', label: 'Capturas' },
  { aliases: ['espectrograma', 'spectrum'], canonical: 'espectrograma_bbcode', label: 'Espectrograma' },
  { aliases: ['links', 'enlaces', 'download_links', 'descarga'], canonical: 'enlaces_descarga', label: 'Enlaces de descarga' },
  { aliases: ['enlaces_jd', 'jd_links'], canonical: 'enlaces_identi', label: 'Enlaces Identi / JD' },
  { aliases: ['pass', 'contraseña', 'contrasena', 'clave'], canonical: 'password', label: 'Contraseña' },
  { aliases: ['source', 'calidad_fuente'], canonical: 'fuente', label: 'Fuente' },
  { aliases: ['credits'], canonical: 'creditos', label: 'Créditos' },
  { aliases: ['notas', 'observaciones', 'notes'], canonical: 'notas_uploader', label: 'Notas del Uploader' },
  { aliases: ['detalles', 'project_details'], canonical: 'detalles_proyecto', label: 'Detalles del Proyecto' },
  { aliases: ['cta', 'despedida'], canonical: 'call_to_action', label: 'Call to action final' },
  { aliases: ['resolution', 'resolucion_video', 'calidad'], canonical: 'resolucion', label: 'Resolución' },
  { aliases: ['codec', 'video_codec'], canonical: 'codec_video', label: 'Códec de Video' },
  { aliases: ['audio', 'idiomas', 'languages'], canonical: 'audio_idiomas', label: 'Audio / Idiomas' },
  { aliases: ['duration', 'runtime'], canonical: 'duracion', label: 'Duración' },
  { aliases: ['size', 'peso', 'tamaño', 'tamano'], canonical: 'peso_archivo', label: 'Peso del archivo' },
  { aliases: ['artist', 'banda'], canonical: 'artista', label: 'Artista' },
  { aliases: ['disco'], canonical: 'album', label: 'Álbum' },
  { aliases: ['pistas', 'canciones', 'tracks'], canonical: 'tracklist', label: 'Tracklist' },
  { aliases: ['episodios', 'episodes'], canonical: 'capitulos', label: 'Capítulos / Pistas' },
  { aliases: ['rating', 'puntuacion', 'calificacion', 'nota'], canonical: 'tmdb_rating', label: 'Rating TMDB' },
  { aliases: ['imdb'], canonical: 'imdb_rating', label: 'Rating IMDb' },
];

const CANONICAL_POSTPRO_VARS = new Set<string>([
  'titulo',
  'anio',
  'resolucion',
  'codec_video',
  'audio_idiomas',
  'duracion',
  'peso_archivo',
  'tmdb_rating',
  'imdb_rating',
  'generos',
  'sinopsis',
  'trailer_url',
  'poster_url',
  'banner_url',
  'logo_url',
  'clearart_url',
  'background_url',
  'thumb_url',
  'separator_url',
  'capturas_bbcode',
  'mediainfo_completo',
  'enlaces_descarga',
  'enlaces_spoiler',
  'enlaces_identi',
  'fuente',
  'servidores',
  'creditos',
  'notas_uploader',
  'detalles_proyecto',
  'call_to_action',
  'capitulos',
  'password',
  'video_info_bloque',
  'video_info_identi',
  'subtitulos_info',
  'subtitulos_identi',
  'audio_info_bloque',
  'audio_info_identi',
  'artista',
  'album',
  'episodio',
  'tracklist',
  'espectrograma_bbcode',
]);

function extractCanonicalVars(text: string): string[] {
  const found = new Set<string>();
  const rx = /\{\{\s*([a-z0-9_áéíóúñ]+)\s*\}\}/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    const key = m[1].toLowerCase().trim();
    if (CANONICAL_POSTPRO_VARS.has(key)) {
      found.add(`{{${key}}}`);
    }
  }
  return Array.from(found);
}

function clipPreview(s: string, max = 72): string {
  const oneLine = (s || '').replace(/\s+/g, ' ').trim();
  if (oneLine.length <= max) return oneLine;
  return `${oneLine.slice(0, max - 1)}…`;
}

function buildForeignPlaceholderRegex(aliases: string[]): RegExp {
  const escaped = aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // Matches {var}, {{ var }}, %var%, or [VAR] (case-insensitive)
  return new RegExp(
    `(?:\\{\\{\\s*(?:${escaped})\\s*\\}\\}|\\{\\s*(?:${escaped})\\s*\\}|%(?:${escaped})%|\\[(?:${escaped})\\])`,
    'gi'
  );
}

const DECORATIVE_IMG_HINT_RX =
  /separador|divider|line|datos|sinopsis|capturas|descarga|mediainfo|titulo|info|ficha|trailer|password|audio|subtitulos|creditos|notas|banner[_-]?static/i;

interface InternalRule {
  item: AutomationConversionItem;
  apply: (title: string, body: string) => { title: string; body: string };
}

function buildConversionRules(titlePattern: string, bodyPattern: string): InternalRule[] {
  const rules: InternalRule[] = [];
  const combined = `${titlePattern}\n${bodyPattern}`;
  const isIdenti = /\[jd\]|identi/i.test(combined);
  const isMusic = /tracklist|espectrograma|discograf|\bálbum\b|\balbum\b/i.test(combined);

  // 1. Placeholders externos ({title}, %sinopsis%, [MEDIAINFO], {{ synopsis }}, etc.)
  for (const mapping of FOREIGN_VAR_MAP) {
    const rx = buildForeignPlaceholderRegex(mapping.aliases);
    const match = combined.match(rx);
    if (match && match.length > 0) {
      rules.push({
        item: {
          id: `syntax-${mapping.canonical}`,
          label: `Normalizar marcador externo (${mapping.label})`,
          targetVar: `{{${mapping.canonical}}}`,
          category: 'syntax',
          beforePreview: match[0],
          afterPreview: `{{${mapping.canonical}}}`,
          enabled: true,
        },
        apply: (t, b) => ({
          title: t.replace(rx, `{{${mapping.canonical}}}`),
          body: b.replace(rx, `{{${mapping.canonical}}}`),
        }),
      });
    }
  }

  // Espacios dentro de variables ya canónicas: {{ titulo }} -> {{titulo}}
  const spacedCanonicalRx = /\{\{\s+([a-z0-9_]+)\s*\}\}|\{\{\s*([a-z0-9_]+)\s+\}\}/gi;
  if (spacedCanonicalRx.test(combined)) {
    rules.push({
      item: {
        id: 'syntax-trim-spaces',
        label: 'Limpiar espacios dentro de variables {{ ... }}',
        targetVar: '{{variable}}',
        category: 'syntax',
        beforePreview: '{{ variable }}',
        afterPreview: '{{variable}}',
        enabled: true,
      },
      apply: (t, b) => {
        const clean = (s: string) =>
          s.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, k) => `{{${k.toLowerCase()}}}`);
        return { title: clean(t), body: clean(b) };
      },
    });
  }

  // 2. Patrón de título dinámico si no tiene {{titulo}}
  if (!/\{\{\s*(?:titulo|title|nombre)\s*\}\}/i.test(titlePattern)) {
    const suggestedTitle = isMusic
      ? '{{artista}} - {{album}} ({{anio}}) [{{fuente}}]'
      : '{{titulo}} ({{anio}}) [{{resolucion}}]';
    rules.push({
      item: {
        id: 'title-pattern',
        label: 'Hacer dinámico el Título del Post',
        targetVar: '{{titulo}}',
        category: 'metadata',
        beforePreview: clipPreview(titlePattern || '(Sin patrón de título)'),
        afterPreview: suggestedTitle,
        enabled: true,
      },
      apply: (t, b) => {
        if (/\((19\d\d|20\d\d)\)/.test(t) && t.trim().length > 8) {
          return {
            title: suggestedTitle,
            body: b,
          };
        }
        return { title: suggestedTitle, body: b };
      },
    });
  } else if (/\((19\d\d|20\d\d)\)/.test(titlePattern) && !/\{\{\s*anio\s*\}\}/i.test(titlePattern)) {
    rules.push({
      item: {
        id: 'title-year',
        label: 'Reemplazar año fijo en el título por {{anio}}',
        targetVar: '{{anio}}',
        category: 'metadata',
        beforePreview: clipPreview(titlePattern),
        afterPreview: clipPreview(titlePattern.replace(/\((19\d\d|20\d\d)\)/, '({{anio}})')),
        enabled: true,
      },
      apply: (t, b) => ({
        title: t.replace(/\((19\d\d|20\d\d)\)/, '({{anio}})'),
        body: b,
      }),
    });
  }

  // 3. Bloque MediaInfo estático -> {{mediainfo_completo}}
  if (!/\{\{\s*(?:mediainfo_completo|mediainfo)\s*\}\}/i.test(bodyPattern)) {
    const miCodeRx = /(\[(code|quote)[^\]]*\])([\s\S]{80,}?\b(?:General|Complete name|Nombre completo|Format|Formato)\b[\s\S]*?\b(?:Video|Audio|Bit rate|Codec ID)\b[\s\S]*?)(\[\/\2\])/i;
    const miMatch = bodyPattern.match(miCodeRx);
    if (miMatch) {
      rules.push({
        item: {
          id: 'mediainfo-block',
          label: 'Convertir MediaInfo estático a variable automática',
          targetVar: '{{mediainfo_completo}}',
          category: 'media',
          beforePreview: clipPreview(miMatch[3]),
          afterPreview: `${miMatch[1]}\n{{mediainfo_completo}}\n${miMatch[4]}`,
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(miCodeRx, '$1\n{{mediainfo_completo}}\n$4'),
        }),
      });
    }
  }

  // 4. Tráiler YouTube estático -> [youtube]{{trailer_url}}[/youtube]
  if (!/\{\{\s*(?:trailer_url|trailer)\s*\}\}/i.test(bodyPattern)) {
    const ytRx = /\[(youtube|video)\]\s*(https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[^\s\[]+|[a-zA-Z0-9_-]{11})\s*\[\/\1\]/i;
    const ytMatch = bodyPattern.match(ytRx);
    if (ytMatch) {
      rules.push({
        item: {
          id: 'trailer-youtube',
          label: 'Convertir enlace de YouTube fijo a {{trailer_url}}',
          targetVar: '{{trailer_url}}',
          category: 'media',
          beforePreview: clipPreview(ytMatch[0]),
          afterPreview: `[${ytMatch[1]}]{{trailer_url}}[/${ytMatch[1]}]`,
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(ytRx, '[$1]{{trailer_url}}[/$1]'),
        }),
      });
    }
  }

  // 5. Capturas estáticas (2+ imágenes bajo encabezado Capturas / Screenshots) -> {{capturas_bbcode}}
  if (!/\{\{\s*(?:capturas_bbcode|capturas)\s*\}\}/i.test(bodyPattern)) {
    const capturesSectionRx =
      /(capturas[^\n]*\n(?:\s*\[(?:\/?(?:center|b|color|size|img|u))[^\]]*\]\s*\n?)*)((?:\s*(?:\[url=[^\]]+\])?\[img\]https?:\/\/[^\[\s]+\[\/img\](?:\[\/url\])?\s*){2,})/i;
    const capMatch = bodyPattern.match(capturesSectionRx);
    if (capMatch) {
      rules.push({
        item: {
          id: 'capturas-block',
          label: 'Convertir bloque de Capturas fijas a {{capturas_bbcode}}',
          targetVar: '{{capturas_bbcode}}',
          category: 'media',
          beforePreview: clipPreview(capMatch[2]),
          afterPreview: '{{capturas_bbcode}}',
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(capturesSectionRx, '$1{{capturas_bbcode}}\n'),
        }),
      });
    }
  }

  // 6. Enlaces de descarga ([jd]...[/jd] o [spoiler=...] con hosts conocidos)
  if (!/\{\{\s*(?:enlaces_descarga|enlaces_identi|enlaces_spoiler)\s*\}\}/i.test(bodyPattern)) {
    const jdRx = /(\[jd\])\s*([\s\S]*?https?:\/\/[\s\S]*?)\s*(\[\/jd\])/i;
    const jdMatch = bodyPattern.match(jdRx);
    if (jdMatch) {
      const targetVar = isIdenti ? '{{enlaces_identi}}' : '{{enlaces_descarga}}';
      rules.push({
        item: {
          id: 'links-jd',
          label: 'Convertir bloque [jd] a enlaces automáticos',
          targetVar,
          category: 'links',
          beforePreview: clipPreview(jdMatch[2]),
          afterPreview: `[jd]\n${targetVar}\n[/jd]`,
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(jdRx, `$1\n${targetVar}\n$3`),
        }),
      });
    } else {
      const spoilerLinksRx =
        /(\[spoiler(?:=[^\]]*)?\])\s*([\s\S]*?https?:\/\/(?:[^\s\]]*(?:mega\.nz|mediafire|1fichier|drive\.google|pixeldrain|terabox|gofile|rapidgator|katfile|qiwi|buzzheavier|uploady|filerice|krakenfiles))[\s\S]*?)\s*(\[\/spoiler\])/i;
      const spMatch = bodyPattern.match(spoilerLinksRx);
      if (spMatch) {
        rules.push({
          item: {
            id: 'links-spoiler',
            label: 'Convertir enlaces dentro de [spoiler] a {{enlaces_descarga}}',
            targetVar: '{{enlaces_descarga}}',
            category: 'links',
            beforePreview: clipPreview(spMatch[2]),
            afterPreview: `${spMatch[1]}\n{{enlaces_descarga}}\n${spMatch[3]}`,
            enabled: true,
          },
          apply: (t, b) => ({
            title: t,
            body: b.replace(spoilerLinksRx, '$1\n{{enlaces_descarga}}\n$3'),
          }),
        });
      }
    }
  }

  // 7. Password / Contraseña estática -> {{password}}
  if (!/\{\{\s*(?:password|contraseña|contrasena|pass)\s*\}\}/i.test(bodyPattern)) {
    const passInlineRx = /(\b(?:password|contraseñ?a)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r]{2,48})/i;
    const passBlockRx = /((?:password|contraseñ?a)[^\n]*\n(?:\s*\[\/?(?:center|b|color|size|u)[^\]]*\]\s*\n)*)\s*(?!\[img\]|http|\[\/?spoiler|\[\/?center)([^\[\n\r]{2,48})/i;
    const inlineMatch = bodyPattern.match(passInlineRx);
    const blockMatch = !inlineMatch ? bodyPattern.match(passBlockRx) : null;

    if (inlineMatch && !/\{\{/.test(inlineMatch[2])) {
      rules.push({
        item: {
          id: 'password-var',
          label: 'Convertir Contraseña fija a {{password}}',
          targetVar: '{{password}}',
          category: 'post',
          beforePreview: clipPreview(inlineMatch[0]),
          afterPreview: clipPreview(`${inlineMatch[1]} {{password}}`),
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(passInlineRx, '$1 {{password}}'),
        }),
      });
    } else if (blockMatch && !/\{\{/.test(blockMatch[2])) {
      rules.push({
        item: {
          id: 'password-var',
          label: 'Convertir bloque de Contraseña a {{password}}',
          targetVar: '{{password}}',
          category: 'post',
          beforePreview: clipPreview(blockMatch[2]),
          afterPreview: '{{password}}',
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(passBlockRx, '$1{{password}}'),
        }),
      });
    }
  }

  // 8. Sinopsis estática -> {{sinopsis}}
  if (!/\{\{\s*(?:sinopsis|overview|plot|descripcion|resumen)\s*\}\}/i.test(bodyPattern)) {
    const synInlineRx = /(\b(?:sinopsis|argumento|descripci[oó]n|resumen)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\{\n]{25,})/i;
    const synSectionRx =
      /(\b(?:sinopsis|argumento)\b[^\n]*\n(?:\s*\[(?:\/?(?:center|b|i|color|size|u|quote|img))[^\]]*\]\s*\n?)*)((?!\s*\[img\]|\s*\{\{)[^\[\{\n]{35,}(?:\n(?!\s*\[(?:center|img|b|code|spoiler|jd|youtube)|.*?(?:datos|ficha|capturas|descarga|mediainfo))[^\[\{\n]{15,})*)/i;
    const synMatch = bodyPattern.match(synInlineRx) || bodyPattern.match(synSectionRx);
    if (synMatch && synMatch[2]) {
      rules.push({
        item: {
          id: 'sinopsis-var',
          label: 'Convertir Sinopsis estática a {{sinopsis}}',
          targetVar: '{{sinopsis}}',
          category: 'metadata',
          beforePreview: clipPreview(synMatch[2]),
          afterPreview: '{{sinopsis}}',
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: synInlineRx.test(b)
            ? b.replace(synInlineRx, '$1 {{sinopsis}}')
            : b.replace(synSectionRx, '$1{{sinopsis}}'),
        }),
      });
    }
  }

  // 9. Campos etiquetados comunes (Fuente, Año, Género, Duración, Peso, Resolución, Audio, Créditos, Notas)
  const labeledFields: Array<{
    id: string;
    targetVar: string;
    label: string;
    category: AutomationConversionCategory;
    pattern: RegExp;
  }> = [
    {
      id: 'field-fuente',
      targetVar: 'fuente',
      label: 'Convertir Fuente fija a {{fuente}}',
      category: 'post',
      pattern: /(\b(?:fuente|source|origen)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{2,48})/i,
    },
    {
      id: 'field-anio',
      targetVar: 'anio',
      label: 'Convertir Año fijo a {{anio}}',
      category: 'metadata',
      pattern: /(\b(?:año|anio|year|lanzamiento)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*((?:19|20)\d{2})\b/i,
    },
    {
      id: 'field-generos',
      targetVar: 'generos',
      label: 'Convertir Género(s) fijos a {{generos}}',
      category: 'metadata',
      pattern: /(\b(?:g[eé]neros?|genre)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{3,70})/i,
    },
    {
      id: 'field-duracion',
      targetVar: 'duracion',
      label: 'Convertir Duración fija a {{duracion}}',
      category: 'media',
      pattern: /(\b(?:duraci[oó]n|duration|runtime)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{2,40})/i,
    },
    {
      id: 'field-peso',
      targetVar: 'peso_archivo',
      label: 'Convertir Peso / Tamaño fijo a {{peso_archivo}}',
      category: 'media',
      pattern: /(\b(?:peso|tamañ?o|size)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{2,40})/i,
    },
    {
      id: 'field-resolucion',
      targetVar: 'resolucion',
      label: 'Convertir Resolución / Calidad fija a {{resolucion}}',
      category: 'media',
      pattern: /(\b(?:resoluci[oó]n|calidad|quality)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{2,40})/i,
    },
    {
      id: 'field-audio',
      targetVar: 'audio_idiomas',
      label: 'Convertir Audio / Idiomas fijos a {{audio_idiomas}}',
      category: 'media',
      pattern: /(\b(?:audio|idiomas?)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{2,70})/i,
    },
    {
      id: 'field-creditos',
      targetVar: 'creditos',
      label: 'Convertir Créditos / Uploader fijos a {{creditos}}',
      category: 'post',
      pattern: /(\b(?:cr[eé]ditos|uploader|ripped by|subido por)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{2,60})/i,
    },
    {
      id: 'field-notas',
      targetVar: 'notas_uploader',
      label: 'Convertir Notas fijas a {{notas_uploader}}',
      category: 'post',
      pattern: /(\b(?:notas?(?:\s+del\s+uploader)?|observaciones)\b(?:\s*\[\/[a-z]+\])*?\s*:\s*(?:\[[a-z0-9=#]+\])*)\s*([^\[\n\r\{]{4,140})/i,
    },
  ];

  for (const lf of labeledFields) {
    const varRx = new RegExp(`\\{\\{\\s*${lf.targetVar}\\s*\\}\\}`, 'i');
    if (varRx.test(bodyPattern)) continue;
    const m = bodyPattern.match(lf.pattern);
    if (m && m[2] && !/\{\{/.test(m[2])) {
      rules.push({
        item: {
          id: lf.id,
          label: lf.label,
          targetVar: `{{${lf.targetVar}}}`,
          category: lf.category,
          beforePreview: clipPreview(m[0]),
          afterPreview: clipPreview(`${m[1]} {{${lf.targetVar}}}`),
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(lf.pattern, `$1 {{${lf.targetVar}}}`),
        }),
      });
    }
  }

  // 10. Portada / Poster estático -> [img]{{poster_url}}[/img] (solo si no existe ya)
  if (!/\{\{\s*(?:poster_url|poster|portada|cover|cover_url)\s*\}\}/i.test(bodyPattern)) {
    const imgRx = /\[img\](https?:\/\/[^\[\s]+\.(?:jpg|jpeg|png|webp)(?:\?[^\[\s]*)?)\[\/img\]/gi;
    let imgMatch: RegExpExecArray | null;
    while ((imgMatch = imgRx.exec(bodyPattern)) !== null) {
      const fullTag = imgMatch[0];
      const url = imgMatch[1];
      if (DECORATIVE_IMG_HINT_RX.test(url)) continue;
      rules.push({
        item: {
          id: 'poster-var',
          label: 'Convertir imagen de Portada fija a {{poster_url}}',
          targetVar: '{{poster_url}}',
          category: 'arts',
          beforePreview: clipPreview(fullTag),
          afterPreview: '[img]{{poster_url}}[/img]',
          enabled: false, // Opcional por si era un banner decorativo del diseño
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(fullTag, '[img]{{poster_url}}[/img]'),
        }),
      });
      break;
    }
  }

  // 11. Call to action final tradicional -> {{call_to_action}}
  if (!/\{\{\s*call_to_action\s*\}\}/i.test(bodyPattern)) {
    const ctaRx =
      /(?:Si te encant[óo] el contenido ap[óo]yame dejando tu comentario y puntuando el post\s*:D|Si te gust[óo] mi contenido,\s*comparte y comenta\s*:D|Si te gust[óo] el aporte,\s*(?:comparte y comenta\s*:D|deja tu comentario y punt[úu]a el post))/i;
    const ctaMatch = bodyPattern.match(ctaRx);
    if (ctaMatch) {
      rules.push({
        item: {
          id: 'cta-var',
          label: 'Convertir despedida final a {{call_to_action}} editable',
          targetVar: '{{call_to_action}}',
          category: 'post',
          beforePreview: clipPreview(ctaMatch[0]),
          afterPreview: '{{call_to_action}}',
          enabled: true,
        },
        apply: (t, b) => ({
          title: t,
          body: b.replace(ctaRx, '{{call_to_action}}'),
        }),
      });
    }
  }

  return rules;
}

export function analyzeTemplateForAutomation(
  titlePattern: string,
  bodyPattern: string
): TemplateAutomationAnalysis {
  const combined = `${titlePattern || ''}\n${bodyPattern || ''}`;
  const alreadyCompatibleVars = extractCanonicalVars(combined);
  const rules = buildConversionRules(titlePattern || '', bodyPattern || '');
  const isMusic = /tracklist|espectrograma|discograf|\bálbum\b|\balbum\b/i.test(combined);

  const recommendedMissingBlocks: TemplateAutomationAnalysis['recommendedMissingBlocks'] = [];
  const willHaveVar = (v: string) =>
    alreadyCompatibleVars.includes(`{{${v}}}`) ||
    rules.some((r) => r.item.targetVar === `{{${v}}}`);

  if (!willHaveVar('sinopsis')) {
    recommendedMissingBlocks.push({
      id: 'add-sinopsis',
      label: 'Agregar bloque de Sinopsis automática',
      targetVar: '{{sinopsis}}',
      snippet: `\n[center][b][color=#00f0ff]SINOPSIS[/color][/b]\n{{sinopsis}}[/center]\n`,
    });
  }
  if (!willHaveVar('fuente')) {
    recommendedMissingBlocks.push({
      id: 'add-fuente',
      label: 'Agregar campo Fuente editable ({{fuente}})',
      targetVar: '{{fuente}}',
      snippet: `\n[center][b]Fuente:[/b] {{fuente}}[/center]\n`,
    });
  }
  if (!isMusic && !willHaveVar('mediainfo_completo')) {
    recommendedMissingBlocks.push({
      id: 'add-mediainfo',
      label: 'Agregar bloque técnico MediaInfo',
      targetVar: '{{mediainfo_completo}}',
      snippet: `\n[center][b][color=#00f0ff]MEDIAINFO[/color][/b]\n[spoiler=Datos Técnicos][code]{{mediainfo_completo}}[/code][/spoiler][/center]\n`,
    });
  }
  if (!isMusic && !willHaveVar('capturas_bbcode')) {
    recommendedMissingBlocks.push({
      id: 'add-capturas',
      label: 'Agregar bloque de Capturas automáticas',
      targetVar: '{{capturas_bbcode}}',
      snippet: `\n[center][b][color=#00f0ff]CAPTURAS[/color][/b]\n{{capturas_bbcode}}[/center]\n`,
    });
  }
  if (
    !willHaveVar('enlaces_descarga') &&
    !willHaveVar('enlaces_identi') &&
    !willHaveVar('enlaces_spoiler')
  ) {
    recommendedMissingBlocks.push({
      id: 'add-links',
      label: 'Agregar sección de Enlaces y Contraseña',
      targetVar: '{{enlaces_descarga}}',
      snippet: `\n[center][b][color=#00f0ff]ENLACES DE DESCARGA[/color][/b]\n[spoiler=Descarga]{{enlaces_descarga}}[/spoiler]\n[b]Password:[/b] {{password}}[/center]\n`,
    });
  }

  return {
    alreadyCompatibleVars,
    suggestions: rules.map((r) => r.item),
    recommendedMissingBlocks,
  };
}

export function applySelectedAutomationConversions(
  titlePattern: string,
  bodyPattern: string,
  selectedRuleIds: Set<string>,
  selectedAppendBlockIds: Set<string> = new Set()
): {
  nextTitle: string;
  nextBody: string;
  appliedCount: number;
  detectedVars: string[];
} {
  const rules = buildConversionRules(titlePattern || '', bodyPattern || '');
  const analysis = analyzeTemplateForAutomation(titlePattern || '', bodyPattern || '');

  let nextTitle = titlePattern || '';
  let nextBody = bodyPattern || '';
  let appliedCount = 0;

  for (const rule of rules) {
    if (!selectedRuleIds.has(rule.item.id)) continue;
    const out = rule.apply(nextTitle, nextBody);
    if (out.title !== nextTitle || out.body !== nextBody) {
      appliedCount++;
    }
    nextTitle = out.title;
    nextBody = out.body;
  }

  for (const blk of analysis.recommendedMissingBlocks) {
    if (!selectedAppendBlockIds.has(blk.id)) continue;
    nextBody = `${nextBody.trimEnd()}\n${blk.snippet}`;
    appliedCount++;
  }

  const detectedVars = extractCanonicalVars(`${nextTitle}\n${nextBody}`);
  return {
    nextTitle,
    nextBody,
    appliedCount,
    detectedVars,
  };
}

function isNonPlaceholderPoster(val?: string): boolean {
  const v = (val || '').trim();
  if (!v) return false;
  if (v.startsWith('data:image/svg+xml')) return false;
  return true;
}

/**
 * Evalúa si los campos obligatorios que usa la plantilla activa están vacíos tras la automatización.
 */
export function analyzeMissingRequiredFields(
  titlePattern: string,
  bodyPattern: string,
  context: Partial<MediaContext>
): RequiredFieldsCheckResult {
  const combined = `${titlePattern || ''}\n${bodyPattern || ''}`;
  const missingFields: MissingRequiredField[] = [];
  let checkedCount = 0;

  const checkRule = (
    rx: RegExp,
    alwaysCheck: boolean,
    field: MissingRequiredField,
    isPresent: () => boolean
  ) => {
    if (!alwaysCheck && !rx.test(combined)) return;
    checkedCount++;
    if (!isPresent()) {
      missingFields.push(field);
    }
  };

  checkRule(
    /\{\{\s*(?:titulo|title|nombre)\s*\}\}/i,
    true,
    {
      key: 'titulo',
      label: 'Título',
      hint: 'El título del post está vacío',
      actionType: 'inline',
      priority: 'primary',
    },
    () => Boolean((context.titulo || '').trim())
  );

  checkRule(
    /\{\{\s*(?:sinopsis|overview|plot|descripcion|resumen)\s*\}\}/i,
    false,
    {
      key: 'sinopsis',
      label: 'Sinopsis',
      hint: 'La sinopsis/reseña no se encontró tras la automatización',
      actionType: 'inline',
      priority: 'primary',
    },
    () => Boolean((context.sinopsis || '').trim())
  );

  checkRule(
    /\{\{\s*(?:fuente|source)\s*\}\}/i,
    false,
    {
      key: 'fuente',
      label: 'Fuente',
      hint: 'Selecciona la fuente (WEB-DL, BDRip, CD, VinilRip...)',
      actionType: 'fuente',
      priority: 'primary',
    },
    () => Boolean((context.fuente || '').trim())
  );

  checkRule(
    /\{\{\s*(?:anio|year|año)\s*\}\}/i,
    false,
    {
      key: 'anio',
      label: 'Año',
      hint: 'Año de estreno / lanzamiento vacío',
      actionType: 'inline',
      priority: 'secondary',
    },
    () => Boolean((context.anio || '').trim())
  );

  checkRule(
    /\{\{\s*(?:generos|genres|genero)\s*\}\}/i,
    false,
    {
      key: 'generos',
      label: 'Géneros',
      hint: 'Sin géneros asignados',
      actionType: 'inline',
      priority: 'secondary',
    },
    () => Boolean((context.generos || '').trim())
  );

  checkRule(
    /\{\{\s*(?:poster_url|poster|portada|cover|cover_url)\s*\}\}/i,
    false,
    {
      key: 'poster_url',
      label: 'Portada',
      hint: 'Sin carátula / poster asignado',
      actionType: 'cover',
      priority: 'secondary',
    },
    () => isNonPlaceholderPoster(context.poster_url)
  );

  checkRule(
    /\{\{\s*artista\s*\}\}/i,
    false,
    {
      key: 'artista',
      label: 'Artista',
      hint: 'Nombre del artista o banda vacío',
      actionType: 'inline',
      priority: 'primary',
    },
    () => Boolean((context.artista || '').trim())
  );

  checkRule(
    /\{\{\s*album\s*\}\}/i,
    false,
    {
      key: 'album',
      label: 'Álbum',
      hint: 'Nombre del álbum vacío',
      actionType: 'inline',
      priority: 'secondary',
    },
    () => Boolean((context.album || '').trim())
  );

  checkRule(
    /\{\{\s*tracklist\s*\}\}/i,
    false,
    {
      key: 'tracklist',
      label: 'Tracklist',
      hint: 'Lista de pistas vacía',
      actionType: 'inline',
      priority: 'secondary',
    },
    () => Boolean((context.tracklist || '').trim())
  );

  checkRule(
    /\{\{\s*(?:mediainfo_completo|mediainfo)\s*\}\}/i,
    false,
    {
      key: 'mediainfo_completo',
      label: 'MediaInfo',
      hint: 'Falta escanear el archivo para obtener MediaInfo técnico',
      actionType: 'ingest',
      priority: 'secondary',
    },
    () => Boolean((context.mediainfo_completo || '').trim())
  );

  return {
    missingFields,
    checkedCount,
    isComplete: missingFields.length === 0,
  };
}
