import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { playClickSound, playConfirmSound } from '../utils/themeSounds';

export type EditorTourMode = 'quick' | 'full';

export type EditorTourStepId =
  | 'ingest'
  | 'editor'
  | 'export'
  | 'toolbox'
  | 'templates'
  | 'vars_apis'
  | 'arts_yt'
  | 'workspace_plugins';

export interface EditorTourStep {
  id: EditorTourStepId;
  targetSelector: string;
  icon: string;
  title: string;
  description: string;
  tip: string;
  actionLabel?: string;
}

export const QUICK_EDITOR_TOUR_STEPS: EditorTourStep[] = [
  {
    id: 'ingest',
    targetSelector: '[data-tour-target="tour-editor-ingest"]',
    icon: '📂',
    title: '1. Escanea o arrastra tus archivos',
    description:
      'Pulsa "Abrir Archivo" o arrastra aquí un video, audio o carpeta. El editor extrae MediaInfo técnico, genera capturas y busca automáticamente portada, sinopsis y datos en TMDB, OMDb o Música.',
    tip: 'Puedes soltar archivos directamente encima del editor BBCode para automatizar todo el post.',
    actionLabel: '📂 Abrir archivo',
  },
  {
    id: 'editor',
    targetSelector: '[data-tour-target="tour-editor-body"]',
    icon: '📝',
    title: '2. Edita BBCode, Plantillas y Variables',
    description:
      'Ajusta el Título y el código BBCode usando variables dinámicas ({{titulo}}, {{sinopsis}}, {{fuente}}). El indicador BBCode OK valida tus etiquetas al instante y te alerta si algún campo obligatorio quedó vacío.',
    tip: 'También puedes pegar una plantilla externa o BBCode aquí para adaptarlo automáticamente.',
    actionLabel: '🧪 Analizar variables',
  },
  {
    id: 'export',
    targetSelector: '[data-tour-target="tour-editor-copy"]',
    icon: '📋',
    title: '3. Copia el Título y el BBCode listo',
    description:
      'Cuando el post esté completo en la vista previa, usa "Copiar Título" y "Copiar BBCode" para copiar el resultado final compilado con todos los datos reales, listo para publicar.',
    tip: '¿Quieres conocer todas las herramientas avanzadas? Pulsa "Guía completa" aquí abajo.',
    actionLabel: '📋 Copiar BBCode',
  },
];

export const FULL_APP_TOUR_STEPS: EditorTourStep[] = [
  {
    id: 'ingest',
    targetSelector: '[data-tour-target="tour-editor-ingest"]',
    icon: '📂',
    title: '1. Escáner de Medios, Carpetas y Multi-archivo',
    description:
      'Escanea un archivo individual, abre una carpeta completa (temporadas, colecciones TMDB o discografías) o agrega nuevos archivos debajo del último Audio/Banner manteniendo capturas y enlaces apilados al final.',
    tip: 'También puedes arrastrar archivos directamente al área del editor o usar el menú Herramientas.',
    actionLabel: '📂 Abrir escáner',
  },
  {
    id: 'editor',
    targetSelector: '[data-tour-target="tour-editor-body"]',
    icon: '📝',
    title: '2. Editor BBCode, Analizador y Alertas',
    description:
      'Edita con resaltado de sintaxis y validador BBCode en tiempo real. Si importas o pegas texto externo podrás convertirlo a variables automáticas, y recibirás alertas visuales si algún campo obligatorio queda vacío.',
    tip: 'Haz clic en la alerta de campos vacíos para rellenarlos al instante sin buscar en el código.',
    actionLabel: '🧪 Analizar variables',
  },
  {
    id: 'toolbox',
    targetSelector: '[data-tour-target="tour-toolbox"]',
    icon: '🛠️',
    title: '3. Caja de Herramientas de 9 Módulos',
    description:
      'Desde esta barra lateral accedes a Covers, tipografía BBCode, alineación, multimedia/capturas, Spoiler Links y JDownloader, Variables/APIs, Gestor de Plantillas, Escáner y Galería Visual de Artes.',
    tip: 'Haz clic en cualquier icono para desplegar sus opciones rápidas en la barra superior.',
  },
  {
    id: 'templates',
    targetSelector: '[data-tour-target="tour-templates-bar"]',
    icon: '▦',
    title: '4. Plantillas, Aensy Styles e Importador',
    description:
      'Alterna entre estilos Zinfinal e Identi, abre "Aensy Styles Plantillas" para activar o desactivar sectores por categoría, o importa archivos .Post, .json y .txt haciéndolos compatibles con la automatización.',
    tip: 'Usa "Exportar Actual (.Post)" en el menú Plantillas para guardar tus diseños con autoría.',
  },
  {
    id: 'vars_apis',
    targetSelector: '[data-tour-target="tour-vars-bar"]',
    icon: '⚡',
    title: '5. APIs, Identificar y Variables del Post',
    description:
      'Busca o identifica manualmente por ID en TMDB, OMDb, AniList, TVMaze y proveedores de Música (MusicBrainz, iTunes, Discogs, Deezer, TheAudioDB). Edita Fuente (WEB-DL/BD/CD), Créditos, Notas y Contraseñas.',
    tip: 'El botón "Fuente / Post" adapta sus opciones automáticamente si el contenido es Video o Música.',
  },
  {
    id: 'arts_yt',
    targetSelector: '[data-tour-target="tour-arts-yt"]',
    icon: '🎬',
    title: '6. Trailers YouTube, Covers y Galería de Arte',
    description:
      'Busca trailers oficiales en YouTube según tus prioridades de idioma, conecta tus APIs y explora portadas, logos HD, banners y ClearArt desde la Galería Visual con subida automática y marca de agua.',
    tip: 'En Capas / Streams puedes analizar la resolución de tus capturas y optimizarlas antes de subirlas.',
  },
  {
    id: 'workspace_plugins',
    targetSelector: '[data-tour-target="tour-workspace-bar"]',
    icon: '🧩',
    title: '7. Temas (.Themes), Plugins y Espacio de Trabajo',
    description:
      'Personaliza la interfaz con temas .Themes y plugins funcionales, ajusta rutas/keys en Config, bloquea o reorganiza los paneles acoplables (Editor, Visor WebView2, MediaInfo, Covers) y guarda tu espacio.',
    tip: 'Puedes arrastrar cualquier panel a otro borde o cambiar entre presets WS desde la barra superior.',
  },
  {
    id: 'export',
    targetSelector: '[data-tour-target="tour-editor-copy"]',
    icon: '📋',
    title: '8. Copiar Título, Copiar BBCode y Backups',
    description:
      'Copia el título compilado o el código BBCode final limpio con un solo clic para publicarlo en tu foro. Además, cuentas con historial Ctrl+Z y copias de seguridad incrementales automáticas.',
    tip: 'Puedes volver a abrir la Guía Rápida o la Guía Completa cuando quieras desde el menú Ayuda.',
    actionLabel: '📋 Copiar BBCode',
  },
];

interface EditorTourGuideProps {
  open: boolean;
  mode: EditorTourMode;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onStartFullTour?: () => void;
  onSkip: () => void;
  onFinish: () => void;
  onTryAction?: (stepId: EditorTourStepId) => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const EditorTourGuide: React.FC<EditorTourGuideProps> = ({
  open,
  mode,
  stepIndex,
  onStepChange,
  onStartFullTour,
  onSkip,
  onFinish,
  onTryAction,
}) => {
  const steps = mode === 'full' ? FULL_APP_TOUR_STEPS : QUICK_EDITOR_TOUR_STEPS;
  const safeIdx = Math.max(0, Math.min(steps.length - 1, stepIndex));
  const step = steps[safeIdx];
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const measureTarget = useCallback(() => {
    if (!open || typeof document === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(step.targetSelector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) {
      setTargetRect(null);
      return;
    }
    const pad = 6;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [open, step.targetSelector]);

  useLayoutEffect(() => {
    if (!open) return;
    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    const timer = window.setTimeout(measureTarget, 140);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, mode, safeIdx, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (safeIdx < steps.length - 1) {
          onStepChange(safeIdx + 1);
        } else {
          onFinish();
        }
      } else if (e.key === 'ArrowLeft' && safeIdx > 0) {
        e.preventDefault();
        onStepChange(safeIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, safeIdx, steps.length, onStepChange, onSkip, onFinish]);

  if (!open) return null;

  const tooltipW = Math.min(392, Math.max(270, viewport.w - 24));
  const estTooltipH = 275;
  const margin = 12;

  let tooltipLeft = Math.round((viewport.w - tooltipW) / 2);
  let tooltipTop = Math.round((viewport.h - estTooltipH) / 2);
  let placement: 'bottom' | 'top' | 'right' | 'left' | 'center' = 'center';

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = viewport.w - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;

    const centerAlignedLeft = Math.max(
      margin,
      Math.min(
        viewport.w - tooltipW - margin,
        targetRect.left + targetRect.width / 2 - tooltipW / 2
      )
    );

    if (spaceBelow >= estTooltipH + 16) {
      placement = 'bottom';
      tooltipLeft = centerAlignedLeft;
      tooltipTop = targetRect.top + targetRect.height + 12;
    } else if (spaceAbove >= estTooltipH + 16) {
      placement = 'top';
      tooltipLeft = centerAlignedLeft;
      tooltipTop = Math.max(margin, targetRect.top - estTooltipH - 12);
    } else if (spaceRight >= tooltipW + 20) {
      placement = 'right';
      tooltipLeft = targetRect.left + targetRect.width + 14;
      tooltipTop = Math.max(
        margin,
        Math.min(viewport.h - estTooltipH - margin, targetRect.top + 12)
      );
    } else if (spaceLeft >= tooltipW + 20) {
      placement = 'left';
      tooltipLeft = targetRect.left - tooltipW - 14;
      tooltipTop = Math.max(
        margin,
        Math.min(viewport.h - estTooltipH - margin, targetRect.top + 12)
      );
    } else {
      placement = 'center';
      tooltipLeft = centerAlignedLeft;
      tooltipTop = Math.max(
        margin,
        Math.min(viewport.h - estTooltipH - margin, targetRect.top + 24)
      );
    }
  }

  const arrowLeft = targetRect
    ? Math.max(
        18,
        Math.min(
          tooltipW - 28,
          targetRect.left + targetRect.width / 2 - tooltipLeft - 6
        )
      )
    : 24;

  const isLast = safeIdx === steps.length - 1;

  return (
    <div
      className="fixed inset-0 z-[85] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'full' ? 'Guía completa de la aplicación' : 'Guía interactiva del editor'}
    >
      {/* Fondo oscuro interactivo con foco en el elemento destacado */}
      {targetRect ? (
        <>
          <div
            onClick={onSkip}
            className="fixed inset-0 bg-transparent"
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              boxShadow: '0 0 0 9999px rgba(4, 7, 15, 0.74)',
            }}
            className="fixed rounded-xl border-2 border-cyberCyan pointer-events-none transition-all duration-200 shadow-[0_0_24px_rgba(0,240,255,0.45)]"
          >
            <span className="absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full bg-cyberCyan text-void font-mono text-[11px] font-extrabold flex items-center justify-center shadow-lg">
              {safeIdx + 1}
            </span>
          </div>
        </>
      ) : (
        <div
          onClick={onSkip}
          className="fixed inset-0 bg-black/70 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}

      {/* Tooltip Flotante Interactivo */}
      <div
        style={{
          top: tooltipTop,
          left: tooltipLeft,
          width: tooltipW,
        }}
        className="fixed z-[86] anim-enter bg-panel/98 border-2 border-cyberCyan/85 rounded-2xl shadow-[0_22px_64px_rgba(0,0,0,0.95)] p-4 backdrop-blur-md"
      >
        {placement === 'bottom' && (
          <div
            aria-hidden="true"
            style={{ left: arrowLeft }}
            className="absolute -top-2 w-3.5 h-3.5 rotate-45 bg-panel border-l-2 border-t-2 border-cyberCyan/85"
          />
        )}
        {placement === 'top' && (
          <div
            aria-hidden="true"
            style={{ left: arrowLeft }}
            className="absolute -bottom-2 w-3.5 h-3.5 rotate-45 bg-panel border-r-2 border-b-2 border-cyberCyan/85"
          />
        )}

        {/* Cabecera del Tooltip */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`px-2 py-0.5 rounded-md border font-mono text-[10px] font-extrabold uppercase ${
                mode === 'full'
                  ? 'bg-cyberMagenta/15 border-cyberMagenta/50 text-cyberMagenta'
                  : 'bg-cyberCyan/15 border-cyberCyan/50 text-cyberCyan'
              }`}
            >
              {mode === 'full' ? 'Guía Completa' : 'Guía Rápida'} · {safeIdx + 1} / {steps.length}
            </span>
            <div className="flex items-center gap-1 ml-0.5">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onStepChange(idx);
                  }}
                  aria-label={`Ir al paso ${idx + 1}: ${s.title}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIdx
                      ? 'w-4 bg-cyberCyan'
                      : idx < safeIdx
                      ? 'w-2 bg-cyberGreen/80 hover:bg-cyberCyan'
                      : 'w-2 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              onSkip();
            }}
            className="px-2 py-0.5 rounded-md bg-void hover:bg-red-950/50 border border-cyberBorder hover:border-red-500/60 text-slate-300 hover:text-red-200 font-mono text-[10px] font-bold cursor-pointer transition-colors shrink-0"
          >
            Saltar guía ✕
          </button>
        </div>

        {/* Contenido */}
        <div className="space-y-2">
          <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
            <span className="text-base">{step.icon}</span>
            <span>{step.title}</span>
          </h4>
          <p className="text-xs text-slate-200 leading-relaxed">{step.description}</p>
          <div className="bg-void/80 border border-cyberBorder rounded-xl px-2.5 py-2 text-[11px] text-cyberCyan/95 leading-snug">
            <span className="font-bold">💡 Consejo:</span> {step.tip}
          </div>
        </div>

        {/* Navegación y acción rápida */}
        <div className="mt-3.5 pt-2.5 border-t border-cyberBorder flex items-center justify-between gap-2 flex-wrap">
          {step.actionLabel && onTryAction ? (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onTryAction(step.id);
              }}
              className="px-2.5 py-1 rounded-lg bg-void hover:bg-elevated border border-cyberCyan/45 hover:border-cyberCyan text-cyberCyan font-mono text-[10px] font-bold cursor-pointer"
            >
              {step.actionLabel}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5 ml-auto flex-wrap">
            {safeIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onStepChange(safeIdx - 1);
                }}
                className="px-2.5 py-1 rounded-lg bg-void hover:bg-elevated border border-cyberBorder text-slate-200 text-[11px] font-bold cursor-pointer"
              >
                ← Anterior
              </button>
            )}
            {mode === 'quick' && isLast && onStartFullTour && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onStartFullTour();
                }}
                className="px-2.5 py-1 rounded-lg bg-cyberMagenta/15 hover:bg-cyberMagenta/25 border border-cyberMagenta/65 text-cyberMagenta text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                🗺️ Guía completa
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  playConfirmSound();
                  onFinish();
                } else {
                  playClickSound();
                  onStepChange(safeIdx + 1);
                }
              }}
              className="neon-btn-cyan px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer"
            >
              {isLast ? '✓ Finalizar' : 'Siguiente →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
