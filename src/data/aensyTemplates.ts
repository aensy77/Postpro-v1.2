import type {
  AensyCategoryId,
  AensyTemplatePreset,
  AensyTemplateSection,
} from '../types';

export interface AensyCategoryMeta {
  id: AensyCategoryId;
  label: string;
  description: string;
  badge: string;
}

export const AENSY_CATEGORIES: AensyCategoryMeta[] = [
  {
    id: 'peliculas',
    label: 'Películas',
    description: 'Estándar, múltiples calidades (4K/1080p) y cortes alternativos.',
    badge: 'CINE',
  },
  {
    id: 'series',
    label: 'Series',
    description: 'Temporadas completas o en emisión con peso por episodio y multisubs.',
    badge: 'SERIES',
  },
  {
    id: 'anime',
    label: 'Anime',
    description: 'Covers latinos, fansubs, emisión, series completas y doblajes.',
    badge: 'ANIME',
  },
  {
    id: 'musica',
    label: 'Música',
    description: 'Álbumes FLAC/MP3, sencillos, discografías y soundtracks Hi-Res.',
    badge: 'AUDIO',
  },
  {
    id: 'proyectos',
    label: 'Proyectos',
    description: 'Compilaciones fan-edit, montajes especiales y aniversarios Team Aensy.',
    badge: 'PROYECTOS',
  },
  {
    id: 'programas',
    label: 'Programas',
    description: 'Software con requisitos del sistema, método de parche y capturas UI.',
    badge: 'SOFT',
  },
  {
    id: 'colecciones',
    label: 'Colecciones',
    description: 'Sagas de películas y recopilatorios de largometrajes anime.',
    badge: 'SAGAS',
  },
];

type SiteKind = 'identi' | 'zinfinal';

const IDENTI_SEPARADOR = 'https://www.identi.io/imgpost/Separadori.png';
const IDENTI_MEGAVI = 'https://www.identi.io/imgpost/megavi.png';
const IDENTI_INFO = 'https://www.identi.io/imgpost/info1.png';
const IDENTI_IMAGES = 'https://www.identi.io/imgpost/images1.png';
const IDENTI_LINKS = 'https://www.identi.io/imgpost/links1.png';

function secHeader(site: SiteKind, title: string, variant: 'blue' | 'cyan' | 'purple' | 'orange' | 'green' | 'red' = 'blue'): string {
  if (site === 'zinfinal') {
    const colorMap = {
      blue: '#3366ff',
      cyan: '#3366ff',
      purple: '#bb70d7',
      orange: '#ff9933',
      green: '#20bc3f',
      red: '#ff3333',
    };
    const size = title === 'Capturas' || title === 'Descarga' || title === 'Espectrograma' ? '35' : '22';
    return `[center][size=${size}][i][b][color=${colorMap[variant]}]${title}[/color][/b][/i][/size][/center]`;
  }

  if (variant === 'cyan') {
    const sz = title === 'Capturas' || title === 'Espectrograma' ? '30' : title === 'Sinopsis' ? '5' : '25';
    return `[center][b][size=${sz}][color=#80ffea]${title}[/color][/size][/b][/center]`;
  }
  const colorMap = {
    blue: '#3366ff',
    purple: '#9933ff',
    orange: '#ff9933',
    green: '#20bc3f',
    red: '#ff3333',
  };
  return `[center][size=5][b][i][color=${colorMap[variant]}]${title}[/color][/i][/b][/size][/center]`;
}

function makeTitleSection(site: SiteKind, pattern: string, varsUsed: string[]): AensyTemplateSection {
  const bb =
    site === 'zinfinal'
      ? `[center][b][color=#244061][size=24]${pattern}[/size][/color][/b][/center]`
      : `[center][b][color=#244061][size=6]${pattern}[/size][/color][/b][/center]`;
  return {
    id: 'header_title',
    label: 'Encabezado y Título BBCode',
    description: 'Título estilizado centrado con el patrón de color de Aensy.',
    defaultEnabled: true,
    required: true,
    varsUsed,
    bbcodePattern: bb,
  };
}

function makeLogoSection(site: SiteKind, defaultEnabled = true): AensyTemplateSection {
  const bb =
    site === 'zinfinal'
      ? `[center][img size=350]{{logo_url}}[/img][/center]`
      : `[center][img]${IDENTI_SEPARADOR}[/img]\n[img]{{logo_url}}[/img]\n[img]${IDENTI_SEPARADOR}[/img][/center]`;
  return {
    id: 'logo_hd',
    label: 'Logo HD / Separador Superior',
    description:
      site === 'zinfinal'
        ? 'Logo HD centrado a 350px de ancho al estilo Zinfinal.'
        : 'Logo HD enmarcado con separadores clásicos de Identi.',
    defaultEnabled,
    varsUsed: ['logo_url'],
    bbcodePattern: bb,
  };
}

function makePosterSection(defaultEnabled = true): AensyTemplateSection {
  return {
    id: 'poster',
    label: 'Póster / Carátula Principal',
    description: 'Imagen vertical de portada o carátula oficial del aporte.',
    defaultEnabled,
    varsUsed: ['poster_url'],
    bbcodePattern: `[center][img]{{poster_url}}[/img][/center]`,
  };
}

function makeTrailerSection(site: SiteKind, label = 'Trailer / Video YouTube', defaultEnabled = true): AensyTemplateSection {
  const bb =
    site === 'zinfinal'
      ? `[center][youtube]{{trailer_url}}[/youtube][/center]`
      : `[center][img]${IDENTI_MEGAVI}[/img]\n[youtube]{{trailer_url}}[/youtube][/center]`;
  return {
    id: 'trailer',
    label,
    description:
      site === 'identi'
        ? 'Cabezal megavi de Identi seguido del reproductor de YouTube.'
        : 'Reproductor directo de YouTube centrado.',
    defaultEnabled,
    varsUsed: ['trailer_url'],
    bbcodePattern: bb,
  };
}

function makeSinopsisSection(site: SiteKind, heading = 'Sinopsis', variant: 'blue' | 'cyan' | 'purple' | 'red' = 'blue'): AensyTemplateSection {
  const infoBanner = site === 'identi' ? `[img]${IDENTI_INFO}[/img]\n` : '';
  return {
    id: 'sinopsis',
    label: heading,
    description: 'Bloque de descripción / historia sincronizado con TMDB, OMDb o AniList.',
    defaultEnabled: true,
    varsUsed: ['sinopsis'],
    bbcodePattern: `[center]${infoBanner}${secHeader(site, heading, variant).replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{sinopsis}}[/center]`,
  };
}

function makeBannerDividerSection(site: SiteKind, id = 'banner_divider', label = 'Banner Separador Gráfico', defaultEnabled = true): AensyTemplateSection {
  return {
    id,
    label,
    description: 'Imagen panorámica de Fanart.tv o separador visual entre bloques.',
    defaultEnabled,
    varsUsed: site === 'identi' ? ['banner_url'] : ['banner_url'],
    bbcodePattern: `[center][img]{{banner_url}}[/img][/center]`,
  };
}

function makeTechSpecsSection(
  site: SiteKind,
  opts: {
    id?: string;
    label?: string;
    videoTitle?: string;
    includeEpisodes?: boolean;
    includeDuration?: boolean;
    cyanStyle?: boolean;
    defaultEnabled?: boolean;
  } = {}
): AensyTemplateSection {
  const colorVariant = opts.cyanStyle && site === 'identi' ? 'cyan' : 'blue';
  const vVar = site === 'identi' ? '{{video_info_identi}}' : '{{video_info_bloque}}';
  const sVar = site === 'identi' ? '{{subtitulos_identi}}' : '{{subtitulos_info}}';
  const aVar = site === 'identi' ? '{{audio_info_identi}}' : '{{audio_info_bloque}}';
  const vTitle = opts.videoTitle || (site === 'identi' && opts.cyanStyle ? 'Video' : 'Vídeo');
  const sTitle = site === 'identi' && opts.cyanStyle ? 'Subtitulos' : 'Subtítulos';

  const metaLines = [
    opts.includeEpisodes ? 'Episodios / Capítulos: {{capitulos}}' : 'Capítulos Marcados: {{capitulos}}',
    opts.includeDuration ? 'Duración: {{duracion}}' : null,
    'Peso Total: {{peso_archivo}}',
    'Servidores: {{servidores}}',
    'Fuente: {{fuente}}',
    'Créditos: {{creditos}}',
    '{{notas_uploader}}',
  ]
    .filter(Boolean)
    .join('\n');

  const bb = [
    secHeader(site, vTitle, colorVariant),
    vVar,
    metaLines,
    '',
    secHeader(site, sTitle, colorVariant),
    sVar,
    '',
    secHeader(site, 'Audio', colorVariant),
    aVar,
  ].join('\n');

  return {
    id: opts.id || 'tech_specs',
    label: opts.label || 'Ficha Técnica (Vídeo, Subtítulos y Audio)',
    description: 'Datos MediaInfo extraídos automáticamente del archivo multimedia.',
    defaultEnabled: opts.defaultEnabled ?? true,
    varsUsed:
      site === 'identi'
        ? [
            'video_info_identi',
            'capitulos',
            'peso_archivo',
            'servidores',
            'fuente',
            'creditos',
            'notas_uploader',
            'subtitulos_identi',
            'audio_info_identi',
          ]
        : [
            'video_info_bloque',
            'capitulos',
            'peso_archivo',
            'servidores',
            'fuente',
            'creditos',
            'notas_uploader',
            'subtitulos_info',
            'audio_info_bloque',
          ],
    bbcodePattern: `[center]${bb.replace(/\[center\]|\[\/center\]/g, '')}[/center]`,
  };
}

function makeCapturasSection(site: SiteKind, cyanStyle = false): AensyTemplateSection {
  const header =
    site === 'identi' && !cyanStyle
      ? `[img]${IDENTI_IMAGES}[/img]`
      : secHeader(site, 'Capturas', cyanStyle && site === 'identi' ? 'cyan' : 'blue');

  return {
    id: 'capturas',
    label: 'Capturas de Pantalla',
    description:
      site === 'identi' && !cyanStyle
        ? 'Cabezal images1 de Identi + capturas generadas automáticamente.'
        : 'Título Capturas + fotogramas extraídos del vídeo.',
    defaultEnabled: true,
    varsUsed: ['capturas_bbcode'],
    bbcodePattern: `[center]${header.replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{capturas_bbcode}}[/center]`,
  };
}

function makeLinksSection(site: SiteKind, useLinksTagOnIdenti = true): AensyTemplateSection {
  if (site === 'identi') {
    const body = useLinksTagOnIdenti
      ? `[center][img]${IDENTI_LINKS}[/img]\n\n[color=#33ccff][size=5]{{servidores}}[/size][/color]\n[links]{{enlaces_descarga}}[/links][/center]`
      : `[center][img]${IDENTI_LINKS}[/img]\n\n{{enlaces_identi}}[/center]`;
    return {
      id: 'enlaces',
      label: 'Bloque de Descarga / Enlaces',
      description: useLinksTagOnIdenti
        ? 'Cabezal links1 de Identi con etiquetas oficiales [links] y servidores.'
        : 'Cabezal links1 de Identi con botones [spoiler][url=...].',
      defaultEnabled: true,
      required: true,
      varsUsed: useLinksTagOnIdenti ? ['servidores', 'enlaces_descarga'] : ['enlaces_identi'],
      bbcodePattern: body,
    };
  }
  return {
    id: 'enlaces',
    label: 'Bloque de Descarga (Spoiler Links)',
    description: 'Título Descarga estilo Zinfinal con enlaces protegidos por servidor.',
    defaultEnabled: true,
    required: true,
    varsUsed: ['enlaces_spoiler'],
    bbcodePattern: `${secHeader('zinfinal', 'Descarga', 'blue')}\n\n{{enlaces_spoiler}}`,
  };
}

function makeClearArtSection(defaultEnabled = true): AensyTemplateSection {
  return {
    id: 'clearart',
    label: 'ClearArt / Arte de Cierre',
    description: 'Imagen ClearArt transparente al final del post antes del Password.',
    defaultEnabled,
    varsUsed: ['clearart_url'],
    bbcodePattern: `[center][img]{{clearart_url}}[/img][/center]`,
  };
}

function makePasswordSection(site: SiteKind, useIdentiTag = true): AensyTemplateSection {
  const passBlock =
    site === 'identi' && useIdentiTag
      ? `[password]{{password}}[/password]`
      : `{{password}}`;
  return {
    id: 'password',
    label: 'Password / Contraseña',
    description: 'Sección Password sincronizada con el Gestor de Contraseñas.',
    defaultEnabled: true,
    varsUsed: ['password'],
    bbcodePattern: `${secHeader(site, 'PASSWORD', 'blue')}\n\n[center]${passBlock}[/center]`,
  };
}

function makeTelegramSection(site: SiteKind, defaultEnabled = false): AensyTemplateSection {
  const heading =
    site === 'zinfinal'
      ? `[color=#ff6633][size=20][b]Telegram[/b][/size][/color]`
      : `[color=#ff6633][size=4][b]Telegram[/b][/size][/color]`;
  return {
    id: 'telegram',
    label: 'Bloque Telegram / Canal',
    description: 'Acceso en spoiler a tu canal o grupo de avisos en Telegram.',
    defaultEnabled,
    varsUsed: ['telegram_url'],
    bbcodePattern: `[center]${heading}\n[spoiler][url={{telegram_url}}]Unirse a Telegram[/url][/spoiler][/center]`,
  };
}

function makeFooterSection(site: SiteKind, extraNotes = false): AensyTemplateSection {
  const size = site === 'zinfinal' ? '20' : '4';
  const notesBlock = extraNotes
    ? `[size=4][b]También puede interesarte el siguiente POST[/b][/size]\n[color=#33cc33][size=4][b]{{post_relacionado_titulo}}[/b][/size][/color]\n[url]{{post_relacionado_url}}[/url]\n\n[color=#ff3333][size=${site === 'zinfinal' ? '20' : '4'}]* No se resubirán enlaces caídos de servidores gratuitos *[/size][/color]\nNota: Se recomienda usar un reproductor actualizado (MPV / VLC) para subtítulos ASS.\n\n`
    : '';
  return {
    id: 'footer_cta',
    label: extraNotes ? 'Cross-Link, Advertencias y Despedida' : 'Cierre y Llamado a la Acción',
    description: extraNotes
      ? 'Post recomendado, aviso de resubida, recomendación de reproductor y despedida.'
      : 'Mensaje final verde característico de Aensy invitando a comentar y puntuar.',
    defaultEnabled: true,
    varsUsed: extraNotes
      ? ['post_relacionado_titulo', 'post_relacionado_url', 'call_to_action']
      : ['call_to_action'],
    bbcodePattern: `[center]${notesBlock}[color=#33cc33][size=${size}][b]{{call_to_action}}[/b][/size][/color][/center]`,
  };
}

function buildPresetsForBothSites(): AensyTemplatePreset[] {
  const presets: AensyTemplatePreset[] = [];
  const sites: SiteKind[] = ['identi', 'zinfinal'];

  for (const site of sites) {
    // =========================================================================
    // 1. PELÍCULAS (3 variantes)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-peliculas-base`,
      site,
      categoryId: 'peliculas',
      name: 'Películas Aensy77',
      subtitle: 'Estándar Cine + Extras / OST opcionales',
      description: 'Estructura principal de Aensy para películas en 1080p/4K con MediaInfo completo y extras opcionales.',
      suggestedMediaScenario: 'movie',
      titlePattern: '{{titulo}} ({{anio}}) {{fuente}} {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} ({{anio}}) {{fuente}} {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'anio',
          'fuente',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer Oficial YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_mid', 'Banner Separador (Post-Sinopsis)', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Vídeo, Subtítulos y Audio',
          includeDuration: true,
        }),
        {
          id: 'extras_ost',
          label: 'Extras y Soundtrack (Opcional)',
          description: 'Espacio para características especiales y banda sonora FLAC/MP3.',
          defaultEnabled: false,
          varsUsed: ['album', 'notas_uploader'],
          bbcodePattern: `[center]${secHeader(site, 'Extras & Soundtrack', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\nExtra 1: Características Especiales\nExtra 2: {{album}} (Original Soundtrack + Digital Booklet)\n{{notas_uploader}}[/center]`,
        },
        makeBannerDividerSection(site, 'banner_pre_caps', 'Banner Antes de Capturas', false),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-peliculas-calidades`,
      site,
      categoryId: 'peliculas',
      name: 'Película Múltiples Calidades Aensy77',
      subtitle: 'Doble Ficha: 2160p HDR/DV + 1080p SDR',
      description: 'Ideal para publicar la misma película en dos resoluciones distintas con fichas técnicas separadas.',
      suggestedMediaScenario: 'movie',
      multiFile: true,
      titlePattern: '{{titulo}} ({{anio}}) {{fuente}} 2160p + {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} ({{anio}}) {{fuente}} 2160p + {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'anio',
          'fuente',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer Oficial YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_q1', 'Separador Gráfico Calidad #1', true),
        makeTechSpecsSection(site, {
          id: 'tech_q1',
          label: 'Calidad #1 (Principal — 4K / Master)',
          videoTitle: 'Vídeo — Calidad #1 ({{resolucion}})',
        }),
        makeBannerDividerSection(site, 'banner_q2', 'Separador Gráfico Calidad #2', true),
        makeTechSpecsSection(site, {
          id: 'tech_q2',
          label: 'Calidad #2 (Versión Ligera 1080p)',
          videoTitle: 'Vídeo — Calidad #2 (1080p Ligera)',
          defaultEnabled: true,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-peliculas-versiones`,
      site,
      categoryId: 'peliculas',
      name: 'Películas Diferentes Versiones',
      subtitle: 'Theatrical Cut + Director’s / Extended Cut',
      description: 'Para ediciones dobles o cortes alternativos con fichas independientes por montaje y extras.',
      suggestedMediaScenario: 'movie',
      multiFile: true,
      titlePattern: '{{titulo}} ({{anio}}) Director\'s Cut / Theatrical {{fuente}} {{resolucion}}',
      sections: [
        makeTitleSection(site, '{{titulo}} ({{anio}}) Director\'s Cut / Theatrical {{fuente}} {{resolucion}}', [
          'titulo',
          'anio',
          'fuente',
          'resolucion',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_v1', 'Banner Separador Corte #1', true),
        makeTechSpecsSection(site, {
          id: 'tech_v1',
          label: 'Versión #1 (Montaje Principal)',
          videoTitle: 'Vídeo — Versión 1',
        }),
        makeBannerDividerSection(site, 'banner_v2', 'Banner Separador Corte #2', true),
        makeTechSpecsSection(site, {
          id: 'tech_v2',
          label: 'Versión #2 (Director’s / Extended Cut)',
          videoTitle: 'Vídeo — Versión 2 (Corte Alternativo)',
          defaultEnabled: true,
        }),
        {
          id: 'extras_v',
          label: 'Extras & Banda Sonora (Opcional)',
          description: 'Características especiales del disco y soundtrack adicional.',
          defaultEnabled: true,
          varsUsed: ['album'],
          bbcodePattern: `[center]${secHeader(site, 'Extra 1 (Características Especiales)', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n${secHeader(site, 'Extra 2 ({{album}} OST MP3 / FLAC)', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}[/center]`,
        },
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    // =========================================================================
    // 2. SERIES (1 variante)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-series-main`,
      site,
      categoryId: 'series',
      name: 'Post Series Aensy77',
      subtitle: 'Temporada / Emisión Dual + Multisubs',
      description: 'Diseñada para series con conteo de episodios, peso por capítulo, peso total y notas finales.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'episodio',
          'fuente',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer de Temporada YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_s1', 'Banner Separador de Serie', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica de Serie (Episodios + Peso + Audio/Subs)',
          includeEpisodes: true,
          includeDuration: true,
        }),
        makeBannerDividerSection(site, 'banner_s2', 'Banner Antes de Capturas', true),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    // =========================================================================
    // 3. ANIME (6 variantes exactas de la carpeta Animes)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-anime-latino-covers`,
      site,
      categoryId: 'anime',
      name: 'Anime Latino Covers by aensy77',
      subtitle: 'Pistas con Covers OP/ED en Español + Detalles',
      description: 'Plantilla insignia para proyectos de anime con canciones traducidas/reemplazadas, sección Detalles y videos de los covers.',
      suggestedMediaScenario: 'anime',
      titlePattern: '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} Multi + Latino OP/ED Covers',
      sections: [
        makeTitleSection(site, '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} Multi + Latino OP/ED Covers', [
          'titulo',
          'episodio',
          'fuente',
          'resolucion',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer / PV YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_cov1', 'Banner Separador Superior', true),
        {
          id: 'detalles_edicion',
          label: 'Detalles de Edición y Mezcla',
          description: 'Explica los fansubs añadidos, pistas con cover y cambios por episodio.',
          defaultEnabled: true,
          varsUsed: ['detalles_proyecto', 'notas_uploader'],
          bbcodePattern: `[center][color=#ff9933][size=${site === 'zinfinal' ? '22' : '4'}][b]Detalles[/b][/size][/color]\n\n{{detalles_proyecto}}\n{{notas_uploader}}[/center]`,
        },
        {
          id: 'covers_utilizados',
          label: 'Covers Utilizados (YouTube)',
          description: 'Muestra el crédito del intérprete del Opening/Ending y el video embebido.',
          defaultEnabled: true,
          varsUsed: ['covers_youtube'],
          bbcodePattern: `[center][color=#20bc3f][size=${site === 'zinfinal' ? '22' : '4'}][b]Covers Utilizados[/b][/size][/color]\n\n{{covers_youtube}}[/center]`,
        },
        makeBannerDividerSection(site, 'banner_cov2', 'Banner Antes de Ficha Técnica', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica (Vídeo, Subs Fansub y Multiaudio)',
          includeEpisodes: true,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-anime-complete`,
      site,
      categoryId: 'anime',
      name: 'Anime Complete Series',
      subtitle: 'Serie Completa + OVAs / Películas + Detalles',
      description: 'Para colecciones integrales de temporadas, OVAs y películas con notas del proyecto y múltiples fichas técnicas.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} Complete Series {{fuente}} {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} Complete Series {{fuente}} {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'fuente',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer / Opening YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_comp1', 'Banner Separador Detalles', true),
        {
          id: 'detalles_compilacion',
          label: 'Detalles de la Serie Completa',
          description: 'Notas sobre fuentes de video, fansubs mexicanos/latinos, OVAs y especiales incluidos.',
          defaultEnabled: true,
          varsUsed: ['detalles_proyecto', 'notas_uploader'],
          bbcodePattern: `[center]${secHeader(site, 'Detalles', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{detalles_proyecto}}\n{{notas_uploader}}[/center]`,
        },
        makeBannerDividerSection(site, 'banner_comp2', 'Banner Separador Temporada 1', true),
        makeTechSpecsSection(site, {
          id: 'tech_s1',
          label: 'Temporada / Bloque Principal',
          videoTitle: 'Vídeo — Serie Principal',
          includeEpisodes: true,
        }),
        makeTechSpecsSection(site, {
          id: 'tech_ovas',
          label: 'OVAs / Películas / Especiales (Bloque Extra)',
          videoTitle: 'Vídeo — OVAs / Especiales',
          includeEpisodes: true,
          defaultEnabled: false,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-anime-emision-doblajes`,
      site,
      categoryId: 'anime',
      name: 'Anime Emisión Con Doblajes',
      subtitle: 'Episodios en Emisión + Doblaje / Covers',
      description: 'Plantilla dinámica para series semanales con doblaje oficial/fandub y covers opcionales.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} Multi + Doblaje',
      sections: [
        makeTitleSection(site, '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} Multi + Doblaje', [
          'titulo',
          'episodio',
          'fuente',
          'resolucion',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer / Avance YouTube', true),
        {
          id: 'detalles_emision',
          label: 'Detalles de Actualización / Doblaje',
          description: 'Novedades del episodio actual, mezcla de audios o covers integrados.',
          defaultEnabled: true,
          varsUsed: ['detalles_proyecto'],
          bbcodePattern: `[center][color=#1eff00][b][size=${site === 'zinfinal' ? '22' : '5'}]Detalles[/size][/b][/color]\n\n{{detalles_proyecto}}[/center]`,
        },
        {
          id: 'covers_emision',
          label: 'Covers Utilizados (Opcional)',
          description: 'Bloque de video YouTube para OP/ED en español latino.',
          defaultEnabled: false,
          varsUsed: ['covers_youtube'],
          bbcodePattern: `[center][color=#20bc3f][b][size=${site === 'zinfinal' ? '22' : '5'}]Covers Utilizados[/size][/b][/color]\n\n{{covers_youtube}}[/center]`,
        },
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_ed', 'Banner Separador', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica (Episodios + Multiaudio)',
          includeEpisodes: true,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-anime-emision-subs`,
      site,
      categoryId: 'anime',
      name: 'Anime Emisión Subtitulados',
      subtitle: 'Emisión Ágil Web-DL / Crunchyroll Sub',
      description: 'Plantilla directa y veloz para subir capítulos en emisión subtitulados semana a semana.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} Sub',
      sections: [
        makeTitleSection(site, '{{titulo}} {{episodio}} {{fuente}} {{resolucion}} Sub', [
          'titulo',
          'episodio',
          'fuente',
          'resolucion',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer Oficial YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_esub', 'Banner Separador', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica del Episodio',
          includeEpisodes: true,
        }),
        makeTelegramSection(site, false),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-anime-aensy77`,
      site,
      categoryId: 'anime',
      name: 'Animes Aensy77',
      subtitle: 'Clásico BD/Web con Fansubs + Telegram opcional',
      description: 'Plantilla general de Aensy77 para animes completos con múltiples pistas de subtítulos y bloque Telegram.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} ({{anio}}) {{fuente}} {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} ({{anio}}) {{fuente}} {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'anio',
          'fuente',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer / Opening YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeTelegramSection(site, true),
        makeBannerDividerSection(site, 'banner_an', 'Banner Separador Técnico', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica (Vídeo, Fansubs y Audios)',
          includeEpisodes: true,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-anime-fansubs-emision`,
      site,
      categoryId: 'anime',
      name: 'Animes Fansubs Emisión',
      subtitle: 'Estilo Fansub Emisión (#80ffea en Identi)',
      description: 'Estética dedicada para lanzamientos Team Aensy Fansub con acento cian en encabezados y spoiler links.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} {{fuente}} {{episodio}} ({{anio}}) Sub',
      sections: [
        makeTitleSection(site, '{{titulo}} {{fuente}} {{episodio}} ({{anio}}) Sub', [
          'titulo',
          'fuente',
          'episodio',
          'anio',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer YouTube', true),
        makeBannerDividerSection(site, 'banner_fan1', 'Separador Gráfico Superior', true),
        makeSinopsisSection(site, 'Sinopsis', 'cyan'),
        makeBannerDividerSection(site, 'banner_fan2', 'Separador Antes de Ficha', true),
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica Fansub',
          includeEpisodes: true,
          cyanStyle: true,
        }),
        makeBannerDividerSection(site, 'banner_fan3', 'Separador Antes de Capturas', true),
        makeCapturasSection(site, true),
        makeLinksSection(site, false),
        makeClearArtSection(true),
        makePasswordSection(site, false),
        makeFooterSection(site, false),
      ],
    });

    // =========================================================================
    // 4. MÚSICA (5 variantes exactas)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-musica-base`,
      site,
      categoryId: 'musica',
      name: 'Música Aensy77',
      subtitle: 'Álbum Completo FLAC / MP3 + Tracklist + Audio Info',
      description: 'Estructura completa de música de Aensy con video oficial, biografía/sinopsis, tracklist, MediaInfo de audio y videos extras.',
      suggestedMediaScenario: 'music',
      titlePattern: '{{artista}} - {{album}} ({{anio}}) [{{resolucion}}]',
      sections: [
        makeTitleSection(site, '{{artista}} - {{album}} ({{anio}}) [{{resolucion}}]', [
          'artista',
          'album',
          'anio',
          'resolucion',
        ]),
        makeLogoSection(site, false),
        makePosterSection(true),
        makeTrailerSection(site, 'Video / Single Principal YouTube', true),
        makeSinopsisSection(site, 'Sinopsis / Reseña', 'purple'),
        {
          id: 'tracklist',
          label: 'Tracklist del Álbum',
          description: 'Lista numerada de canciones generada desde los archivos de audio.',
          defaultEnabled: true,
          varsUsed: ['tracklist'],
          bbcodePattern: `[center]${secHeader(site, 'Tracklist', 'purple').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n[quote]{{tracklist}}[/quote][/center]`,
        },
        {
          id: 'audio_info',
          label: 'Audio Info (MediaInfo FLAC/MP3)',
          description: 'Bitrate, profundidad de bits, frecuencia de muestreo y peso total.',
          defaultEnabled: true,
          varsUsed: ['audio_info_bloque', 'audio_info_identi', 'capitulos', 'peso_archivo', 'servidores'],
          bbcodePattern: `[center]${secHeader(site, 'Audio Info', 'purple').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n${site === 'identi' ? '{{video_info_identi}}\n{{audio_info_identi}}' : '{{video_info_bloque}}\n{{audio_info_bloque}}'}\nTotal de Pistas: {{capitulos}}\nPeso: {{peso_archivo}}\nServidor: {{servidores}}[/center]`,
        },
        {
          id: 'espectrograma',
          label: 'Espectrograma de Calidad',
          description: 'Imagen de análisis espectral generada automáticamente con Web Audio.',
          defaultEnabled: true,
          varsUsed: ['espectrograma_bbcode'],
          bbcodePattern: `[center]${secHeader(site, 'Espectrograma', 'purple').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{espectrograma_bbcode}}[/center]`,
        },
        makeLinksSection(site, true),
        {
          id: 'videos_extra',
          label: 'Videoclips Adicionales YouTube',
          description: 'Bloque opcional para añadir videos destacados del álbum debajo de los enlaces.',
          defaultEnabled: false,
          varsUsed: ['trailer_url'],
          bbcodePattern: `[center]${secHeader(site, 'Videoclips del Álbum', 'purple').replace(/^\[center\]|\[\/center\]$/g, '')}\n[youtube]{{trailer_url}}[/youtube][/center]`,
        },
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-musica-single`,
      site,
      categoryId: 'musica',
      name: 'Música Single (Sencillo)',
      subtitle: 'Formato Compacto para Sencillos',
      description: 'Diseño ágil con carátula, especificación de formato, video YouTube, enlace y comunidad.',
      suggestedMediaScenario: 'music',
      titlePattern: '{{artista}} - {{titulo}} (Single {{anio}}) [{{resolucion}}]',
      sections: [
        makeTitleSection(site, '{{artista}} - {{titulo}} (Single {{anio}}) [{{resolucion}}]', [
          'artista',
          'titulo',
          'anio',
          'resolucion',
        ]),
        makePosterSection(true),
        {
          id: 'single_format',
          label: 'Ficha Corta de Formato y Calidad',
          description: 'Muestra el códec, bitdepth, frecuencia de muestreo y peso del sencillo.',
          defaultEnabled: true,
          varsUsed: ['audio_idiomas', 'peso_archivo', 'duracion'],
          bbcodePattern: `[center]${site === 'identi' ? `[img]${IDENTI_INFO}[/img]\n` : ''}[b]{{audio_idiomas}}[/b]\nDuración: {{duracion}} · Peso: {{peso_archivo}}[/center]`,
        },
        makeTrailerSection(site, 'Video Oficial YouTube', true),
        makeLinksSection(site, true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
        {
          id: 'comunidad',
          label: 'Enlace a Comunidad de Proyectos',
          description: 'Invitación roja final para seguir futuros proyectos musicales.',
          defaultEnabled: true,
          varsUsed: ['comunidad_url'],
          bbcodePattern: `[center][color=#ff3333]Si quieres estar al tanto de mis proyectos únete a mi comunidad donde doy detalles de proyectos futuros o en curso[/color]\n[url]{{comunidad_url}}[/url][/center]`,
        },
      ],
    });

    presets.push({
      id: `aensy-${site}-musica-discografias`,
      site,
      categoryId: 'musica',
      name: 'Discografías Aensy77',
      subtitle: 'Biografía del Artista + Lista Cronológica + Extras',
      description: 'Ideal para discografías completas de un artista con historia, carátula, videoclip y listado de álbumes.',
      suggestedMediaScenario: 'music',
      multiFile: true,
      titlePattern: '{{artista}} - Discografía Completa [{{resolucion}}]',
      sections: [
        makeTitleSection(site, '{{artista}} - Discografía Completa [{{resolucion}}]', [
          'artista',
          'resolucion',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        {
          id: 'info_artista',
          label: 'Info / Biografía del Artista',
          description: 'Historia artística, trayectoria, géneros y etapa discográfica.',
          defaultEnabled: true,
          varsUsed: ['sinopsis', 'generos'],
          bbcodePattern: `[center]${secHeader(site, 'Info de Artista', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{sinopsis}}\n\nGéneros: {{generos}}[/center]`,
        },
        makeTrailerSection(site, 'Videoclip Destacado YouTube', true),
        makeBannerDividerSection(site, 'banner_disc', 'Separador Antes de Lista', true),
        {
          id: 'albums_list',
          label: 'Albums List (Cronología)',
          description: 'Listado cronológico de álbumes, EPs y pistas incluidas en la colección.',
          defaultEnabled: true,
          varsUsed: ['tracklist', 'capitulos', 'peso_archivo'],
          bbcodePattern: `[center]${secHeader(site, 'Albums List', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\nTotal: {{capitulos}} · Peso Total: {{peso_archivo}}\n\n[quote]{{tracklist}}[/quote][/center]`,
        },
        {
          id: 'espectrograma_disc',
          label: 'Espectrograma de Muestra',
          description: 'Comprobación Lossless / bitrate de la discografía.',
          defaultEnabled: true,
          varsUsed: ['espectrograma_bbcode'],
          bbcodePattern: `[center]{{espectrograma_bbcode}}[/center]`,
        },
        makeLinksSection(site, true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-musica-discografias-extensas`,
      site,
      categoryId: 'musica',
      name: 'Discografías Completas Extensas',
      subtitle: 'Macro-Colecciones por Eras + Pastebin + Carátulas',
      description: 'Para discografías masivas con múltiples eras, enlace Pastebin externo y desglose por álbumes/EPs/Lives.',
      suggestedMediaScenario: 'music',
      multiFile: true,
      titlePattern: '{{artista}} Complete Collection [{{resolucion}}]',
      sections: [
        makeTitleSection(site, '{{artista}} Complete Collection [{{resolucion}}]', ['artista', 'resolucion']),
        makeLogoSection(site, true),
        makePosterSection(true),
        {
          id: 'bio_eras',
          label: 'Historia por Eras / Etapas',
          description: 'Biografía estructurada por álbumes de estudio y cambios clave.',
          defaultEnabled: true,
          varsUsed: ['sinopsis'],
          bbcodePattern: `[center]${secHeader(site, 'Info de Artista', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{sinopsis}}[/center]`,
        },
        makeTrailerSection(site, 'Video Emblemático YouTube', true),
        makeBannerDividerSection(site, 'banner_ext', 'Separador Lista Extensa', true),
        {
          id: 'pastebin_lista',
          label: 'Bloque Lista Completa / Pastebin + Detalle',
          description: 'Resumen de álbumes, EPs, demos, lives y lista detallada o enlace de apoyo.',
          defaultEnabled: true,
          varsUsed: ['capitulos', 'tracklist', 'notas_uploader'],
          bbcodePattern: `[center]${secHeader(site, 'Albums List', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\nResumen: {{capitulos}}\n{{notas_uploader}}\n\n[b][color=#00ccff]Lista Destacada[/color][/b]\n[quote]{{tracklist}}[/quote][/center]`,
        },
        {
          id: 'espectrograma_ext',
          label: 'Espectrograma / Comprobación',
          description: 'Captura espectral de verificación de calidad.',
          defaultEnabled: false,
          varsUsed: ['espectrograma_bbcode'],
          bbcodePattern: `[center]{{espectrograma_bbcode}}[/center]`,
        },
        makeLinksSection(site, true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-musica-soundtracks`,
      site,
      categoryId: 'musica',
      name: 'Soundtracks (OST)',
      subtitle: 'Bandas Sonoras Hi-Res FLAC / MP3 + Booklet',
      description: 'Plantilla dedicada a Original Soundtracks de películas o animes con MediaInfo detallado.',
      suggestedMediaScenario: 'music',
      titlePattern: '{{album}} Original Soundtrack ({{anio}}) [{{resolucion}}]',
      sections: [
        makeTitleSection(site, '{{album}} Original Soundtrack ({{anio}}) [{{resolucion}}]', [
          'album',
          'anio',
          'resolucion',
        ]),
        makePosterSection(true),
        {
          id: 'ost_info',
          label: 'Info Técnica OST (MediaInfo)',
          description: 'Formato FLAC/MP3, muestreo (48/96kHz), profundidad en bits y total de pistas.',
          defaultEnabled: true,
          varsUsed: ['audio_info_bloque', 'audio_info_identi', 'capitulos', 'peso_archivo', 'servidores'],
          bbcodePattern: `[center]${secHeader(site, 'Info', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n${site === 'identi' ? '{{video_info_identi}}\n{{audio_info_identi}}' : '{{video_info_bloque}}\n{{audio_info_bloque}}'}\nTotal de Pistas: {{capitulos}}\nPeso: {{peso_archivo}}\nServidor: {{servidores}}[/center]`,
        },
        {
          id: 'ost_tracklist',
          label: 'Tracklist de Temas (Opcional)',
          description: 'Listado de pistas musicales de la banda sonora.',
          defaultEnabled: true,
          varsUsed: ['tracklist'],
          bbcodePattern: `[center]${secHeader(site, 'Tracklist', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n[quote]{{tracklist}}[/quote][/center]`,
        },
        {
          id: 'ost_spectrum',
          label: 'Espectrograma Hi-Res (Opcional)',
          description: 'Análisis de espectro frecuencial para validar FLAC 24-bit.',
          defaultEnabled: false,
          varsUsed: ['espectrograma_bbcode'],
          bbcodePattern: `[center]{{espectrograma_bbcode}}[/center]`,
        },
        makeLinksSection(site, false),
        makePasswordSection(site, false),
        makeFooterSection(site, false),
      ],
    });

    // =========================================================================
    // 5. PROYECTOS (2 variantes exactas)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-proyectos-base`,
      site,
      categoryId: 'proyectos',
      name: 'Proyectos Aensy77',
      subtitle: 'Compilaciones Fan-Edit + Covers + Ficha Técnica',
      description: 'Para montajes propios, recopilaciones anime/película editadas desde cero, mezcla 5.1 y subtítulos sincronizados.',
      suggestedMediaScenario: 'movie',
      multiFile: true,
      titlePattern: '{{titulo}} The Final Compilation {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} The Final Compilation {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer / Preview del Proyecto', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_proj', 'Banner Separador del Montaje', true),
        {
          id: 'relato_montaje',
          label: 'Proceso / Detalles del Montaje',
          description: 'Describe escenas unidas, edición de canales de audio, subtítulos y capítulos marcados.',
          defaultEnabled: true,
          varsUsed: ['detalles_proyecto', 'notas_uploader'],
          bbcodePattern: `[center]${secHeader(site, 'Detalles del Proyecto', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{detalles_proyecto}}\n{{notas_uploader}}[/center]`,
        },
        {
          id: 'covers_proj',
          label: 'Covers Utilizados',
          description: 'Lista e incrusta en YouTube los covers integrados en tu proyecto.',
          defaultEnabled: true,
          varsUsed: ['covers_youtube'],
          bbcodePattern: `[center][color=#20bc3f][b][size=${site === 'zinfinal' ? '24' : '5'}]Covers Utilizados[/size][/b][/color]\n\n{{covers_youtube}}[/center]`,
        },
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica Resultante',
          includeDuration: true,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-proyectos-especiales`,
      site,
      categoryId: 'proyectos',
      name: 'Proyectos Especiales Team Aensy',
      subtitle: 'Alerta Post Largo + Changelog 1°/2° + Parches + Cross-Link',
      description: 'Formato especial de aniversario/remaster con aviso de lectura larga, historial técnico numerado, archivos para parchear y recomendaciones.',
      suggestedMediaScenario: 'movie',
      multiFile: true,
      titlePattern: '{{titulo}} (Latam Versión 2.0) {{resolucion}} {{fuente}} Post Especial',
      sections: [
        makeTitleSection(site, '{{titulo}} (Latam Versión 2.0) {{resolucion}} {{fuente}} Post Especial', [
          'titulo',
          'resolucion',
          'fuente',
        ]),
        {
          id: 'alerta_post_largo',
          label: 'Banner "¡¡¡Alerta Post Largo!!!"',
          description: 'Aviso llamativo invitando al usuario a leer todos los detalles del proyecto.',
          defaultEnabled: true,
          varsUsed: [],
          bbcodePattern: `[center][color=#923360][b][size=${site === 'zinfinal' ? '25' : '5'}]¡¡¡Alerta Post Largo!!![/size][/b][/color]\nTómate el tiempo de leer para que sepas todo lo relacionado a este proyecto[/center]`,
        },
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer Oficial YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeBannerDividerSection(site, 'banner_esp1', 'Banner Separador Principal', true),
        {
          id: 'changelog_proyecto',
          label: 'Detalles del Proyecto (Puntos 1° / 2° / 3°)',
          description: 'Desglose exhaustivo de pistas de audio, normalización, insert songs, karaokes y fansubs.',
          defaultEnabled: true,
          varsUsed: ['detalles_proyecto', 'notas_uploader'],
          bbcodePattern: `[center]${secHeader(site, 'Detalles del Proyecto', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{detalles_proyecto}}\n{{notas_uploader}}[/center]`,
        },
        makeTechSpecsSection(site, {
          label: 'Ficha Técnica Principal',
          includeDuration: true,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, true),
      ],
    });

    // =========================================================================
    // 6. PROGRAMAS (1 variante)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-programas-main`,
      site,
      categoryId: 'programas',
      name: 'Programas Aensy77',
      subtitle: 'Software + Requisitos Windows + Método Parche + Capturas',
      description: 'Plantilla especializada para programas y utilidades con requisitos mínimos, instrucciones de activación/crack y capturas de interfaz.',
      suggestedMediaScenario: 'movie',
      titlePattern: '{{titulo}} ({{anio}}) + Patch / Portable',
      sections: [
        makeTitleSection(site, '{{titulo}} ({{anio}}) + Patch / Portable', ['titulo', 'anio']),
        makeLogoSection(site, false),
        makePosterSection(true),
        makeSinopsisSection(site, 'Sinopsis', site === 'identi' ? 'red' : 'blue'),
        {
          id: 'requisitos_sistema',
          label: 'Requisitos Mínimos del Sistema',
          description: 'SO compatible, procesador, RAM mínima/recomendada, almacenamiento e Internet.',
          defaultEnabled: true,
          varsUsed: ['requisitos_sistema'],
          bbcodePattern: `[center]${secHeader(site, 'Requisitos Mínimos del Sistema (Windows)', site === 'identi' ? 'red' : 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{requisitos_sistema}}[/center]`,
        },
        {
          id: 'metodo_parche',
          label: 'Método de Parche / Notas de Instalación',
          description: 'Instrucciones paso a paso para activar el software y notas de compatibilidad.',
          defaultEnabled: true,
          varsUsed: ['metodo_parche', 'peso_archivo', 'servidores'],
          bbcodePattern: `[center]${secHeader(site, 'Instalación y Parche', site === 'identi' ? 'red' : 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{metodo_parche}}\nPeso: {{peso_archivo}} · Servidores: {{servidores}}[/center]`,
        },
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    // =========================================================================
    // 7. COLECCIONES (2 variantes exactas)
    // =========================================================================
    presets.push({
      id: `aensy-${site}-colecciones-movies`,
      site,
      categoryId: 'colecciones',
      name: 'Movies Collections Aensy77',
      subtitle: 'Sagas Cinematográficas + Múltiples Trailers + Quote x Entrega',
      description: 'Para sagas y franquicias completas con sinopsis general, trailers consecutivos y ficha individual con cita por película.',
      suggestedMediaScenario: 'movie',
      multiFile: true,
      titlePattern: '{{titulo}} Collection {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} Collection {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer Principal de la Saga', true),
        makeSinopsisSection(site, 'Sinopsis de la Franquicia', 'blue'),
        {
          id: 'trailers_extra_saga',
          label: 'Trailers Secundarios de Entregas',
          description: 'Videos adicionales para secuelas de la colección.',
          defaultEnabled: false,
          varsUsed: ['trailer_url'],
          bbcodePattern: `[center][youtube]{{trailer_url}}[/youtube][/center]`,
        },
        makeBannerDividerSection(site, 'banner_col1', 'Separador Entrega #1', true),
        {
          id: 'entrega_1_quote',
          label: 'Sinopsis Individual Entrega #1 ([quote])',
          description: 'Resumen individual en bloque cita antes de la ficha técnica de la película #1.',
          defaultEnabled: true,
          varsUsed: ['titulo', 'anio', 'sinopsis'],
          bbcodePattern: `[center][quote]{{titulo}} ({{anio}}): {{sinopsis}}[/quote][/center]`,
        },
        makeTechSpecsSection(site, {
          id: 'tech_col1',
          label: 'Ficha Técnica Entrega #1',
          videoTitle: 'Vídeo — Entrega #1',
        }),
        makeBannerDividerSection(site, 'banner_col2', 'Separador Entrega #2 (Opcional)', false),
        makeTechSpecsSection(site, {
          id: 'tech_col2',
          label: 'Ficha Técnica Entrega #2 (Secuela)',
          videoTitle: 'Vídeo — Entrega #2',
          defaultEnabled: false,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });

    presets.push({
      id: `aensy-${site}-colecciones-anime-movies`,
      site,
      categoryId: 'colecciones',
      name: 'Anime Collections Movies',
      subtitle: 'Recopilatorio Películas Anime + PDF Técnico + 4K/1080p',
      description: 'Para recopilatorios de películas anime con detalles de doblaje/traducción, PDF técnico en spoiler y múltiples fichas.',
      suggestedMediaScenario: 'anime',
      multiFile: true,
      titlePattern: '{{titulo}} Movies Complete Collection {{resolucion}} {{audio_idiomas}}',
      sections: [
        makeTitleSection(site, '{{titulo}} Movies Complete Collection {{resolucion}} {{audio_idiomas}}', [
          'titulo',
          'resolucion',
          'audio_idiomas',
        ]),
        makeLogoSection(site, true),
        {
          id: 'detalles_coleccion_anime',
          label: 'Detalles del Proyecto + PDF Técnico en Spoiler',
          description: 'Explica audios/fansubs unificados e incluye enlace opcional al PDF técnico.',
          defaultEnabled: true,
          varsUsed: ['detalles_proyecto', 'pdf_info_url'],
          bbcodePattern: `[center]${secHeader(site, 'Detalles del Proyecto', 'blue').replace(/^\[center\]|\[\/center\]$/g, '')}\n\n{{detalles_proyecto}}\n\nSi quieres más información técnica y detalles usa este PDF:\n[spoiler][url={{pdf_info_url}}]Ver Ficha Técnica PDF[/url][/spoiler][/center]`,
        },
        makePosterSection(true),
        makeTrailerSection(site, 'Trailer Oficial YouTube', true),
        makeSinopsisSection(site, 'Sinopsis', 'blue'),
        makeTechSpecsSection(site, {
          id: 'tech_am_1',
          label: 'Película #1 / Calidad Principal',
          videoTitle: 'Vídeo — Película #1',
        }),
        makeBannerDividerSection(site, 'banner_am', 'Separador Gráfico / Fanart', true),
        makeTechSpecsSection(site, {
          id: 'tech_am_2',
          label: 'Película #2 / Calidad Alternativa (Opcional)',
          videoTitle: 'Vídeo — Película #2',
          defaultEnabled: false,
        }),
        makeCapturasSection(site, false),
        makeLinksSection(site, true),
        makeClearArtSection(true),
        makePasswordSection(site, true),
        makeFooterSection(site, false),
      ],
    });
  }

  return presets;
}

export const AENSY_PRESETS: AensyTemplatePreset[] = buildPresetsForBothSites();

export function assembleAensyPreset(
  preset: AensyTemplatePreset,
  enabledSectionIds: Set<string>
): { titlePattern: string; bodyPattern: string } {
  const activeSections = preset.sections.filter(
    (s) => s.required || enabledSectionIds.has(s.id)
  );
  const bodyPattern = activeSections.map((s) => s.bbcodePattern.trim()).filter(Boolean).join('\n\n');
  return {
    titlePattern: preset.titlePattern,
    bodyPattern,
  };
}
