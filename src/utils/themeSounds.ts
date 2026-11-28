import type { ThemePlugin, ThemeSoundCue, ThemeSoundPack } from '../types';
import { isSafeAudioSource } from './themeEngine';

export interface SoundPackMeta {
  id: ThemeSoundPack;
  label: string;
  badge: string;
  description: string;
}

export interface SoundCueMeta {
  id: ThemeSoundCue;
  label: string;
  shortLabel: string;
  description: string;
}

export const SOUND_PACK_CATALOG: readonly SoundPackMeta[] = [
  {
    id: 'vice',
    label: 'Vice VI Sunset Synth',
    badge: 'Exclusivo',
    description: 'Sintetizador analógico cálido inspirado en Miami/Leonida para clicks, confirmaciones y alertas.',
  },
  {
    id: 'cyber',
    label: 'Cyberpunk Neon',
    badge: 'Neon',
    description: 'Pulsos cristalinos y acordes futuristas de alta precisión.',
  },
  {
    id: 'retro',
    label: 'Retro 8-Bit Arcade',
    badge: 'Arcade',
    description: 'Arpegios chiptune de onda cuadrada estilo consola clásica.',
  },
  {
    id: 'matrix',
    label: 'Matrix Terminal',
    badge: 'Terminal',
    description: 'Impulsos digitales secos de consola y telemetría.',
  },
  {
    id: 'synth',
    label: 'Synthwave Analógico',
    badge: 'Analog',
    description: 'Capas armónicas envolventes con timbre retro-moderno.',
  },
  {
    id: 'minimal',
    label: 'Minimal Suave',
    badge: 'Soft',
    description: 'Tonos senoidales discretos y sutiles para foco continuo.',
  },
  {
    id: 'none',
    label: 'Silenciado (Sin sonido)',
    badge: 'Mute',
    description: 'Desactiva por completo la síntesis de audio del tema.',
  },
];

export const SOUND_CUE_CATALOG: readonly SoundCueMeta[] = [
  {
    id: 'click',
    label: 'Click de Interfaz',
    shortLabel: 'Click',
    description: 'Pulsación en botones, controles y menús.',
  },
  {
    id: 'success',
    label: 'Confirmación / Éxito',
    shortLabel: 'Confirmar',
    description: 'Acciones completadas, guardados y notificaciones positivas.',
  },
  {
    id: 'error',
    label: 'Error / Rechazo',
    shortLabel: 'Error',
    description: 'Fallos de validación, seguridad o respuestas de error.',
  },
  {
    id: 'warning',
    label: 'Advertencia',
    shortLabel: 'Aviso',
    description: 'Alertas preventivas o confirmaciones requeridas.',
  },
  {
    id: 'tab',
    label: 'Cambio de Pestaña / Info',
    shortLabel: 'Pestaña',
    description: 'Navegación entre pestañas y avisos informativos.',
  },
  {
    id: 'modal',
    label: 'Apertura de Modal',
    shortLabel: 'Modal',
    description: 'Entrada de diálogos principales como Plugins & Temas.',
  },
  {
    id: 'copy',
    label: 'Copiado / Exportación',
    shortLabel: 'Copiar',
    description: 'Copiado de BBCode, títulos o exportación de archivos .Themes.',
  },
  {
    id: 'theme',
    label: 'Activación de Tema',
    shortLabel: 'Tema',
    description: 'Fanfarria característica al aplicar un tema visual.',
  },
];

let sharedAudioCtx: AudioContext | null = null;
let sharedMasterBus: GainNode | null = null;
let boundTheme: ThemePlugin | null = null;
let boundMuted = false;

const lastCuePlayedAt = new Map<ThemeSoundCue, number>();

const CUE_COOLDOWN_MS: Record<ThemeSoundCue, number> = {
  click: 42,
  tab: 45,
  copy: 60,
  modal: 80,
  warning: 70,
  success: 70,
  error: 80,
  theme: 90,
};

export function syncThemeSoundEngine(theme: ThemePlugin | null, globalMuted: boolean): void {
  boundTheme = theme;
  boundMuted = Boolean(globalMuted);
}

export function getBoundSoundTheme(): { theme: ThemePlugin | null; muted: boolean } {
  return { theme: boundTheme, muted: boundMuted };
}

export function getEffectiveSoundPack(theme?: ThemePlugin | null): ThemeSoundPack {
  const target = theme ?? boundTheme;
  return target?.sounds?.pack || target?.soundPack || 'cyber';
}

export function getEffectiveSoundPackLabel(theme?: ThemePlugin | null): string {
  const packId = getEffectiveSoundPack(theme);
  return SOUND_PACK_CATALOG.find((p) => p.id === packId)?.label || packId;
}

function getAudioEngine(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  if (!sharedMasterBus) {
    try {
      const compressor = sharedAudioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, sharedAudioCtx.currentTime);
      compressor.knee.setValueAtTime(18, sharedAudioCtx.currentTime);
      compressor.ratio.setValueAtTime(4, sharedAudioCtx.currentTime);
      compressor.attack.setValueAtTime(0.004, sharedAudioCtx.currentTime);
      compressor.release.setValueAtTime(0.12, sharedAudioCtx.currentTime);

      const master = sharedAudioCtx.createGain();
      master.gain.setValueAtTime(0.95, sharedAudioCtx.currentTime);

      master.connect(compressor);
      compressor.connect(sharedAudioCtx.destination);
      sharedMasterBus = master;
    } catch {
      return { ctx: sharedAudioCtx, destination: sharedAudioCtx.destination };
    }
  }
  return { ctx: sharedAudioCtx, destination: sharedMasterBus || sharedAudioCtx.destination };
}

interface ToneStep {
  freq: number;
  endFreq?: number;
  duration: number;
  delay: number;
  type: OscillatorType;
  gainMult?: number;
  detuneCents?: number;
  lowpassHz?: number;
}

function getSynthRecipe(pack: ThemeSoundPack, cue: ThemeSoundCue): ToneStep[] {
  if (pack === 'none') return [];

  if (pack === 'retro') {
    switch (cue) {
      case 'success':
        return [
          { freq: 523.25, duration: 0.055, delay: 0, type: 'square', gainMult: 0.72 },
          { freq: 659.25, duration: 0.055, delay: 0.05, type: 'square', gainMult: 0.78 },
          { freq: 1046.5, duration: 0.095, delay: 0.1, type: 'square', gainMult: 0.85 },
        ];
      case 'theme':
        return [
          { freq: 523.25, duration: 0.06, delay: 0, type: 'square' },
          { freq: 659.25, duration: 0.06, delay: 0.055, type: 'square' },
          { freq: 783.99, duration: 0.06, delay: 0.11, type: 'square' },
          { freq: 1046.5, duration: 0.11, delay: 0.165, type: 'square' },
        ];
      case 'error':
        return [
          { freq: 240, endFreq: 130, duration: 0.13, delay: 0, type: 'sawtooth', lowpassHz: 1400 },
          { freq: 160, endFreq: 90, duration: 0.15, delay: 0.1, type: 'square', lowpassHz: 1100 },
        ];
      case 'warning':
        return [
          { freq: 440, duration: 0.065, delay: 0, type: 'square', gainMult: 0.75 },
          { freq: 392, duration: 0.085, delay: 0.075, type: 'square', gainMult: 0.75 },
        ];
      case 'copy':
        return [
          { freq: 740, duration: 0.045, delay: 0, type: 'square' },
          { freq: 988, duration: 0.065, delay: 0.045, type: 'square' },
        ];
      case 'modal':
        return [
          { freq: 440, duration: 0.035, delay: 0, type: 'square', gainMult: 0.58 },
          { freq: 659.25, duration: 0.05, delay: 0.035, type: 'square', gainMult: 0.68 },
        ];
      case 'tab':
        return [{ freq: 587.33, endFreq: 740, duration: 0.036, delay: 0, type: 'square', gainMult: 0.62 }];
      default:
        return [{ freq: 480, endFreq: 620, duration: 0.028, delay: 0, type: 'square', gainMult: 0.52 }];
    }
  }

  if (pack === 'matrix') {
    switch (cue) {
      case 'success':
        return [
          { freq: 640, endFreq: 960, duration: 0.045, delay: 0, type: 'triangle', gainMult: 0.8 },
          { freq: 960, endFreq: 1280, duration: 0.065, delay: 0.045, type: 'sine', gainMult: 0.88 },
        ];
      case 'theme':
        return [
          { freq: 520, endFreq: 780, duration: 0.045, delay: 0, type: 'triangle' },
          { freq: 780, endFreq: 1040, duration: 0.05, delay: 0.042, type: 'sine' },
          { freq: 1040, endFreq: 1560, duration: 0.08, delay: 0.088, type: 'sine' },
        ];
      case 'error':
        return [
          { freq: 205, endFreq: 112, duration: 0.13, delay: 0, type: 'sawtooth', gainMult: 0.85, lowpassHz: 1100 },
          { freq: 138, endFreq: 86, duration: 0.12, delay: 0.08, type: 'triangle', gainMult: 0.78 },
        ];
      case 'warning':
        return [
          { freq: 520, duration: 0.05, delay: 0, type: 'triangle' },
          { freq: 410, duration: 0.075, delay: 0.06, type: 'triangle' },
        ];
      case 'copy':
        return [
          { freq: 1050, duration: 0.03, delay: 0, type: 'sine' },
          { freq: 1320, duration: 0.045, delay: 0.03, type: 'sine' },
        ];
      case 'modal':
        return [
          { freq: 720, endFreq: 980, duration: 0.04, delay: 0, type: 'triangle', gainMult: 0.65 },
        ];
      case 'tab':
        return [{ freq: 920, endFreq: 1140, duration: 0.028, delay: 0, type: 'sine', gainMult: 0.55 }];
      default:
        return [{ freq: 880, endFreq: 660, duration: 0.022, delay: 0, type: 'triangle', gainMult: 0.5 }];
    }
  }

  if (pack === 'synth') {
    switch (cue) {
      case 'success':
        return [
          { freq: 392, duration: 0.07, delay: 0, type: 'triangle', gainMult: 0.75, lowpassHz: 2200 },
          { freq: 523.25, duration: 0.08, delay: 0.055, type: 'triangle', gainMult: 0.82 },
          { freq: 783.99, duration: 0.12, delay: 0.11, type: 'sine', gainMult: 0.88 },
        ];
      case 'theme':
        return [
          { freq: 330, duration: 0.09, delay: 0, type: 'sawtooth', gainMult: 0.62, lowpassHz: 1800 },
          { freq: 440, duration: 0.09, delay: 0.06, type: 'triangle', gainMult: 0.8 },
          { freq: 659.25, duration: 0.15, delay: 0.12, type: 'sine', gainMult: 0.92 },
        ];
      case 'error':
        return [
          { freq: 210, endFreq: 110, duration: 0.17, delay: 0, type: 'sawtooth', gainMult: 0.8, lowpassHz: 1100 },
          { freq: 146.83, endFreq: 92, duration: 0.16, delay: 0.11, type: 'triangle', gainMult: 0.72 },
        ];
      case 'warning':
        return [{ freq: 370, endFreq: 290, duration: 0.12, delay: 0, type: 'triangle', gainMult: 0.8 }];
      case 'copy':
        return [
          { freq: 523.25, duration: 0.06, delay: 0, type: 'triangle', gainMult: 0.7 },
          { freq: 783.99, duration: 0.09, delay: 0.05, type: 'sine', gainMult: 0.8 },
        ];
      case 'modal':
        return [
          { freq: 349.23, endFreq: 523.25, duration: 0.07, delay: 0, type: 'triangle', gainMult: 0.65 },
        ];
      case 'tab':
        return [{ freq: 480, endFreq: 587.33, duration: 0.04, delay: 0, type: 'sine', gainMult: 0.52 }];
      default:
        return [{ freq: 420, endFreq: 520, duration: 0.034, delay: 0, type: 'sine', gainMult: 0.48 }];
    }
  }

  if (pack === 'vice') {
    switch (cue) {
      case 'theme':
        return [
          { freq: 293.66, duration: 0.09, delay: 0, type: 'sawtooth', gainMult: 0.5, lowpassHz: 1900 },
          { freq: 440, duration: 0.09, delay: 0.065, type: 'triangle', gainMult: 0.72, detuneCents: 6 },
          { freq: 554.37, duration: 0.1, delay: 0.13, type: 'triangle', gainMult: 0.82 },
          { freq: 659.25, endFreq: 880, duration: 0.18, delay: 0.19, type: 'sine', gainMult: 0.92 },
        ];
      case 'success':
        return [
          { freq: 440, duration: 0.065, delay: 0, type: 'triangle', gainMult: 0.72, lowpassHz: 2400 },
          { freq: 554.37, duration: 0.075, delay: 0.055, type: 'triangle', gainMult: 0.8, detuneCents: 5 },
          { freq: 880, duration: 0.13, delay: 0.11, type: 'sine', gainMult: 0.88 },
        ];
      case 'error':
        return [
          { freq: 185, endFreq: 96, duration: 0.16, delay: 0, type: 'sawtooth', gainMult: 0.82, lowpassHz: 1050 },
          { freq: 116.54, endFreq: 68, duration: 0.2, delay: 0.11, type: 'triangle', gainMult: 0.8 },
        ];
      case 'warning':
        return [
          { freq: 440, duration: 0.07, delay: 0, type: 'triangle', gainMult: 0.7 },
          { freq: 349.23, duration: 0.11, delay: 0.08, type: 'sawtooth', gainMult: 0.56, lowpassHz: 1600 },
        ];
      case 'copy':
        return [
          { freq: 587.33, duration: 0.055, delay: 0, type: 'triangle', gainMult: 0.75 },
          { freq: 880, duration: 0.11, delay: 0.05, type: 'sine', gainMult: 0.85 },
        ];
      case 'modal':
        return [
          { freq: 349.23, endFreq: 523.25, duration: 0.07, delay: 0, type: 'triangle', gainMult: 0.62 },
          { freq: 659.25, duration: 0.08, delay: 0.045, type: 'sine', gainMult: 0.55 },
        ];
      case 'tab':
        return [
          { freq: 440, endFreq: 554.37, duration: 0.045, delay: 0, type: 'triangle', gainMult: 0.56 },
        ];
      default:
        return [
          { freq: 466.16, endFreq: 587.33, duration: 0.032, delay: 0, type: 'triangle', gainMult: 0.46 },
        ];
    }
  }

  if (pack === 'minimal') {
    switch (cue) {
      case 'success':
        return [
          { freq: 660, duration: 0.045, delay: 0, type: 'sine', gainMult: 0.45 },
          { freq: 880, duration: 0.07, delay: 0.042, type: 'sine', gainMult: 0.48 },
        ];
      case 'theme':
        return [
          { freq: 587.33, duration: 0.05, delay: 0, type: 'sine', gainMult: 0.45 },
          { freq: 783.99, duration: 0.07, delay: 0.045, type: 'sine', gainMult: 0.48 },
          { freq: 987.77, duration: 0.09, delay: 0.09, type: 'sine', gainMult: 0.45 },
        ];
      case 'error':
        return [
          { freq: 260, endFreq: 190, duration: 0.11, delay: 0, type: 'sine', gainMult: 0.55 },
        ];
      case 'warning':
        return [{ freq: 420, duration: 0.07, delay: 0, type: 'sine', gainMult: 0.45 }];
      case 'copy':
        return [
          { freq: 784, duration: 0.035, delay: 0, type: 'sine', gainMult: 0.42 },
          { freq: 988, duration: 0.05, delay: 0.035, type: 'sine', gainMult: 0.42 },
        ];
      case 'modal':
        return [{ freq: 580, endFreq: 720, duration: 0.045, delay: 0, type: 'sine', gainMult: 0.36 }];
      case 'tab':
        return [{ freq: 680, duration: 0.024, delay: 0, type: 'sine', gainMult: 0.32 }];
      default:
        return [{ freq: 720, duration: 0.02, delay: 0, type: 'sine', gainMult: 0.28 }];
    }
  }

  // Default: 'cyber'
  switch (cue) {
    case 'success':
      return [
        { freq: 587.33, endFreq: 740, duration: 0.055, delay: 0, type: 'sine', gainMult: 0.85 },
        { freq: 880, endFreq: 1174.66, duration: 0.1, delay: 0.05, type: 'triangle', gainMult: 0.9 },
      ];
    case 'theme':
      return [
        { freq: 523.25, endFreq: 659.25, duration: 0.06, delay: 0, type: 'sine' },
        { freq: 783.99, endFreq: 1046.5, duration: 0.09, delay: 0.055, type: 'triangle' },
        { freq: 1174.66, duration: 0.12, delay: 0.11, type: 'sine', gainMult: 0.82 },
      ];
    case 'error':
      return [
        { freq: 260, endFreq: 150, duration: 0.12, delay: 0, type: 'sawtooth', gainMult: 0.75, lowpassHz: 1400 },
        { freq: 180, endFreq: 110, duration: 0.13, delay: 0.09, type: 'triangle', gainMult: 0.75 },
      ];
    case 'warning':
      return [
        { freq: 493.88, duration: 0.06, delay: 0, type: 'triangle' },
        { freq: 392, duration: 0.08, delay: 0.065, type: 'triangle' },
      ];
    case 'copy':
      return [
        { freq: 784, duration: 0.04, delay: 0, type: 'sine', gainMult: 0.8 },
        { freq: 1046.5, duration: 0.07, delay: 0.04, type: 'sine', gainMult: 0.8 },
      ];
    case 'modal':
      return [
        { freq: 520, endFreq: 780, duration: 0.045, delay: 0, type: 'sine', gainMult: 0.6 },
      ];
    case 'tab':
      return [{ freq: 640, endFreq: 760, duration: 0.03, delay: 0, type: 'sine', gainMult: 0.52 }];
    default:
      return [{ freq: 540, endFreq: 680, duration: 0.025, delay: 0, type: 'sine', gainMult: 0.44 }];
  }
}

export interface PlayThemeSoundOptions {
  force?: boolean;
  packOverride?: ThemeSoundPack;
  volumeOverride?: number;
}

export function playThemeSound(
  cue: ThemeSoundCue,
  theme?: ThemePlugin | null,
  globalMuted?: boolean,
  options?: PlayThemeSoundOptions
): void {
  const effectiveMuted = globalMuted ?? boundMuted;
  if (effectiveMuted && !options?.force) return;

  const targetTheme = theme ?? boundTheme;
  const pack: ThemeSoundPack =
    options?.packOverride || targetTheme?.sounds?.pack || targetTheme?.soundPack || 'cyber';
  if (pack === 'none' || (!options?.packOverride && targetTheme?.sounds?.enabled === false && !options?.force)) {
    return;
  }

  const nowMs = Date.now();
  const minCooldown = CUE_COOLDOWN_MS[cue] ?? 45;
  const prevAt = lastCuePlayedAt.get(cue) || 0;
  if (!options?.force && nowMs - prevAt < minCooldown) return;
  lastCuePlayedAt.set(cue, nowMs);

  const rawVolume =
    typeof options?.volumeOverride === 'number'
      ? options.volumeOverride
      : typeof targetTheme?.sounds?.volume === 'number'
      ? targetTheme.sounds.volume
      : 0.35;
  const volume = Math.max(0.02, Math.min(1, rawVolume));

  const customCueUrl = !options?.packOverride ? targetTheme?.sounds?.customCues?.[cue] : undefined;
  if (customCueUrl && isSafeAudioSource(customCueUrl)) {
    try {
      const audio = new Audio(customCueUrl);
      audio.volume = Math.min(1, volume);
      void audio.play().catch(() => {});
      return;
    } catch {
      // Fall back to Web Audio synthesizer
    }
  }

  const engine = getAudioEngine();
  if (!engine) return;
  const { ctx, destination } = engine;

  const recipe = getSynthRecipe(pack, cue);
  if (recipe.length === 0) return;

  const baseNow = ctx.currentTime;
  for (const step of recipe) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step.type;
      if (typeof step.detuneCents === 'number') {
        osc.detune.setValueAtTime(step.detuneCents, baseNow + step.delay);
      }

      const startAt = baseNow + step.delay;
      const stopAt = startAt + step.duration;
      osc.frequency.setValueAtTime(step.freq, startAt);
      if (step.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, step.endFreq), stopAt);
      }

      const peak = Math.max(0.004, Math.min(0.24, volume * 0.18 * (step.gainMult ?? 1)));
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

      if (step.lowpassHz) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(step.lowpassHz, startAt);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(destination);
      osc.start(startAt);
      osc.stop(stopAt + 0.012);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }
}

export function playClickSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('click', theme, globalMuted);
}

export function playConfirmSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('success', theme, globalMuted);
}

export function playErrorSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('error', theme, globalMuted);
}

export function playWarningSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('warning', theme, globalMuted);
}

export function playTabSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('tab', theme, globalMuted);
}

export function playModalSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('modal', theme, globalMuted);
}

export function playCopySound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('copy', theme, globalMuted);
}

export function playThemeActivatedSound(theme?: ThemePlugin | null, globalMuted?: boolean): void {
  playThemeSound('theme', theme, globalMuted);
}

export function playToastSound(
  toastType: 'info' | 'success' | 'warning' | 'error',
  theme?: ThemePlugin | null,
  globalMuted?: boolean
): void {
  const cue: ThemeSoundCue =
    toastType === 'error'
      ? 'error'
      : toastType === 'warning'
      ? 'warning'
      : toastType === 'success'
      ? 'success'
      : 'tab';
  playThemeSound(cue, theme, globalMuted);
}

export function previewSoundPackCue(
  pack: ThemeSoundPack,
  cue: ThemeSoundCue,
  volume = 0.36
): void {
  playThemeSound(cue, null, false, {
    force: true,
    packOverride: pack,
    volumeOverride: volume,
  });
}
