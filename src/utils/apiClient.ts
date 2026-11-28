import type {
  ApiProviderConfig,
  ApiVerificationResult,
  ArtworkSourceProvider,
  FanartArtworkItem,
  ImageHostProvider,
  ImportedGameItem,
  UserConfig,
} from '../types';

export function parseTmdbIdInput(
  raw?: string,
  fallbackType?: string
): { id: string; type?: 'movie' | 'tv'; collectionId?: string } {
  const s = (raw || '').trim();
  if (!s) {
    return {
      id: '',
      type: fallbackType === 'tv' ? 'tv' : fallbackType === 'movie' ? 'movie' : undefined,
    };
  }
  const colMatch = s.match(/(?:themoviedb\.org\/)?collection\/(\d+)/i);
  if (colMatch) {
    return {
      id: '',
      collectionId: colMatch[1],
      type: 'movie',
    };
  }
  const urlMatch = s.match(/(?:themoviedb\.org\/)?(movie|tv)\/(\d+)/i);
  if (urlMatch) {
    return {
      type: urlMatch[1].toLowerCase() === 'tv' ? 'tv' : 'movie',
      id: urlMatch[2],
    };
  }
  const digits = s.match(/\d+/);
  return {
    id: digits ? digits[0] : s,
    type: fallbackType === 'tv' ? 'tv' : fallbackType === 'movie' ? 'movie' : undefined,
  };
}

export function parseImdbIdInput(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const match = s.match(/tt\d{5,12}/i);
  return match ? match[0].toLowerCase() : s;
}

const EDITION_TAG_PATTERNS: Array<{ rx: RegExp; label: string }> = [
  { rx: /\b(?:director'?s?\s*cut|montaje del director|corte del director)\b/i, label: "Director's Cut" },
  { rx: /\b(?:extended\s*(?:cut|edition|version)|edici[oó]n extendida|versi[oó]n extendida)\b/i, label: 'Extended Cut' },
  { rx: /\b(?:unrated(?:\s*cut|\s*edition)?|sin censura)\b/i, label: 'Unrated' },
  { rx: /\b(?:theatrical\s*(?:cut|edition|version)|versi[oó]n cine|estreno en cines)\b/i, label: 'Theatrical Cut' },
  { rx: /\b(?:final\s*cut|corte final)\b/i, label: 'Final Cut' },
  { rx: /\b(?:special\s*edition|edici[oó]n especial)\b/i, label: 'Special Edition' },
  { rx: /\b(?:ultimate\s*edition|edici[oó]n definitiva)\b/i, label: 'Ultimate Edition' },
  { rx: /\b(?:anniversary\s*edition|edici[oó]n aniversario)\b/i, label: 'Anniversary Edition' },
  { rx: /\b(?:criterion(?:\s*collection)?)\b/i, label: 'Criterion Edition' },
  { rx: /\b(?:remastered|remasterizada|4k\s*restoration|restaurada)\b/i, label: 'Remastered' },
  { rx: /\b(?:open\s*matte)\b/i, label: 'Open Matte' },
  { rx: /\b(?:imax(?:\s*edition)?)\b/i, label: 'IMAX' },
];

export function parseSearchTitleAndEdition(rawTitle: string): {
  cleanTitle: string;
  editionLabel: string;
  queryVariants: string[];
} {
  const raw = (rawTitle || '').replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return { cleanTitle: '', editionLabel: '', queryVariants: [] };

  let editionLabel = '';
  for (const item of EDITION_TAG_PATTERNS) {
    if (item.rx.test(raw)) {
      editionLabel = item.label;
      break;
    }
  }

  const stripEditions = (s: string) =>
    s
      .replace(/\b(?:director'?s?\s*cut|extended\s*(?:cut|edition|version)|unrated(?:\s*cut|\s*edition)?|theatrical\s*(?:cut|edition|version)|final\s*cut|special\s*edition|ultimate\s*edition|anniversary\s*edition|criterion(?:\s*collection)?|remastered|remasterizada|4k\s*restoration|restaurada|open\s*matte|imax(?:\s*edition)?|complete\s*series|complete\s*collection|collection|colecci[oó]n|temporada\s*\d+|season\s*\d+|latino|dual|multi|subtitulada|castellano)\b/gi, ' ')
      .replace(/[()[\]{}]+/g, ' ')
      .replace(/\s*[-–:]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const cleanTitle = stripEditions(raw) || raw;
  const variants: string[] = [];
  const pushVar = (v: string) => {
    const t = v.trim();
    if (t && !variants.some((x) => x.toLowerCase() === t.toLowerCase())) {
      variants.push(t);
    }
  };

  pushVar(cleanTitle);
  // Typo-friendly singularization for words >= 5 chars ending in 's' (e.g. "battle royales" -> "battle royale")
  const singularized = cleanTitle
    .split(/\s+/)
    .map((w) => (w.length >= 6 && /[a-z]s$/i.test(w) ? w.slice(0, -1) : w))
    .join(' ');
  pushVar(singularized);
  if (raw.toLowerCase() !== cleanTitle.toLowerCase()) pushVar(raw);

  return { cleanTitle, editionLabel, queryVariants: variants };
}

/**
 * Evaluates a subset of JSONPath expressions such as:
 * - $.data.Media.title.romaji
 * - $.results[0].genres[*].name
 * - $.genres[*]
 * - https://image.tmdb.org/t/p/w500{{$.results[0].poster_path}}
 */
export function evaluateJsonPath(data: unknown, expr: string): string {
  if (!expr || !expr.trim() || data == null) return '';

  // Template string containing embedded {{$.path}} expressions (e.g. TMDB poster URL)
  if (expr.includes('{{$.')) {
    let anyResolved = false;
    const out = expr.replace(/\{\{(\$\.[^}]+)\}\}/g, (_, innerPath) => {
      const resolved = evaluateJsonPath(data, innerPath.trim());
      if (resolved) anyResolved = true;
      return resolved;
    });
    return anyResolved ? out : '';
  }

  const cleaned = expr.trim().replace(/^\$\.?/, '');
  if (!cleaned) return '';

  const tokens: Array<string | number | '*'> = [];
  const tokenRegex = /([^.[\]]+)|\[(\*|\d+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(cleaned)) !== null) {
    if (m[1] !== undefined) {
      tokens.push(m[1]);
    } else if (m[2] !== undefined) {
      tokens.push(m[2] === '*' ? '*' : Number(m[2]));
    }
  }

  let current: unknown[] = [data];
  for (const tok of tokens) {
    const next: unknown[] = [];
    for (const node of current) {
      if (node == null) continue;
      if (tok === '*') {
        if (Array.isArray(node)) {
          next.push(...node);
        } else if (typeof node === 'object') {
          next.push(...Object.values(node as Record<string, unknown>));
        }
      } else if (typeof tok === 'number') {
        if (Array.isArray(node) && tok < node.length) {
          next.push(node[tok]);
        }
      } else {
        if (typeof node === 'object' && !Array.isArray(node)) {
          const val = (node as Record<string, unknown>)[tok];
          if (val !== undefined) next.push(val);
        }
      }
    }
    current = next;
  }

  const flattened: string[] = [];
  for (const item of current) {
    if (item == null) continue;
    if (Array.isArray(item)) {
      for (const sub of item) {
        if (sub != null && typeof sub !== 'object') flattened.push(String(sub));
      }
    } else if (typeof item !== 'object') {
      flattened.push(String(item));
    }
  }

  return flattened.join(', ');
}

export function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function replaceQueryVariables(
  template: string,
  params: {
    query: string;
    title: string;
    artist: string;
    year: string;
    tmdbKey: string;
    omdbKey: string;
    fanartKey: string;
    fanartClientKey: string;
  },
  encodeForUrl: boolean
): string {
  const enc = (s: string) =>
    encodeForUrl ? encodeURIComponent(s) : s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return template
    .replace(/\{\{query\}\}/gi, enc(params.query))
    .replace(/\{\{title\}\}/gi, enc(params.title))
    .replace(/\{\{artist\}\}/gi, enc(params.artist))
    .replace(/\{\{year\}\}/gi, enc(params.year))
    .replace(/\{\{tmdbKey\}\}/gi, enc(params.tmdbKey))
    .replace(/\{\{omdbKey\}\}/gi, enc(params.omdbKey))
    .replace(/\{\{fanartKey\}\}/gi, enc(params.fanartKey))
    .replace(/\{\{fanartClientKey\}\}/gi, enc(params.fanartClientKey));
}

async function proxyRequest(params: {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
}): Promise<{
  ok: boolean;
  status: number;
  statusText?: string;
  latencyMs: number;
  data: unknown;
  rawText: string;
  error?: string;
}> {
  const res = await fetch('/api/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: params.url,
      method: params.method || 'GET',
      headers: params.headers || { Accept: 'application/json' },
      body: params.body,
    }),
  });
  const payload = await res.json();
  return {
    ok: Boolean(res.ok && payload.ok),
    status: payload.status || res.status,
    statusText: payload.statusText,
    latencyMs: payload.latencyMs || 0,
    data: payload.data,
    rawText: payload.rawText || '',
    error: payload.error,
  };
}

function toFanartPreviewUrl(fullUrl: string): string {
  if (fullUrl.includes('/fanart/')) {
    return fullUrl.replace('/fanart/', '/bigpreview/');
  }
  return fullUrl;
}

interface RawFanartImageEntry {
  id?: string | number;
  url?: string;
  lang?: string;
  likes?: string | number;
}

function sortFanartEntries(entries: RawFanartImageEntry[]): RawFanartImageEntry[] {
  const langScore = (lang?: string): number => {
    const l = (lang || '').toLowerCase();
    if (l === 'es') return 4;
    if (l === 'en') return 3;
    if (l === '00' || l === '') return 2;
    return 1;
  };
  return [...entries].sort((a, b) => {
    const lDiff = langScore(b.lang) - langScore(a.lang);
    if (lDiff !== 0) return lDiff;
    return (Number(b.likes) || 0) - (Number(a.likes) || 0);
  });
}

export interface FanartAssetLookupOptions {
  mediaType?: string;
  tmdbId?: string;
  imdbId?: string;
  tvdbId?: string;
  mbidId?: string;
  title?: string;
  artist?: string;
  config: UserConfig;
}

export interface FanartTypedAssetResult {
  ok: boolean;
  kind: 'banner' | 'logo' | 'clearart';
  primaryUrl: string;
  items: FanartArtworkItem[];
  error?: string;
}

function collectFanartGroup(
  obj: Record<string, unknown>,
  keys: string[],
  kind: FanartArtworkItem['kind'],
  limit = 10,
  idOffset = 0
): FanartArtworkItem[] {
  const combined: RawFanartImageEntry[] = [];
  for (const k of keys) {
    const arr = obj[k];
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item && typeof item === 'object' && typeof (item as RawFanartImageEntry).url === 'string') {
          combined.push(item as RawFanartImageEntry);
        }
      }
    }
  }

  // Handle music albums nested array (`albums: [{ albumcover, cdart }]`)
  if (Array.isArray(obj.albums)) {
    for (const alb of obj.albums) {
      if (!alb || typeof alb !== 'object') continue;
      const aObj = alb as Record<string, unknown>;
      for (const k of keys) {
        const arr = aObj[k];
        if (Array.isArray(arr)) {
          for (const item of arr) {
            if (item && typeof item === 'object' && typeof (item as RawFanartImageEntry).url === 'string') {
              combined.push(item as RawFanartImageEntry);
            }
          }
        }
      }
    }
  }

  const sorted = sortFanartEntries(combined);
  const items: FanartArtworkItem[] = [];
  for (let i = 0; i < Math.min(sorted.length, limit); i++) {
    const item = sorted[i];
    if (!item.url) continue;
    items.push({
      id: `${kind}-${item.id ?? i}-${idOffset + items.length}`,
      kind,
      source: 'fanart',
      url: item.url,
      previewUrl: toFanartPreviewUrl(item.url),
      lang: (item.lang || '00').toUpperCase(),
      likes: Number(item.likes) || 0,
    });
  }
  return items;
}

const FANART_LOGO_KEYS = [
  'hdmovielogo',
  'movielogo',
  'hdtvlogo',
  'clearlogo',
  'hdmusiclogo',
  'musiclogo',
];
const FANART_BANNER_KEYS = ['moviebanner', 'tvbanner', 'musicbanner'];
const FANART_CLEARART_KEYS = ['hdmovieclearart', 'movieart', 'hdclearart', 'clearart'];

export function extractFanartLogos(json: unknown): FanartArtworkItem[] {
  if (!json || typeof json !== 'object') return [];
  return collectFanartGroup(json as Record<string, unknown>, FANART_LOGO_KEYS, 'logo');
}

export function extractFanartBanners(json: unknown): FanartArtworkItem[] {
  if (!json || typeof json !== 'object') return [];
  return collectFanartGroup(json as Record<string, unknown>, FANART_BANNER_KEYS, 'banner');
}

export function extractFanartClearArts(json: unknown): FanartArtworkItem[] {
  if (!json || typeof json !== 'object') return [];
  return collectFanartGroup(json as Record<string, unknown>, FANART_CLEARART_KEYS, 'clearart');
}

export function parseFanartTvResponse(json: unknown): {
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
} {
  const extracted: Record<string, string> = {};
  const gallery: FanartArtworkItem[] = [];
  if (!json || typeof json !== 'object') return { extracted, gallery };

  const obj = json as Record<string, unknown>;

  const pushGroup = (
    keys: string[],
    kind: FanartArtworkItem['kind'],
    targetField: string
  ) => {
    const items = collectFanartGroup(obj, keys, kind, 10, gallery.length);
    if (items.length > 0 && items[0].url && !extracted[targetField]) {
      extracted[targetField] = items[0].url;
    }
    gallery.push(...items);
  };

  // Logo (Movie -> TV -> Music)
  pushGroup(FANART_LOGO_KEYS, 'logo', 'logo_url');
  // Banner (Movie -> TV -> Music)
  pushGroup(FANART_BANNER_KEYS, 'banner', 'banner_url');
  // ClearArt (Movie -> TV)
  pushGroup(FANART_CLEARART_KEYS, 'clearart', 'clearart_url');
  // Poster / Album Cover
  pushGroup(['movieposter', 'tvposter', 'seasonposter', 'albumcover'], 'poster', 'poster_url');
  // Background 4K / HD
  pushGroup(
    [
      'moviebackground',
      'movie4kbackground',
      'showbackground',
      'show4kbackground',
      'artistbackground',
      'artist4kbackground',
    ],
    'background',
    'background_url'
  );
  // Thumb / Disc
  pushGroup(['moviethumb', 'tvthumb', 'artistthumb'], 'thumb', 'thumb_url');
  pushGroup(['moviedisc', 'cdart'], 'disc', 'thumb_url');

  return { extracted, gallery };
}

export async function fetchFanartTvArtwork(
  opts: FanartAssetLookupOptions
): Promise<{
  ok: boolean;
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
  rawJson?: unknown;
  error?: string;
}> {
  const apiKey = opts.config.fanartApiKey.trim();
  const clientKey = opts.config.fanartClientKey.trim();
  if (!apiKey && !clientKey) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: 'Falta Fanart.tv API Key en Configuración.',
    };
  }

  let mediaType = (opts.mediaType || '').toLowerCase();
  let tmdbId = (opts.tmdbId || '').trim();
  let imdbId = (opts.imdbId || '').trim();
  let tvdbId = (opts.tvdbId || '').trim();
  let mbidId = (opts.mbidId || '').trim();

  // Auto-resolve IDs from IMDb / title when needed (Fanart.tv TV requires TVDB or TMDB source=tmdb)
  const cleanTitle = (opts.title || '').trim();
  if (mediaType === 'tv' && !tvdbId && !tmdbId && imdbId) {
    try {
      const imdbLookup = await proxyRequest({
        url: `https://api.tvmaze.com/lookup/shows?imdb=${encodeURIComponent(imdbId)}`,
      });
      if (imdbLookup.ok && imdbLookup.data) {
        const foundTvdb = evaluateJsonPath(imdbLookup.data, '$.externals.thetvdb');
        if (foundTvdb) tvdbId = foundTvdb;
      }
    } catch {
      // Ignore TVMaze IMDb lookup error
    }
  }

  if (!tmdbId && !imdbId && !tvdbId && !mbidId && cleanTitle) {
    if (mediaType === 'music' || opts.artist) {
      const mbQuery = [opts.artist, cleanTitle].filter(Boolean).join(' ');
      try {
        const mbRes = await proxyRequest({
          url: `https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(opts.artist || mbQuery)}&fmt=json&limit=1`,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'PostProStudio/2.5 (desktop-bbcode-tool)',
          },
        });
        if (mbRes.ok && mbRes.data) {
          const foundMbid = evaluateJsonPath(mbRes.data, '$.artists[0].id');
          if (foundMbid) {
            mbidId = foundMbid;
            mediaType = 'music';
          }
        }
      } catch {
        // Ignore fallback lookup error
      }
    } else if (opts.config.tmdbApiKey.trim()) {
      try {
        const tmdbSearch = await proxyRequest({
          url: `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(
            opts.config.tmdbApiKey.trim()
          )}&language=es-ES&query=${encodeURIComponent(cleanTitle)}`,
        });
        if (tmdbSearch.ok && tmdbSearch.data) {
          const foundId = evaluateJsonPath(tmdbSearch.data, '$.results[0].id');
          const foundType = evaluateJsonPath(tmdbSearch.data, '$.results[0].media_type');
          if (foundId) {
            tmdbId = foundId;
            if (foundType === 'tv' || foundType === 'movie') mediaType = foundType;
          }
        }
      } catch {
        // Ignore TMDB resolve error
      }
    } else if (opts.config.omdbApiKey.trim()) {
      try {
        const omdbRes = await proxyRequest({
          url: `https://www.omdbapi.com/?apikey=${encodeURIComponent(
            opts.config.omdbApiKey.trim()
          )}&t=${encodeURIComponent(cleanTitle)}`,
        });
        if (omdbRes.ok && omdbRes.data) {
          const foundImdb = evaluateJsonPath(omdbRes.data, '$.imdbID');
          const foundType = evaluateJsonPath(omdbRes.data, '$.Type');
          if (foundImdb) imdbId = foundImdb;
          if (foundType === 'series') mediaType = 'tv';
          else if (foundType === 'movie') mediaType = 'movie';
        }
      } catch {
        // Ignore OMDb resolve error
      }
    }

    // Public TVMaze fallback if still no ID (or TV series with only IMDb ID)
    if ((!tmdbId && !imdbId && !tvdbId && !mbidId) || (mediaType === 'tv' && !tvdbId && !tmdbId)) {
      try {
        const tvUrl = imdbId
          ? `https://api.tvmaze.com/lookup/shows?imdb=${encodeURIComponent(imdbId)}`
          : `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(cleanTitle)}`;
        const tvRes = await proxyRequest({ url: tvUrl });
        if (tvRes.ok && tvRes.data) {
          const foundTvdb = evaluateJsonPath(tvRes.data, '$.externals.thetvdb');
          const foundImdb = evaluateJsonPath(tvRes.data, '$.externals.imdb');
          if (foundTvdb) tvdbId = foundTvdb;
          if (foundImdb && !imdbId) imdbId = foundImdb;
          if (foundTvdb || foundImdb) mediaType = 'tv';
        }
      } catch {
        // Ignore TVMaze fallback error
      }
    }
  }

  const queryParams = new URLSearchParams();
  if (apiKey) queryParams.set('api_key', apiKey);
  if (clientKey) queryParams.set('client_key', clientKey);

  let endpoint = '';
  if (mediaType === 'music' && mbidId) {
    endpoint = `https://webservice.fanart.tv/v3.2/music/${encodeURIComponent(mbidId)}?${queryParams.toString()}`;
  } else if (mediaType === 'tv') {
    const id = tvdbId || tmdbId || imdbId;
    if (!id) {
      return {
        ok: false,
        extracted: {},
        gallery: [],
        error: 'No se encontró TVDB/TMDB/IMDb ID para consultar Fanart.tv.',
      };
    }
    if (!tvdbId && tmdbId) {
      queryParams.set('source', 'tmdb');
    }
    endpoint = `https://webservice.fanart.tv/v3.2/tv/${encodeURIComponent(id)}?${queryParams.toString()}`;
  } else {
    const id = tmdbId || imdbId || tvdbId;
    if (!id) {
      return {
        ok: false,
        extracted: {},
        gallery: [],
        error: 'No se encontró TMDB/IMDb ID para consultar Fanart.tv.',
      };
    }
    endpoint = `https://webservice.fanart.tv/v3.2/movies/${encodeURIComponent(id)}?${queryParams.toString()}`;
  }

  try {
    const res = await proxyRequest({ url: endpoint });
    if (!res.ok) {
      if (mediaType === 'music' && mbidId && !endpoint.includes('/music/albums/')) {
        const albumRes = await proxyRequest({
          url: `https://webservice.fanart.tv/v3.2/music/albums/${encodeURIComponent(mbidId)}?${queryParams.toString()}`,
        });
        if (albumRes.ok && albumRes.data) {
          return { ok: true, rawJson: albumRes.data, ...parseFanartTvResponse(albumRes.data) };
        }
      }
      // Fallback: if /movies failed and we only had tmdbId or imdbId, try /tv once
      if (!endpoint.includes('/tv/') && mediaType !== 'music' && (tvdbId || tmdbId)) {
        const tvParams = new URLSearchParams(queryParams);
        if (!tvdbId && tmdbId) tvParams.set('source', 'tmdb');
        const tvRes = await proxyRequest({
          url: `https://webservice.fanart.tv/v3.2/tv/${encodeURIComponent(tvdbId || tmdbId)}?${tvParams.toString()}`,
        });
        if (tvRes.ok && tvRes.data) {
          return { ok: true, rawJson: tvRes.data, ...parseFanartTvResponse(tvRes.data) };
        }
      }
      return {
        ok: false,
        extracted: {},
        gallery: [],
        error: res.error || `Fanart.tv HTTP ${res.status}`,
      };
    }
    return { ok: true, rawJson: res.data, ...parseFanartTvResponse(res.data) };
  } catch (err) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: err instanceof Error ? err.message : 'Error consultando Fanart.tv',
    };
  }
}

async function fetchFanartAssetByKind(
  opts: FanartAssetLookupOptions,
  kind: 'banner' | 'logo' | 'clearart',
  extractedKey: 'banner_url' | 'logo_url' | 'clearart_url'
): Promise<FanartTypedAssetResult> {
  const res = await fetchFanartTvArtwork(opts);
  if (!res.ok) {
    return {
      ok: false,
      kind,
      primaryUrl: '',
      items: [],
      error: res.error,
    };
  }
  const items = res.gallery.filter((item) => item.kind === kind);
  const primaryUrl = res.extracted[extractedKey] || items[0]?.url || '';
  return {
    ok: items.length > 0,
    kind,
    primaryUrl,
    items,
    error: items.length === 0 ? `Fanart.tv no devolvió ${kind}s para este título.` : undefined,
  };
}

export function fetchFanartBanners(
  opts: FanartAssetLookupOptions
): Promise<FanartTypedAssetResult> {
  return fetchFanartAssetByKind(opts, 'banner', 'banner_url');
}

export function fetchFanartLogos(
  opts: FanartAssetLookupOptions
): Promise<FanartTypedAssetResult> {
  return fetchFanartAssetByKind(opts, 'logo', 'logo_url');
}

export function fetchFanartClearArts(
  opts: FanartAssetLookupOptions
): Promise<FanartTypedAssetResult> {
  return fetchFanartAssetByKind(opts, 'clearart', 'clearart_url');
}

export async function enrichWithFanartTvIfConfigured(
  baseExtracted: Record<string, string>,
  config: UserConfig,
  hint?: { title?: string; artist?: string; mediaType?: string }
): Promise<{
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
  fanartOk: boolean;
}> {
  if (!config.fanartApiKey.trim() && !config.fanartClientKey.trim()) {
    return { extracted: baseExtracted, gallery: [], fanartOk: false };
  }

  const res = await fetchFanartTvArtwork({
    mediaType: baseExtracted.media_type || hint?.mediaType,
    tmdbId: baseExtracted.tmdb_id,
    imdbId: baseExtracted.imdb_id,
    tvdbId: baseExtracted.tvdb_id,
    mbidId: baseExtracted.mbid_id,
    title: baseExtracted.titulo || hint?.title,
    artist: baseExtracted.artista || hint?.artist,
    config,
  });

  if (!res.ok || res.gallery.length === 0) {
    return { extracted: baseExtracted, gallery: [], fanartOk: false };
  }

  const merged: Record<string, string> = { ...baseExtracted };
  const hasRealUrl = (u?: string) =>
    Boolean(u && u.trim() && u !== 'N/A' && !u.startsWith('data:image/svg+xml'));

  // Priority 3 (Fanart.tv): Banners & ClearArts + Logo SOLO en caso de no encontrarlo con TMDB/OMDb
  if (res.extracted.banner_url) merged.banner_url = res.extracted.banner_url;
  if (res.extracted.clearart_url) merged.clearart_url = res.extracted.clearart_url;
  if (res.extracted.logo_url && !hasRealUrl(merged.logo_url)) {
    merged.logo_url = res.extracted.logo_url;
  }
  if (res.extracted.background_url && !hasRealUrl(merged.background_url)) {
    merged.background_url = res.extracted.background_url;
  }
  if (res.extracted.thumb_url && !hasRealUrl(merged.thumb_url)) {
    merged.thumb_url = res.extracted.thumb_url;
  }
  if (res.extracted.poster_url && !hasRealUrl(merged.poster_url)) {
    merged.poster_url = res.extracted.poster_url;
  }

  return {
    extracted: merged,
    gallery: res.gallery,
    fanartOk: true,
  };
}

interface TmdbImageEntry {
  file_path?: string;
  iso_639_1?: string | null;
  vote_average?: number;
  vote_count?: number;
  width?: number;
  height?: number;
}

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Acción',
  12: 'Aventura',
  16: 'Animación',
  35: 'Comedia',
  80: 'Crimen',
  99: 'Documental',
  18: 'Drama',
  10751: 'Familia',
  14: 'Fantasía',
  36: 'Historia',
  27: 'Terror',
  10402: 'Música',
  9648: 'Misterio',
  10749: 'Romance',
  878: 'Ciencia ficción',
  10770: 'Película de TV',
  53: 'Suspense',
  10752: 'Bélica',
  37: 'Western',
  10759: 'Acción y Aventura',
  10762: 'Infantil',
  10765: 'Sci-Fi & Fantasía',
};

function sortTmdbImages(entries: TmdbImageEntry[]): TmdbImageEntry[] {
  const langScore = (lang?: string | null): number => {
    const l = (lang || '').toLowerCase();
    if (l === 'es') return 4;
    if (l === 'en') return 3;
    if (!l || l === 'xx') return 2;
    return 1;
  };
  return [...entries].sort((a, b) => {
    const lDiff = langScore(b.iso_639_1) - langScore(a.iso_639_1);
    if (lDiff !== 0) return lDiff;
    const vDiff = (Number(b.vote_average) || 0) - (Number(a.vote_average) || 0);
    if (vDiff !== 0) return vDiff;
    return (Number(b.vote_count) || 0) - (Number(a.vote_count) || 0);
  });
}

function buildTmdbGalleryFromDetail(detailData: Record<string, unknown>): {
  gallery: FanartArtworkItem[];
  bestPoster: string;
  bestLogo: string;
  bestBackground: string;
} {
  const imagesObj = (detailData.images || {}) as {
    posters?: TmdbImageEntry[];
    logos?: TmdbImageEntry[];
    backdrops?: TmdbImageEntry[];
  };
  const gallery: FanartArtworkItem[] = [];
  const seenUrls = new Set<string>();

  const pushTmdbGroup = (
    entries: TmdbImageEntry[] | undefined,
    kind: 'poster' | 'logo' | 'background',
    fullSize: string,
    previewSize: string,
    limit: number
  ): string => {
    const sorted = sortTmdbImages(Array.isArray(entries) ? entries : []);
    let firstUrl = '';
    for (let i = 0; i < Math.min(sorted.length, limit); i++) {
      const entry = sorted[i];
      if (!entry.file_path) continue;
      const fullUrl = `https://image.tmdb.org/t/p/${fullSize}${entry.file_path}`;
      const previewUrl = `https://image.tmdb.org/t/p/${previewSize}${entry.file_path}`;
      if (seenUrls.has(fullUrl)) continue;
      seenUrls.add(fullUrl);
      if (!firstUrl) firstUrl = fullUrl;
      gallery.push({
        id: `tmdb-${kind}-${i}-${entry.file_path.replace(/[^a-z0-9]/gi, '').slice(-8)}`,
        kind,
        source: 'tmdb',
        url: fullUrl,
        previewUrl,
        lang: (entry.iso_639_1 || '00').toUpperCase(),
        likes: Math.round((Number(entry.vote_average) || 0) * 10) || Number(entry.vote_count) || 0,
        width: entry.width,
        height: entry.height,
      });
    }
    return firstUrl;
  };

  let bestPoster = pushTmdbGroup(imagesObj.posters, 'poster', 'w780', 'w342', 12);
  let bestLogo = pushTmdbGroup(imagesObj.logos, 'logo', 'original', 'w500', 10);
  let bestBackground = pushTmdbGroup(imagesObj.backdrops, 'background', 'w1280', 'w780', 10);

  const fallbackPosterPath =
    typeof detailData.poster_path === 'string' ? detailData.poster_path : '';
  if (!bestPoster && fallbackPosterPath) {
    bestPoster = `https://image.tmdb.org/t/p/w500${fallbackPosterPath}`;
    if (!seenUrls.has(bestPoster)) {
      seenUrls.add(bestPoster);
      gallery.unshift({
        id: `tmdb-poster-base`,
        kind: 'poster',
        source: 'tmdb',
        url: bestPoster,
        previewUrl: `https://image.tmdb.org/t/p/w342${fallbackPosterPath}`,
        lang: 'TMDB',
        likes: 0,
      });
    }
  }

  const fallbackBackdropPath =
    typeof detailData.backdrop_path === 'string' ? detailData.backdrop_path : '';
  if (!bestBackground && fallbackBackdropPath) {
    bestBackground = `https://image.tmdb.org/t/p/w1280${fallbackBackdropPath}`;
    if (!seenUrls.has(bestBackground)) {
      seenUrls.add(bestBackground);
      gallery.push({
        id: `tmdb-background-base`,
        kind: 'background',
        source: 'tmdb',
        url: bestBackground,
        previewUrl: `https://image.tmdb.org/t/p/w780${fallbackBackdropPath}`,
        lang: 'TMDB',
        likes: 0,
      });
    }
  }

  return { gallery, bestPoster, bestLogo, bestBackground };
}

export async function fetchTmdbArtwork(opts: {
  mediaType?: string;
  tmdbId?: string;
  imdbId?: string;
  title?: string;
  year?: string;
  config: UserConfig;
}): Promise<{
  ok: boolean;
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
  error?: string;
}> {
  const apiKey = opts.config.tmdbApiKey.trim();
  if (!apiKey) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: 'Falta TMDB API Key en Configuración.',
    };
  }

  const parsedTmdb = parseTmdbIdInput(opts.tmdbId, opts.mediaType);
  let resolvedType: 'movie' | 'tv' =
    parsedTmdb.type || (opts.mediaType === 'tv' ? 'tv' : 'movie');
  let resolvedId = parsedTmdb.id;
  const parsedImdb = parseImdbIdInput(opts.imdbId);

  if (!resolvedId && parsedImdb) {
    try {
      const findRes = await proxyRequest({
        url: `https://api.themoviedb.org/3/find/${encodeURIComponent(
          parsedImdb
        )}?api_key=${encodeURIComponent(apiKey)}&external_source=imdb_id`,
      });
      if (findRes.ok && findRes.data && typeof findRes.data === 'object') {
        const d = findRes.data as {
          movie_results?: Array<{ id?: number }>;
          tv_results?: Array<{ id?: number }>;
        };
        if (Array.isArray(d.movie_results) && d.movie_results[0]?.id) {
          resolvedId = String(d.movie_results[0].id);
          resolvedType = 'movie';
        } else if (Array.isArray(d.tv_results) && d.tv_results[0]?.id) {
          resolvedId = String(d.tv_results[0].id);
          resolvedType = 'tv';
        }
      }
    } catch {
      // Ignore find error
    }
  }

  if (!resolvedId && opts.title?.trim()) {
    const parsedTitle = parseSearchTitleAndEdition(opts.title);
    const searchCandidates =
      parsedTitle.queryVariants.length > 0 ? parsedTitle.queryVariants : [opts.title.trim()];

    try {
      for (const q of searchCandidates) {
        const searchRes = await proxyRequest({
          url: `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(
            apiKey
          )}&language=es-ES&query=${encodeURIComponent(q)}`,
        });
        if (searchRes.ok && searchRes.data && typeof searchRes.data === 'object') {
          const rawResults = (
            searchRes.data as {
              results?: Array<{
                id?: number;
                media_type?: string;
                release_date?: string;
                first_air_date?: string;
              }>;
            }
          ).results;
          const candidates = (rawResults || []).filter(
            (r) => r.id && (r.media_type === 'movie' || r.media_type === 'tv')
          );
          const cleanYear = (opts.year || '').match(/\d{4}/)?.[0] || '';
          const yearMatch = cleanYear
            ? candidates.find((r) => (r.release_date || r.first_air_date || '').startsWith(cleanYear))
            : undefined;
          const picked = yearMatch || candidates[0];
          if (picked?.id) {
            resolvedId = String(picked.id);
            resolvedType = picked.media_type === 'tv' ? 'tv' : 'movie';
            break;
          }
        }
      }
    } catch (err) {
      return {
        ok: false,
        extracted: {},
        gallery: [],
        error: err instanceof Error ? err.message : 'Error buscando en TMDB.',
      };
    }
  }

  if (!resolvedId) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: 'No se encontraron coincidencias en TMDB para este título.',
    };
  }

  try {
    let detailRes = await proxyRequest({
      url: `https://api.themoviedb.org/3/${resolvedType}/${encodeURIComponent(
        resolvedId
      )}?api_key=${encodeURIComponent(
        apiKey
      )}&language=es-ES&append_to_response=videos,external_ids,images&include_video_language=es,es-MX,en,null&include_image_language=es,en,null`,
    });

    if (!detailRes.ok && opts.tmdbId) {
      const altType: 'movie' | 'tv' = resolvedType === 'movie' ? 'tv' : 'movie';
      const altRes = await proxyRequest({
        url: `https://api.themoviedb.org/3/${altType}/${encodeURIComponent(
          resolvedId
        )}?api_key=${encodeURIComponent(
          apiKey
        )}&language=es-ES&append_to_response=videos,external_ids,images&include_video_language=es,es-MX,en,null&include_image_language=es,en,null`,
      });
      if (altRes.ok && altRes.data) {
        detailRes = altRes;
        resolvedType = altType;
      }
    }

    if (!detailRes.ok || !detailRes.data || typeof detailRes.data !== 'object') {
      return {
        ok: false,
        extracted: {},
        gallery: [],
        error: detailRes.error || `TMDB HTTP ${detailRes.status}`,
      };
    }

    const detailObj = detailRes.data as Record<string, unknown>;
    const extracted: Record<string, string> = {
      tmdb_id: resolvedId,
      media_type: resolvedType,
    };

    let titleVal =
      evaluateJsonPath(detailObj, '$.title') || evaluateJsonPath(detailObj, '$.name');

    const dateVal =
      evaluateJsonPath(detailObj, '$.release_date') ||
      evaluateJsonPath(detailObj, '$.first_air_date');
    const yearMatch = dateVal.match(/\d{4}/);
    if (yearMatch) extracted.anio = yearMatch[0];

    let overviewVal = evaluateJsonPath(detailObj, '$.overview');
    if (!overviewVal) {
      try {
        const enRes = await proxyRequest({
          url: `https://api.themoviedb.org/3/${resolvedType}/${encodeURIComponent(
            resolvedId
          )}?api_key=${encodeURIComponent(apiKey)}&language=en-US`,
        });
        if (enRes.ok && enRes.data && typeof enRes.data === 'object') {
          overviewVal = evaluateJsonPath(enRes.data, '$.overview');
          if (!titleVal) {
            titleVal =
              evaluateJsonPath(enRes.data, '$.title') || evaluateJsonPath(enRes.data, '$.name');
          }
        }
      } catch {
        // Ignore English fallback error
      }
    }
    if (titleVal) extracted.titulo = titleVal;
    if (overviewVal) extracted.sinopsis = stripHtmlTags(overviewVal);

    const voteVal = Number(evaluateJsonPath(detailObj, '$.vote_average'));
    if (!Number.isNaN(voteVal) && voteVal > 0) {
      extracted.tmdb_rating = voteVal.toFixed(1);
    }

    const genresVal = evaluateJsonPath(detailObj, '$.genres[*].name');
    if (genresVal) extracted.generos = genresVal;

    const imdbId =
      evaluateJsonPath(detailObj, '$.external_ids.imdb_id') ||
      evaluateJsonPath(detailObj, '$.imdb_id');
    const tvdbId = evaluateJsonPath(detailObj, '$.external_ids.tvdb_id');
    if (imdbId) extracted.imdb_id = imdbId;
    if (tvdbId) extracted.tvdb_id = tvdbId;

    const videos = detailObj.videos as
      | { results?: Array<{ site?: string; type?: string; key?: string }> }
      | undefined;
    const ytTrailer =
      videos?.results?.find(
        (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser') && v.key
      ) || videos?.results?.find((v) => v.site === 'YouTube' && v.key);
    if (ytTrailer?.key) {
      extracted.trailer_url = `https://youtu.be/${ytTrailer.key}`;
    }

    const colId = evaluateJsonPath(detailObj, '$.belongs_to_collection.id');
    const colName = evaluateJsonPath(detailObj, '$.belongs_to_collection.name');
    if (colId) extracted.tmdb_collection_id = colId;
    if (colName) extracted.tmdb_collection_name = colName;

    const { gallery, bestPoster, bestLogo, bestBackground } = buildTmdbGalleryFromDetail(detailObj);
    if (bestPoster) extracted.poster_url = bestPoster;
    if (bestLogo) extracted.logo_url = bestLogo;
    if (bestBackground) extracted.background_url = bestBackground;

    return {
      ok: true,
      extracted,
      gallery,
    };
  } catch (err) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: err instanceof Error ? err.message : 'Error consultando TMDB.',
    };
  }
}

export interface TmdbCollectionPart {
  tmdbId: string;
  title: string;
  originalTitle: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  voteAverage: string;
}

export interface TmdbCollectionResult {
  ok: boolean;
  collectionId: string;
  name: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  parts: TmdbCollectionPart[];
  gallery: FanartArtworkItem[];
  error?: string;
}

export async function fetchTmdbCollection(opts: {
  collectionId?: string;
  query?: string;
  config: UserConfig;
}): Promise<TmdbCollectionResult> {
  const apiKey = opts.config.tmdbApiKey.trim();
  if (!apiKey) {
    return {
      ok: false,
      collectionId: '',
      name: '',
      overview: '',
      posterUrl: '',
      backdropUrl: '',
      parts: [],
      gallery: [],
      error: 'Falta TMDB API Key en Configuración.',
    };
  }

  let resolvedColId = (opts.collectionId || '').replace(/[^\d]/g, '').trim();
  if (!resolvedColId && opts.query?.trim()) {
    const { queryVariants } = parseSearchTitleAndEdition(opts.query);
    for (const q of queryVariants) {
      try {
        const searchRes = await proxyRequest({
          url: `https://api.themoviedb.org/3/search/collection?api_key=${encodeURIComponent(
            apiKey
          )}&language=es-ES&query=${encodeURIComponent(q)}`,
        });
        if (searchRes.ok && searchRes.data) {
          const foundId = evaluateJsonPath(searchRes.data, '$.results[0].id');
          if (foundId) {
            resolvedColId = foundId;
            break;
          }
        }
      } catch {
        // try next query variant
      }
    }
  }

  if (!resolvedColId) {
    return {
      ok: false,
      collectionId: '',
      name: '',
      overview: '',
      posterUrl: '',
      backdropUrl: '',
      parts: [],
      gallery: [],
      error: 'No se encontró la colección en TMDB.',
    };
  }

  try {
    const colRes = await proxyRequest({
      url: `https://api.themoviedb.org/3/collection/${encodeURIComponent(
        resolvedColId
      )}?api_key=${encodeURIComponent(apiKey)}&language=es-ES`,
    });
    if (!colRes.ok || !colRes.data || typeof colRes.data !== 'object') {
      return {
        ok: false,
        collectionId: resolvedColId,
        name: '',
        overview: '',
        posterUrl: '',
        backdropUrl: '',
        parts: [],
        gallery: [],
        error: colRes.error || `TMDB Collection HTTP ${colRes.status}`,
      };
    }

    const colObj = colRes.data as Record<string, unknown>;
    const name = evaluateJsonPath(colObj, '$.name');
    let overview = evaluateJsonPath(colObj, '$.overview');
    if (!overview) {
      const enCol = await proxyRequest({
        url: `https://api.themoviedb.org/3/collection/${encodeURIComponent(
          resolvedColId
        )}?api_key=${encodeURIComponent(apiKey)}&language=en-US`,
      }).catch(() => null);
      if (enCol?.ok && enCol.data) {
        overview = evaluateJsonPath(enCol.data, '$.overview');
      }
    }

    const posterPath = evaluateJsonPath(colObj, '$.poster_path');
    const backdropPath = evaluateJsonPath(colObj, '$.backdrop_path');
    const posterUrl = posterPath ? `https://image.tmdb.org/t/p/w780${posterPath}` : '';
    const backdropUrl = backdropPath ? `https://image.tmdb.org/t/p/w1280${backdropPath}` : '';

    const rawParts = Array.isArray(colObj.parts)
      ? (colObj.parts as Array<Record<string, unknown>>)
      : [];
    const parts: TmdbCollectionPart[] = rawParts
      .map((p) => {
        const rd = typeof p.release_date === 'string' ? p.release_date : '';
        const pp = typeof p.poster_path === 'string' ? p.poster_path : '';
        const bp = typeof p.backdrop_path === 'string' ? p.backdrop_path : '';
        const va = Number(p.vote_average);
        return {
          tmdbId: String(p.id || ''),
          title: String(p.title || p.original_title || ''),
          originalTitle: String(p.original_title || p.title || ''),
          year: rd.slice(0, 4),
          overview: typeof p.overview === 'string' ? stripHtmlTags(p.overview) : '',
          posterUrl: pp ? `https://image.tmdb.org/t/p/w780${pp}` : '',
          backdropUrl: bp ? `https://image.tmdb.org/t/p/w1280${bp}` : '',
          voteAverage: !Number.isNaN(va) && va > 0 ? va.toFixed(1) : '',
        };
      })
      .filter((p) => p.tmdbId)
      .sort((a, b) => (a.year || '9999').localeCompare(b.year || '9999'));

    const gallery: FanartArtworkItem[] = [];
    if (posterUrl) {
      gallery.push({
        id: `tmdb-col-poster-${resolvedColId}`,
        kind: 'poster',
        source: 'tmdb',
        url: posterUrl,
        previewUrl: `https://image.tmdb.org/t/p/w342${posterPath}`,
        lang: 'COL',
        likes: 100,
      });
    }
    if (backdropUrl) {
      gallery.push({
        id: `tmdb-col-bg-${resolvedColId}`,
        kind: 'background',
        source: 'tmdb',
        url: backdropUrl,
        previewUrl: `https://image.tmdb.org/t/p/w780${backdropPath}`,
        lang: 'COL',
        likes: 90,
      });
    }

    return {
      ok: true,
      collectionId: resolvedColId,
      name,
      overview: stripHtmlTags(overview),
      posterUrl,
      backdropUrl,
      parts,
      gallery,
    };
  } catch (err) {
    return {
      ok: false,
      collectionId: resolvedColId,
      name: '',
      overview: '',
      posterUrl: '',
      backdropUrl: '',
      parts: [],
      gallery: [],
      error: err instanceof Error ? err.message : 'Error consultando Colección TMDB.',
    };
  }
}

function cleanOmdbField(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return trimmed && trimmed.toUpperCase() !== 'N/A' ? trimmed : '';
}

export async function fetchOmdbArtwork(opts: {
  imdbId?: string;
  title?: string;
  year?: string;
  config: UserConfig;
}): Promise<{
  ok: boolean;
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
  error?: string;
}> {
  const apiKey = opts.config.omdbApiKey.trim();
  if (!apiKey) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: 'Falta OMDb API Key en Configuración.',
    };
  }

  const cleanImdb = parseImdbIdInput(opts.imdbId);
  const cleanTitle = (opts.title || '').trim();
  const cleanYear = (opts.year || '').match(/\d{4}/)?.[0] || '';

  if (!cleanImdb && !cleanTitle) {
    return {
      ok: false,
      extracted: {},
      gallery: [],
      error: 'Se requiere título o IMDb ID para consultar OMDb.',
    };
  }

  const querySingle = async (url: string) => {
    const res = await proxyRequest({ url });
    if (!res.ok || !res.data || typeof res.data !== 'object') return null;
    const obj = res.data as Record<string, unknown>;
    if (obj.Response === 'False') return null;
    return obj;
  };

  let detailObj: Record<string, unknown> | null = null;
  if (cleanImdb) {
    detailObj = await querySingle(
      `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&i=${encodeURIComponent(
        cleanImdb
      )}&plot=full`
    );
  }
  if (!detailObj && cleanTitle) {
    const { queryVariants } = parseSearchTitleAndEdition(cleanTitle);
    const variants = queryVariants.length > 0 ? queryVariants : [cleanTitle];
    for (const q of variants) {
      if (cleanYear) {
        detailObj = await querySingle(
          `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&t=${encodeURIComponent(
            q
          )}&y=${encodeURIComponent(cleanYear)}&plot=full`
        );
      }
      if (!detailObj) {
        detailObj = await querySingle(
          `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&t=${encodeURIComponent(
            q
          )}&plot=full`
        );
      }
      if (detailObj) break;
    }
  }

  const extracted: Record<string, string> = {};
  const gallery: FanartArtworkItem[] = [];
  const seenUrls = new Set<string>();

  if (detailObj) {
    const titleVal = cleanOmdbField(detailObj.Title);
    const yearRaw = cleanOmdbField(detailObj.Year);
    const yearMatch = yearRaw.match(/\d{4}/);
    const genreVal = cleanOmdbField(detailObj.Genre);
    const plotVal = cleanOmdbField(detailObj.Plot);
    const posterVal = cleanOmdbField(detailObj.Poster);
    const ratingRaw = cleanOmdbField(detailObj.imdbRating);
    const imdbIdVal = cleanOmdbField(detailObj.imdbID);
    const typeVal = cleanOmdbField(detailObj.Type).toLowerCase();

    if (titleVal) extracted.titulo = titleVal;
    if (yearMatch) extracted.anio = yearMatch[0];
    if (genreVal) extracted.generos = genreVal;
    if (plotVal) extracted.sinopsis = stripHtmlTags(plotVal);
    if (imdbIdVal) extracted.imdb_id = imdbIdVal;
    if (typeVal) extracted.media_type = typeVal === 'series' ? 'tv' : 'movie';

    const ratingNum = Number(ratingRaw);
    if (!Number.isNaN(ratingNum) && ratingNum > 0) {
      extracted.imdb_rating = ratingNum.toFixed(1);
    }

    if (posterVal && /^https?:\/\//i.test(posterVal)) {
      extracted.poster_url = posterVal;
      seenUrls.add(posterVal);
      gallery.push({
        id: `omdb-poster-main-${imdbIdVal || '0'}`,
        kind: 'poster',
        source: 'omdb',
        url: posterVal,
        previewUrl: posterVal,
        lang: 'IMDb',
        likes: ratingNum > 0 ? Math.round(ratingNum * 10) : 0,
      });
    }
  }

  // Also search OMDb (`?s=...`) so users can choose among alternative IMDb/OMDb covers in Visual Art Selection
  const searchTerm = cleanTitle || extracted.titulo || '';
  if (searchTerm) {
    try {
      const searchObj = await querySingle(
        `https://www.omdbapi.com/?apikey=${encodeURIComponent(apiKey)}&s=${encodeURIComponent(
          searchTerm
        )}`
      );
      const searchList = Array.isArray(searchObj?.Search)
        ? (searchObj.Search as Array<Record<string, unknown>>)
        : [];
      for (let i = 0; i < searchList.length; i++) {
        const entry = searchList[i];
        const pUrl = cleanOmdbField(entry.Poster);
        const sImdb = cleanOmdbField(entry.imdbID);
        const sYear = cleanOmdbField(entry.Year).match(/\d{4}/)?.[0] || 'IMDb';
        if (pUrl && /^https?:\/\//i.test(pUrl) && !seenUrls.has(pUrl)) {
          seenUrls.add(pUrl);
          if (!extracted.poster_url) extracted.poster_url = pUrl;
          gallery.push({
            id: `omdb-poster-search-${sImdb || i}`,
            kind: 'poster',
            source: 'omdb',
            url: pUrl,
            previewUrl: pUrl,
            lang: sYear,
            likes: 0,
          });
        }
      }
    } catch {
      // Ignore secondary search failure
    }
  }

  const ok = Object.keys(extracted).length > 0 || gallery.length > 0;
  return {
    ok,
    extracted,
    gallery,
    error: ok ? undefined : 'OMDb / IMDb no devolvió resultados para este título.',
  };
}

export interface PostAutomationResult {
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
  providersUsed: string[];
  tmdbOk: boolean;
  omdbOk: boolean;
  fanartOk: boolean;
  note: string;
}

const hasNonPlaceholderImage = (url?: string): boolean =>
  Boolean(url && url.trim() && url.trim().toUpperCase() !== 'N/A' && !url.startsWith('data:image/svg+xml'));

/**
 * Pipeline automático al añadir/soltar un archivo:
 * 1) TMDB (Prioridad 1): metadatos principales + portadas, fondos y logos HD.
 * 2) OMDb / IMDb (Secundario): rating IMDb, IDs, metadatos faltantes + portadas/covers de respaldo.
 * 3) Fanart.tv v3.2 (Tercer lugar): solo para insertar Banners, ClearArts y Logo (únicamente si no fue encontrado por TMDB/OMDb).
 *    Las galerías visuales de los 3 proveedores se combinan en `gallery` para que el usuario pueda alternar artes.
 */
export async function searchInternetFallback(params: {
  title: string;
  year?: string;
  artist?: string;
  mediaType?: string;
  editionLabel?: string;
  onStatus?: (msg: string) => void;
}): Promise<{
  ok: boolean;
  extracted: Record<string, string>;
  gallery: FanartArtworkItem[];
  sources: string[];
}> {
  const { cleanTitle, editionLabel, queryVariants } = parseSearchTitleAndEdition(params.title);
  const effectiveEdition = params.editionLabel || editionLabel;
  const searchTerms = queryVariants.length > 0 ? queryVariants : [params.title.trim()].filter(Boolean);
  const extracted: Record<string, string> = {};
  const gallery: FanartArtworkItem[] = [];
  const sources: string[] = [];

  if (searchTerms.length === 0) {
    return { ok: false, extracted, gallery, sources };
  }

  const isMusic = params.mediaType === 'music';
  const isTvOrAnime = params.mediaType === 'tv' || params.mediaType === 'anime';

  // 1) IMDb Public Suggest API (resolves messy names & editions like "battle royales directors cut")
  if (!isMusic) {
    params.onStatus?.(`🌐 Búsqueda en Internet (IMDb): "${cleanTitle}"...`);
    const imdbQueries = [...searchTerms];
    const words = cleanTitle.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      const twoWords = words.slice(0, 2).join(' ');
      if (!imdbQueries.some((x) => x.toLowerCase() === twoWords.toLowerCase())) {
        imdbQueries.push(twoWords);
      }
    }
    for (const q of imdbQueries) {
      const firstChar = (q.toLowerCase().match(/[a-z0-9]/) || ['a'])[0];
      const slug = q
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!slug) continue;
      try {
        const res = await proxyRequest({
          url: `https://v3.sg.media-imdb.com/suggestion/${firstChar}/${encodeURIComponent(slug)}.json`,
        });
        if (res.ok && res.data && typeof res.data === 'object') {
          const list = Array.isArray((res.data as { d?: unknown[] }).d)
            ? ((res.data as { d: Array<Record<string, unknown>> }).d)
            : [];
          const cleanYear = (params.year || '').match(/\d{4}/)?.[0] || '';
          const match =
            (cleanYear
              ? list.find(
                  (it) =>
                    typeof it.id === 'string' &&
                    it.id.startsWith('tt') &&
                    String(it.y || '') === cleanYear
                )
              : undefined) ||
            list.find((it) => typeof it.id === 'string' && it.id.startsWith('tt'));
          if (match) {
            sources.push('IMDb Web');
            if (typeof match.id === 'string') extracted.imdb_id = match.id;
            if (typeof match.l === 'string') {
              extracted.titulo = effectiveEdition
                ? `${match.l} (${effectiveEdition})`
                : match.l;
            }
            if (match.y) extracted.anio = String(match.y);
            const qType = String(match.q || '').toLowerCase();
            if (qType.includes('tv') || qType.includes('series')) extracted.media_type = 'tv';
            else if (qType.includes('feature') || qType.includes('movie')) extracted.media_type = 'movie';
            const imgObj = match.i as { imageUrl?: string } | undefined;
            if (imgObj?.imageUrl && /^https?:\/\//i.test(imgObj.imageUrl)) {
              extracted.poster_url = imgObj.imageUrl;
              gallery.push({
                id: `web-imdb-${match.id}`,
                kind: 'poster',
                source: 'omdb',
                url: imgObj.imageUrl,
                previewUrl: imgObj.imageUrl,
                lang: extracted.anio || 'Web',
                likes: 50,
              });
            }
            break;
          }
        }
      } catch {
        // ignore IMDb suggest failure
      }
    }
  }

  // 2) Wikipedia (ES -> EN) for full Sinopsis, genres & cover fallback
  const canonicalTitle = (extracted.titulo || cleanTitle)
    .replace(/\s*\([^)]*Cut[^)]*\)\s*/gi, '')
    .trim();
  const wikiHosts = ['es.wikipedia.org', 'en.wikipedia.org'];
  const wikiSuffix = isMusic ? 'album' : isTvOrAnime ? 'serie anime' : 'película';

  params.onStatus?.(`🌐 Búsqueda en Internet (Wikipedia): "${canonicalTitle}"...`);
  for (const host of wikiHosts) {
    if (extracted.sinopsis && extracted.sinopsis.length > 60) break;
    const queryCandidates = [
      `${canonicalTitle} ${host.startsWith('es') ? wikiSuffix : isMusic ? 'album' : 'film'}`,
      canonicalTitle,
    ];
    for (const wq of queryCandidates) {
      try {
        const searchRes = await proxyRequest({
          url: `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            wq
          )}&format=json&srlimit=3`,
        });
        const hits = (
          searchRes.data as { query?: { search?: Array<{ title?: string }> } } | undefined
        )?.query?.search;
        const pageTitle = hits?.[0]?.title;
        if (!pageTitle) continue;

        const sumRes = await proxyRequest({
          url: `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`,
        });
        if (sumRes.ok && sumRes.data && typeof sumRes.data === 'object') {
          const sum = sumRes.data as {
            title?: string;
            extract?: string;
            description?: string;
            type?: string;
            originalimage?: { source?: string };
            thumbnail?: { source?: string };
          };
          if (sum.type === 'disambiguation' || !sum.extract) continue;
          sources.push(host.startsWith('es') ? 'Wikipedia ES' : 'Wikipedia EN');
          if (!extracted.titulo && sum.title) {
            const cleanSumTitle = sum.title.replace(/\s*\([^)]+\)\s*$/, '').trim();
            extracted.titulo = effectiveEdition
              ? `${cleanSumTitle} (${effectiveEdition})`
              : cleanSumTitle;
          }
          if (!extracted.sinopsis && sum.extract) {
            extracted.sinopsis = stripHtmlTags(sum.extract);
          }
          if (!extracted.generos && sum.description) {
            extracted.generos = sum.description;
          }
          const wikiImg = sum.originalimage?.source || sum.thumbnail?.source;
          if (wikiImg && /^https?:\/\//i.test(wikiImg)) {
            if (!extracted.poster_url) extracted.poster_url = wikiImg;
            gallery.push({
              id: `web-wiki-${host.slice(0, 2)}`,
              kind: 'poster',
              source: 'tmdb',
              url: wikiImg,
              previewUrl: wikiImg,
              lang: host.startsWith('es') ? 'ES' : 'EN',
              likes: 40,
            });
          }
          break;
        }
      } catch {
        // ignore wiki error
      }
    }
  }

  // 3) Jikan (MyAnimeList) or iTunes fallback when applicable
  if (isMusic && (!extracted.sinopsis || !extracted.poster_url)) {
    try {
      const term = [params.artist, canonicalTitle].filter(Boolean).join(' ');
      const itRes = await proxyRequest({
        url: `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=album&limit=1`,
      });
      if (itRes.ok && itRes.data) {
        const art = evaluateJsonPath(itRes.data, '$.results[0].artistName');
        const alb = evaluateJsonPath(itRes.data, '$.results[0].collectionName');
        const cov = evaluateJsonPath(itRes.data, '$.results[0].artworkUrl100').replace(
          '100x100bb',
          '600x600bb'
        );
        const gen = evaluateJsonPath(itRes.data, '$.results[0].primaryGenreName');
        const rel = evaluateJsonPath(itRes.data, '$.results[0].releaseDate').slice(0, 4);
        if (art || alb) sources.push('iTunes Web');
        if (art && !extracted.artista) extracted.artista = art;
        if (alb && !extracted.album) extracted.album = alb;
        if (gen && !extracted.generos) extracted.generos = gen;
        if (rel && !extracted.anio) extracted.anio = rel;
        if (cov && !extracted.poster_url) extracted.poster_url = cov;
      }
    } catch {
      // ignore iTunes fallback error
    }
  } else if (isTvOrAnime && !extracted.sinopsis) {
    try {
      const jkRes = await proxyRequest({
        url: `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(canonicalTitle)}&limit=1`,
      });
      if (jkRes.ok && jkRes.data) {
        const syn = evaluateJsonPath(jkRes.data, '$.data[0].synopsis');
        const img = evaluateJsonPath(jkRes.data, '$.data[0].images.jpg.large_image_url');
        const gen = evaluateJsonPath(jkRes.data, '$.data[0].genres[*].name');
        const score = evaluateJsonPath(jkRes.data, '$.data[0].score');
        if (syn) {
          sources.push('Jikan Web');
          extracted.sinopsis = stripHtmlTags(syn);
        }
        if (gen && !extracted.generos) extracted.generos = gen;
        if (score && !extracted.tmdb_rating) extracted.tmdb_rating = score;
        if (img && !extracted.poster_url) extracted.poster_url = img;
      }
    } catch {
      // ignore Jikan error
    }
  }

  // 4) DuckDuckGo Instant Answer if Sinopsis is still empty
  if (!extracted.sinopsis) {
    try {
      const ddgRes = await proxyRequest({
        url: `https://api.duckduckgo.com/?q=${encodeURIComponent(
          canonicalTitle
        )}&format=json&no_html=1&skip_disambig=1`,
      });
      if (ddgRes.ok && ddgRes.data) {
        const abs = evaluateJsonPath(ddgRes.data, '$.AbstractText');
        const img = evaluateJsonPath(ddgRes.data, '$.Image');
        if (abs) {
          sources.push('DuckDuckGo Web');
          extracted.sinopsis = stripHtmlTags(abs);
        }
        if (img && /^https?:\/\//i.test(img) && !extracted.poster_url) {
          extracted.poster_url = img;
        }
      }
    } catch {
      // ignore DuckDuckGo fallback error
    }
  }

  return {
    ok: Object.keys(extracted).length > 0,
    extracted,
    gallery,
    sources,
  };
}

function parseMusicBrainzInput(raw?: string): {
  id: string;
  entity?: 'release' | 'artist' | 'release-group';
} {
  const s = (raw || '').trim();
  if (!s) return { id: '' };
  const urlMatch = s.match(
    /musicbrainz\.org\/(release-group|release|artist)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  if (urlMatch) {
    return {
      entity: urlMatch[1].toLowerCase() as 'release' | 'artist' | 'release-group',
      id: urlMatch[2].toLowerCase(),
    };
  }
  const uuidMatch = s.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return { id: uuidMatch ? uuidMatch[1].toLowerCase() : s };
}

function parseItunesAlbumIdInput(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const appleMatch = s.match(/(?:\/id|\bid=|album\/[^/]+\/)(\d{5,15})/i);
  if (appleMatch) return appleMatch[1];
  const digits = s.match(/(\d{5,15})/);
  return digits ? digits[1] : '';
}

function parseDiscogsIdInput(raw?: string): { id: string; kind: 'release' | 'master' } {
  const s = (raw || '').trim();
  if (!s) return { id: '', kind: 'release' };
  const urlMatch = s.match(/discogs\.com\/(?:[a-z]{2}\/)?(release|master)\/(\d+)/i);
  if (urlMatch) {
    return {
      kind: urlMatch[1].toLowerCase() === 'master' ? 'master' : 'release',
      id: urlMatch[2],
    };
  }
  const masterHint = /master/i.test(s) ? 'master' : 'release';
  const digits = s.match(/(\d+)/);
  return { id: digits ? digits[1] : '', kind: masterHint };
}

function parseDeezerAlbumIdInput(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const urlMatch = s.match(/deezer\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?album\/(\d+)/i);
  if (urlMatch) return urlMatch[1];
  const digits = s.match(/(\d+)/);
  return digits ? digits[1] : '';
}

function parseAudioDbIdInput(raw?: string): { id: string; kind: 'album' | 'artist' } {
  const s = (raw || '').trim();
  if (!s) return { id: '', kind: 'album' };
  const urlMatch = s.match(/theaudiodb\.com\/(album|artist)\/(\d+)/i);
  if (urlMatch) {
    return {
      kind: urlMatch[1].toLowerCase() === 'artist' ? 'artist' : 'album',
      id: urlMatch[2],
    };
  }
  const artistHint = /artist/i.test(s) ? 'artist' : 'album';
  const digits = s.match(/(\d+)/);
  return { id: digits ? digits[1] : '', kind: artistHint };
}

function formatTrackSec(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export async function automatePostEnrichment(params: {
  title: string;
  year?: string;
  artist?: string;
  mediaType?: string;
  editionLabel?: string;
  preferCollection?: boolean;
  tmdbCollectionId?: string;
  tmdbId?: string;
  imdbId?: string;
  tvdbId?: string;
  mbidId?: string;
  anilistId?: string;
  tvmazeId?: string;
  itunesId?: string;
  discogsId?: string;
  deezerId?: string;
  audiodbId?: string;
  thegamesdbId?: string;
  gameArtworkProvider?: 'thegamesdb' | 'rawg' | 'igdb' | 'all';
  forceRefresh?: boolean;
  kind: 'video' | 'audio' | 'game' | 'image' | 'text' | 'unknown';
  fallbackProvider?: ApiProviderConfig | null;
  config: UserConfig;
  cleanHtmlSynopsis?: boolean;
  onStatus?: (msg: string) => void;
}): Promise<PostAutomationResult> {
  const { config } = params;
  const parsedTmdb = parseTmdbIdInput(params.tmdbId, params.mediaType);
  const cleanImdbId = parseImdbIdInput(params.imdbId);
  const cleanTvdbId = (params.tvdbId || '').trim();
  const parsedMbid = parseMusicBrainzInput(params.mbidId);
  const cleanMbidId = parsedMbid.id;
  const cleanAnilistId = (params.anilistId || '').replace(/[^\d]/g, '').trim();
  const cleanTvmazeId = (params.tvmazeId || '').replace(/[^\d]/g, '').trim();
  const cleanItunesId = parseItunesAlbumIdInput(params.itunesId);
  const parsedDiscogs = parseDiscogsIdInput(params.discogsId);
  const cleanDeezerId = parseDeezerAlbumIdInput(params.deezerId);
  const parsedAudioDb = parseAudioDbIdInput(params.audiodbId);
  const cleanThegamesdbId = (params.thegamesdbId || '').replace(/[^\d]/g, '').trim();

  const merged: Record<string, string> = {};
  if (parsedTmdb.id) merged.tmdb_id = parsedTmdb.id;
  if (cleanImdbId) merged.imdb_id = cleanImdbId;
  if (cleanTvdbId) merged.tvdb_id = cleanTvdbId;
  if (cleanMbidId) merged.mbid_id = cleanMbidId;
  if (cleanItunesId) merged.itunes_id = cleanItunesId;
  if (parsedDiscogs.id) merged.discogs_id = parsedDiscogs.id;
  if (cleanDeezerId) merged.deezer_id = cleanDeezerId;
  if (parsedAudioDb.id) merged.audiodb_id = parsedAudioDb.id;
  if (cleanThegamesdbId) merged.thegamesdb_id = cleanThegamesdbId;
  if (parsedTmdb.type) merged.media_type = parsedTmdb.type;
  else if (params.mediaType) merged.media_type = params.mediaType;

  const gallery: FanartArtworkItem[] = [];
  const providersUsed: string[] = [];

  let tmdbOk = false;
  let omdbOk = false;
  let fanartOk = false;

  const hasExplicitMusicId = Boolean(
    cleanMbidId || cleanItunesId || parsedDiscogs.id || cleanDeezerId || parsedAudioDb.id
  );
  const isMusicDrop =
    params.kind === 'audio' || params.mediaType === 'music' || hasExplicitMusicId;

  const isGameDrop =
    !isMusicDrop &&
    (params.kind === 'game' ||
      params.mediaType === 'game' ||
      Boolean(cleanThegamesdbId) ||
      Boolean(params.fallbackProvider?.category.toLowerCase().includes('juego')));

  if (isGameDrop) {
    merged.media_type = 'game';
    const artProv =
      params.gameArtworkProvider || config.preferredGameArtworkProvider || 'thegamesdb';
    const gameQuery = (params.title || '').trim();

    if (gameQuery || cleanThegamesdbId) {
      params.onStatus?.(
        `Consultando metadatos y artworks de videojuego (${artProv.toUpperCase()})...`
      );
      const seenArtUrls = new Set<string>();
      const pushGallery = (items: FanartArtworkItem[]) => {
        for (const it of items) {
          if (!it.url || seenArtUrls.has(it.url)) continue;
          seenArtUrls.add(it.url);
          gallery.push(it);
        }
      };

      let primaryMeta: VideoGameMetadataResult | null = null;
      if (artProv === 'rawg' && gameQuery) {
        primaryMeta = await fetchRawgGameMetadata(gameQuery, config.imgHostKey);
      } else if (artProv === 'igdb' && gameQuery) {
        primaryMeta = await fetchIgdbGameMetadata(gameQuery);
      }

      const tgdbRes =
        artProv === 'thegamesdb' ||
        artProv === 'all' ||
        !primaryMeta?.ok ||
        !primaryMeta?.coverUrl
          ? await fetchTheGamesDbGameMetadata(
              gameQuery || `Juego ${cleanThegamesdbId}`,
              config.thegamesdbApiKey,
              cleanThegamesdbId || undefined
            )
          : null;

      const metaWinner =
        artProv === 'thegamesdb'
          ? tgdbRes?.ok
            ? tgdbRes
            : primaryMeta
          : primaryMeta?.ok
          ? primaryMeta
          : tgdbRes;

      if (metaWinner?.ok) {
        if (metaWinner.name) {
          merged.titulo = metaWinner.name;
          merged.nombre_juego = metaWinner.name;
        }
        if (metaWinner.released) merged.fecha_lanzamiento = metaWinner.released;
        if (metaWinner.year) merged.anio = metaWinner.year;
        if (metaWinner.developer) merged.desarrollador = metaWinner.developer;
        if (metaWinner.genre) merged.generos = metaWinner.genre;
        if (metaWinner.platform) merged.plataforma = metaWinner.platform;
        if (metaWinner.synopsis) merged.sinopsis = metaWinner.synopsis;
        if (metaWinner.minReqs) merged.requisitos_minimos = metaWinner.minReqs;
        if (metaWinner.recReqs) merged.requisitos_recomendados = metaWinner.recReqs;
        if (metaWinner.thegamesdbId) merged.thegamesdb_id = metaWinner.thegamesdbId;
      }

      if (tgdbRes?.ok) {
        if (!providersUsed.includes('TheGamesDB')) providersUsed.push('TheGamesDB');
        if (tgdbRes.gallery && tgdbRes.gallery.length > 0) {
          pushGallery(tgdbRes.gallery);
        }
        if (artProv === 'thegamesdb' || !merged.poster_url) {
          if (tgdbRes.coverUrl) {
            merged.poster_url = tgdbRes.coverUrl;
            merged.portada_juego = tgdbRes.coverUrl;
          }
          if (tgdbRes.logoUrl) {
            merged.logo_url = tgdbRes.logoUrl;
            merged.logo_juego = tgdbRes.logoUrl;
          }
          if (tgdbRes.bannerUrl) {
            merged.banner_url = tgdbRes.bannerUrl;
            merged.banner_juego = tgdbRes.bannerUrl;
            merged.background_url = tgdbRes.bannerUrl;
          }
        }
      }

      if (primaryMeta?.ok && primaryMeta.sourceApi) {
        if (!providersUsed.includes(primaryMeta.sourceApi)) {
          providersUsed.push(primaryMeta.sourceApi);
        }
        if (primaryMeta.gallery && primaryMeta.gallery.length > 0) {
          pushGallery(primaryMeta.gallery);
        }
        if (artProv !== 'thegamesdb') {
          if (primaryMeta.coverUrl) {
            merged.poster_url = primaryMeta.coverUrl;
            merged.portada_juego = primaryMeta.coverUrl;
          }
          if (primaryMeta.logoUrl) {
            merged.logo_url = primaryMeta.logoUrl;
            merged.logo_juego = primaryMeta.logoUrl;
          }
          if (primaryMeta.bannerUrl) {
            merged.banner_url = primaryMeta.bannerUrl;
            merged.banner_juego = primaryMeta.bannerUrl;
            merged.background_url = primaryMeta.bannerUrl;
          }
        }
      }

      if (artProv === 'all' && gameQuery) {
        const extraArt = await fetchProviderSpecificVisualArt({
          provider: 'thegamesdb',
          title: gameQuery,
          thegamesdbId: cleanThegamesdbId || merged.thegamesdb_id,
          config,
        });
        if (extraArt.ok) pushGallery(extraArt.gallery);
      }
    }

    return {
      extracted: merged,
      gallery,
      providersUsed,
      tmdbOk: false,
      omdbOk: false,
      fanartOk: false,
      note:
        providersUsed.length > 0
          ? `Videojuego sincronizado con ${providersUsed.join(' → ')} (${gallery.length} artworks)`
          : 'Sin resultados de videojuego para el título o ID indicado',
    };
  }

  if (isMusicDrop) {
    merged.media_type = 'music';

    // 0M-A: MusicBrainz por MBID (Release, Release-Group o Artist)
    if (cleanMbidId) {
      params.onStatus?.('Consultando MusicBrainz por MBID...');
      try {
        const mbHeaders = {
          Accept: 'application/json',
          'User-Agent': 'PostProStudio/1.1 (desktop-bbcode-tool)',
        };
        if (parsedMbid.entity === 'artist') {
          const artRes = await proxyRequest({
            url: `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(cleanMbidId)}?fmt=json`,
            headers: mbHeaders,
          });
          if (artRes.ok && artRes.data) {
            providersUsed.push('MusicBrainz');
            const artName = evaluateJsonPath(artRes.data, '$.name');
            if (artName && !merged.artista) merged.artista = artName;
          }
        } else {
          const endpoint =
            parsedMbid.entity === 'release-group'
              ? `https://musicbrainz.org/ws/2/release-group/${encodeURIComponent(cleanMbidId)}?inc=artists+releases&fmt=json`
              : `https://musicbrainz.org/ws/2/release/${encodeURIComponent(cleanMbidId)}?inc=artists+recordings+release-groups+labels&fmt=json`;
          const relRes = await proxyRequest({ url: endpoint, headers: mbHeaders });
          if (relRes.ok && relRes.data && typeof relRes.data === 'object') {
            providersUsed.push('MusicBrainz');
            const relTitle = evaluateJsonPath(relRes.data, '$.title');
            const relDate = evaluateJsonPath(relRes.data, '$.date') || evaluateJsonPath(relRes.data, '$.first-release-date');
            const artName = evaluateJsonPath(relRes.data, '$.artist-credit[0].name');
            const artMbid = evaluateJsonPath(relRes.data, '$.artist-credit[0].artist.id');
            const disambig = evaluateJsonPath(relRes.data, '$.disambiguation');
            const labelName = evaluateJsonPath(relRes.data, '$.label-info[0].label.name');
            if (relTitle) {
              merged.titulo = relTitle;
              merged.album = relTitle;
            }
            if (artName) merged.artista = artName;
            if (relDate) merged.anio = relDate.slice(0, 4);
            if (artMbid) merged.mbid_id = artMbid;
            if (disambig || labelName) {
              merged.sinopsis = [disambig, labelName ? `Sello: ${labelName}` : '']
                .filter(Boolean)
                .join(' · ');
            }
            const mediaList = (relRes.data as { media?: Array<{ tracks?: Array<{ title?: string; length?: number }> }> }).media;
            const tracks = mediaList?.flatMap((m) => m.tracks || []) || [];
            if (tracks.length > 0) {
              merged.capitulos = `${tracks.length} Pistas`;
              merged.tracklist = tracks
                .map((tr, i) => {
                  const dur = tr.length ? formatTrackSec(tr.length / 1000) : '';
                  return `${String(i + 1).padStart(2, '0')}. ${tr.title || 'Track'}${dur ? ` (${dur})` : ''}`;
                })
                .join('\n');
            }
            if (parsedMbid.entity !== 'release-group') {
              const caaUrl = `https://coverartarchive.org/release/${cleanMbidId}/front-500`;
              merged.poster_url = caaUrl;
              gallery.push({
                id: `mb-caa-${cleanMbidId}`,
                kind: 'poster',
                source: 'musicbrainz',
                url: caaUrl,
                previewUrl: caaUrl,
                lang: 'CoverArt',
                likes: 85,
              });
            }
          } else {
            // Fallback por si era Artist MBID sin prefijo de URL
            const artRes = await proxyRequest({
              url: `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(cleanMbidId)}?fmt=json`,
              headers: mbHeaders,
            });
            if (artRes.ok && artRes.data) {
              providersUsed.push('MusicBrainz');
              const artName = evaluateJsonPath(artRes.data, '$.name');
              if (artName && !merged.artista) merged.artista = artName;
            }
          }
        }
      } catch {
        // Ignore MusicBrainz ID error
      }
    }

    // 0M-B: iTunes / Apple Music por ID
    if (cleanItunesId) {
      params.onStatus?.(`Consultando iTunes / Apple Music ID #${cleanItunesId}...`);
      try {
        const itRes = await proxyRequest({
          url: `https://itunes.apple.com/lookup?id=${encodeURIComponent(cleanItunesId)}&entity=song`,
        });
        if (itRes.ok && itRes.data && typeof itRes.data === 'object') {
          const results = (itRes.data as { results?: Array<Record<string, unknown>> }).results || [];
          const col = results[0];
          if (col) {
            providersUsed.push('iTunes/Apple Music');
            const alb = String(col.collectionName || '');
            const art = String(col.artistName || '');
            const cov = String(col.artworkUrl100 || '').replace('100x100bb', '600x600bb');
            const gen = String(col.primaryGenreName || '');
            const rel = String(col.releaseDate || '').slice(0, 4);
            const copy = String(col.copyright || '');
            if (alb) {
              if (!merged.titulo) merged.titulo = alb;
              if (!merged.album) merged.album = alb;
            }
            if (art && !merged.artista) merged.artista = art;
            if (gen && !merged.generos) merged.generos = gen;
            if (rel && !merged.anio) merged.anio = rel;
            if (copy && !merged.sinopsis) merged.sinopsis = copy;
            if (cov && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = cov;
            if (cov) {
              gallery.push({
                id: `itunes-${cleanItunesId}`,
                kind: 'poster',
                source: 'itunes',
                url: cov,
                previewUrl: cov,
                lang: 'Apple Music',
                likes: 90,
              });
            }
            const tracks = results.slice(1).filter((r) => r.wrapperType === 'track');
            if (tracks.length > 0 && !merged.tracklist) {
              merged.capitulos = `${tracks.length} Pistas`;
              merged.tracklist = tracks
                .map((tr, i) => {
                  const dur = typeof tr.trackTimeMillis === 'number' ? formatTrackSec(tr.trackTimeMillis / 1000) : '';
                  return `${String(i + 1).padStart(2, '0')}. ${String(tr.trackName || 'Track')}${dur ? ` (${dur})` : ''}`;
                })
                .join('\n');
            }
          }
        }
      } catch {
        // Ignore iTunes ID lookup error
      }
    }

    // 0M-C: Discogs por Release / Master ID
    if (parsedDiscogs.id) {
      params.onStatus?.(`Consultando Discogs ${parsedDiscogs.kind} #${parsedDiscogs.id}...`);
      try {
        const dcRes = await proxyRequest({
          url: `https://api.discogs.com/${parsedDiscogs.kind}s/${encodeURIComponent(parsedDiscogs.id)}`,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'PostProStudio/1.1 (desktop-bbcode-tool)',
          },
        });
        if (dcRes.ok && dcRes.data && typeof dcRes.data === 'object') {
          providersUsed.push('Discogs');
          const d = dcRes.data as Record<string, unknown>;
          const dTitle = typeof d.title === 'string' ? d.title : '';
          const dYear = typeof d.year === 'number' && d.year > 0 ? String(d.year) : '';
          const dNotes = typeof d.notes === 'string' ? d.notes : '';
          const dArtists = Array.isArray(d.artists)
            ? (d.artists as Array<{ name?: string }>)
                .map((a) => (a.name || '').replace(/\s*\(\d+\)$/, '').trim())
                .filter(Boolean)
                .join(', ')
            : '';
          const dGenres = [
            ...(Array.isArray(d.genres) ? (d.genres as string[]) : []),
            ...(Array.isArray(d.styles) ? (d.styles as string[]) : []),
          ].filter(Boolean);
          const dImages = Array.isArray(d.images)
            ? (d.images as Array<{ uri?: string; uri150?: string }>).filter((im) => im.uri)
            : [];
          const dTracks = Array.isArray(d.tracklist)
            ? (d.tracklist as Array<{ position?: string; title?: string; duration?: string }>)
            : [];

          if (dTitle) {
            if (!merged.titulo) merged.titulo = dTitle;
            if (!merged.album) merged.album = dTitle;
          }
          if (dArtists && !merged.artista) merged.artista = dArtists;
          if (dYear && !merged.anio) merged.anio = dYear;
          if (dGenres.length > 0 && !merged.generos) merged.generos = dGenres.slice(0, 5).join(', ');
          if (dNotes && !merged.sinopsis) merged.sinopsis = stripHtmlTags(dNotes);
          if (dImages[0]?.uri) {
            if (!hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = dImages[0].uri;
            dImages.slice(0, 4).forEach((im, idx) => {
              if (!im.uri) return;
              gallery.push({
                id: `discogs-${parsedDiscogs.id}-${idx}`,
                kind: idx === 0 ? 'poster' : 'background',
                source: 'discogs',
                url: im.uri,
                previewUrl: im.uri150 || im.uri,
                lang: 'Discogs',
                likes: 88 - idx,
              });
            });
          }
          if (dTracks.length > 0 && !merged.tracklist) {
            merged.capitulos = `${dTracks.length} Pistas`;
            merged.tracklist = dTracks
              .map((tr, i) => {
                const pos = (tr.position || String(i + 1).padStart(2, '0')).trim();
                const dur = tr.duration ? ` (${tr.duration})` : '';
                return `${pos}. ${tr.title || 'Track'}${dur}`;
              })
              .join('\n');
          }
        }
      } catch {
        // Ignore Discogs ID lookup error
      }
    }

    // 0M-D: Deezer por Album ID
    if (cleanDeezerId) {
      params.onStatus?.(`Consultando Deezer Album ID #${cleanDeezerId}...`);
      try {
        const dzRes = await proxyRequest({
          url: `https://api.deezer.com/album/${encodeURIComponent(cleanDeezerId)}`,
        });
        if (dzRes.ok && dzRes.data && typeof dzRes.data === 'object' && !(dzRes.data as { error?: unknown }).error) {
          providersUsed.push('Deezer');
          const dz = dzRes.data as Record<string, unknown>;
          const dzTitle = typeof dz.title === 'string' ? dz.title : '';
          const dzArtist = evaluateJsonPath(dz, '$.artist.name');
          const dzCover = String(dz.cover_xl || dz.cover_big || dz.cover_medium || '');
          const dzDate = typeof dz.release_date === 'string' ? dz.release_date.slice(0, 4) : '';
          const dzGenres = evaluateJsonPath(dz, '$.genres.data[*].name');
          const dzTracks = evaluateJsonPath(dz, '$.tracks.data[*].title');
          const dzTracksArr = (dz.tracks as { data?: Array<{ title?: string; duration?: number }> } | undefined)?.data;

          if (dzTitle) {
            if (!merged.titulo) merged.titulo = dzTitle;
            if (!merged.album) merged.album = dzTitle;
          }
          if (dzArtist && !merged.artista) merged.artista = dzArtist;
          if (dzDate && !merged.anio) merged.anio = dzDate;
          if (dzGenres && !merged.generos) merged.generos = dzGenres;
          if (dzCover && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = dzCover;
          if (dzCover) {
            gallery.push({
              id: `deezer-${cleanDeezerId}`,
              kind: 'poster',
              source: 'deezer',
              url: dzCover,
              previewUrl: dzCover,
              lang: 'Deezer',
              likes: 86,
            });
          }
          if (Array.isArray(dzTracksArr) && dzTracksArr.length > 0 && !merged.tracklist) {
            merged.capitulos = `${dzTracksArr.length} Pistas`;
            merged.tracklist = dzTracksArr
              .map((tr, i) => {
                const dur = typeof tr.duration === 'number' ? formatTrackSec(tr.duration) : '';
                return `${String(i + 1).padStart(2, '0')}. ${tr.title || 'Track'}${dur ? ` (${dur})` : ''}`;
              })
              .join('\n');
          } else if (dzTracks && !merged.tracklist) {
            merged.tracklist = dzTracks;
          }
        }
      } catch {
        // Ignore Deezer ID lookup error
      }
    }

    // 0M-D2: TheAudioDB por Album / Artist ID
    if (parsedAudioDb.id) {
      params.onStatus?.(`Consultando TheAudioDB ${parsedAudioDb.kind} #${parsedAudioDb.id}...`);
      try {
        if (parsedAudioDb.kind === 'artist') {
          const adbArt = await proxyRequest({
            url: `https://www.theaudiodb.com/api/v1/json/2/artist.php?i=${encodeURIComponent(parsedAudioDb.id)}`,
          });
          if (adbArt.ok && adbArt.data && typeof adbArt.data === 'object') {
            const artistObj = (adbArt.data as { artists?: Array<Record<string, unknown>> }).artists?.[0];
            if (artistObj) {
              providersUsed.push('TheAudioDB');
              const aName = String(artistObj.strArtist || '');
              const aBio = String(artistObj.strBiographyES || artistObj.strBiographyEN || '');
              const aMbid = String(artistObj.strMusicBrainzID || '');
              const aGenre = String(artistObj.strGenre || '');
              const aLogo = String(artistObj.strArtistLogo || '');
              const aBanner = String(artistObj.strArtistBanner || '');
              const aThumb = String(artistObj.strArtistThumb || '');
              if (aName && !merged.artista) merged.artista = aName;
              if (aMbid && !merged.mbid_id) merged.mbid_id = aMbid;
              if (aGenre && !merged.generos) merged.generos = aGenre;
              if (aBio && !merged.sinopsis) merged.sinopsis = stripHtmlTags(aBio);
              if (aLogo && !merged.logo_url) merged.logo_url = aLogo;
              if (aBanner && !merged.banner_url) merged.banner_url = aBanner;
              if (aThumb && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = aThumb;
            }
          }
        } else {
          const adbAlb = await proxyRequest({
            url: `https://www.theaudiodb.com/api/v1/json/2/album.php?m=${encodeURIComponent(parsedAudioDb.id)}`,
          });
          if (adbAlb.ok && adbAlb.data && typeof adbAlb.data === 'object') {
            const albObj = (adbAlb.data as { album?: Array<Record<string, unknown>> }).album?.[0];
            if (albObj) {
              providersUsed.push('TheAudioDB');
              const t = String(albObj.strAlbum || '');
              const a = String(albObj.strArtist || '');
              const y = String(albObj.intYearReleased || '').slice(0, 4);
              const g = [albObj.strGenre, albObj.strStyle].filter(Boolean).join(', ');
              const desc = String(albObj.strDescriptionES || albObj.strDescriptionEN || '');
              const cover = String(albObj.strAlbumThumbHQ || albObj.strAlbumThumb || '');
              const cdArt = String(albObj.strAlbumCDart || '');
              const artMbid = String(albObj.strMusicBrainzArtistID || '');
              if (t) {
                if (!merged.titulo) merged.titulo = t;
                if (!merged.album) merged.album = t;
              }
              if (a && !merged.artista) merged.artista = a;
              if (y && !merged.anio) merged.anio = y;
              if (g && !merged.generos) merged.generos = g;
              if (desc && !merged.sinopsis) merged.sinopsis = stripHtmlTags(desc);
              if (artMbid && !merged.mbid_id) merged.mbid_id = artMbid;
              if (cover && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = cover;
              if (cover) {
                gallery.push({
                  id: `adb-cover-${parsedAudioDb.id}`,
                  kind: 'poster',
                  source: 'theaudiodb',
                  url: cover,
                  previewUrl: cover,
                  lang: 'TheAudioDB',
                  likes: 87,
                });
              }
              if (cdArt) {
                if (!merged.clearart_url) merged.clearart_url = cdArt;
                gallery.push({
                  id: `adb-cd-${parsedAudioDb.id}`,
                  kind: 'disc',
                  source: 'theaudiodb',
                  url: cdArt,
                  previewUrl: cdArt,
                  lang: 'CD Art',
                  likes: 85,
                });
              }
              if (!merged.tracklist) {
                const adbTr = await proxyRequest({
                  url: `https://www.theaudiodb.com/api/v1/json/2/track.php?m=${encodeURIComponent(parsedAudioDb.id)}`,
                });
                const trArr = (adbTr.data as { track?: Array<{ strTrack?: string; intDuration?: string }> } | undefined)?.track;
                if (Array.isArray(trArr) && trArr.length > 0) {
                  merged.capitulos = `${trArr.length} Pistas`;
                  merged.tracklist = trArr
                    .map((tr, i) => {
                      const ms = Number(tr.intDuration || 0);
                      const dur = ms > 0 ? formatTrackSec(ms / 1000) : '';
                      return `${String(i + 1).padStart(2, '0')}. ${tr.strTrack || 'Track'}${dur ? ` (${dur})` : ''}`;
                    })
                    .join('\n');
                }
              }
            }
          }
        }
      } catch {
        // Ignore TheAudioDB ID lookup error
      }
    }

    // 0M-E: Búsqueda automática de música por nombre (iTunes + MusicBrainz + Deezer + TheAudioDB) cuando faltan datos
    const musicSearchTerm = [params.artist || merged.artista, merged.titulo || params.title]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (musicSearchTerm && (!hasExplicitMusicId || !hasNonPlaceholderImage(merged.poster_url) || !merged.tracklist)) {
      params.onStatus?.('Consultando catálogos musicales (iTunes / MusicBrainz / Deezer / TheAudioDB)...');
      try {
        const itSearch = await proxyRequest({
          url: `https://itunes.apple.com/search?term=${encodeURIComponent(musicSearchTerm)}&entity=album&limit=1`,
        });
        if (itSearch.ok && itSearch.data) {
          const collectionId = evaluateJsonPath(itSearch.data, '$.results[0].collectionId');
          const art = evaluateJsonPath(itSearch.data, '$.results[0].artistName');
          const alb = evaluateJsonPath(itSearch.data, '$.results[0].collectionName');
          const cov = evaluateJsonPath(itSearch.data, '$.results[0].artworkUrl100').replace(
            '100x100bb',
            '600x600bb'
          );
          const gen = evaluateJsonPath(itSearch.data, '$.results[0].primaryGenreName');
          const rel = evaluateJsonPath(itSearch.data, '$.results[0].releaseDate').slice(0, 4);
          const copy = evaluateJsonPath(itSearch.data, '$.results[0].copyright');
          if (art || alb) {
            if (!providersUsed.includes('iTunes/Apple Music')) providersUsed.push('iTunes/Apple Music');
            if (collectionId && !merged.itunes_id) merged.itunes_id = collectionId;
            if (alb && !merged.titulo) merged.titulo = alb;
            if (alb && !merged.album) merged.album = alb;
            if (art && !merged.artista) merged.artista = art;
            if (gen && !merged.generos) merged.generos = gen;
            if (rel && !merged.anio) merged.anio = rel;
            if (copy && !merged.sinopsis) merged.sinopsis = copy;
            if (cov && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = cov;
            if (cov) {
              gallery.push({
                id: `itunes-search-${collectionId || 'main'}`,
                kind: 'poster',
                source: 'itunes',
                url: cov,
                previewUrl: cov,
                lang: 'Apple Music',
                likes: 88,
              });
            }
          }
        }
      } catch {
        // Ignore iTunes search error
      }

      if (!merged.mbid_id) {
        try {
          const mbQuery = [merged.album || merged.titulo || params.title, params.artist || merged.artista]
            .filter(Boolean)
            .join(' ');
          const mbSearch = await proxyRequest({
            url: `https://musicbrainz.org/ws/2/release/?query=${encodeURIComponent(mbQuery)}&fmt=json&limit=1`,
            headers: {
              Accept: 'application/json',
              'User-Agent': 'PostProStudio/1.1 (desktop-bbcode-tool)',
            },
          });
          if (mbSearch.ok && mbSearch.data) {
            const artMbid = evaluateJsonPath(mbSearch.data, '$.releases[0].artist-credit[0].artist.id');
            const relMbid = evaluateJsonPath(mbSearch.data, '$.releases[0].id');
            const mbArt = evaluateJsonPath(mbSearch.data, '$.releases[0].artist-credit[0].name');
            const mbTitle = evaluateJsonPath(mbSearch.data, '$.releases[0].title');
            const mbDate = evaluateJsonPath(mbSearch.data, '$.releases[0].date');
            if (artMbid || relMbid) {
              if (!providersUsed.includes('MusicBrainz')) providersUsed.push('MusicBrainz');
              if (artMbid) merged.mbid_id = artMbid;
              if (mbArt && !merged.artista) merged.artista = mbArt;
              if (mbTitle && !merged.album) merged.album = mbTitle;
              if (mbDate && !merged.anio) merged.anio = mbDate.slice(0, 4);
              if (relMbid) {
                const caaUrl = `https://coverartarchive.org/release/${relMbid}/front-500`;
                if (!hasNonPlaceholderImage(merged.poster_url)) {
                  merged.poster_url = caaUrl;
                }
                gallery.push({
                  id: `mb-search-${relMbid}`,
                  kind: 'poster',
                  source: 'musicbrainz',
                  url: caaUrl,
                  previewUrl: caaUrl,
                  lang: 'CoverArt',
                  likes: 84,
                });
              }
            }
          }
        } catch {
          // Ignore MusicBrainz search error
        }
      }

      if (!merged.tracklist || !merged.deezer_id) {
        try {
          const dzSearch = await proxyRequest({
            url: `https://api.deezer.com/search/album?q=${encodeURIComponent(musicSearchTerm)}&limit=1`,
          });
          const dzId = dzSearch.ok && dzSearch.data ? evaluateJsonPath(dzSearch.data, '$.data[0].id') : '';
          if (dzId) {
            const dzDetail = await proxyRequest({
              url: `https://api.deezer.com/album/${encodeURIComponent(dzId)}`,
            });
            if (dzDetail.ok && dzDetail.data && typeof dzDetail.data === 'object') {
              if (!providersUsed.includes('Deezer')) providersUsed.push('Deezer');
              const dz = dzDetail.data as Record<string, unknown>;
              if (!merged.deezer_id) merged.deezer_id = dzId;
              const dzCover = String(dz.cover_xl || dz.cover_big || '');
              const dzDate = typeof dz.release_date === 'string' ? dz.release_date.slice(0, 4) : '';
              const dzGenres = evaluateJsonPath(dz, '$.genres.data[*].name');
              const dzTracksArr = (dz.tracks as { data?: Array<{ title?: string; duration?: number }> } | undefined)?.data;
              if (dzDate && !merged.anio) merged.anio = dzDate;
              if (dzGenres && !merged.generos) merged.generos = dzGenres;
              if (dzCover && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = dzCover;
              if (dzCover) {
                gallery.push({
                  id: `deezer-search-${dzId}`,
                  kind: 'poster',
                  source: 'deezer',
                  url: dzCover,
                  previewUrl: dzCover,
                  lang: 'Deezer',
                  likes: 86,
                });
              }
              if (Array.isArray(dzTracksArr) && dzTracksArr.length > 0 && !merged.tracklist) {
                merged.capitulos = `${dzTracksArr.length} Pistas`;
                merged.tracklist = dzTracksArr
                  .map((tr, i) => {
                    const dur = typeof tr.duration === 'number' ? formatTrackSec(tr.duration) : '';
                    return `${String(i + 1).padStart(2, '0')}. ${tr.title || 'Track'}${dur ? ` (${dur})` : ''}`;
                  })
                  .join('\n');
              }
            }
          }
        } catch {
          // Ignore Deezer search error
        }
      }

      if (!merged.audiodb_id && (merged.album || merged.titulo || params.title)) {
        try {
          const adbArtist = (params.artist || merged.artista || '').trim();
          const adbAlbum = (merged.album || merged.titulo || params.title || '').trim();
          const adbSearchUrl = adbArtist
            ? `https://www.theaudiodb.com/api/v1/json/2/searchalbum.php?s=${encodeURIComponent(adbArtist)}&a=${encodeURIComponent(adbAlbum)}`
            : `https://www.theaudiodb.com/api/v1/json/2/searchalbum.php?a=${encodeURIComponent(adbAlbum)}`;
          const adbRes = await proxyRequest({ url: adbSearchUrl });
          const albObj = (adbRes.data as { album?: Array<Record<string, unknown>> } | undefined)?.album?.[0];
          if (albObj) {
            if (!providersUsed.includes('TheAudioDB')) providersUsed.push('TheAudioDB');
            if (albObj.idAlbum && !merged.audiodb_id) merged.audiodb_id = String(albObj.idAlbum);
            const artMbid = String(albObj.strMusicBrainzArtistID || '');
            if (artMbid && !merged.mbid_id) merged.mbid_id = artMbid;
            const desc = String(albObj.strDescriptionES || albObj.strDescriptionEN || '');
            if (desc && (!merged.sinopsis || merged.sinopsis.length < 40)) {
              merged.sinopsis = stripHtmlTags(desc);
            }
            const cdArt = String(albObj.strAlbumCDart || '');
            const cover = String(albObj.strAlbumThumbHQ || albObj.strAlbumThumb || '');
            if (cover && !hasNonPlaceholderImage(merged.poster_url)) merged.poster_url = cover;
            if (cover) {
              gallery.push({
                id: `adb-search-cover-${albObj.idAlbum || 'main'}`,
                kind: 'poster',
                source: 'theaudiodb',
                url: cover,
                previewUrl: cover,
                lang: 'TheAudioDB',
                likes: 84,
              });
            }
            if (cdArt && !merged.clearart_url) merged.clearart_url = cdArt;
            if (cdArt) {
              gallery.push({
                id: `adb-search-cd-${albObj.idAlbum || 'main'}`,
                kind: 'disc',
                source: 'theaudiodb',
                url: cdArt,
                previewUrl: cdArt,
                lang: 'CD Art',
                likes: 82,
              });
            }
          }
        } catch {
          // Ignore TheAudioDB search fallback error
        }
      }
    }
  }

  // Paso 0 (Opcional por ID explícito): AniList / TVMaze cuando el usuario identifica con esos IDs
  if (cleanAnilistId && !isMusicDrop) {
    params.onStatus?.(`Consultando AniList ID #${cleanAnilistId}...`);
    try {
      const aniRes = await proxyRequest({
        url: 'https://graphql.anilist.co',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query:
            'query($id:Int){Media(id:$id,type:ANIME){id title{romaji english native} description(asHtml:false) coverImage{extraLarge} bannerImage averageScore genres seasonYear trailer{id site}}}',
          variables: { id: Number(cleanAnilistId) },
        }),
      });
      if (aniRes.ok && aniRes.data && typeof aniRes.data === 'object') {
        const mediaObj = (aniRes.data as { data?: { Media?: Record<string, unknown> } }).data?.Media;
        if (mediaObj) {
          providersUsed.push('AniList');
          const t =
            evaluateJsonPath(mediaObj, '$.title.romaji') ||
            evaluateJsonPath(mediaObj, '$.title.english');
          const desc = evaluateJsonPath(mediaObj, '$.description');
          const cover = evaluateJsonPath(mediaObj, '$.coverImage.extraLarge');
          const banner = evaluateJsonPath(mediaObj, '$.bannerImage');
          const genres = evaluateJsonPath(mediaObj, '$.genres[*]');
          const yearVal = evaluateJsonPath(mediaObj, '$.seasonYear');
          const score = Number(evaluateJsonPath(mediaObj, '$.averageScore'));
          const tSite = evaluateJsonPath(mediaObj, '$.trailer.site');
          const tId = evaluateJsonPath(mediaObj, '$.trailer.id');
          if (t) merged.titulo = t;
          if (desc) merged.sinopsis = stripHtmlTags(desc);
          if (genres) merged.generos = genres;
          if (yearVal) merged.anio = yearVal;
          if (!Number.isNaN(score) && score > 0) merged.tmdb_rating = (score / 10).toFixed(1);
          if (cover) {
            merged.poster_url = cover;
            gallery.push({
              id: `anilist-poster-${cleanAnilistId}`,
              kind: 'poster',
              source: 'anilist',
              url: cover,
              previewUrl: cover,
              lang: 'AniList',
              likes: 90,
            });
          }
          if (banner) {
            merged.banner_url = banner;
            gallery.push({
              id: `anilist-banner-${cleanAnilistId}`,
              kind: 'banner',
              source: 'anilist',
              url: banner,
              previewUrl: banner,
              lang: 'AniList',
              likes: 88,
            });
          }
          if (tSite.toLowerCase() === 'youtube' && tId) merged.trailer_url = `https://youtu.be/${tId}`;
          merged.media_type = 'tv';
        }
      }
    } catch {
      // Ignore AniList ID lookup error
    }
  }

  if (cleanTvmazeId && !isMusicDrop) {
    params.onStatus?.(`Consultando TVMaze ID #${cleanTvmazeId}...`);
    try {
      const tvRes = await proxyRequest({
        url: `https://api.tvmaze.com/shows/${encodeURIComponent(cleanTvmazeId)}`,
      });
      if (tvRes.ok && tvRes.data && typeof tvRes.data === 'object') {
        providersUsed.push('TVMaze');
        const t = evaluateJsonPath(tvRes.data, '$.name');
        const desc = evaluateJsonPath(tvRes.data, '$.summary');
        const cover = evaluateJsonPath(tvRes.data, '$.image.original');
        const genres = evaluateJsonPath(tvRes.data, '$.genres[*]');
        const premiered = evaluateJsonPath(tvRes.data, '$.premiered');
        const rating = evaluateJsonPath(tvRes.data, '$.rating.average');
        const imdb = evaluateJsonPath(tvRes.data, '$.externals.imdb');
        const tvdb = evaluateJsonPath(tvRes.data, '$.externals.thetvdb');
        if (t && !merged.titulo) merged.titulo = t;
        if (desc && !merged.sinopsis) merged.sinopsis = stripHtmlTags(desc);
        if (genres && !merged.generos) merged.generos = genres;
        if (premiered && !merged.anio) merged.anio = premiered.slice(0, 4);
        if (rating && !merged.tmdb_rating) merged.tmdb_rating = rating;
        if (cover && !merged.poster_url) merged.poster_url = cover;
        if (cover) {
          gallery.push({
            id: `tvmaze-poster-${cleanTvmazeId}`,
            kind: 'poster',
            source: 'tvmaze',
            url: cover,
            previewUrl: cover,
            lang: 'TVMaze',
            likes: 85,
          });
        }
        if (imdb && !merged.imdb_id) merged.imdb_id = imdb;
        if (tvdb && !merged.tvdb_id) merged.tvdb_id = tvdb;
        merged.media_type = 'tv';
      }
    } catch {
      // Ignore TVMaze ID lookup error
    }
  }

  // Paso 1: TMDB (Prioridad 1 para cine/series/anime; también acepta TMDB ID o IMDb ID explícitos)
  if (
    !isMusicDrop &&
    config.tmdbApiKey.trim() &&
    (merged.tmdb_id || merged.imdb_id || params.title.trim())
  ) {
    params.onStatus?.('1/3 · Consultando TMDB (metadatos, portadas y logos)...');
    const tmdbRes = await fetchTmdbArtwork({
      mediaType: merged.media_type || params.mediaType,
      tmdbId: merged.tmdb_id,
      imdbId: merged.imdb_id,
      title: merged.titulo || params.title,
      year: merged.anio || params.year,
      config,
    });
    if (tmdbRes.ok) {
      tmdbOk = true;
      providersUsed.push('TMDB');
      for (const [k, v] of Object.entries(tmdbRes.extracted)) {
        if (v) merged[k] = v;
      }
      gallery.push(...tmdbRes.gallery);
    }
  }

  // Paso 2: OMDb / IMDb (Secundario — rating IMDb, metadatos faltantes y portadas de respaldo)
  if (!isMusicDrop && config.omdbApiKey.trim() && (merged.imdb_id || params.title.trim())) {
    params.onStatus?.('2/3 · Consultando OMDb / IMDb (datos IMDb y portadas)...');
    const omdbRes = await fetchOmdbArtwork({
      imdbId: merged.imdb_id,
      title: merged.titulo || params.title,
      year: merged.anio || params.year,
      config,
    });
    if (omdbRes.ok) {
      omdbOk = true;
      providersUsed.push('OMDb/IMDb');
      if (omdbRes.extracted.imdb_rating) {
        merged.imdb_rating = omdbRes.extracted.imdb_rating;
        if (!merged.tmdb_rating) merged.tmdb_rating = omdbRes.extracted.imdb_rating;
      }
      if (omdbRes.extracted.imdb_id && !merged.imdb_id) {
        merged.imdb_id = omdbRes.extracted.imdb_id;
      }
      for (const field of ['titulo', 'anio', 'sinopsis', 'generos', 'media_type'] as const) {
        if (!merged[field] && omdbRes.extracted[field]) {
          merged[field] = omdbRes.extracted[field];
        }
      }
      if (!hasNonPlaceholderImage(merged.poster_url) && hasNonPlaceholderImage(omdbRes.extracted.poster_url)) {
        merged.poster_url = omdbRes.extracted.poster_url;
      }
      gallery.push(...omdbRes.gallery);
    }
  }

  // Respaldo para música o cuando TMDB/OMDb no están configurados / no encontraron nada
  const searchTitle = merged.titulo || params.title;
  if (
    !tmdbOk &&
    !omdbOk &&
    params.fallbackProvider &&
    params.fallbackProvider.id !== 'prov-tmdb' &&
    params.fallbackProvider.id !== 'prov-omdb' &&
    params.fallbackProvider.id !== 'prov-fanart' &&
    searchTitle.trim()
  ) {
    params.onStatus?.(`Consultando ${params.fallbackProvider.name}...`);
    const fbRes = await executeApiProvider(
      params.fallbackProvider,
      {
        query: searchTitle,
        title: searchTitle,
        artist: params.artist,
        year: merged.anio || params.year,
      },
      config,
      params.cleanHtmlSynopsis ?? true
    );
    if (fbRes.ok && Object.keys(fbRes.extracted).length > 0) {
      providersUsed.push(params.fallbackProvider.name);
      for (const [k, v] of Object.entries(fbRes.extracted)) {
        if (v && !merged[k]) merged[k] = v;
      }
      if (fbRes.gallery && fbRes.gallery.length > 0) {
        gallery.push(...fbRes.gallery);
      }
    }
  }

  // Paso 3: Fanart.tv (Tercer lugar — solo insertar Banners, ClearArts y Logo si no lo encontró TMDB/OMDb)
  if (
    (config.fanartApiKey.trim() || config.fanartClientKey.trim()) &&
    (merged.tmdb_id || merged.imdb_id || merged.tvdb_id || merged.mbid_id || searchTitle.trim())
  ) {
    params.onStatus?.('3/3 · Consultando Fanart.tv (Banners, ClearArt y Logo de respaldo)...');
    const fanRes = await fetchFanartTvArtwork({
      mediaType: merged.media_type || (isMusicDrop ? 'music' : params.mediaType),
      tmdbId: merged.tmdb_id,
      imdbId: merged.imdb_id,
      tvdbId: merged.tvdb_id,
      mbidId: merged.mbid_id,
      title: searchTitle,
      artist: params.artist || merged.artista,
      config,
    });
    if (fanRes.ok && fanRes.gallery.length > 0) {
      fanartOk = true;
      providersUsed.push('Fanart.tv');
      if (fanRes.extracted.banner_url) {
        merged.banner_url = fanRes.extracted.banner_url;
      }
      if (fanRes.extracted.clearart_url) {
        merged.clearart_url = fanRes.extracted.clearart_url;
      }
      // Logo de Fanart.tv SOLO en caso de no haber encontrado logo en TMDB / OMDb
      if (fanRes.extracted.logo_url && !hasNonPlaceholderImage(merged.logo_url)) {
        merged.logo_url = fanRes.extracted.logo_url;
      }
      gallery.push(...fanRes.gallery);
    }
  }

  // Paso 3.5: Colecciones TMDB (cuando el post es de Colección, se pasó URL /collection/... o TMDB detectó belongs_to_collection)
  const explicitCollectionId = params.tmdbCollectionId || parsedTmdb.collectionId;
  const shouldUseCollectionDetails = Boolean(params.preferCollection || parsedTmdb.collectionId);
  if (
    !isMusicDrop &&
    config.tmdbApiKey.trim() &&
    (explicitCollectionId || merged.tmdb_collection_id || params.preferCollection)
  ) {
    const colTargetId = explicitCollectionId || merged.tmdb_collection_id;
    const colQuery = colTargetId ? undefined : merged.titulo || params.title;
    if (colTargetId || colQuery) {
      params.onStatus?.('Consultando Colección oficial en TMDB...');
      const colRes = await fetchTmdbCollection({
        collectionId: colTargetId,
        query: colQuery,
        config,
      });
      if (colRes.ok) {
        providersUsed.push('TMDB Collection');
        merged.tmdb_collection_id = colRes.collectionId;
        if (colRes.name) merged.tmdb_collection_name = colRes.name;
        if (shouldUseCollectionDetails) {
          if (colRes.name && !merged.titulo) merged.titulo = colRes.name;
          if (colRes.overview && !merged.sinopsis) merged.sinopsis = colRes.overview;
          if (colRes.posterUrl && !hasNonPlaceholderImage(merged.poster_url)) {
            merged.poster_url = colRes.posterUrl;
          }
          if (colRes.backdropUrl && !hasNonPlaceholderImage(merged.background_url)) {
            merged.background_url = colRes.backdropUrl;
          }
        }
        gallery.push(...colRes.gallery);
      }
    }
  }

  // Paso 4: Búsqueda en Internet de respaldo si ningún proveedor encontró el título (ej. versiones "Director's Cut") o falta Sinopsis
  const needsInternetFallback =
    (!tmdbOk && !omdbOk && !merged.sinopsis) ||
    !merged.sinopsis ||
    !hasNonPlaceholderImage(merged.poster_url);

  if (needsInternetFallback && (params.title.trim() || merged.titulo)) {
    const webRes = await searchInternetFallback({
      title: merged.titulo || params.title,
      year: merged.anio || params.year,
      artist: params.artist || merged.artista,
      mediaType: merged.media_type || (isMusicDrop ? 'music' : params.mediaType),
      editionLabel: params.editionLabel,
      onStatus: params.onStatus,
    });
    if (webRes.ok) {
      for (const s of webRes.sources) {
        if (!providersUsed.includes(s)) providersUsed.push(s);
      }
      for (const [k, v] of Object.entries(webRes.extracted)) {
        if (v && (!merged[k] || k === 'imdb_id')) {
          merged[k] = v;
        }
      }
      gallery.push(...webRes.gallery);

      // Si Internet resolvió un IMDb ID nuevo y TMDB no había coincidido antes, reintentar TMDB + Fanart con ese IMDb ID exacto
      if (!isMusicDrop && !tmdbOk && webRes.extracted.imdb_id && config.tmdbApiKey.trim()) {
        params.onStatus?.('Vinculando resultado de Internet con TMDB...');
        const retryTmdb = await fetchTmdbArtwork({
          mediaType: merged.media_type || params.mediaType,
          imdbId: webRes.extracted.imdb_id,
          title: webRes.extracted.titulo,
          config,
        });
        if (retryTmdb.ok) {
          tmdbOk = true;
          if (!providersUsed.includes('TMDB')) providersUsed.push('TMDB');
          for (const [k, v] of Object.entries(retryTmdb.extracted)) {
            if (v) merged[k] = v;
          }
          gallery.unshift(...retryTmdb.gallery);

          if ((config.fanartApiKey.trim() || config.fanartClientKey.trim()) && !fanartOk) {
            const retryFan = await fetchFanartTvArtwork({
              mediaType: merged.media_type || params.mediaType,
              tmdbId: merged.tmdb_id,
              imdbId: merged.imdb_id,
              config,
            });
            if (retryFan.ok && retryFan.gallery.length > 0) {
              fanartOk = true;
              if (!providersUsed.includes('Fanart.tv')) providersUsed.push('Fanart.tv');
              if (retryFan.extracted.banner_url) merged.banner_url = retryFan.extracted.banner_url;
              if (retryFan.extracted.clearart_url) merged.clearart_url = retryFan.extracted.clearart_url;
              if (retryFan.extracted.logo_url && !hasNonPlaceholderImage(merged.logo_url)) {
                merged.logo_url = retryFan.extracted.logo_url;
              }
              gallery.push(...retryFan.gallery);
            }
          }
        }
      }
    }
  }

  const parsedEd = parseSearchTitleAndEdition(params.title);
  const effectiveEdition = params.editionLabel || parsedEd.editionLabel;
  if (effectiveEdition && merged.titulo && !merged.titulo.toLowerCase().includes(effectiveEdition.toLowerCase())) {
    merged.titulo = `${merged.titulo} (${effectiveEdition})`;
  }

  const note =
    providersUsed.length > 0
      ? `Sincronizado con ${providersUsed.join(' → ')} (${gallery.length} artes en galería)`
      : 'Solo metadatos incrustados y capturas (sin coincidencias en APIs)';

  return {
    extracted: merged,
    gallery,
    providersUsed,
    tmdbOk,
    omdbOk,
    fanartOk,
    note,
  };
}

export async function fetchProviderSpecificVisualArt(opts: {
  provider: Exclude<ArtworkSourceProvider, 'tmdb' | 'omdb' | 'fanart'>;
  title?: string;
  artist?: string;
  anilistId?: string;
  tvmazeId?: string;
  mbidId?: string;
  itunesId?: string;
  discogsId?: string;
  deezerId?: string;
  audiodbId?: string;
  thegamesdbId?: string;
  config?: UserConfig;
}): Promise<{ ok: boolean; gallery: FanartArtworkItem[]; error?: string }> {
  const gallery: FanartArtworkItem[] = [];
  const seen = new Set<string>();
  const pushItem = (item: FanartArtworkItem) => {
    if (!item.url || seen.has(item.url)) return;
    seen.add(item.url);
    gallery.push(item);
  };

  const cleanTitle = (opts.title || '').trim();
  const cleanArtist = (opts.artist || '').trim();
  const musicQuery = [cleanArtist, cleanTitle].filter(Boolean).join(' ').trim();

  try {
    if (opts.provider === 'anilist') {
      const cleanId = (opts.anilistId || '').replace(/[^\d]/g, '').trim();
      if (cleanId) {
        const res = await proxyRequest({
          url: 'https://graphql.anilist.co',
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            query:
              'query($id:Int){Media(id:$id,type:ANIME){id title{romaji english} coverImage{extraLarge large} bannerImage}}',
            variables: { id: Number(cleanId) },
          }),
        });
        const m = (res.data as { data?: { Media?: Record<string, unknown> } } | undefined)?.data?.Media;
        if (m) {
          const cover = evaluateJsonPath(m, '$.coverImage.extraLarge') || evaluateJsonPath(m, '$.coverImage.large');
          const banner = evaluateJsonPath(m, '$.bannerImage');
          if (cover) {
            pushItem({
              id: `anilist-p-${cleanId}`,
              kind: 'poster',
              source: 'anilist',
              url: cover,
              previewUrl: cover,
              lang: 'AniList',
              likes: 92,
            });
          }
          if (banner) {
            pushItem({
              id: `anilist-b-${cleanId}`,
              kind: 'banner',
              source: 'anilist',
              url: banner,
              previewUrl: banner,
              lang: 'AniList',
              likes: 90,
            });
          }
        }
      } else if (cleanTitle) {
        const res = await proxyRequest({
          url: 'https://graphql.anilist.co',
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            query:
              'query($q:String){Page(perPage:5){media(search:$q,type:ANIME){id title{romaji} coverImage{extraLarge large} bannerImage}}}',
            variables: { q: cleanTitle },
          }),
        });
        const list = (
          res.data as { data?: { Page?: { media?: Array<Record<string, unknown>> } } } | undefined
        )?.data?.Page?.media;
        (list || []).forEach((m, idx) => {
          const id = String(m.id || idx);
          const cover = evaluateJsonPath(m, '$.coverImage.extraLarge') || evaluateJsonPath(m, '$.coverImage.large');
          const banner = evaluateJsonPath(m, '$.bannerImage');
          if (cover) {
            pushItem({
              id: `anilist-s-p-${id}`,
              kind: 'poster',
              source: 'anilist',
              url: cover,
              previewUrl: cover,
              lang: 'AniList',
              likes: 90 - idx * 2,
            });
          }
          if (banner) {
            pushItem({
              id: `anilist-s-b-${id}`,
              kind: 'banner',
              source: 'anilist',
              url: banner,
              previewUrl: banner,
              lang: 'AniList',
              likes: 88 - idx * 2,
            });
          }
        });
      }
    } else if (opts.provider === 'tvmaze') {
      let showId = (opts.tvmazeId || '').replace(/[^\d]/g, '').trim();
      if (!showId && cleanTitle) {
        const sr = await proxyRequest({
          url: `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(cleanTitle)}`,
        });
        if (sr.ok && sr.data && typeof sr.data === 'object') {
          showId = String((sr.data as { id?: number }).id || '');
          const cover = evaluateJsonPath(sr.data, '$.image.original');
          if (cover) {
            pushItem({
              id: `tvmaze-main-${showId}`,
              kind: 'poster',
              source: 'tvmaze',
              url: cover,
              previewUrl: cover,
              lang: 'TVMaze',
              likes: 86,
            });
          }
        }
      }
      if (showId) {
        const imgsRes = await proxyRequest({
          url: `https://api.tvmaze.com/shows/${encodeURIComponent(showId)}/images`,
        });
        if (imgsRes.ok && Array.isArray(imgsRes.data)) {
          (imgsRes.data as Array<{
            id?: number;
            type?: string;
            main?: boolean;
            resolutions?: { original?: { url?: string; width?: number; height?: number }; medium?: { url?: string } };
          }>)
            .slice(0, 12)
            .forEach((im, idx) => {
              const url = im.resolutions?.original?.url;
              if (!url) return;
              const t = (im.type || 'poster').toLowerCase();
              const kind: FanartArtworkItem['kind'] =
                t === 'banner' ? 'banner' : t === 'background' ? 'background' : 'poster';
              pushItem({
                id: `tvmaze-img-${im.id || idx}`,
                kind,
                source: 'tvmaze',
                url,
                previewUrl: im.resolutions?.medium?.url || url,
                lang: 'TVMaze',
                likes: im.main ? 92 : 80 - idx,
                width: im.resolutions?.original?.width,
                height: im.resolutions?.original?.height,
              });
            });
        }
      }
    } else if (opts.provider === 'itunes') {
      const cleanId = parseItunesAlbumIdInput(opts.itunesId);
      const url = cleanId
        ? `https://itunes.apple.com/lookup?id=${encodeURIComponent(cleanId)}&entity=album`
        : musicQuery
        ? `https://itunes.apple.com/search?term=${encodeURIComponent(musicQuery)}&entity=album&limit=8`
        : '';
      if (url) {
        const res = await proxyRequest({ url });
        const list = (res.data as { results?: Array<Record<string, unknown>> } | undefined)?.results || [];
        list.forEach((it, idx) => {
          const rawArt = String(it.artworkUrl100 || '');
          if (!rawArt) return;
          const cov = rawArt.replace('100x100bb', '600x600bb');
          pushItem({
            id: `itunes-art-${it.collectionId || idx}`,
            kind: 'poster',
            source: 'itunes',
            url: cov,
            previewUrl: cov,
            lang: String(it.country || 'iTunes'),
            likes: 92 - idx * 2,
          });
        });
      }
    } else if (opts.provider === 'musicbrainz') {
      const parsedMb = parseMusicBrainzInput(opts.mbidId);
      if (parsedMb.id && parsedMb.entity !== 'artist') {
        const caaPath =
          parsedMb.entity === 'release-group'
            ? `release-group/${parsedMb.id}`
            : `release/${parsedMb.id}`;
        const caaUrl = `https://coverartarchive.org/${caaPath}/front-500`;
        pushItem({
          id: `mb-art-${parsedMb.id}`,
          kind: 'poster',
          source: 'musicbrainz',
          url: caaUrl,
          previewUrl: caaUrl,
          lang: 'CoverArt',
          likes: 90,
        });
      } else if (musicQuery) {
        const mbRes = await proxyRequest({
          url: `https://musicbrainz.org/ws/2/release/?query=${encodeURIComponent(musicQuery)}&fmt=json&limit=5`,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'PostProStudio/1.1 (desktop-bbcode-tool)',
          },
        });
        const releases = (mbRes.data as { releases?: Array<{ id?: string; country?: string }> } | undefined)?.releases || [];
        releases.forEach((rel, idx) => {
          if (!rel.id) return;
          const caaUrl = `https://coverartarchive.org/release/${rel.id}/front-500`;
          pushItem({
            id: `mb-search-art-${rel.id}`,
            kind: 'poster',
            source: 'musicbrainz',
            url: caaUrl,
            previewUrl: caaUrl,
            lang: rel.country || 'CoverArt',
            likes: 88 - idx * 3,
          });
        });
      }
    } else if (opts.provider === 'discogs') {
      const parsedDc = parseDiscogsIdInput(opts.discogsId);
      const headers = {
        Accept: 'application/json',
        'User-Agent': 'PostProStudio/1.1 (desktop-bbcode-tool)',
      };
      if (parsedDc.id) {
        const dcRes = await proxyRequest({
          url: `https://api.discogs.com/${parsedDc.kind}s/${encodeURIComponent(parsedDc.id)}`,
          headers,
        });
        const images = (dcRes.data as { images?: Array<{ uri?: string; uri150?: string }> } | undefined)?.images || [];
        images.slice(0, 6).forEach((im, idx) => {
          if (!im.uri) return;
          pushItem({
            id: `discogs-art-${parsedDc.id}-${idx}`,
            kind: idx === 0 ? 'poster' : 'background',
            source: 'discogs',
            url: im.uri,
            previewUrl: im.uri150 || im.uri,
            lang: 'Discogs',
            likes: 88 - idx * 2,
          });
        });
      } else if (musicQuery) {
        const dcSearch = await proxyRequest({
          url: `https://api.discogs.com/database/search?q=${encodeURIComponent(musicQuery)}&type=release&per_page=5`,
          headers,
        });
        const results = (
          dcSearch.data as { results?: Array<{ id?: number; cover_image?: string; thumb?: string; country?: string }> } | undefined
        )?.results || [];
        results.forEach((r, idx) => {
          if (!r.cover_image || r.cover_image.includes('spacer.gif')) return;
          pushItem({
            id: `discogs-s-art-${r.id || idx}`,
            kind: 'poster',
            source: 'discogs',
            url: r.cover_image,
            previewUrl: r.thumb || r.cover_image,
            lang: r.country || 'Discogs',
            likes: 86 - idx * 2,
          });
        });
      }
    } else if (opts.provider === 'deezer') {
      const cleanDz = parseDeezerAlbumIdInput(opts.deezerId);
      if (cleanDz) {
        const res = await proxyRequest({ url: `https://api.deezer.com/album/${encodeURIComponent(cleanDz)}` });
        const dz = res.data as Record<string, unknown> | undefined;
        const cov = dz ? String(dz.cover_xl || dz.cover_big || '') : '';
        if (cov) {
          pushItem({
            id: `deezer-art-${cleanDz}`,
            kind: 'poster',
            source: 'deezer',
            url: cov,
            previewUrl: cov,
            lang: 'Deezer',
            likes: 90,
          });
        }
      } else if (musicQuery) {
        const res = await proxyRequest({
          url: `https://api.deezer.com/search/album?q=${encodeURIComponent(musicQuery)}&limit=6`,
        });
        const list = (res.data as { data?: Array<Record<string, unknown>> } | undefined)?.data || [];
        list.forEach((it, idx) => {
          const cov = String(it.cover_xl || it.cover_big || '');
          if (!cov) return;
          pushItem({
            id: `deezer-s-art-${it.id || idx}`,
            kind: 'poster',
            source: 'deezer',
            url: cov,
            previewUrl: String(it.cover_medium || cov),
            lang: 'Deezer',
            likes: 88 - idx * 2,
          });
        });
      }
    } else if (opts.provider === 'theaudiodb') {
      const parsedAdb = parseAudioDbIdInput(opts.audiodbId);
      if (parsedAdb.id && parsedAdb.kind === 'album') {
        const res = await proxyRequest({
          url: `https://www.theaudiodb.com/api/v1/json/2/album.php?m=${encodeURIComponent(parsedAdb.id)}`,
        });
        const alb = (res.data as { album?: Array<Record<string, unknown>> } | undefined)?.album?.[0];
        if (alb) {
          const cov = String(alb.strAlbumThumbHQ || alb.strAlbumThumb || '');
          const cd = String(alb.strAlbumCDart || '');
          if (cov) {
            pushItem({ id: `adb-p-${parsedAdb.id}`, kind: 'poster', source: 'theaudiodb', url: cov, previewUrl: cov, lang: 'AudioDB', likes: 90 });
          }
          if (cd) {
            pushItem({ id: `adb-d-${parsedAdb.id}`, kind: 'disc', source: 'theaudiodb', url: cd, previewUrl: cd, lang: 'CD Art', likes: 88 });
          }
        }
      } else {
        if (cleanTitle) {
          const albUrl = cleanArtist
            ? `https://www.theaudiodb.com/api/v1/json/2/searchalbum.php?s=${encodeURIComponent(cleanArtist)}&a=${encodeURIComponent(cleanTitle)}`
            : `https://www.theaudiodb.com/api/v1/json/2/searchalbum.php?a=${encodeURIComponent(cleanTitle)}`;
          const albRes = await proxyRequest({ url: albUrl });
          const albs = (albRes.data as { album?: Array<Record<string, unknown>> } | undefined)?.album || [];
          albs.slice(0, 4).forEach((alb, idx) => {
            const cov = String(alb.strAlbumThumbHQ || alb.strAlbumThumb || '');
            const cd = String(alb.strAlbumCDart || '');
            if (cov) {
              pushItem({ id: `adb-sp-${alb.idAlbum || idx}`, kind: 'poster', source: 'theaudiodb', url: cov, previewUrl: cov, lang: 'AudioDB', likes: 88 - idx });
            }
            if (cd) {
              pushItem({ id: `adb-sd-${alb.idAlbum || idx}`, kind: 'disc', source: 'theaudiodb', url: cd, previewUrl: cd, lang: 'CD Art', likes: 85 - idx });
            }
          });
        }
        if (cleanArtist) {
          const artRes = await proxyRequest({
            url: `https://www.theaudiodb.com/api/v1/json/2/search.php?s=${encodeURIComponent(cleanArtist)}`,
          });
          const art = (artRes.data as { artists?: Array<Record<string, unknown>> } | undefined)?.artists?.[0];
          if (art) {
            const logo = String(art.strArtistLogo || '');
            const banner = String(art.strArtistBanner || '');
            const fanart = String(art.strArtistFanart || '');
            const fanart2 = String(art.strArtistFanart2 || '');
            if (logo) pushItem({ id: `adb-logo`, kind: 'logo', source: 'theaudiodb', url: logo, previewUrl: logo, lang: 'AudioDB', likes: 89 });
            if (banner) pushItem({ id: `adb-banner`, kind: 'banner', source: 'theaudiodb', url: banner, previewUrl: banner, lang: 'AudioDB', likes: 87 });
            if (fanart) pushItem({ id: `adb-bg1`, kind: 'background', source: 'theaudiodb', url: fanart, previewUrl: fanart, lang: 'AudioDB', likes: 86 });
            if (fanart2) pushItem({ id: `adb-bg2`, kind: 'background', source: 'theaudiodb', url: fanart2, previewUrl: fanart2, lang: 'AudioDB', likes: 84 });
          }
        }
      }
    } else if (opts.provider === 'thegamesdb') {
      const cleanTgdbId = (opts.thegamesdbId || '').replace(/[^\d]/g, '').trim();
      if (cleanTitle || cleanTgdbId) {
        const res = await fetch('/api/games/thegamesdb', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: cleanTitle,
            gameId: cleanTgdbId || undefined,
            apiKey: opts.config?.thegamesdbApiKey?.trim() || undefined,
          }),
          signal: AbortSignal.timeout(15000),
        });
        const json = await res.json().catch(() => ({}));
        const root = json.data?.data ? json.data : json;
        const games: Array<{ id?: number | string; game_title?: string }> =
          root?.data?.games || root?.games || [];
        if (games.length === 0 && cleanTgdbId) {
          const tgdbItems = extractTgdbGallery(cleanTgdbId, root, cleanTitle || `Juego #${cleanTgdbId}`);
          tgdbItems.forEach(pushItem);
        } else {
          for (const g of games.slice(0, 4)) {
            const gid = g.id ?? cleanTgdbId;
            if (!gid) continue;
            const tgdbItems = extractTgdbGallery(gid, root, g.game_title || cleanTitle || 'Juego');
            tgdbItems.forEach(pushItem);
          }
        }
      }
    } else if (opts.provider === 'rawg') {
      if (cleanTitle) {
        const res = await fetch('/api/games/rawg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: cleanTitle, apiKey: opts.config?.imgHostKey }),
          signal: AbortSignal.timeout(15000),
        });
        const json = await res.json().catch(() => ({}));
        const list: Array<Record<string, any>> = Array.isArray(json.results) ? json.results : [];
        list.slice(0, 5).forEach((r, idx) => {
          const gid = String(r.id || idx);
          if (r.background_image) {
            pushItem({
              id: `rawg-p-${gid}`,
              kind: 'poster',
              source: 'rawg',
              url: r.background_image,
              previewUrl: r.background_image,
              lang: 'RAWG',
              likes: 92 - idx * 2,
            });
          }
          if (r.background_image_additional) {
            pushItem({
              id: `rawg-bg-${gid}`,
              kind: 'background',
              source: 'rawg',
              url: r.background_image_additional,
              previewUrl: r.background_image_additional,
              lang: 'RAWG',
              likes: 88 - idx * 2,
            });
          }
          if (Array.isArray(r.short_screenshots)) {
            r.short_screenshots.slice(0, 4).forEach((sc: any, sIdx: number) => {
              if (!sc?.image) return;
              pushItem({
                id: `rawg-b-${gid}-${sIdx}`,
                kind: sIdx === 0 ? 'banner' : 'background',
                source: 'rawg',
                url: sc.image,
                previewUrl: sc.image,
                lang: 'RAWG',
                likes: 85 - sIdx,
              });
            });
          }
        });
      }
    } else if (opts.provider === 'igdb') {
      if (cleanTitle) {
        const igdbRes = await fetchIgdbGameMetadata(cleanTitle);
        if (igdbRes.ok) {
          if (igdbRes.coverUrl) {
            pushItem({
              id: `igdb-p-${cleanTitle}`,
              kind: 'poster',
              source: 'igdb',
              url: igdbRes.coverUrl,
              previewUrl: igdbRes.coverUrl,
              lang: 'IGDB',
              likes: 88,
            });
          }
          if (igdbRes.bannerUrl) {
            pushItem({
              id: `igdb-b-${cleanTitle}`,
              kind: 'banner',
              source: 'igdb',
              url: igdbRes.bannerUrl,
              previewUrl: igdbRes.bannerUrl,
              lang: 'IGDB',
              likes: 86,
            });
          }
          if (igdbRes.logoUrl) {
            pushItem({
              id: `igdb-l-${cleanTitle}`,
              kind: 'logo',
              source: 'igdb',
              url: igdbRes.logoUrl,
              previewUrl: igdbRes.logoUrl,
              lang: 'IGDB',
              likes: 84,
            });
          }
        }
      }
    }
  } catch (err) {
    return {
      ok: false,
      gallery,
      error: err instanceof Error ? err.message : 'Error al consultar proveedor de arte.',
    };
  }

  return {
    ok: gallery.length > 0,
    gallery,
    error: gallery.length === 0 ? 'No se encontraron artes para este título en el proveedor seleccionado.' : undefined,
  };
}

export async function executeApiProvider(
  provider: ApiProviderConfig,
  params: { query: string; title?: string; artist?: string; year?: string },
  config: UserConfig,
  cleanHtmlSynopsis = true
): Promise<ApiVerificationResult> {
  if (provider.requiresKey === 'tmdb' && !config.tmdbApiKey.trim()) {
    return {
      ok: false,
      status: 400,
      latencyMs: 0,
      rawJson: null,
      rawText: '',
      extracted: {},
      error: 'Falta tu TMDB API Key en Configuración (⚙ -> Rutas & API Keys).',
    };
  }
  if (provider.requiresKey === 'omdb' && !config.omdbApiKey.trim()) {
    return {
      ok: false,
      status: 400,
      latencyMs: 0,
      rawJson: null,
      rawText: '',
      extracted: {},
      error: 'Falta tu OMDb API Key en Configuración (⚙ -> Rutas & API Keys).',
    };
  }
  if (
    provider.requiresKey === 'fanart' &&
    !config.fanartApiKey.trim() &&
    !config.fanartClientKey.trim()
  ) {
    return {
      ok: false,
      status: 400,
      latencyMs: 0,
      rawJson: null,
      rawText: '',
      extracted: {},
      error: 'Falta tu Fanart.tv API Key en Configuración (⚙ -> Rutas & API Keys).',
    };
  }
  if (provider.requiresKey === 'thegamesdb' && !config.thegamesdbApiKey.trim()) {
    return {
      ok: false,
      status: 400,
      latencyMs: 0,
      rawJson: null,
      rawText: '',
      extracted: {},
      error: 'Falta tu TheGamesDB API Key en Configuración (⚙ -> Rutas & API Keys).',
    };
  }

  const trimmedQuery = params.query.trim() || 'Dune';

  // Special smart handler when the user runs TheGamesDB directly
  if (provider.id === 'prov-thegamesdb' || provider.requiresKey === 'thegamesdb') {
    const started = performance.now();
    const isNumericId = /^\d+$/.test(trimmedQuery);
    const tgdbRes = await fetchTheGamesDbGameMetadata(
      isNumericId ? `Juego #${trimmedQuery}` : trimmedQuery,
      config.thegamesdbApiKey.trim(),
      isNumericId ? trimmedQuery : undefined
    );
    const latencyMs = Math.round(performance.now() - started);
    if (!tgdbRes.ok) {
      return {
        ok: false,
        status: 404,
        latencyMs,
        rawJson: null,
        rawText: '',
        extracted: {},
        error: tgdbRes.error || 'No se encontraron videojuegos en TheGamesDB.',
      };
    }
    const extracted: Record<string, string> = {
      media_type: 'game',
      ...(tgdbRes.name ? { titulo: tgdbRes.name, nombre_juego: tgdbRes.name } : {}),
      ...(tgdbRes.released ? { fecha_lanzamiento: tgdbRes.released } : {}),
      ...(tgdbRes.year ? { anio: tgdbRes.year } : {}),
      ...(tgdbRes.developer ? { desarrollador: tgdbRes.developer } : {}),
      ...(tgdbRes.genre ? { generos: tgdbRes.genre } : {}),
      ...(tgdbRes.platform ? { plataforma: tgdbRes.platform } : {}),
      ...(tgdbRes.synopsis ? { sinopsis: tgdbRes.synopsis } : {}),
      ...(tgdbRes.minReqs ? { requisitos_minimos: tgdbRes.minReqs } : {}),
      ...(tgdbRes.recReqs ? { requisitos_recomendados: tgdbRes.recReqs } : {}),
      ...(tgdbRes.thegamesdbId ? { thegamesdb_id: tgdbRes.thegamesdbId } : {}),
      ...(tgdbRes.coverUrl ? { poster_url: tgdbRes.coverUrl, portada_juego: tgdbRes.coverUrl } : {}),
      ...(tgdbRes.logoUrl ? { logo_url: tgdbRes.logoUrl, logo_juego: tgdbRes.logoUrl } : {}),
      ...(tgdbRes.bannerUrl ? { banner_url: tgdbRes.bannerUrl, banner_juego: tgdbRes.bannerUrl, background_url: tgdbRes.bannerUrl } : {}),
    };
    return {
      ok: true,
      status: 200,
      latencyMs,
      rawJson: tgdbRes,
      rawText: '',
      extracted,
      gallery: tgdbRes.gallery,
    };
  }

  // Special smart handler when the user runs Fanart.tv directly with a title or ID
  if (provider.id === 'prov-fanart' || provider.requiresKey === 'fanart') {
    const started = performance.now();
    const isDirectId =
      /^\d+$/.test(trimmedQuery) ||
      /^tt\d+$/i.test(trimmedQuery) ||
      /^[0-9a-f-]{36}$/i.test(trimmedQuery);
    const fanRes = await fetchFanartTvArtwork({
      tmdbId: /^\d+$/.test(trimmedQuery) ? trimmedQuery : undefined,
      imdbId: /^tt\d+$/i.test(trimmedQuery) ? trimmedQuery : undefined,
      mbidId: /^[0-9a-f-]{36}$/i.test(trimmedQuery) ? trimmedQuery : undefined,
      title: isDirectId ? undefined : trimmedQuery,
      artist: params.artist,
      config,
    });
    const latencyMs = Math.round(performance.now() - started);
    if (!fanRes.ok) {
      return {
        ok: false,
        status: 404,
        latencyMs,
        rawJson: null,
        rawText: '',
        extracted: {},
        error: fanRes.error || 'No se encontraron artworks en Fanart.tv.',
      };
    }
    return {
      ok: true,
      status: 200,
      latencyMs,
      rawJson: fanRes.rawJson ?? { count: fanRes.gallery.length, assets: fanRes.extracted },
      rawText: '',
      extracted: fanRes.extracted,
    };
  }

  const vars = {
    query: trimmedQuery,
    title: (params.title || params.query || '').trim(),
    artist: (params.artist || '').trim(),
    year: (params.year || '').trim(),
    tmdbKey: config.tmdbApiKey.trim(),
    omdbKey: config.omdbApiKey.trim(),
    fanartKey: config.fanartApiKey.trim(),
    fanartClientKey: config.fanartClientKey.trim(),
    thegamesdbKey: config.thegamesdbApiKey.trim(),
  };

  const finalUrl = replaceQueryVariables(provider.url, vars, true);
  const finalBody =
    provider.method === 'POST' && provider.body
      ? replaceQueryVariables(provider.body, vars, false)
      : undefined;

  try {
    const payload = await proxyRequest({
      url: finalUrl,
      method: provider.method,
      headers: provider.headers,
      body: finalBody,
    });

    if (!payload.ok) {
      const rawObj = payload.data as Record<string, unknown> | null;
      const apiErr =
        (rawObj?.status_message as string) ||
        (rawObj?.Error as string) ||
        ((rawObj?.errors as Array<Record<string, unknown>> | undefined)?.[0]?.message as string) ||
        payload.error ||
        `HTTP ${payload.status} ${payload.statusText || ''}`.trim();

      return {
        ok: false,
        status: payload.status,
        statusText: payload.statusText,
        latencyMs: payload.latencyMs,
        rawJson: payload.data,
        rawText: payload.rawText,
        extracted: {},
        error: apiErr,
      };
    }

    const jsonData = payload.data;
    const extracted: Record<string, string> = {};
    let gallery: FanartArtworkItem[] = [];

    const mappingEntries: Array<[string, string | undefined]> = [
      ['titulo', provider.mappings.titulo],
      ['poster_url', provider.mappings.poster_url],
      ['banner_url', provider.mappings.banner_url],
      ['logo_url', provider.mappings.logo_url],
      ['clearart_url', provider.mappings.clearart_url],
      ['background_url', provider.mappings.background_url],
      ['trailer_url', provider.mappings.trailer_url],
      ['sinopsis', provider.mappings.sinopsis],
      [provider.id === 'prov-omdb' ? 'imdb_rating' : 'tmdb_rating', provider.mappings.rating],
      ['generos', provider.mappings.generos],
      ['anio', provider.mappings.anio],
    ];

    for (const [targetVar, jp] of mappingEntries) {
      if (!jp) continue;
      let val = evaluateJsonPath(jsonData, jp);
      if (!val && targetVar === 'titulo' && jp === '$.results[0].title') {
        val = evaluateJsonPath(jsonData, '$.results[0].name');
      }
      if (!val && targetVar === 'anio' && jp === '$.results[0].release_date') {
        val = evaluateJsonPath(jsonData, '$.results[0].first_air_date');
      }
      if (!val || val.trim().toUpperCase() === 'N/A') continue;

      if (targetVar === 'sinopsis' && cleanHtmlSynopsis) {
        val = stripHtmlTags(val);
      }
      if (targetVar === 'anio') {
        const yearMatch = val.match(/\d{4}/);
        if (yearMatch) val = yearMatch[0];
      }
      if (targetVar === 'tmdb_rating' || targetVar === 'imdb_rating') {
        const num = Number(val);
        if (!Number.isNaN(num)) {
          val = num > 10 && num <= 100 ? (num / 10).toFixed(1) : num.toFixed(1);
        }
      }
      if (targetVar === 'poster_url' && val.includes('100x100bb')) {
        val = val.replace('100x100bb', '600x600bb');
      }
      extracted[targetVar] = val;
    }

    // Provider-specific external ID, image gallery & trailer enrichment
    if (provider.id === 'prov-tmdb' && jsonData && typeof jsonData === 'object') {
      const tmdbId = evaluateJsonPath(jsonData, '$.results[0].id');
      const mediaType = evaluateJsonPath(jsonData, '$.results[0].media_type') || 'movie';
      const firstResult = (jsonData as { results?: Array<{ genre_ids?: number[] }> })?.results?.[0];
      if (!extracted.generos && Array.isArray(firstResult?.genre_ids) && firstResult.genre_ids.length > 0) {
        const mappedGenres = firstResult.genre_ids
          .map((gid) => TMDB_GENRE_MAP[gid])
          .filter(Boolean)
          .slice(0, 4);
        if (mappedGenres.length > 0) {
          extracted.generos = mappedGenres.join(', ');
        }
      }
      if (tmdbId) {
        extracted.tmdb_id = tmdbId;
        extracted.media_type = mediaType === 'tv' ? 'tv' : 'movie';
        if ((mediaType === 'movie' || mediaType === 'tv') && config.tmdbApiKey.trim()) {
          try {
            const detailRes = await proxyRequest({
              url: `https://api.themoviedb.org/3/${mediaType}/${tmdbId}?api_key=${encodeURIComponent(
                config.tmdbApiKey.trim()
              )}&language=es-ES&append_to_response=videos,external_ids,images&include_video_language=es,es-MX,en,null&include_image_language=es,en,null`,
            });
            if (detailRes.ok && detailRes.data && typeof detailRes.data === 'object') {
              const imdbId =
                evaluateJsonPath(detailRes.data, '$.external_ids.imdb_id') ||
                evaluateJsonPath(detailRes.data, '$.imdb_id');
              const tvdbId = evaluateJsonPath(detailRes.data, '$.external_ids.tvdb_id');
              const genres = evaluateJsonPath(detailRes.data, '$.genres[*].name');
              const detailTitle =
                evaluateJsonPath(detailRes.data, '$.title') ||
                evaluateJsonPath(detailRes.data, '$.name');
              let detailOverview = evaluateJsonPath(detailRes.data, '$.overview');
              if (!detailOverview && !extracted.sinopsis) {
                try {
                  const enDetailRes = await proxyRequest({
                    url: `https://api.themoviedb.org/3/${mediaType}/${tmdbId}?api_key=${encodeURIComponent(
                      config.tmdbApiKey.trim()
                    )}&language=en-US`,
                  });
                  if (enDetailRes.ok && enDetailRes.data) {
                    detailOverview = evaluateJsonPath(enDetailRes.data, '$.overview');
                  }
                } catch {
                  // Ignore English fallback error
                }
              }
              const detailVote = Number(evaluateJsonPath(detailRes.data, '$.vote_average'));
              if (detailTitle) extracted.titulo = detailTitle;
              if (detailOverview) extracted.sinopsis = stripHtmlTags(detailOverview);
              if (!Number.isNaN(detailVote) && detailVote > 0) {
                extracted.tmdb_rating = detailVote.toFixed(1);
              }
              if (imdbId) extracted.imdb_id = imdbId;
              if (tvdbId) extracted.tvdb_id = tvdbId;
              if (genres) extracted.generos = genres;
              const videos = (detailRes.data as Record<string, unknown>)?.videos as
                | { results?: Array<{ site?: string; type?: string; key?: string }> }
                | undefined;
              const ytTrailer =
                videos?.results?.find(
                  (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser') && v.key
                ) || videos?.results?.find((v) => v.site === 'YouTube' && v.key);
              if (ytTrailer?.key) {
                extracted.trailer_url = `https://youtu.be/${ytTrailer.key}`;
              }

              const tmdbArt = buildTmdbGalleryFromDetail(detailRes.data as Record<string, unknown>);
              if (tmdbArt.gallery.length > 0) gallery = tmdbArt.gallery;
              if (tmdbArt.bestPoster) extracted.poster_url = tmdbArt.bestPoster;
              if (tmdbArt.bestLogo) extracted.logo_url = tmdbArt.bestLogo;
              if (tmdbArt.bestBackground) extracted.background_url = tmdbArt.bestBackground;
            }
          } catch {
            // Keep base search extraction if detail call fails
          }
        }
      }
    } else if (provider.id === 'prov-omdb' && jsonData && typeof jsonData === 'object') {
      const imdbId = cleanOmdbField(evaluateJsonPath(jsonData, '$.imdbID'));
      const omdbType = cleanOmdbField(evaluateJsonPath(jsonData, '$.Type'));
      if (imdbId) extracted.imdb_id = imdbId;
      extracted.media_type = omdbType === 'series' ? 'tv' : 'movie';
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        gallery = [
          {
            id: `omdb-poster-${imdbId || 'main'}`,
            kind: 'poster',
            source: 'omdb',
            url: extracted.poster_url,
            previewUrl: extracted.poster_url,
            lang: extracted.anio || 'IMDb',
            likes: Number(extracted.imdb_rating) > 0 ? Math.round(Number(extracted.imdb_rating) * 10) : 0,
          },
        ];
      }
    } else if (provider.id === 'prov-tvmaze' && jsonData && typeof jsonData === 'object') {
      const imdbId = evaluateJsonPath(jsonData, '$.externals.imdb');
      const tvdbId = evaluateJsonPath(jsonData, '$.externals.thetvdb');
      const showId = evaluateJsonPath(jsonData, '$.id');
      if (imdbId) extracted.imdb_id = imdbId;
      if (tvdbId) extracted.tvdb_id = tvdbId;
      extracted.media_type = 'tv';
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        gallery = [
          {
            id: `tvmaze-${showId || 'main'}`,
            kind: 'poster',
            source: 'tvmaze',
            url: extracted.poster_url,
            previewUrl: extracted.poster_url,
            lang: 'TVMaze',
            likes: 85,
          },
        ];
      }
    } else if (provider.id === 'prov-anilist' && jsonData && typeof jsonData === 'object') {
      const tSite = evaluateJsonPath(jsonData, '$.data.Media.trailer.site');
      const tId = evaluateJsonPath(jsonData, '$.data.Media.trailer.id');
      const aniId = evaluateJsonPath(jsonData, '$.data.Media.id');
      const aniBanner = evaluateJsonPath(jsonData, '$.data.Media.bannerImage');
      if (tSite.toLowerCase() === 'youtube' && tId) {
        extracted.trailer_url = `https://youtu.be/${tId}`;
      }
      extracted.media_type = 'tv';
      const aniGallery: FanartArtworkItem[] = [];
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        aniGallery.push({
          id: `anilist-p-${aniId || 'main'}`,
          kind: 'poster',
          source: 'anilist',
          url: extracted.poster_url,
          previewUrl: extracted.poster_url,
          lang: 'AniList',
          likes: 90,
        });
      }
      if (aniBanner && /^https?:\/\//i.test(aniBanner)) {
        extracted.banner_url = aniBanner;
        aniGallery.push({
          id: `anilist-b-${aniId || 'main'}`,
          kind: 'banner',
          source: 'anilist',
          url: aniBanner,
          previewUrl: aniBanner,
          lang: 'AniList',
          likes: 88,
        });
      }
      if (aniGallery.length > 0) gallery = aniGallery;
    } else if (provider.id === 'prov-itunes' && jsonData && typeof jsonData === 'object') {
      const artistName = evaluateJsonPath(jsonData, '$.results[0].artistName');
      const albumName = evaluateJsonPath(jsonData, '$.results[0].collectionName');
      const colId = evaluateJsonPath(jsonData, '$.results[0].collectionId');
      if (artistName) extracted.artista = artistName;
      if (albumName) extracted.album = albumName;
      extracted.media_type = 'music';
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        gallery = [
          {
            id: `itunes-${colId || 'main'}`,
            kind: 'poster',
            source: 'itunes',
            url: extracted.poster_url,
            previewUrl: extracted.poster_url,
            lang: 'Apple Music',
            likes: 90,
          },
        ];
      }
    } else if (provider.id === 'prov-musicbrainz' && jsonData && typeof jsonData === 'object') {
      const releaseMbid = evaluateJsonPath(jsonData, '$.releases[0].id');
      const artistMbid = evaluateJsonPath(jsonData, '$.releases[0].artist-credit[0].artist.id');
      const artistName = evaluateJsonPath(jsonData, '$.releases[0].artist-credit[0].name');
      if (artistName) extracted.artista = artistName;
      if (extracted.titulo) extracted.album = extracted.titulo;
      if (artistMbid) extracted.mbid_id = artistMbid;
      extracted.media_type = 'music';
      if (!extracted.poster_url && releaseMbid) {
        extracted.poster_url = `https://coverartarchive.org/release/${releaseMbid}/front-500`;
      }
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        gallery = [
          {
            id: `mb-${releaseMbid || 'main'}`,
            kind: 'poster',
            source: 'musicbrainz',
            url: extracted.poster_url,
            previewUrl: extracted.poster_url,
            lang: 'CoverArt',
            likes: 85,
          },
        ];
      }
    } else if (provider.id === 'prov-discogs' && jsonData && typeof jsonData === 'object') {
      const releaseId = evaluateJsonPath(jsonData, '$.results[0].id');
      if (releaseId) extracted.discogs_id = releaseId;
      if (extracted.titulo && extracted.titulo.includes(' - ')) {
        const [artPart, ...albParts] = extracted.titulo.split(' - ');
        if (artPart.trim()) extracted.artista = artPart.trim();
        if (albParts.length > 0) {
          const alb = albParts.join(' - ').trim();
          extracted.album = alb;
          extracted.titulo = alb;
        }
      }
      extracted.media_type = 'music';
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        gallery = [
          {
            id: `discogs-${releaseId || 'main'}`,
            kind: 'poster',
            source: 'discogs',
            url: extracted.poster_url,
            previewUrl: extracted.poster_url,
            lang: 'Discogs',
            likes: 86,
          },
        ];
      }
    } else if (provider.id === 'prov-deezer' && jsonData && typeof jsonData === 'object') {
      const albumId = evaluateJsonPath(jsonData, '$.data[0].id');
      const artistName = evaluateJsonPath(jsonData, '$.data[0].artist.name');
      if (albumId) extracted.deezer_id = albumId;
      if (artistName) extracted.artista = artistName;
      if (extracted.titulo) extracted.album = extracted.titulo;
      extracted.media_type = 'music';
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        gallery = [
          {
            id: `deezer-${albumId || 'main'}`,
            kind: 'poster',
            source: 'deezer',
            url: extracted.poster_url,
            previewUrl: extracted.poster_url,
            lang: 'Deezer',
            likes: 86,
          },
        ];
      }
    } else if (provider.id === 'prov-theaudiodb' && jsonData && typeof jsonData === 'object') {
      const albumId = evaluateJsonPath(jsonData, '$.album[0].idAlbum');
      const artistName = evaluateJsonPath(jsonData, '$.album[0].strArtist');
      const artistMbid = evaluateJsonPath(jsonData, '$.album[0].strMusicBrainzArtistID');
      const descEn = evaluateJsonPath(jsonData, '$.album[0].strDescriptionEN');
      const cdArt = evaluateJsonPath(jsonData, '$.album[0].strAlbumCDart');
      if (albumId) extracted.audiodb_id = albumId;
      if (artistName) extracted.artista = artistName;
      if (artistMbid) extracted.mbid_id = artistMbid;
      if (extracted.titulo) extracted.album = extracted.titulo;
      if (!extracted.sinopsis && descEn) extracted.sinopsis = stripHtmlTags(descEn);
      extracted.media_type = 'music';
      const adbGallery: FanartArtworkItem[] = [];
      if (extracted.poster_url && /^https?:\/\//i.test(extracted.poster_url)) {
        adbGallery.push({
          id: `adb-p-${albumId || 'main'}`,
          kind: 'poster',
          source: 'theaudiodb',
          url: extracted.poster_url,
          previewUrl: extracted.poster_url,
          lang: 'AudioDB',
          likes: 87,
        });
      }
      if (cdArt && /^https?:\/\//i.test(cdArt)) {
        extracted.clearart_url = cdArt;
        adbGallery.push({
          id: `adb-cd-${albumId || 'main'}`,
          kind: 'disc',
          source: 'theaudiodb',
          url: cdArt,
          previewUrl: cdArt,
          lang: 'CD Art',
          likes: 85,
        });
      }
      if (adbGallery.length > 0) gallery = adbGallery;
    }

    return {
      ok: true,
      status: payload.status,
      statusText: payload.statusText,
      latencyMs: payload.latencyMs,
      rawJson: jsonData,
      rawText: payload.rawText,
      extracted,
      gallery,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: 0,
      rawJson: null,
      rawText: '',
      extracted: {},
      error: err instanceof Error ? err.message : 'No se pudo conectar con el proxy de APIs.',
    };
  }
}

export interface ApiPingResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  detail: string;
}

export async function pingApiProvider(
  provider: ApiProviderConfig,
  config: UserConfig
): Promise<ApiPingResult> {
  if (provider.requiresKey === 'tmdb' && !config.tmdbApiKey.trim()) {
    return { ok: false, status: 400, latencyMs: 0, detail: 'Falta TMDB API Key' };
  }
  if (provider.requiresKey === 'omdb' && !config.omdbApiKey.trim()) {
    return { ok: false, status: 400, latencyMs: 0, detail: 'Falta OMDb API Key' };
  }
  if (
    provider.requiresKey === 'fanart' &&
    !config.fanartApiKey.trim() &&
    !config.fanartClientKey.trim()
  ) {
    return { ok: false, status: 400, latencyMs: 0, detail: 'Falta Fanart.tv API Key' };
  }
  if (provider.requiresKey === 'thegamesdb' && !config.thegamesdbApiKey.trim()) {
    return { ok: false, status: 400, latencyMs: 0, detail: 'Falta TheGamesDB API Key' };
  }

  if (provider.requiresKey === 'thegamesdb' || provider.id === 'prov-thegamesdb') {
    const started = performance.now();
    try {
      const res = await fetch('/api/games/thegamesdb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'Halo',
          apiKey: config.thegamesdbApiKey.trim(),
          strict: true,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const json = await res.json().catch(() => ({}));
      const latencyMs = Math.round(performance.now() - started);
      if (res.ok && json.ok && !json.isFallback) {
        return {
          ok: true,
          status: res.status,
          latencyMs,
          detail: `HTTP ${res.status} · ${latencyMs} ms`,
        };
      }
      return {
        ok: false,
        status: res.status || 401,
        latencyMs,
        detail: String(json?.error || `HTTP ${res.status}`),
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        latencyMs: Math.round(performance.now() - started),
        detail: err instanceof Error ? err.message : 'Sin respuesta',
      };
    }
  }

  // Lightweight endpoint override for TMDB & Fanart.tv health checks
  if (provider.requiresKey === 'fanart' || provider.id === 'prov-fanart') {
    const qp = new URLSearchParams();
    if (config.fanartApiKey.trim()) qp.set('api_key', config.fanartApiKey.trim());
    if (config.fanartClientKey.trim()) qp.set('client_key', config.fanartClientKey.trim());
    try {
      const res = await proxyRequest({
        url: `https://webservice.fanart.tv/v3.2/movies/550?${qp.toString()}`,
      });
      if (res.ok) {
        return {
          ok: true,
          status: res.status,
          latencyMs: res.latencyMs,
          detail: `HTTP ${res.status} · ${res.latencyMs} ms`,
        };
      }
      return {
        ok: false,
        status: res.status,
        latencyMs: res.latencyMs,
        detail: res.error || `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        latencyMs: 0,
        detail: err instanceof Error ? err.message : 'Sin respuesta',
      };
    }
  }

  const targetProvider: ApiProviderConfig =
    provider.id === 'prov-tmdb'
      ? {
          ...provider,
          url: 'https://api.themoviedb.org/3/configuration?api_key={{tmdbKey}}',
        }
      : provider;

  const catLower = provider.category.toLowerCase();
  const sampleQuery =
    catLower === 'anime'
      ? 'Frieren'
      : catLower.includes('mús') || catLower.includes('mus')
      ? 'Daft Punk'
      : 'Dune';

  const res = await executeApiProvider(targetProvider, { query: sampleQuery }, config, false);

  if (
    res.rawJson &&
    typeof res.rawJson === 'object' &&
    (res.rawJson as Record<string, unknown>).Response === 'False'
  ) {
    const omdbErr = String((res.rawJson as Record<string, unknown>).Error || 'API Key inválida');
    return {
      ok: false,
      status: res.status || 401,
      latencyMs: res.latencyMs,
      detail: omdbErr,
    };
  }

  if (
    res.rawJson &&
    typeof res.rawJson === 'object' &&
    Array.isArray((res.rawJson as Record<string, unknown>).errors) &&
    ((res.rawJson as Record<string, unknown>).errors as unknown[]).length > 0
  ) {
    const firstErr = ((res.rawJson as Record<string, unknown>).errors as Array<Record<string, unknown>>)[0];
    return {
      ok: false,
      status: res.status || 400,
      latencyMs: res.latencyMs,
      detail: String(firstErr?.message || 'Error GraphQL'),
    };
  }

  if (res.ok) {
    return {
      ok: true,
      status: res.status,
      latencyMs: res.latencyMs,
      detail: `HTTP ${res.status} · ${res.latencyMs} ms`,
    };
  }

  return {
    ok: false,
    status: res.status,
    latencyMs: res.latencyMs,
    detail: res.error || (res.status ? `HTTP ${res.status}` : 'Sin respuesta'),
  };
}

export async function verifyImageHost(params: {
  provider: ImageHostProvider;
  apiKey: string;
  endpoint?: string;
}): Promise<{ ok: boolean; status?: number; latencyMs?: number; details?: string; error?: string }> {
  try {
    const res = await fetch('/api/image-host/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error de red al verificar el host de imágenes.',
    };
  }
}

export async function uploadImageToHost(params: {
  provider: ImageHostProvider;
  apiKey: string;
  endpoint?: string;
  expiration?: string;
  imageBase64: string;
  filename: string;
}): Promise<{ ok: boolean; url?: string; thumbUrl?: string; latencyMs?: number; error?: string }> {
  try {
    const res = await fetch('/api/image-host/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error de red al subir la imagen.',
    };
  }
}

export function isApiProviderConnected(provider: ApiProviderConfig, config: UserConfig): boolean {
  if (provider.requiresKey === 'tmdb') {
    return Boolean(config.tmdbApiKey.trim());
  }
  if (provider.requiresKey === 'omdb') {
    return Boolean(config.omdbApiKey.trim());
  }
  if (provider.requiresKey === 'fanart') {
    return Boolean(config.fanartApiKey.trim() || config.fanartClientKey.trim());
  }
  if (provider.requiresKey === 'thegamesdb') {
    return Boolean(config.thegamesdbApiKey.trim());
  }
  return Array.isArray(config.connectedApiIds) && config.connectedApiIds.includes(provider.id);
}

export function getConnectedMetadataProviders(
  providers: ApiProviderConfig[],
  config: UserConfig
): ApiProviderConfig[] {
  return providers.filter((p) => isApiProviderConnected(p, config));
}

export function pickBestConnectedProvider(
  providers: ApiProviderConfig[],
  config: UserConfig,
  kind: 'video' | 'audio' | 'image' | 'text' | 'unknown',
  suggestedTemplateId?: string,
  activeApiProviderId?: string
): ApiProviderConfig | null {
  // Exclude prov-fanart from being chosen as the primary text provider — Fanart.tv chains automatically after TMDB/OMDb/TVMaze/MusicBrainz
  const connected = getConnectedMetadataProviders(providers, config).filter(
    (p) => p.id !== 'prov-fanart'
  );
  if (connected.length === 0) return null;

  const active = connected.find((p) => p.id === activeApiProviderId);

  if (
    kind === 'audio' ||
    suggestedTemplateId === 'tpl-zinfinal-music' ||
    suggestedTemplateId === 'tpl-identi-music'
  ) {
    const music = connected.find(
      (p) => p.category.toLowerCase().includes('mús') || p.category.toLowerCase().includes('mus')
    );
    if (music) return music;
  }

  if (suggestedTemplateId === 'tpl-identi-main') {
    const seriesOrAnime = connected.find(
      (p) =>
        p.id === 'prov-tmdb' ||
        p.id === 'prov-tvmaze' ||
        p.category.toLowerCase() === 'anime'
    );
    if (seriesOrAnime) return seriesOrAnime;
  }

  if (kind === 'video') {
    if (
      active &&
      (active.category === 'Video' || active.category === 'Anime' || active.category === 'Todos')
    ) {
      return active;
    }
    const video = connected.find((p) => p.category === 'Video' || p.category === 'Anime');
    if (video) return video;
  }

  return active || connected[0];
}

export interface VideoGameMetadataResult {
  ok: boolean;
  name?: string;
  released?: string;
  year?: string;
  developer?: string;
  genre?: string;
  platform?: string;
  synopsis?: string;
  coverUrl?: string;
  logoUrl?: string;
  bannerUrl?: string;
  minReqs?: string;
  recReqs?: string;
  thegamesdbId?: string;
  gallery?: FanartArtworkItem[];
  sourceApi?: string;
  error?: string;
}

function buildSvgGameBadge(label: string, accent = '#00f0ff'): string {
  const safe = label.replace(/[<>&"']/g, '').slice(0, 26) || 'GAME LOGO';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="120" viewBox="0 0 420 120"><rect width="420" height="120" rx="14" fill="#0b0e14" stroke="${accent}" stroke-width="2"/><text x="210" y="68" text-anchor="middle" fill="${accent}" font-family="system-ui,sans-serif" font-weight="800" font-size="22" letter-spacing="1.5">${safe.toUpperCase()}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function fetchRawgGameMetadata(
  query: string,
  apiKey?: string
): Promise<VideoGameMetadataResult> {
  try {
    const res = await fetch('/api/games/rawg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, apiKey }),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !Array.isArray(json.results) || json.results.length === 0) {
      return { ok: false, error: json.error || 'No se encontraron resultados en RAWG.' };
    }
    const item = json.results[0];
    const dev = Array.isArray(item.developers) && item.developers.length > 0 ? item.developers[0].name : 'Estudio RAWG';
    const genre = Array.isArray(item.genres) && item.genres.length > 0 ? item.genres.map((g: any) => g.name).join(' / ') : 'Acción';
    const rel = item.released || '2024';
    const year = rel.split('-')[0] || '2024';
    const cover = item.background_image || '';
    const screenshot =
      Array.isArray(item.short_screenshots) && item.short_screenshots.length > 1
        ? item.short_screenshots[1].image
        : item.background_image_additional || cover;
    const platforms =
      Array.isArray(item.platforms) && item.platforms.length > 0
        ? item.platforms.slice(0, 3).map((p: any) => p?.platform?.name).filter(Boolean).join(', ')
        : 'PC / Consola';

    return {
      ok: true,
      name: item.name,
      released: rel,
      year,
      developer: dev,
      genre,
      platform: platforms || 'PC / Consola',
      coverUrl: cover,
      logoUrl: buildSvgGameBadge(item.name || query, '#00f0ff'),
      bannerUrl: screenshot || cover,
      minReqs: 'OS: Windows 10 | RAM: 8GB | GPU: GTX 1060',
      recReqs: 'OS: Windows 11 | RAM: 16GB | GPU: RTX 3060',
      sourceApi: 'RAWG',
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al consultar RAWG' };
  }
}

export async function fetchIgdbGameMetadata(query: string): Promise<VideoGameMetadataResult> {
  try {
    const res = await fetch('/api/games/igdb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !Array.isArray(json.results) || json.results.length === 0) {
      return { ok: false, error: json.error || 'No se encontraron resultados en IGDB.' };
    }
    const item = json.results[0];
    const dev = Array.isArray(item.developers) && item.developers.length > 0 ? item.developers[0].name : 'Estudio IGDB';
    const genre = Array.isArray(item.genres) && item.genres.length > 0 ? item.genres.map((g: any) => g.name).join(' / ') : 'RPG';
    const rel = item.released || '2024';
    const year = rel.split('-')[0] || '2024';
    const cover = item.background_image || '';
    const platforms =
      Array.isArray(item.platforms) && item.platforms.length > 0
        ? item.platforms.map((p: any) => p?.name).filter(Boolean).join(', ')
        : 'PC / Consola';

    return {
      ok: true,
      name: item.name,
      released: rel,
      year,
      developer: dev,
      genre,
      platform: platforms || 'PC / Consola',
      synopsis: item.summary || '',
      coverUrl: cover,
      logoUrl: buildSvgGameBadge(item.name || query, '#a855f7'),
      bannerUrl: cover,
      minReqs: item.requirements?.minimum || 'OS: Win 10, RAM: 8GB',
      recReqs: item.requirements?.recommended || 'OS: Win 11, RAM: 16GB',
      sourceApi: 'IGDB',
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al consultar IGDB' };
  }
}

function extractTgdbGallery(
  gameId: string | number,
  data: any,
  fallbackTitle: string
): FanartArtworkItem[] {
  const gallery: FanartArtworkItem[] = [];
  const seen = new Set<string>();
  const pushArt = (
    idSuffix: string,
    kind: FanartArtworkItem['kind'],
    url: string,
    previewUrl: string,
    likes: number
  ) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    gallery.push({
      id: `tgdb-${gameId}-${idSuffix}`,
      kind,
      source: 'thegamesdb',
      url,
      previewUrl: previewUrl || url,
      lang: 'TheGamesDB',
      likes,
    });
  };

  const gidKey = String(gameId);
  const extraImagesBlock = data?.imagesByGame;
  const extraBaseObj = extraImagesBlock?.base_url || {};
  const extraBaseOriginal =
    extraBaseObj.original || extraBaseObj.large || extraBaseObj.medium || '';
  const extraBaseThumb = extraBaseObj.medium || extraBaseObj.thumb || extraBaseOriginal;
  const extraList = extraImagesBlock?.images?.[gidKey] || extraImagesBlock?.images?.[gameId] || [];

  const boxartInclude = data?.include?.boxart;
  const legacyImages = data?.images;
  const imgBaseObj = boxartInclude?.base_url || legacyImages?.base_url || {};
  const baseUrl = imgBaseObj.original || imgBaseObj.large || imgBaseObj.medium || '';
  const baseThumb = imgBaseObj.medium || imgBaseObj.thumb || baseUrl;
  const boxList =
    boxartInclude?.data?.[gidKey] ||
    boxartInclude?.data?.[gameId] ||
    legacyImages?.data?.[gidKey] ||
    legacyImages?.data?.[gameId] ||
    [];

  const combined: Array<{ asset: any; origBase: string; thumbBase: string }> = [];
  if (Array.isArray(extraList)) {
    extraList.forEach((asset: any) =>
      combined.push({ asset, origBase: extraBaseOriginal, thumbBase: extraBaseThumb })
    );
  }
  if (Array.isArray(boxList)) {
    boxList.forEach((asset: any) =>
      combined.push({ asset, origBase: baseUrl, thumbBase: baseThumb })
    );
  }

  combined.forEach(({ asset, origBase, thumbBase }, idx) => {
    if (!asset?.filename || !origBase) return;
    const fullUrl = `${origBase}${asset.filename}`;
    const thumbUrl = `${thumbBase || origBase}${asset.filename}`;
    const typeLower = String(asset.type || '').toLowerCase();
    const sideLower = String(asset.side || '').toLowerCase();

    if (typeLower === 'clearlogo') {
      pushArt(`logo-${asset.id || idx}`, 'logo', fullUrl, thumbUrl, 96 - idx);
    } else if (typeLower === 'banner') {
      pushArt(`banner-${asset.id || idx}`, 'banner', fullUrl, thumbUrl, 94 - idx);
    } else if (typeLower === 'fanart' || typeLower === 'screenshot') {
      pushArt(
        `bg-${asset.id || idx}`,
        typeLower === 'fanart' ? 'background' : 'banner',
        fullUrl,
        thumbUrl,
        typeLower === 'fanart' ? 92 - idx : 84 - idx
      );
    } else {
      const score = sideLower === 'front' ? 98 - idx : 82 - idx;
      pushArt(`box-${asset.id || idx}`, 'poster', fullUrl, thumbUrl, score);
    }
  });

  if (gallery.length === 0 && fallbackTitle) {
    const defaultCover =
      'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80';
    const defaultBanner =
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80';
    pushArt('fb-cover', 'poster', defaultCover, defaultCover, 60);
    pushArt('fb-banner', 'banner', defaultBanner, defaultBanner, 58);
  }

  return gallery;
}

function extractTgdbImages(
  gameId: string | number,
  data: any,
  fallbackTitle: string
): { coverUrl: string; logoUrl: string; bannerUrl: string; gallery: FanartArtworkItem[] } {
  const gallery = extractTgdbGallery(gameId, data, fallbackTitle);
  const sorted = [...gallery].sort((a, b) => b.likes - a.likes);
  const coverUrl =
    sorted.find((g) => g.kind === 'poster')?.url ||
    'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80';
  const bannerUrl =
    sorted.find((g) => g.kind === 'banner')?.url ||
    sorted.find((g) => g.kind === 'background')?.url ||
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80';
  const logoUrl =
    sorted.find((g) => g.kind === 'logo')?.url ||
    buildSvgGameBadge(fallbackTitle, '#00ff9d');

  return { coverUrl, logoUrl, bannerUrl, gallery };
}

export async function fetchTheGamesDbGameMetadata(
  query: string,
  apiKey?: string,
  gameId?: string
): Promise<VideoGameMetadataResult> {
  try {
    const res = await fetch('/api/games/thegamesdb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        gameId: gameId || undefined,
        apiKey: apiKey?.trim() || undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json().catch(() => ({}));
    const rawData = json.data?.data ? json.data : json;
    const game = rawData?.data?.games?.[0] || rawData?.games?.[0];
    if (!game) {
      return { ok: false, error: 'No se encontraron resultados en TheGamesDB.' };
    }
    const rel = game.release_date || '2024-01-01';
    const year = rel.split('-')[0] || '2024';
    const assets = extractTgdbImages(
      game.id || gameId || 0,
      rawData?.include || rawData?.imagesByGame || rawData?.images ? rawData : json.data,
      game.game_title || query
    );

    return {
      ok: true,
      name: game.game_title || query,
      released: rel,
      year,
      developer: game.developer || 'TheGamesDB Archive',
      genre: game.genre || 'Videojuego',
      platform: 'Multiplataforma (TheGamesDB)',
      synopsis: game.overview || '',
      coverUrl: assets.coverUrl,
      logoUrl: assets.logoUrl,
      bannerUrl: assets.bannerUrl,
      minReqs: 'OS: Windows 10 / 11 | RAM: 8GB',
      recReqs: 'OS: Windows 11 | RAM: 16GB',
      thegamesdbId: game.id ? String(game.id) : gameId,
      gallery: assets.gallery,
      sourceApi: 'TheGamesDB',
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al consultar TheGamesDB' };
  }
}

export async function searchGamesCatalogFromApis(
  query: string,
  config: UserConfig,
  source: 'all' | 'thegamesdb' | 'rawg' | 'igdb' = 'all',
  artworkProvider?: 'auto' | 'thegamesdb' | 'rawg' | 'igdb'
): Promise<{ ok: boolean; items: ImportedGameItem[]; error?: string }> {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return { ok: false, items: [], error: 'Escribe el nombre del videojuego a importar.' };
  }

  const items: ImportedGameItem[] = [];
  const tasks: Array<Promise<void>> = [];

  if (source === 'all' || source === 'thegamesdb') {
    tasks.push(
      (async () => {
        const res = await fetch('/api/games/thegamesdb', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: cleanQuery,
            apiKey: config.thegamesdbApiKey?.trim() || undefined,
          }),
          signal: AbortSignal.timeout(15000),
        });
        const json = await res.json().catch(() => ({}));
        const root = json.data?.data ? json.data : json;
        const games: any[] = root?.data?.games || root?.games || [];
        for (const g of games.slice(0, 6)) {
          const title = g.game_title || cleanQuery;
          const rel = g.release_date || '2024-01-01';
          const year = rel.split('-')[0] || '2024';
          const assets = extractTgdbImages(
            g.id,
            root?.include || root?.imagesByGame || root?.images ? root : json.data,
            title
          );
          items.push({
            id: `tgdb-${g.id || title}-${Date.now()}`,
            name: title,
            released: rel,
            year,
            developer: g.developer || 'TheGamesDB Archive',
            genre: g.genre || 'Videojuego',
            platform: 'Multiplataforma (TheGamesDB)',
            synopsis: g.overview || '',
            coverUrl: assets.coverUrl,
            logoUrl: assets.logoUrl,
            bannerUrl: assets.bannerUrl,
            minReqs: 'OS: Windows 10 / 11 | RAM: 8GB',
            recReqs: 'OS: Windows 11 | RAM: 16GB',
            thegamesdbId: g.id ? String(g.id) : undefined,
            gallery: assets.gallery,
            sourceApi: 'TheGamesDB',
            importedAt: Date.now(),
          });
        }
      })().catch(() => {})
    );
  }

  if (source === 'all' || source === 'rawg') {
    tasks.push(
      (async () => {
        const res = await fetch('/api/games/rawg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: cleanQuery, apiKey: config.imgHostKey }),
          signal: AbortSignal.timeout(15000),
        });
        const json = await res.json().catch(() => ({}));
        const results: any[] = Array.isArray(json.results) ? json.results : [];
        for (const r of results.slice(0, 6)) {
          const title = r.name || cleanQuery;
          const rel = r.released || '2024';
          const year = rel.split('-')[0] || '2024';
          const genre =
            Array.isArray(r.genres) && r.genres.length > 0
              ? r.genres.map((g: any) => g.name).join(' / ')
              : 'Acción';
          const platforms =
            Array.isArray(r.platforms) && r.platforms.length > 0
              ? r.platforms.slice(0, 3).map((p: any) => p?.platform?.name).filter(Boolean).join(', ')
              : 'PC / Consola';
          const cover = r.background_image || '';
          const banner =
            (Array.isArray(r.short_screenshots) && r.short_screenshots[1]?.image) ||
            r.background_image_additional ||
            cover;
          if (!cover) continue;
          const rawgGallery: FanartArtworkItem[] = [
            {
              id: `rawg-cov-${r.id || title}`,
              kind: 'poster',
              source: 'rawg',
              url: cover,
              previewUrl: cover,
              lang: 'RAWG',
              likes: 90,
            },
            ...(banner
              ? [
                  {
                    id: `rawg-ban-${r.id || title}`,
                    kind: 'banner' as const,
                    source: 'rawg' as const,
                    url: banner,
                    previewUrl: banner,
                    lang: 'RAWG',
                    likes: 88,
                  },
                ]
              : []),
          ];
          items.push({
            id: `rawg-${r.id || title}`,
            name: title,
            released: rel,
            year,
            developer: 'RAWG Database',
            genre,
            platform: platforms || 'PC / Consola',
            synopsis: `${title} (${year}) · Valoración RAWG: ${r.rating || 'N/A'}/5.`,
            coverUrl: cover,
            logoUrl: buildSvgGameBadge(title, '#00f0ff'),
            bannerUrl: banner || cover,
            minReqs: 'OS: Windows 10 64-bit | RAM: 8 GB | GPU: GTX 1060',
            recReqs: 'OS: Windows 11 64-bit | RAM: 16 GB | GPU: RTX 3060',
            gallery: rawgGallery,
            sourceApi: 'RAWG',
            importedAt: Date.now(),
          });
        }
      })().catch(() => {})
    );
  }

  if (source === 'all' || source === 'igdb') {
    tasks.push(
      (async () => {
        const igdbRes = await fetchIgdbGameMetadata(cleanQuery);
        if (igdbRes.ok && igdbRes.name) {
          const cov =
            igdbRes.coverUrl ||
            'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80';
          const ban = igdbRes.bannerUrl || cov;
          const log = igdbRes.logoUrl || buildSvgGameBadge(igdbRes.name, '#a855f7');
          items.push({
            id: `igdb-${igdbRes.name.toLowerCase().replace(/\s+/g, '-')}`,
            name: igdbRes.name,
            released: igdbRes.released || '2024',
            year: igdbRes.year || '2024',
            developer: igdbRes.developer || 'Estudio IGDB',
            genre: igdbRes.genre || 'Acción / RPG',
            platform: igdbRes.platform || 'PC / Consola',
            synopsis: igdbRes.synopsis || '',
            coverUrl: cov,
            logoUrl: log,
            bannerUrl: ban,
            minReqs: igdbRes.minReqs,
            recReqs: igdbRes.recReqs,
            gallery: [
              {
                id: `igdb-cov-${igdbRes.name}`,
                kind: 'poster',
                source: 'igdb',
                url: cov,
                previewUrl: cov,
                lang: 'IGDB',
                likes: 88,
              },
              {
                id: `igdb-ban-${igdbRes.name}`,
                kind: 'banner',
                source: 'igdb',
                url: ban,
                previewUrl: ban,
                lang: 'IGDB',
                likes: 86,
              },
            ],
            sourceApi: 'IGDB',
            importedAt: Date.now(),
          });
        }
      })().catch(() => {})
    );
  }

  await Promise.allSettled(tasks);

  // If user explicitly chose TheGamesDB as artwork provider while importing from RAWG/IGDB, enrich artworks from TheGamesDB
  if (
    artworkProvider === 'thegamesdb' &&
    source !== 'thegamesdb' &&
    items.length > 0 &&
    config.thegamesdbApiKey?.trim()
  ) {
    const tgdbArt = await fetchTheGamesDbGameMetadata(
      cleanQuery,
      config.thegamesdbApiKey.trim()
    ).catch(() => null);
    if (tgdbArt?.ok) {
      for (const item of items) {
        if (item.sourceApi !== 'TheGamesDB') {
          if (tgdbArt.coverUrl) item.coverUrl = tgdbArt.coverUrl;
          if (tgdbArt.logoUrl) item.logoUrl = tgdbArt.logoUrl;
          if (tgdbArt.bannerUrl) item.bannerUrl = tgdbArt.bannerUrl;
          if (tgdbArt.thegamesdbId) item.thegamesdbId = tgdbArt.thegamesdbId;
          if (tgdbArt.gallery && tgdbArt.gallery.length > 0) {
            item.gallery = [...tgdbArt.gallery, ...(item.gallery || [])];
          }
        }
      }
    }
  }

  return {
    ok: items.length > 0,
    items,
    error: items.length === 0 ? 'No se encontraron videojuegos en las APIs seleccionadas.' : undefined,
  };
}

export async function fetchGameMetadataWithFallback(
  query: string,
  config: UserConfig,
  preferredArtworkProvider?: 'thegamesdb' | 'rawg' | 'igdb'
): Promise<VideoGameMetadataResult> {
  const chosenProvider =
    preferredArtworkProvider || config.preferredGameArtworkProvider || 'thegamesdb';

  if (chosenProvider === 'rawg') {
    const rawgRes = await fetchRawgGameMetadata(query, config.imgHostKey);
    if (rawgRes.ok && rawgRes.coverUrl) return rawgRes;
  } else if (chosenProvider === 'igdb') {
    const igdbRes = await fetchIgdbGameMetadata(query);
    if (igdbRes.ok && igdbRes.coverUrl) return igdbRes;
  }

  const tgdbRes = await fetchTheGamesDbGameMetadata(query, config.thegamesdbApiKey);
  if (tgdbRes.ok && tgdbRes.coverUrl) {
    return tgdbRes;
  }

  const rawgRes = await fetchRawgGameMetadata(query, config.imgHostKey);
  if (rawgRes.ok && rawgRes.coverUrl) {
    return rawgRes;
  }

  const igdbRes = await fetchIgdbGameMetadata(query);
  if (igdbRes.ok) {
    return igdbRes;
  }

  return tgdbRes.ok ? tgdbRes : {
    ok: true,
    name: query,
    released: '2024',
    year: '2024',
    developer: 'Desarrollador General',
    genre: 'Videojuego',
    platform: 'PC / Consola',
    coverUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
    logoUrl: buildSvgGameBadge(query, '#00ff9d'),
    bannerUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80',
    minReqs: 'Requisitos estándar del sistema',
    recReqs: 'Requisitos recomendados estándar',
    sourceApi: 'TheGamesDB',
  };
}

export interface MetadataCompletenessReport {
  isComplete: boolean;
  missingFields: string[];
  warningMessage?: string;
}

export function verifyGameMetadataCompleteness(metadata: {
  name?: string;
  genre?: string;
  released?: string;
  year?: string;
  developer?: string;
}): MetadataCompletenessReport {
  const missing: string[] = [];
  if (!metadata.name || !metadata.name.trim()) missing.push('Título');
  if (!metadata.genre || !metadata.genre.trim()) missing.push('Género');
  if (!metadata.released && !metadata.year) missing.push('Fecha de Lanzamiento / Año');
  if (!metadata.developer || !metadata.developer.trim()) missing.push('Desarrollador');

  const isComplete = missing.length === 0;
  const warningMessage = isComplete
    ? undefined
    : `Aviso: Faltan los siguientes metadatos obligatorios en la plantilla de videojuegos: ${missing.join(', ')}.`;

  return { isComplete, missingFields: missing, warningMessage };
}



