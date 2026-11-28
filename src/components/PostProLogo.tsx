import React from 'react';
import type { ThemeLogoAnimation, ThemeLogoStyle } from '../types';

export const APP_INFO = {
  name: 'PostPro',
  fullName: 'PostPro Studio',
  version: '1.2 Estable',
  creator: 'Aensy77',
} as const;

interface PostProLogoProps {
  size?: number;
  className?: string;
  logoStyle?: ThemeLogoStyle;
  logoAnimation?: ThemeLogoAnimation;
}

export const PostProLogo: React.FC<PostProLogoProps> = ({
  size = 24,
  className = '',
  logoStyle = 'adaptive',
  logoAnimation = 'none',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const gradStroke = `pp-stroke-${uid}`;
  const gradFill = `pp-fill-${uid}`;
  const gradPrism = `pp-prism-${uid}`;
  const gradSunset = `pp-sunset-${uid}`;

  const animClass =
    logoAnimation === 'vice-shimmer'
      ? 'logo-anim-vice-shimmer'
      : logoAnimation === 'pulse-neon'
      ? 'logo-anim-pulse-neon'
      : logoAnimation === 'orbit-glow'
      ? 'logo-anim-orbit-glow'
      : '';

  if (logoStyle === 'vice-vi') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${animClass} ${className}`.trim()}
        aria-label="PostPro Vice VI Launch Logo"
      >
        <defs>
          <linearGradient id={gradStroke} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--accent-cyan, #ff5ca8)' }} />
            <stop offset="52%" style={{ stopColor: 'var(--accent-purple, #a855f7)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent-magenta, #ffb703)' }} />
          </linearGradient>
          <linearGradient id={gradFill} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--bg-elevated, #221233)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bg-canvas, #09040f)' }} />
          </linearGradient>
          <linearGradient id={gradSunset} x1="18" y1="12" x2="46" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--accent-magenta, #ffb703)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--accent-cyan, #ff5ca8)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent-green, #00f5d4)' }} />
          </linearGradient>
        </defs>

        {/* Vice VI Leonida Squircle Frame */}
        <rect x="3" y="3" width="58" height="58" rx="14" fill={`url(#${gradFill})`} />
        <rect
          x="3.75"
          y="3.75"
          width="56.5"
          height="56.5"
          rx="13.25"
          stroke={`url(#${gradStroke})`}
          strokeWidth="2.4"
        />

        {/* Sunset Horizon Sun Disk */}
        <circle cx="32" cy="30" r="17.5" fill={`url(#${gradSunset})`} fillOpacity="0.22" />
        <line x1="15" y1="36" x2="49" y2="36" style={{ stroke: 'var(--accent-cyan, #ff5ca8)' }} strokeOpacity="0.45" strokeWidth="1.4" />
        <line x1="18" y1="40.5" x2="46" y2="40.5" style={{ stroke: 'var(--accent-magenta, #ffb703)' }} strokeOpacity="0.55" strokeWidth="1.6" />

        {/* Silhouetted Palm Fronds Accent (Left & Right) */}
        <path
          d="M9 21C12 17 15.5 16 19 17.5M9 21C11 19.5 14 20 16.5 22.5M9 21L10.5 34"
          style={{ stroke: 'var(--accent-green, #00f5d4)' }}
          strokeOpacity="0.72"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M55 21C52 17 48.5 16 45 17.5M55 21C53 19.5 50 20 47.5 22.5M55 21L53.5 34"
          style={{ stroke: 'var(--accent-green, #00f5d4)' }}
          strokeOpacity="0.72"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Bold Art-Deco "P" Emblem */}
        <path
          d="M17.5 46V16H28.5C33.8 16 37.5 19.3 37.5 24.4C37.5 29.5 33.8 32.8 28.5 32.8H22"
          style={{ stroke: 'var(--text-primary, #fff5f8)' }}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Stylized Roman "VI" Launch Emblem */}
        <path
          d="M33.5 31L38.2 46L42.9 31"
          stroke={`url(#${gradSunset})`}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="47.5"
          y1="31"
          x2="47.5"
          y2="46"
          style={{ stroke: 'var(--accent-green, #00f5d4)' }}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${animClass} ${className}`.trim()}
      aria-label="PostPro Logo"
    >
      <defs>
        <linearGradient id={gradStroke} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--accent-cyan, #00f0ff)' }} />
          <stop offset="52%" style={{ stopColor: 'var(--accent-purple, #9d4edd)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--accent-magenta, #ff0055)' }} />
        </linearGradient>
        <linearGradient id={gradFill} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--bg-elevated, #182030)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--bg-canvas, #07090d)' }} />
        </linearGradient>
        <linearGradient id={gradPrism} x1="24" y1="18" x2="48" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--accent-cyan, #00f0ff)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--accent-green, #00ff9d)' }} />
        </linearGradient>
      </defs>

      {/* Studio Obsidian Squircle Base */}
      <rect x="3" y="3" width="58" height="58" rx="14" fill={`url(#${gradFill})`} />
      <rect
        x="3.75"
        y="3.75"
        width="56.5"
        height="56.5"
        rx="13.25"
        stroke={`url(#${gradStroke})`}
        strokeWidth="2"
      />

      {/* BBCode Left Bracket Spine [ */}
      <path
        d="M19 14H14.5C13.3954 14 12.5 14.8954 12.5 16V48C12.5 49.1046 13.3954 50 14.5 50H19"
        style={{ stroke: 'var(--accent-cyan, #00f0ff)' }}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* PostPro Architectural "P" Stem + Bowl */}
      <path
        d="M22 48V16H36.5C43.4036 16 48.5 20.5 48.5 26.8C48.5 33.1 43.4036 37.6 36.5 37.6H27.5"
        style={{ stroke: 'var(--text-primary, #f8fafc)' }}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Media Play / Pro Prism Inside the "P" Bowl */}
      <path
        d="M31 22.2L40.2 26.8L31 31.4V22.2Z"
        fill={`url(#${gradPrism})`}
      />

      {/* Right Closing BBCode Bracket Accent ] */}
      <path
        d="M46 42H49.5C50.6046 42 51.5 42.8954 51.5 44V48C51.5 49.1046 50.6046 50 49.5 50H46"
        style={{ stroke: 'var(--accent-magenta, #ff0055)' }}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Pro Diagonal Baseline Accent */}
      <line
        x1="28.5"
        y1="46.5"
        x2="41.5"
        y2="46.5"
        style={{ stroke: 'var(--accent-magenta, #ff0055)' }}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
};
