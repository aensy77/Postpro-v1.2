import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
  BbTemplate,
  ExternalQuickWindowAction,
  ExternalQuickWindowConfig,
  OpenDocument,
  ThemePlugin,
} from '../types';
import {
  compileDocumentForExternalOverlay,
  type CompiledOverlayDoc,
  copyTextSafe,
  isElectronAppEnvironment,
} from '../utils/externalQuickWindow';
import { playClickSound, playCopySound } from '../utils/themeSounds';
import { PostProLogo } from './PostProLogo';

export interface ExternalQuickWindowBodyProps {
  docs: CompiledOverlayDoc[];
  selectedDocId: string;
  onSelectDoc: (docId: string) => void;
  theme: ThemePlugin;
  soundsMuted: boolean;
  config: ExternalQuickWindowConfig;
  collapsed: boolean;
  isDimmed: boolean;
  pipActive?: boolean;
  standaloneElectron?: boolean;
  onToggleCollapse: () => void;
  onToggleAlwaysOnTop: () => void;
  onCloseManual: () => void;
  onDragPointerDown?: (e: React.PointerEvent<HTMLElement>) => void;
  onCompactPointerDown?: (e: React.PointerEvent<HTMLElement>) => void;
  onUserActivity: () => void;
  onHoverChange: (hovered: boolean) => void;
  onFeedbackToast?: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const ExternalQuickWindowBody: React.FC<ExternalQuickWindowBodyProps> = ({
  docs,
  selectedDocId,
  onSelectDoc,
  theme,
  soundsMuted,
  config,
  collapsed,
  isDimmed,
  pipActive = false,
  standaloneElectron = false,
  onToggleCollapse,
  onToggleAlwaysOnTop,
  onCloseManual,
  onDragPointerDown,
  onCompactPointerDown,
  onUserActivity,
  onHoverChange,
  onFeedbackToast,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hoverCompact, setHoverCompact] = useState(false);

  const selectedDoc = useMemo(
    () => docs.find((d) => d.docId === selectedDocId) || docs[0],
    [docs, selectedDocId]
  );

  const v = theme.vars || {};
  const bgVoid = v['--bg-void'] || '#0b0e14';
  const bgPanel = v['--bg-panel'] || '#111622';
  const bgElevated = v['--bg-elevated'] || '#182030';
  const borderCol = v['--border-color'] || '#243044';
  const accentCyan = v['--accent-cyan'] || '#00f0ff';
  const accentMagenta = v['--accent-magenta'] || '#ff0055';
  const accentGreen = v['--accent-green'] || '#00ff9d';
  const textPrimary = v['--text-primary'] || '#e2e8f0';
  const textMuted = v['--text-muted'] || '#94a3b8';

  const radiusMode = theme.effects?.borderRadius || 'rounded';
  const cardRadius = radiusMode === 'sharp' ? '6px' : radiusMode === 'pill' ? '22px' : '14px';
  const btnRadius = radiusMode === 'sharp' ? '4px' : radiusMode === 'pill' ? '14px' : '9px';
  const glowMode = theme.effects?.glowIntensity || 'normal';
  const cardShadow =
    glowMode === 'none'
      ? '0 10px 28px rgba(0,0,0,0.75)'
      : glowMode === 'overdrive'
      ? `0 14px 44px rgba(0,0,0,0.9), 0 0 24px ${accentCyan}45`
      : `0 12px 34px rgba(0,0,0,0.85), 0 0 14px ${accentCyan}30`;

  const flashCopied = (key: string, label: string) => {
    setCopiedKey(key);
    playCopySound(theme, soundsMuted);
    onFeedbackToast?.(label, 'success');
    window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 1500);
  };

  const handleCopyValue = async (key: string, value: string, emptyWarning: string, okMsg: string) => {
    onUserActivity();
    if (!value || !value.trim()) {
      onFeedbackToast?.(emptyWarning, 'warning');
      return;
    }
    const ok = await copyTextSafe(value);
    if (ok) {
      flashCopied(key, okMsg);
    } else {
      onFeedbackToast?.('No se pudo acceder al portapapeles.', 'error');
    }
  };

  const handleRunCustomAction = async (action: ExternalQuickWindowAction) => {
    onUserActivity();
    if (!selectedDoc) return;
    if (action.mode === 'context-var') {
      const varKey = action.value.replace(/^\{\{|\}\}$/g, '').trim();
      const val = selectedDoc.context?.[varKey] || '';
      await handleCopyValue(
        action.id,
        val,
        `La variable {{${varKey}}} está vacía en "${selectedDoc.docName}".`,
        `Copiado "${action.label}" de ${selectedDoc.docName}`
      );
      return;
    }
    await handleCopyValue(
      action.id,
      action.value,
      'Esta acción no tiene contenido configurado.',
      `Copiado "${action.label}"`
    );
  };

  const opacityVal =
    collapsed && isDimmed
      ? Math.max(0.1, Math.min(0.95, (config.autoDimOpacityPercent ?? 35) / 100))
      : 1;

  if (collapsed) {
    return (
      <div
        onPointerEnter={() => {
          setHoverCompact(true);
          onHoverChange(true);
          onUserActivity();
        }}
        onPointerLeave={() => {
          setHoverCompact(false);
          onHoverChange(false);
        }}
        onPointerDown={(e) => {
          onUserActivity();
          onCompactPointerDown?.(e);
        }}
        style={{
          opacity: opacityVal,
          transition: 'opacity 450ms ease, transform 180ms ease, box-shadow 200ms ease',
          backgroundColor: bgPanel,
          borderColor: accentCyan,
          borderRadius: radiusMode === 'sharp' ? '8px' : '9999px',
          boxShadow: cardShadow,
          color: textPrimary,
          fontFamily: theme.typography?.sans || theme.fontFamily,
        }}
        title={`PostPro Mini Ventana (${config.hotkey}) · Clic en el icono para desplegar · Arrastra para mover${
          isDimmed ? ` · Opacidad auto (${config.autoDimOpacityPercent}%)` : ''
        }`}
        className="relative group select-none border-2 w-[64px] h-[64px] flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        <div
          onClick={(e) => {
            if (e.defaultPrevented) return;
            // Compact click handled via onCompactPointerDown if drag logic provided; fallback if standalone without drag
            if (!onCompactPointerDown) {
              playClickSound(theme, soundsMuted);
              onToggleCollapse();
            }
          }}
          className="flex flex-col items-center justify-center pointer-events-none"
        >
          <PostProLogo
            size={38}
            logoStyle={theme.icons?.logoStyle || 'adaptive'}
            logoAnimation={theme.effects?.logoAnimation || 'none'}
          />
        </div>

        {/* Always on top indicator dot */}
        <span
          style={{
            backgroundColor: config.alwaysOnTop ? accentGreen : textMuted,
            boxShadow: config.alwaysOnTop ? `0 0 8px ${accentGreen}` : undefined,
          }}
          className="absolute bottom-1 right-1.5 w-2.5 h-2.5 rounded-full border border-black/80 pointer-events-none"
          title={config.alwaysOnTop ? 'Siempre encima activado' : 'Encima estándar'}
        />

        {/* Manual close button X */}
        <button
          type="button"
          data-eqw-no-drag="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onCloseManual();
          }}
          title="Cerrar Mini Ventana manualmente"
          style={{
            backgroundColor: bgVoid,
            borderColor: borderCol,
            color: textMuted,
            opacity: hoverCompact ? 1 : 0.72,
          }}
          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full border text-[10px] font-bold flex items-center justify-center hover:bg-rose-600 hover:text-white hover:border-rose-400 cursor-pointer transition-opacity shadow-md"
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <div
      onPointerEnter={() => {
        onHoverChange(true);
        onUserActivity();
      }}
      onPointerLeave={() => onHoverChange(false)}
      style={{
        backgroundColor: bgPanel,
        borderColor: accentCyan,
        borderRadius: cardRadius,
        boxShadow: cardShadow,
        color: textPrimary,
        fontFamily: theme.typography?.sans || theme.fontFamily,
      }}
      className="w-[344px] max-w-[calc(100vw-16px)] border-2 overflow-hidden select-none flex flex-col"
    >
      {/* DRAGGABLE HEADER — CLICK ON LOGO COLLAPSES BACK TO ICON */}
      <div
        onPointerDown={(e) => {
          onUserActivity();
          onDragPointerDown?.(e);
        }}
        style={{
          backgroundColor: bgElevated,
          borderColor: borderCol,
        }}
        className="px-2.5 py-2 border-b flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-eqw-no-drag="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              playClickSound(theme, soundsMuted);
              onToggleCollapse();
            }}
            title="Clic para compactar de nuevo al icono del programa"
            style={{
              backgroundColor: bgVoid,
              borderColor: accentCyan,
              borderRadius: btnRadius,
            }}
            className="w-9 h-9 border flex items-center justify-center shrink-0 cursor-pointer hover:scale-105 transition-transform"
          >
            <PostProLogo
              size={26}
              logoStyle={theme.icons?.logoStyle || 'adaptive'}
              logoAnimation={theme.effects?.logoAnimation || 'none'}
            />
          </button>
          <div className="min-w-0">
            <div
              className="text-[11px] font-extrabold truncate flex items-center gap-1"
              style={{ fontFamily: theme.typography?.display || theme.typography?.sans }}
            >
              <span>PostPro Quick Poster</span>
              {(pipActive || (standaloneElectron && config.alwaysOnTop)) && (
                <span
                  style={{ color: accentGreen, borderColor: `${accentGreen}66` }}
                  className="text-[8px] font-mono px-1 py-0.2 rounded border uppercase"
                >
                  TOP
                </span>
              )}
            </div>
            <div className="text-[9px] font-mono truncate" style={{ color: textMuted }}>
              Atajo: {config.hotkey} · Clic logo compacta
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0" data-eqw-no-drag="true">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              playClickSound(theme, soundsMuted);
              onToggleCollapse();
            }}
            title="Compactar a icono"
            style={{
              backgroundColor: bgVoid,
              borderColor: borderCol,
              color: accentCyan,
              borderRadius: btnRadius,
            }}
            className="px-1.5 py-1 border text-[10px] font-mono font-bold hover:opacity-90 cursor-pointer"
          >
            ▾
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onCloseManual();
            }}
            title="Cerrar Mini Ventana manualmente (reactivar con atajo o en Ventana)"
            style={{
              backgroundColor: bgVoid,
              borderColor: borderCol,
              color: textMuted,
              borderRadius: btnRadius,
            }}
            className="px-1.5 py-1 border text-[10px] font-mono font-bold hover:bg-rose-600 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* BODY CONTROLS */}
      <div className="p-2.5 space-y-2.5">
        {config.showTemplateSelector && (
          <div>
            <label
              className="block text-[9px] font-mono uppercase tracking-wider mb-1 font-bold"
              style={{ color: accentCyan }}
            >
              📄 Plantilla / Pestaña Abierta ({docs.length})
            </label>
            <select
              value={selectedDoc?.docId || ''}
              onChange={(e) => {
                onUserActivity();
                onSelectDoc(e.target.value);
              }}
              style={{
                backgroundColor: bgVoid,
                borderColor: borderCol,
                color: textPrimary,
                borderRadius: btnRadius,
              }}
              className="w-full border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer focus:outline-none"
            >
              {docs.map((doc) => (
                <option key={doc.docId} value={doc.docId}>
                  {doc.docName} · [{doc.templateName}]
                </option>
              ))}
            </select>
            {selectedDoc?.compiledTitle && (
              <div
                className="mt-1 text-[10px] font-mono truncate px-1"
                style={{ color: textMuted }}
                title={selectedDoc.compiledTitle}
              >
                {selectedDoc.compiledTitle}
              </div>
            )}
          </div>
        )}

        {/* PRIMARY COPY ACTIONS */}
        <div className="grid grid-cols-1 gap-1.5">
          {config.showCopyBbCode && (
            <button
              type="button"
              onClick={() =>
                void handleCopyValue(
                  'bbcode',
                  selectedDoc?.cleanBbCode || '',
                  'El BBCode compilado está vacío.',
                  `📋 BBCode copiado (${selectedDoc?.docName})`
                )
              }
              style={{
                backgroundColor: copiedKey === 'bbcode' ? accentGreen : accentCyan,
                color: '#06090f',
                borderRadius: btnRadius,
              }}
              className="w-full py-2 px-3 font-extrabold text-xs flex items-center justify-between gap-2 cursor-pointer transition-transform active:scale-[0.98]"
            >
              <span>{copiedKey === 'bbcode' ? '✔ BBCode Copiado al Portapapeles' : '📋 Copiar BBCode'}</span>
              <span className="text-[9px] font-mono opacity-80">
                {selectedDoc?.cleanBbCode ? `${selectedDoc.cleanBbCode.length} car.` : 'Vacío'}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            {config.showCopyTitle && (
              <button
                type="button"
                onClick={() =>
                  void handleCopyValue(
                    'title',
                    selectedDoc?.compiledTitle || '',
                    'El título compilado está vacío.',
                    `🏷️ Título copiado`
                  )
                }
                style={{
                  backgroundColor: bgVoid,
                  borderColor: copiedKey === 'title' ? accentGreen : accentMagenta,
                  color: copiedKey === 'title' ? accentGreen : textPrimary,
                  borderRadius: btnRadius,
                }}
                className="py-1.5 px-2 border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer hover:opacity-90"
              >
                <span>{copiedKey === 'title' ? '✔ Título' : '🏷️ Copiar Título'}</span>
              </button>
            )}

            {config.showCopyTechInfo && (
              <button
                type="button"
                onClick={() =>
                  void handleCopyValue(
                    'techinfo',
                    selectedDoc?.technicalInfo || '',
                    'Este documento aún no tiene Info Técnica / MediaInfo cargada.',
                    '🎞️ Info Técnica copiada'
                  )
                }
                style={{
                  backgroundColor: bgVoid,
                  borderColor: copiedKey === 'techinfo' ? accentGreen : accentCyan,
                  color: copiedKey === 'techinfo' ? accentGreen : textPrimary,
                  borderRadius: btnRadius,
                }}
                className="py-1.5 px-2 border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer hover:opacity-90"
              >
                <span>{copiedKey === 'techinfo' ? '✔ Info Téc.' : '🎞️ Info Técnica'}</span>
              </button>
            )}
          </div>
        </div>

        {/* CONFIGURABLE EXTRA ACTIONS */}
        {config.customActions && config.customActions.length > 0 && (
          <div className="pt-1 border-t space-y-1" style={{ borderColor: borderCol }}>
            <div className="text-[9px] font-mono uppercase" style={{ color: textMuted }}>
              Acciones Rápidas
            </div>
            <div className="flex flex-wrap gap-1">
              {config.customActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => void handleRunCustomAction(act)}
                  style={{
                    backgroundColor: bgVoid,
                    borderColor: copiedKey === act.id ? accentGreen : borderCol,
                    color: copiedKey === act.id ? accentGreen : textPrimary,
                    borderRadius: btnRadius,
                  }}
                  className="px-2 py-1 border text-[10px] font-mono font-semibold cursor-pointer hover:opacity-90"
                >
                  {copiedKey === act.id ? `✔ ${act.label}` : act.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ALWAYS ON TOP SWITCH + AUTO DIM HINT */}
        <div
          className="pt-2 border-t flex items-center justify-between gap-2"
          style={{ borderColor: borderCol }}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold truncate">
              📌 Encima de todas las apps
            </div>
            <div className="text-[8.5px] font-mono truncate" style={{ color: textMuted }}>
              Auto-opacidad {config.autoDimOpacityPercent}% tras {Math.round(config.autoDimDelaySec / 60 * 10) / 10}m compacto
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(config.alwaysOnTop)}
            onClick={() => {
              onUserActivity();
              onToggleAlwaysOnTop();
            }}
            style={{
              backgroundColor: config.alwaysOnTop ? `${accentGreen}33` : bgVoid,
              borderColor: config.alwaysOnTop ? accentGreen : borderCol,
            }}
            className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer"
          >
            <span
              style={{
                backgroundColor: config.alwaysOnTop ? accentGreen : textMuted,
              }}
              className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                config.alwaysOnTop ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   MAIN IN-APP & DOCUMENT PICTURE-IN-PICTURE WRAPPER
   ============================================================================ */
interface ExternalQuickWindowProps {
  openDocuments: OpenDocument[];
  activeDocId: string;
  templates: BbTemplate[];
  activeTheme: ThemePlugin;
  soundsMuted: boolean;
  config: ExternalQuickWindowConfig;
  visible: boolean;
  onSelectActiveDoc: (docId: string) => void;
  onUpdateConfig: (patch: Partial<ExternalQuickWindowConfig>) => void;
  onCloseManual: () => void;
  onToast: (
    msg: string,
    type?: 'info' | 'success' | 'warning' | 'error',
    options?: { silent?: boolean }
  ) => void;
}

export const ExternalQuickWindow: React.FC<ExternalQuickWindowProps> = ({
  openDocuments,
  activeDocId,
  templates,
  activeTheme,
  soundsMuted,
  config,
  visible,
  onSelectActiveDoc,
  onUpdateConfig,
  onCloseManual,
  onToast,
}) => {
  const [selectedDocId, setSelectedDocId] = useState(activeDocId);
  const [collapsed, setCollapsed] = useState(() => config.startCollapsed);
  const [isHovered, setIsHovered] = useState(false);
  const [isDimmed, setIsDimmed] = useState(false);
  const [lastActivityAt, setLastActivityAt] = useState(() => Date.now());
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [localPos, setLocalPos] = useState<{ x: number; y: number }>(() => {
    if (config.position) return config.position;
    if (typeof window !== 'undefined') {
      return {
        x: Math.max(16, window.innerWidth - 94),
        y: Math.max(76, Math.round(window.innerHeight * 0.2)),
      };
    }
    return { x: 24, y: 90 };
  });

  useEffect(() => {
    setSelectedDocId(activeDocId);
  }, [activeDocId]);

  useEffect(() => {
    if (config.position) {
      setLocalPos(config.position);
    }
  }, [config.position?.x, config.position?.y]);

  // Reset to configured startCollapsed each time it freshly becomes visible from disabled state
  const prevVisibleRef = useRef(visible);
  useEffect(() => {
    if (visible && !prevVisibleRef.current) {
      setCollapsed(config.startCollapsed);
      setIsDimmed(false);
      setLastActivityAt(Date.now());
    }
    prevVisibleRef.current = visible;
  }, [visible, config.startCollapsed]);

  const compiledDocs = useMemo(
    () => openDocuments.map((d) => compileDocumentForExternalOverlay(d, templates)),
    [openDocuments, templates]
  );

  // Auto-opacity timer when left in compact mode for > autoDimDelaySec (default 120s = 2 min)
  useEffect(() => {
    if (!visible || !collapsed || isHovered) {
      setIsDimmed(false);
      return;
    }
    const delayMs = Math.max(10, config.autoDimDelaySec || 120) * 1000;
    const elapsed = Date.now() - lastActivityAt;
    const remaining = Math.max(0, delayMs - elapsed);
    const id = window.setTimeout(() => {
      setIsDimmed(true);
    }, remaining);
    return () => window.clearTimeout(id);
  }, [visible, collapsed, isHovered, lastActivityAt, config.autoDimDelaySec]);

  // Keep position inside viewport bounds when expanding/resizing
  const clampToViewport = useCallback(
    (pos: { x: number; y: number }, isCollapsedNow: boolean): { x: number; y: number } => {
      if (typeof window === 'undefined') return pos;
      const w = isCollapsedNow ? 72 : 352;
      const h = isCollapsedNow ? 72 : 380;
      return {
        x: Math.max(8, Math.min(window.innerWidth - w, Math.round(pos.x))),
        y: Math.max(8, Math.min(window.innerHeight - h, Math.round(pos.y))),
      };
    },
    []
  );

  useEffect(() => {
    if (!visible) return;
    setLocalPos((prev) => clampToViewport(prev, collapsed));
  }, [visible, collapsed, clampToViewport]);

  useEffect(() => {
    const onResize = () => {
      setLocalPos((prev) => clampToViewport(prev, collapsed));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [collapsed, clampToViewport]);

  const closePipWindow = useCallback(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      try {
        pipWindowRef.current.close();
      } catch {
        // ignore
      }
    }
    pipWindowRef.current = null;
    setPipContainer(null);
  }, []);

  useEffect(() => {
    if (!visible) {
      closePipWindow();
    }
  }, [visible, closePipWindow]);

  useEffect(() => {
    return () => closePipWindow();
  }, [closePipWindow]);

  const openDocumentPipWindow = useCallback(async () => {
    const docPip = (
      window as unknown as {
        documentPictureInPicture?: {
          requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;

    if (!docPip || typeof docPip.requestWindow !== 'function') {
      return false;
    }

    try {
      const pipWin = await docPip.requestWindow({
        width: 360,
        height: 430,
      });

      // Clone document styles & active theme variables into PiP window
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          if (sheet.href) {
            const link = pipWin.document.createElement('link');
            link.rel = 'stylesheet';
            link.href = sheet.href;
            pipWin.document.head.appendChild(link);
          } else if (sheet.cssRules) {
            const style = pipWin.document.createElement('style');
            style.textContent = Array.from(sheet.cssRules)
              .map((r) => r.cssText)
              .join('\n');
            pipWin.document.head.appendChild(style);
          }
        } catch {
          // Cross-origin stylesheet ignored safely
        }
      });

      const rootStyle = pipWin.document.documentElement.style;
      for (const [k, val] of Object.entries(activeTheme.vars || {})) {
        rootStyle.setProperty(k, val);
      }
      pipWin.document.body.style.margin = '0';
      pipWin.document.body.style.padding = '8px';
      pipWin.document.body.style.backgroundColor = activeTheme.vars['--bg-void'] || '#0b0e14';
      pipWin.document.body.style.display = 'flex';
      pipWin.document.body.style.justifyContent = 'center';
      pipWin.document.body.style.alignItems = 'flex-start';

      const mount = pipWin.document.createElement('div');
      pipWin.document.body.appendChild(mount);

      pipWin.addEventListener('pagehide', () => {
        pipWindowRef.current = null;
        setPipContainer(null);
      });

      pipWindowRef.current = pipWin;
      setPipContainer(mount);
      setCollapsed(false);
      return true;
    } catch {
      return false;
    }
  }, [activeTheme]);

  const handleToggleAlwaysOnTop = async () => {
    const nextVal = !config.alwaysOnTop;
    onUpdateConfig({ alwaysOnTop: nextVal });

    if (isElectronAppEnvironment()) {
      onToast(
        nextVal
          ? '📌 Modo Siempre Encima de todas las apps activado'
          : 'Modo Siempre Encima desactivado',
        'info',
        { silent: true }
      );
      return;
    }

    if (nextVal) {
      const opened = await openDocumentPipWindow();
      if (opened) {
        onToast('📌 Ventana flotante externa activada por encima de todas las apps', 'success');
      } else {
        onToast(
          '📌 Modo Siempre Encima activado en pantalla (abre en ventana directa Chrome/Edge o App Windows para flotar fuera del navegador).',
          'info'
        );
      }
    } else {
      closePipWindow();
      onToast('Modo Siempre Encima desactivado', 'info', { silent: true });
    }
  };

  const handleHeaderDragPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-eqw-no-drag="true"], button, select, input')) return;
    const el = containerRef.current;
    if (!el) return;

    e.preventDefault();
    const rect = el.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    let latestPos = localPos;

    const onMove = (ev: PointerEvent) => {
      latestPos = clampToViewport(
        { x: ev.clientX - offsetX, y: ev.clientY - offsetY },
        collapsed
      );
      setLocalPos(latestPos);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onUpdateConfig({ position: latestPos });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleCompactPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-eqw-no-drag="true"], button')) return;
    const el = containerRef.current;
    if (!el) return;

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = el.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    let moved = false;
    let latestPos = localPos;

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (dist > 5) moved = true;
      if (moved) {
        latestPos = clampToViewport(
          { x: ev.clientX - offsetX, y: ev.clientY - offsetY },
          true
        );
        setLocalPos(latestPos);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLastActivityAt(Date.now());
      setIsDimmed(false);
      if (moved) {
        onUpdateConfig({ position: latestPos });
      } else {
        playClickSound(activeTheme, soundsMuted);
        setCollapsed(false);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // In Electron runtime, the actual floating OS window is rendered natively by electron-main.cjs
  // so we don't duplicate an in-app overlay when Electron handles it externally.
  if (!visible) return null;

  const sharedBody = (isInPip: boolean) => (
    <ExternalQuickWindowBody
      docs={compiledDocs}
      selectedDocId={selectedDocId}
      onSelectDoc={(id) => {
        setSelectedDocId(id);
        onSelectActiveDoc(id);
      }}
      theme={activeTheme}
      soundsMuted={soundsMuted}
      config={config}
      collapsed={isInPip ? false : collapsed}
      isDimmed={isDimmed}
      pipActive={isInPip}
      onToggleCollapse={() => {
        setLastActivityAt(Date.now());
        setIsDimmed(false);
        if (isInPip) {
          closePipWindow();
          setCollapsed(true);
        } else {
          setCollapsed((c) => !c);
        }
      }}
      onToggleAlwaysOnTop={() => void handleToggleAlwaysOnTop()}
      onCloseManual={() => {
        closePipWindow();
        onCloseManual();
      }}
      onDragPointerDown={isInPip ? undefined : handleHeaderDragPointerDown}
      onCompactPointerDown={isInPip ? undefined : handleCompactPointerDown}
      onUserActivity={() => {
        setLastActivityAt(Date.now());
        setIsDimmed(false);
      }}
      onHoverChange={setIsHovered}
      onFeedbackToast={onToast}
    />
  );

  if (pipContainer) {
    return createPortal(sharedBody(true), pipContainer);
  }

  return (
    <div
      ref={containerRef}
      style={{
        left: `${localPos.x}px`,
        top: `${localPos.y}px`,
      }}
      className="fixed z-[9990] pointer-events-auto"
    >
      {sharedBody(false)}
    </div>
  );
};
