import React from 'react';
import type { ThemeLogoAnimation, ThemeLogoStyle } from '../types';
import { APP_INFO, PostProLogo } from './PostProLogo';

interface WelcomeScreenProps {
  onStartSetup: () => void;
  onSkipToWorkspace: () => void;
  onOpenThemes?: () => void;
  hasSavedConfig: boolean;
  activeThemeName?: string;
  logoStyle?: ThemeLogoStyle;
  logoAnimation?: ThemeLogoAnimation;
  slideCount?: number;
  activeSlideIndex?: number;
  onSelectSlide?: (idx: number) => void;
  onPrevSlide?: () => void;
  onNextSlide?: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onStartSetup,
  onSkipToWorkspace,
  onOpenThemes,
  hasSavedConfig,
  activeThemeName,
  logoStyle = 'adaptive',
  logoAnimation = 'none',
  slideCount = 0,
  activeSlideIndex = 0,
  onSelectSlide,
  onPrevSlide,
  onNextSlide,
}) => {
  return (
    <section className="fixed inset-0 z-50 bg-transparent flex items-center justify-center p-4 overflow-y-auto">
      <div className="anim-enter w-full max-w-2xl bg-panel/85 backdrop-blur-md border border-cyberBorder rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.92)] overflow-hidden">
        <div className="h-9 bg-elevated/90 border-b border-cyberBorder px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-300 truncate">
            <PostProLogo size={16} logoStyle={logoStyle} logoAnimation={logoAnimation} className="shrink-0" />
            <span className="truncate">
              {APP_INFO.fullName} · v{APP_INFO.version} · Por {APP_INFO.creator}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {onOpenThemes && (
              <button
                type="button"
                onClick={onOpenThemes}
                className="text-[11px] font-mono text-cyberMagenta hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                title="Cambiar o personalizar tema visual y galería de diapositivas"
              >
                🎨 {activeThemeName ? activeThemeName.split('(')[0].trim() : 'Temas'}
              </button>
            )}
            <button
              onClick={onSkipToWorkspace}
              className="text-[11px] font-mono text-slate-300 hover:text-cyberCyan cursor-pointer whitespace-nowrap shrink-0"
            >
              Saltar al estudio →
            </button>
          </div>
        </div>

        <div className="p-8 sm:p-11 flex flex-col items-center text-center relative">
          <div className="mb-6 flex items-center justify-center drop-shadow-[0_0_24px_rgba(0,240,255,0.28)]">
            <PostProLogo size={76} logoStyle={logoStyle} logoAnimation={logoAnimation} />
          </div>

          <span className="text-cyberCyan font-mono text-[11px] tracking-widest uppercase mb-3">
            ESTUDIO BBCODE · MEDIAINFO · CAPTURAS · METADATOS
          </span>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white font-display">
            Bienvenido a{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyberCyan via-white to-cyberMagenta">
              {APP_INFO.name}
            </span>
          </h1>

          <p className="mt-2 font-mono text-xs text-slate-300 tabular-nums">
            Versión {APP_INFO.version} <span aria-hidden="true">·</span> Creado por{' '}
            <span className="text-white font-semibold">{APP_INFO.creator}</span>
          </p>

          <p className="mt-3 text-base sm:text-lg text-slate-200 font-medium">
            Empecemos configurando tu espacio de trabajo y proveedores
          </p>

          <p className="mt-2 max-w-md text-xs text-slate-300 leading-relaxed">
            Selecciona tus carpetas locales de medios y plantillas desde tu navegador, configura tus APIs de
            metadatos e imágenes y guarda todo automáticamente.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              onClick={onStartSetup}
              className="neon-btn-cyan w-full sm:w-auto px-8 py-3 rounded-xl font-extrabold text-sm tracking-wide cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>{hasSavedConfig ? 'Revisar Configuración' : 'Empezar Configuración'}</span>
              <span>→</span>
            </button>
            <button
              onClick={onSkipToWorkspace}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-void/90 hover:bg-elevated border border-cyberBorder text-slate-200 hover:text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Abrir Estudio Directamente
            </button>
          </div>
        </div>
      </div>

      {slideCount > 1 && (
        <div className="fixed bottom-4 right-5 z-[55] flex items-center gap-2 bg-void/75 backdrop-blur-md border border-cyberBorder rounded-xl px-3 py-1.5">
          {onPrevSlide && (
            <button
              type="button"
              onClick={onPrevSlide}
              aria-label="Diapositiva anterior"
              className="w-6 h-6 rounded-md hover:bg-elevated text-slate-300 hover:text-cyberCyan font-mono text-xs flex items-center justify-center cursor-pointer"
            >
              ‹
            </button>
          )}
          <div className="flex items-center gap-1.5">
            {Array.from({ length: slideCount }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSlide?.(idx)}
                aria-label={`Diapositiva ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeSlideIndex
                    ? 'w-6 bg-cyberCyan'
                    : 'w-2 bg-slate-500/70 hover:bg-slate-300'
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[10px] text-slate-300 tabular-nums ml-1">
            {String(activeSlideIndex + 1).padStart(2, '0')}/{String(slideCount).padStart(2, '0')}
          </span>
          {onNextSlide && (
            <button
              type="button"
              onClick={onNextSlide}
              aria-label="Siguiente diapositiva"
              className="w-6 h-6 rounded-md hover:bg-elevated text-slate-300 hover:text-cyberCyan font-mono text-xs flex items-center justify-center cursor-pointer"
            >
              ›
            </button>
          )}
        </div>
      )}
    </section>
  );
};
