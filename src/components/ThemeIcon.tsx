import React from 'react';
import {
  AlignCenter,
  BarChart3,
  ClipboardCopy,
  Code2,
  Eye,
  FileCode2,
  FolderSearch,
  Globe,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  Palette,
  Play,
  Plug,
  Puzzle,
  Save,
  Settings,
  Tag,
  Type,
  Undo2,
  Unlock,
  Video,
} from 'lucide-react';
import type { ThemeIconPack, ThemePlugin } from '../types';

export type ThemeIconSlot =
  | 'covers'
  | 'text'
  | 'align'
  | 'media'
  | 'links'
  | 'vars'
  | 'templates'
  | 'ingest'
  | 'artgallery'
  | 'api'
  | 'plugins'
  | 'settings'
  | 'lock'
  | 'unlock'
  | 'save'
  | 'copy'
  | 'title'
  | 'youtube'
  | 'undo'
  | 'editor'
  | 'compiled'
  | 'webview'
  | 'mediainfo'
  | 'layers';

const CLASSIC_EMOJIS: Record<ThemeIconSlot, string> = {
  covers: '🖼️',
  text: 'T',
  align: '≡',
  media: '▶',
  links: '🔗',
  vars: '{ }',
  templates: '▦',
  ingest: '📂',
  artgallery: '🎨',
  api: '🔌',
  plugins: '🧩',
  settings: '⚙',
  lock: '🔒',
  unlock: '🔓',
  save: '💾',
  copy: '📋',
  title: '🏷️',
  youtube: '▶',
  undo: '↩',
  editor: '📝',
  compiled: '⚙️',
  webview: '🌐',
  mediainfo: '📊',
  layers: '📑',
};

const MINIMAL_MONO_GLYPHS: Record<ThemeIconSlot, string> = {
  covers: '▣',
  text: 'T',
  align: '≡',
  media: '▷',
  links: '∞',
  vars: '{}',
  templates: '⊞',
  ingest: '▤',
  artgallery: '✦',
  api: '⚡',
  plugins: '◈',
  settings: '◎',
  lock: '■',
  unlock: '□',
  save: '⤓',
  copy: '❐',
  title: '⌘',
  youtube: '▶',
  undo: '↶',
  editor: '✎',
  compiled: '⚙',
  webview: '◉',
  mediainfo: '▥',
  layers: '▤',
};

const RETRO_PIXEL_GLYPHS: Record<ThemeIconSlot, string> = {
  covers: 'IMG',
  text: 'TXT',
  align: 'ALN',
  media: 'VID',
  links: 'URL',
  vars: 'VAR',
  templates: 'TPL',
  ingest: 'DIR',
  artgallery: 'ART',
  api: 'API',
  plugins: 'PLG',
  settings: 'CFG',
  lock: 'LCK',
  unlock: 'OPN',
  save: 'SAV',
  copy: 'CPY',
  title: 'TIT',
  youtube: 'YT>',
  undo: 'UND',
  editor: 'SRC',
  compiled: 'OUT',
  webview: 'WEB',
  mediainfo: 'MIF',
  layers: 'LYR',
};

function renderLucideIcon(slot: ThemeIconSlot, size: number) {
  const props = { size, strokeWidth: 2 };
  switch (slot) {
    case 'covers':
      return <ImageIcon {...props} />;
    case 'text':
      return <Type {...props} />;
    case 'align':
      return <AlignCenter {...props} />;
    case 'media':
      return <Video {...props} />;
    case 'links':
      return <Link2 {...props} />;
    case 'vars':
      return <Code2 {...props} />;
    case 'templates':
      return <FileCode2 {...props} />;
    case 'ingest':
      return <FolderSearch {...props} />;
    case 'artgallery':
      return <Palette {...props} />;
    case 'api':
      return <Plug {...props} />;
    case 'plugins':
      return <Puzzle {...props} />;
    case 'settings':
      return <Settings {...props} />;
    case 'lock':
      return <Lock {...props} />;
    case 'unlock':
      return <Unlock {...props} />;
    case 'save':
      return <Save {...props} />;
    case 'copy':
      return <ClipboardCopy {...props} />;
    case 'title':
      return <Tag {...props} />;
    case 'youtube':
      return <Play {...props} />;
    case 'undo':
      return <Undo2 {...props} />;
    case 'editor':
      return <FileCode2 {...props} />;
    case 'compiled':
      return <Code2 {...props} />;
    case 'webview':
      return <Eye {...props} />;
    case 'mediainfo':
      return <BarChart3 {...props} />;
    case 'layers':
      return <Layers {...props} />;
    default:
      return <Globe {...props} />;
  }
}

function renderViceLeonidaIcon(slot: ThemeIconSlot, size: number) {
  const s = size;
  // Bespoke Art-Deco Sunset & Tropical Leonida vector glyphs using active theme variables
  switch (slot) {
    case 'covers':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3" stroke="var(--accent-cyan)" strokeWidth="2" />
          <circle cx="15.5" cy="9.5" r="2.2" fill="var(--accent-magenta)" />
          <path d="M5 17l4.5-4.5 3.5 3 2.5-2 3.5 3.5" stroke="var(--accent-green)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'media':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2.5" y="5" width="19" height="14" rx="2.5" stroke="var(--accent-magenta)" strokeWidth="2" />
          <polygon points="10,8.5 16.5,12 10,15.5" fill="var(--accent-cyan)" />
          <path d="M6 19h12" stroke="var(--accent-green)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'links':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M10 13a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5" stroke="var(--accent-cyan)" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 11a4 4 0 0 0-5.66 0l-3 3a4 4 0 1 0 5.66 5.66l1.5-1.5" stroke="var(--accent-magenta)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'plugins':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.5l2.6 5.3 5.9.8-4.2 4.1 1 5.8L12 15.8l-5.3 2.7 1-5.8-4.2-4.1 5.9-.8L12 2.5z" stroke="var(--accent-magenta)" strokeWidth="1.9" fill="color-mix(in srgb, var(--accent-cyan) 24%, transparent)" strokeLinejoin="round" />
        </svg>
      );
    case 'artgallery':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke="var(--accent-cyan)" strokeWidth="2" />
          <path d="M5 14h14M6.5 17h11" stroke="var(--accent-magenta)" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12 4.5v5" stroke="var(--accent-green)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'api':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M13 2L4.5 13.5H11l-1 8.5L19.5 10.5H13L13 2z" stroke="var(--accent-green)" strokeWidth="1.9" fill="color-mix(in srgb, var(--accent-cyan) 22%, transparent)" strokeLinejoin="round" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" stroke="var(--accent-cyan)" strokeWidth="2" />
          <polygon points="10,9 16,12 10,15" fill="var(--accent-magenta)" />
        </svg>
      );
    case 'save':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="var(--accent-cyan)" strokeWidth="2" />
          <circle cx="8.5" cy="11" r="1.8" stroke="var(--accent-magenta)" strokeWidth="1.6" />
          <circle cx="15.5" cy="11" r="1.8" stroke="var(--accent-magenta)" strokeWidth="1.6" />
          <path d="M7 16.5h10" stroke="var(--accent-green)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'settings':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" stroke="var(--accent-magenta)" strokeWidth="2" />
          <circle cx="12" cy="12" r="7.5" stroke="var(--accent-cyan)" strokeWidth="1.8" strokeDasharray="3.2 2.4" />
        </svg>
      );
    case 'lock':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="var(--accent-magenta)" strokeWidth="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" stroke="var(--accent-cyan)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'unlock':
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="var(--accent-green)" strokeWidth="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.6" stroke="var(--accent-cyan)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <span className="inline-flex items-center justify-center text-[var(--accent-cyan)] drop-shadow-[0_0_4px_var(--accent-magenta)]">
          {renderLucideIcon(slot, size)}
        </span>
      );
  }
}

interface ThemeIconProps {
  slot: ThemeIconSlot;
  theme?: ThemePlugin | null;
  size?: number;
  className?: string;
}

export const ThemeIcon: React.FC<ThemeIconProps> = ({
  slot,
  theme,
  size = 13,
  className = '',
}) => {
  const override = theme?.icons?.overrides?.[slot];
  if (override) {
    return <span className={`inline-flex items-center justify-center leading-none ${className}`}>{override}</span>;
  }

  const pack: ThemeIconPack = theme?.icons?.pack || 'classic-emoji';

  if (pack === 'vice-leonida') {
    return (
      <span className={`inline-flex items-center justify-center drop-shadow-[0_0_5px_color-mix(in_srgb,var(--accent-cyan)_55%,transparent)] ${className}`}>
        {renderViceLeonidaIcon(slot, size)}
      </span>
    );
  }

  if (pack === 'cyber-vector') {
    return (
      <span className={`inline-flex items-center justify-center text-cyberCyan ${className}`}>
        {renderLucideIcon(slot, size)}
      </span>
    );
  }

  if (pack === 'neon-hud') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-sm drop-shadow-[0_0_5px_var(--accent-cyan)] ${className}`}
      >
        {renderLucideIcon(slot, size)}
      </span>
    );
  }

  if (pack === 'minimal-mono') {
    return (
      <span className={`inline-flex items-center justify-center font-mono leading-none ${className}`}>
        {MINIMAL_MONO_GLYPHS[slot]}
      </span>
    );
  }

  if (pack === 'retro-pixel') {
    return (
      <span className={`inline-flex items-center justify-center font-mono text-[8px] font-extrabold tracking-tighter leading-none ${className}`}>
        {RETRO_PIXEL_GLYPHS[slot]}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center justify-center leading-none ${className}`}>
      {CLASSIC_EMOJIS[slot]}
    </span>
  );
};
