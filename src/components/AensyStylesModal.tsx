import React, { useEffect, useMemo, useState } from 'react';
import type {
  AensyCategoryId,
  AensyTemplatePreset,
  MediaContext,
  ThemePlugin,
} from '../types';
import {
  AENSY_CATEGORIES,
  AENSY_PRESETS,
  assembleAensyPreset,
} from '../data/aensyTemplates';
import { MEDIA_SCENARIOS } from '../data/defaults';
import {
  applySiteStructureToBbCode,
  compileTemplateText,
  renderBbCodeNodes,
  toCleanBbCode,
} from '../utils/bbcode';
import { playThemeSound } from '../utils/themeSounds';

interface AensyStylesModalProps {
  open: boolean;
  initialSite: 'identi' | 'zinfinal';
  activeTheme: ThemePlugin;
  soundsMuted?: boolean;
  activeDocContext: MediaContext;
  onClose: () => void;
  onApplyPreset: (
    payload: {
      preset: AensyTemplatePreset;
      titlePattern: string;
      bodyPattern: string;
      customTemplateName?: string;
    },
    mode: 'apply-current' | 'new-tab' | 'save-only' | 'apply-and-folder'
  ) => void;
}

export const AensyStylesModal: React.FC<AensyStylesModalProps> = ({
  open,
  initialSite,
  activeTheme,
  soundsMuted = false,
  activeDocContext,
  onClose,
  onApplyPreset,
}) => {
  const [site, setSite] = useState<'identi' | 'zinfinal'>(initialSite);
  const [categoryId, setCategoryId] = useState<AensyCategoryId>('anime');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [enabledSectionsByPreset, setEnabledSectionsByPreset] = useState<Record<string, string[]>>({});
  const [previewTab, setPreviewTab] = useState<'rendered' | 'bbcode' | 'vars'>('rendered');
  const [previewWithActiveDoc, setPreviewWithActiveDoc] = useState<boolean>(true);
  const [customSaveName, setCustomSaveName] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setSite(initialSite);
    playThemeSound('modal', activeTheme, soundsMuted);
  }, [open, initialSite]);

  const variantsForSiteAndCat = useMemo(
    () => AENSY_PRESETS.filter((p) => p.site === site && p.categoryId === categoryId),
    [site, categoryId]
  );

  useEffect(() => {
    if (variantsForSiteAndCat.length === 0) return;
    const exists = variantsForSiteAndCat.some((v) => v.id === selectedPresetId);
    if (!exists) {
      setSelectedPresetId(variantsForSiteAndCat[0].id);
    }
  }, [variantsForSiteAndCat, selectedPresetId]);

  const selectedPreset = useMemo(
    () =>
      variantsForSiteAndCat.find((v) => v.id === selectedPresetId) ||
      variantsForSiteAndCat[0] ||
      AENSY_PRESETS[0],
    [variantsForSiteAndCat, selectedPresetId]
  );

  useEffect(() => {
    if (!selectedPreset) return;
    setCustomSaveName(`${selectedPreset.site === 'identi' ? 'Identi' : 'Zinfinal'} · ${selectedPreset.name}`);
  }, [selectedPreset?.id]);

  const activeSectionSet = useMemo(() => {
    const saved = enabledSectionsByPreset[selectedPreset.id];
    if (saved) return new Set(saved);
    return new Set(
      selectedPreset.sections.filter((s) => s.defaultEnabled || s.required).map((s) => s.id)
    );
  }, [enabledSectionsByPreset, selectedPreset]);

  const assembled = useMemo(
    () => assembleAensyPreset(selectedPreset, activeSectionSet),
    [selectedPreset, activeSectionSet]
  );

  const previewContext = useMemo<MediaContext>(() => {
    if (previewWithActiveDoc) return activeDocContext;
    const scenarioKey = selectedPreset.suggestedMediaScenario || 'movie';
    return MEDIA_SCENARIOS[scenarioKey] || activeDocContext;
  }, [previewWithActiveDoc, activeDocContext, selectedPreset.suggestedMediaScenario]);

  const compiledPreviewTitle = useMemo(
    () => compileTemplateText(assembled.titlePattern, previewContext),
    [assembled.titlePattern, previewContext]
  );

  const compiledPreviewBb = useMemo(() => {
    const structured = applySiteStructureToBbCode(
      assembled.bodyPattern,
      selectedPreset.site,
      previewContext
    );
    return toCleanBbCode(compileTemplateText(structured, previewContext));
  }, [assembled.bodyPattern, selectedPreset.site, previewContext]);

  const renderedPreviewNodes = useMemo(
    () =>
      renderBbCodeNodes(compiledPreviewBb, `aensy-prev-${selectedPreset.id}`, {
        site: selectedPreset.site,
        context: previewContext,
      }),
    [compiledPreviewBb, selectedPreset.id, selectedPreset.site, previewContext]
  );

  if (!open) return null;

  const setPresetSections = (nextIds: string[]) => {
    setEnabledSectionsByPreset((prev) => ({
      ...prev,
      [selectedPreset.id]: nextIds,
    }));
  };

  const handleToggleSection = (sectionId: string, required?: boolean) => {
    if (required) return;
    playThemeSound('click', activeTheme, soundsMuted);
    const next = new Set(activeSectionSet);
    if (next.has(sectionId)) next.delete(sectionId);
    else next.add(sectionId);
    setPresetSections(Array.from(next));
  };

  const handleEnableAll = () => {
    playThemeSound('click', activeTheme, soundsMuted);
    setPresetSections(selectedPreset.sections.map((s) => s.id));
  };

  const handleMinimalEssential = () => {
    playThemeSound('click', activeTheme, soundsMuted);
    const essentialIds = new Set([
      'header_title',
      'poster',
      'sinopsis',
      'tech_specs',
      'tech_q1',
      'tech_v1',
      'tech_s1',
      'audio_info',
      'single_format',
      'ost_info',
      'info_artista',
      'requisitos_sistema',
      'tech_col1',
      'tech_am_1',
      'enlaces',
      'password',
    ]);
    setPresetSections(
      selectedPreset.sections
        .filter((s) => s.required || essentialIds.has(s.id))
        .map((s) => s.id)
    );
  };

  const handleResetDefault = () => {
    playThemeSound('click', activeTheme, soundsMuted);
    setEnabledSectionsByPreset((prev) => {
      const clone = { ...prev };
      delete clone[selectedPreset.id];
      return clone;
    });
  };

  const handleTriggerApply = (
    mode: 'apply-current' | 'new-tab' | 'save-only' | 'apply-and-folder'
  ) => {
    playThemeSound('success', activeTheme, soundsMuted);
    onApplyPreset(
      {
        preset: selectedPreset,
        titlePattern: assembled.titlePattern,
        bodyPattern: assembled.bodyPattern,
        customTemplateName: customSaveName.trim() || undefined,
      },
      mode
    );
    if (mode !== 'save-only') onClose();
  };

  const enabledCount = selectedPreset.sections.filter(
    (s) => s.required || activeSectionSet.has(s.id)
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Aensy Styles Plantillas"
    >
      <div className="bg-panel border-2 border-cyberCyan/75 rounded-2xl w-full max-w-6xl h-[90vh] max-h-[860px] shadow-[0_24px_72px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <header className="px-5 py-3.5 bg-elevated border-b border-cyberBorder flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-white tracking-tight truncate">
              Aensy Styles Plantillas
            </h2>
            <p className="text-xs text-slate-400 truncate">
              Biblioteca modular por página y categoría · Activa o desactiva cada sección antes de generar
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Selector de Página: Identi / Zinfinal */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-void border border-cyberBorder">
              {(
                [
                  ['zinfinal', 'Zinfinal'],
                  ['identi', 'Identi'],
                ] as const
              ).map(([key, label]) => {
                const active = site === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      playThemeSound('tab', activeTheme, soundsMuted);
                      setSite(key);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                      active
                        ? key === 'identi'
                          ? 'bg-[#80ffea]/20 text-[#80ffea] border border-[#80ffea]/60'
                          : 'bg-[#3366ff]/25 text-cyberCyan border border-cyberCyan/60'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playThemeSound('click', activeTheme, soundsMuted);
                onClose();
              }}
              aria-label="Cerrar ventana"
              className="w-8 h-8 rounded-xl bg-void hover:bg-panel border border-cyberBorder hover:border-cyberCyan text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Barra de las 7 Categorías */}
        <nav
          aria-label="Categorías de plantillas"
          className="px-5 py-2.5 bg-void/80 border-b border-cyberBorder flex items-center gap-1.5 overflow-x-auto shrink-0"
        >
          {AENSY_CATEGORIES.map((cat) => {
            const count = AENSY_PRESETS.filter(
              (p) => p.site === site && p.categoryId === cat.id
            ).length;
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  playThemeSound('tab', activeTheme, soundsMuted);
                  setCategoryId(cat.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors border ${
                  active
                    ? 'bg-panel border-cyberCyan text-cyberCyan shadow-sm'
                    : 'bg-transparent border-transparent text-slate-300 hover:text-white hover:bg-panel/60'
                }`}
              >
                <span>{cat.label}</span>
                <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Cuerpo Principal 3 Columnas: Variantes | Interruptores de Secciones | Vista Previa */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Columna 1: Variantes de la Categoría */}
          <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-cyberBorder bg-void/45 flex flex-col min-h-0 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-cyberBorder/80 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300">
                Variantes ({variantsForSiteAndCat.length})
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {site === 'identi' ? 'Identi' : 'Zinfinal'}
              </span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {variantsForSiteAndCat.map((variant) => {
                const isSelected = variant.id === selectedPreset.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      playThemeSound('click', activeTheme, soundsMuted);
                      setSelectedPresetId(variant.id);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-elevated border-cyberCyan shadow-[0_0_0_1px_rgba(0,240,255,0.25)]'
                        : 'bg-panel/60 border-cyberBorder hover:border-slate-500 hover:bg-panel'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold leading-snug ${
                          isSelected ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {variant.name}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                        {variant.sections.length} seg
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="text-[11px] text-cyberCyan/90 truncate">
                        {variant.subtitle}
                      </div>
                      {variant.multiFile && (
                        <span className="text-[9px] font-mono font-bold text-cyberGreen bg-cyberGreen/10 border border-cyberGreen/40 rounded px-1.5 py-0.5 shrink-0">
                          Carpeta
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                      {variant.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Columna 2: Sectorización e Interruptores */}
          <section className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-cyberBorder bg-panel/40 flex flex-col min-h-0 overflow-hidden">
            <div className="px-4 py-2.5 bg-elevated/50 border-b border-cyberBorder flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  Sectorización de Secciones
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {enabledCount} de {selectedPreset.sections.length} partes activas
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleEnableAll}
                  className="px-2 py-1 rounded bg-void hover:bg-elevated border border-cyberBorder hover:border-cyberCyan text-[10px] font-mono text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={handleMinimalEssential}
                  className="px-2 py-1 rounded bg-void hover:bg-elevated border border-cyberBorder hover:border-cyberCyan text-[10px] font-mono text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Esencial
                </button>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="px-2 py-1 rounded bg-void hover:bg-elevated border border-cyberBorder hover:border-cyberCyan text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {selectedPreset.sections.map((section, idx) => {
                const isOn = Boolean(section.required || activeSectionSet.has(section.id));
                return (
                  <div
                    key={section.id}
                    className={`rounded-xl border p-3 transition-colors flex items-start justify-between gap-3 ${
                      isOn
                        ? 'bg-elevated/85 border-cyberBorder'
                        : 'bg-void/50 border-cyberBorder/50 opacity-70'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span className="truncate">{section.label}</span>
                        {section.required && (
                          <span className="font-mono text-[10px] text-cyberCyan shrink-0">
                            · Base
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {section.description}
                      </p>
                      {section.varsUsed.length > 0 && (
                        <div className="text-[10px] font-mono text-cyberCyan/80 truncate">
                          {section.varsUsed.map((v) => `{{${v}}}`).join(' · ')}
                        </div>
                      )}
                    </div>

                    {/* Interruptor ON / OFF */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      aria-label={`Activar o desactivar ${section.label}`}
                      disabled={section.required}
                      onClick={() => handleToggleSection(section.id, section.required)}
                      className={`relative w-11 h-6 rounded-full border transition-colors shrink-0 mt-0.5 flex items-center px-0.5 ${
                        section.required
                          ? 'cursor-not-allowed opacity-70'
                          : 'cursor-pointer'
                      } ${
                        isOn
                          ? 'bg-cyberGreen/25 border-cyberGreen'
                          : 'bg-void border-cyberBorder hover:border-slate-500'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full transition-transform ${
                          isOn
                            ? 'translate-x-5 bg-cyberGreen'
                            : 'translate-x-0 bg-slate-500'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Columna 3: Vista Previa en Vivo & Código con Variables */}
          <section className="lg:col-span-5 bg-void flex flex-col min-h-0 overflow-hidden">
            <div className="px-4 py-2 bg-elevated/70 border-b border-cyberBorder flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-void border border-cyberBorder">
                {(
                  [
                    ['rendered', 'Vista Previa'],
                    ['vars', 'Plantilla ({{vars}})'],
                    ['bbcode', 'BBCode Compilado'],
                  ] as const
                ).map(([tabKey, tabLabel]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      playThemeSound('tab', activeTheme, soundsMuted);
                      setPreviewTab(tabKey);
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap transition-colors ${
                      previewTab === tabKey
                        ? 'bg-panel text-cyberCyan font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tabLabel}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  playThemeSound('click', activeTheme, soundsMuted);
                  setPreviewWithActiveDoc((v) => !v);
                }}
                className="px-2.5 py-1 rounded-lg bg-panel hover:bg-elevated border border-cyberBorder text-[10px] font-mono text-slate-300 hover:text-cyberCyan cursor-pointer whitespace-nowrap"
                title="Alternar entre los datos reales de tu post actual o datos de ejemplo"
              >
                {previewWithActiveDoc ? 'Datos: Post Actual' : 'Datos: Ejemplo'}
              </button>
            </div>

            <div className="px-4 py-2 bg-panel/50 border-b border-cyberBorder/70 flex items-center justify-between gap-2 text-xs shrink-0">
              <span className="font-mono text-[10px] text-slate-400 uppercase shrink-0">
                Título:
              </span>
              <span className="font-semibold text-white truncate flex-1">
                {previewTab === 'vars' ? assembled.titlePattern : compiledPreviewTitle}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 text-xs text-slate-200 leading-relaxed select-text">
              {previewTab === 'rendered' ? (
                renderedPreviewNodes
              ) : previewTab === 'vars' ? (
                <pre className="font-mono text-[11px] text-cyberCyan whitespace-pre-wrap break-words leading-relaxed">
                  {assembled.bodyPattern}
                </pre>
              ) : (
                <pre className="font-mono text-[11px] text-cyberGreen whitespace-pre-wrap break-words leading-relaxed">
                  {compiledPreviewBb}
                </pre>
              )}
            </div>
          </section>
        </div>

        {/* Barra Inferior de Acciones */}
        <footer className="px-5 py-3 bg-elevated border-t border-cyberBorder flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <label
              htmlFor="aensy-save-name"
              className="text-[11px] font-mono text-slate-400 shrink-0 hidden sm:inline"
            >
              Nombre:
            </label>
            <input
              id="aensy-save-name"
              type="text"
              value={customSaveName}
              onChange={(e) => setCustomSaveName(e.target.value)}
              placeholder="Nombre al guardar plantilla..."
              className="bg-void text-white font-mono text-xs rounded-xl px-3 py-1.5 border border-cyberBorder focus:outline-none focus:border-cyberCyan w-full max-w-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleTriggerApply('save-only')}
              className="px-3.5 py-2 rounded-xl bg-void hover:bg-panel border border-cyberBorder hover:border-cyberCyan text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              Guardar en Gestor
            </button>
            <button
              type="button"
              onClick={() => handleTriggerApply('new-tab')}
              className="px-3.5 py-2 rounded-xl bg-panel hover:bg-void border border-cyberGreen/60 text-cyberGreen font-bold text-xs cursor-pointer whitespace-nowrap"
            >
              + Nuevo Post con Plantilla
            </button>
            {selectedPreset.multiFile && (
              <button
                type="button"
                onClick={() => handleTriggerApply('apply-and-folder')}
                className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/70 text-amber-300 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                title="Aplica esta plantilla y abre inmediatamente toda la carpeta de medios para análisis y automatización por lote"
              >
                📁 Aplicar y Abrir Carpeta
              </button>
            )}
            <button
              type="button"
              onClick={() => handleTriggerApply('apply-current')}
              className="neon-btn-cyan px-4 py-2 rounded-xl font-extrabold text-xs cursor-pointer whitespace-nowrap"
            >
              Aplicar al Post Actual
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
