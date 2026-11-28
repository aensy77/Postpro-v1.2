import React, { useEffect, useMemo, useState } from 'react';
import type { ImportedGameItem, UserConfig } from '../types';
import { searchGamesCatalogFromApis } from '../utils/apiClient';

interface GameDashboardProps {
  open: boolean;
  onClose: () => void;
  config: UserConfig;
  importedGames: ImportedGameItem[];
  onAddImportedGames: (games: ImportedGameItem[]) => void;
  onRemoveImportedGame: (id: string) => void;
  onClearImportedGames?: () => void;
  onApplyGameToActiveDoc: (game: ImportedGameItem) => void;
  onOpenGameModal?: () => void;
  initialQuery?: string;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

type AssetFocusMode = 'all' | 'cover' | 'logo' | 'banner';

const SOURCE_BADGE_CLASS: Record<string, string> = {
  TheGamesDB: 'bg-cyberGreen/20 border-cyberGreen/60 text-cyberGreen',
  RAWG: 'bg-cyberCyan/20 border-cyberCyan/60 text-cyberCyan',
  IGDB: 'bg-cyberPurple/25 border-cyberPurple/60 text-purple-300',
  SteamGridDB: 'bg-cyberMagenta/20 border-cyberMagenta/60 text-cyberMagenta',
};

export const GameDashboard: React.FC<GameDashboardProps> = ({
  open,
  onClose,
  config,
  importedGames,
  onAddImportedGames,
  onRemoveImportedGame,
  onClearImportedGames,
  onApplyGameToActiveDoc,
  onOpenGameModal,
  initialQuery = '',
  onToast,
}) => {
  const [importQuery, setImportQuery] = useState(initialQuery);
  const [importSource, setImportSource] = useState<'all' | 'thegamesdb' | 'rawg' | 'igdb'>('all');
  const [artworkProvider, setArtworkProvider] = useState<'auto' | 'thegamesdb' | 'rawg' | 'igdb'>(
    config.preferredGameArtworkProvider || 'thegamesdb'
  );
  const [importing, setImporting] = useState(false);

  const [filterText, setFilterText] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | string>('all');
  const [assetMode, setAssetMode] = useState<AssetFocusMode>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialQuery && !importQuery) {
      setImportQuery(initialQuery);
    }
  }, [open, initialQuery, importQuery]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const availableSources = useMemo(() => {
    const set = new Set<string>();
    for (const g of importedGames) {
      if (g.sourceApi) set.add(g.sourceApi);
    }
    return Array.from(set);
  }, [importedGames]);

  const filteredGames = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return importedGames.filter((g) => {
      if (sourceFilter !== 'all' && g.sourceApi !== sourceFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.developer.toLowerCase().includes(q) ||
        g.platform.toLowerCase().includes(q) ||
        g.year.includes(q)
      );
    });
  }, [importedGames, filterText, sourceFilter]);

  const selectedGame = useMemo(
    () => importedGames.find((g) => g.id === selectedId) || filteredGames[0] || null,
    [importedGames, filteredGames, selectedId]
  );

  if (!open) return null;

  const handleImportFromApis = async () => {
    const q = importQuery.trim();
    if (!q) {
      onToast('Escribe el nombre de un videojuego para importar desde las APIs.', 'warning');
      return;
    }
    setImporting(true);
    const res = await searchGamesCatalogFromApis(
      q,
      config,
      importSource,
      artworkProvider === 'auto' ? undefined : artworkProvider
    );
    setImporting(false);
    if (!res.ok || res.items.length === 0) {
      onToast(res.error || 'No se encontraron videojuegos para importar.', 'warning');
      return;
    }
    onAddImportedGames(res.items);
    setSelectedId(res.items[0].id);
    onToast(`✔ ${res.items.length} videojuego(s) importado(s) al GameDashboard.`, 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] flex flex-col bg-panel border border-cyberCyan/40 rounded-2xl shadow-2xl overflow-hidden text-slate-200">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-elevated border-b border-cyberBorder">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyberCyan/15 border border-cyberCyan/50 flex items-center justify-center text-xl shrink-0">
              🕹️
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white tracking-wide truncate">
                  GameDashboard — Galería de Videojuegos Importados
                </h2>
                <span className="px-2 py-0.5 rounded bg-cyberCyan/15 border border-cyberCyan/50 font-mono text-[10px] font-bold text-cyberCyan tabular-nums shrink-0">
                  {importedGames.length} títulos
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Visualiza carátulas, logotipos y banners importados de TheGamesDB, RAWG e IGDB y aplícalos al documento activo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenGameModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGameModal();
                }}
                className="px-3 py-1.5 rounded-lg bg-void hover:bg-panel border border-cyberBorder hover:border-cyberCyan text-xs font-bold text-slate-200 hover:text-cyberCyan cursor-pointer transition-colors"
              >
                ⚙️ Gestor / Chipeo
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-void hover:bg-red-500/20 border border-cyberBorder hover:border-red-500/60 text-slate-400 hover:text-red-300 flex items-center justify-center cursor-pointer transition-colors"
              title="Cerrar GameDashboard"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Import & Filter Toolbar */}
        <div className="px-5 py-3 bg-void/70 border-b border-cyberBorder space-y-2.5">
          {/* Import row */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[220px] flex items-center gap-2">
              <input
                type="text"
                value={importQuery}
                onChange={(e) => setImportQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleImportFromApis();
                }}
                placeholder="Importar juego desde APIs (ej. Elden Ring, Hollow Knight, GTA V)..."
                className="flex-1 px-3 py-2 rounded-xl bg-panel border border-cyberBorder text-xs text-white focus:outline-none focus:border-cyberCyan"
              />
              <select
                value={importSource}
                onChange={(e) =>
                  setImportSource(e.target.value as 'all' | 'thegamesdb' | 'rawg' | 'igdb')
                }
                title="Fuente de metadatos de videojuegos"
                className="px-2.5 py-2 rounded-xl bg-panel border border-cyberBorder text-xs text-slate-200 font-mono focus:outline-none focus:border-cyberCyan"
              >
                <option value="all">Todas las APIs</option>
                <option value="thegamesdb">TheGamesDB</option>
                <option value="rawg">RAWG API</option>
                <option value="igdb">IGDB API</option>
              </select>
              <select
                value={artworkProvider}
                onChange={(e) =>
                  setArtworkProvider(e.target.value as 'auto' | 'thegamesdb' | 'rawg' | 'igdb')
                }
                title="Proveedor prioritario de Artworks (Carátulas, ClearLogos y Banners)"
                className="px-2.5 py-2 rounded-xl bg-panel border border-amber-400/50 text-xs text-amber-300 font-mono font-bold focus:outline-none focus:border-amber-400"
              >
                <option value="thegamesdb">🎨 Artworks: TheGamesDB</option>
                <option value="rawg">🎨 Artworks: RAWG</option>
                <option value="igdb">🎨 Artworks: IGDB</option>
                <option value="auto">🎨 Artworks: Según API</option>
              </select>
              <button
                type="button"
                onClick={() => void handleImportFromApis()}
                disabled={importing}
                className="neon-btn-cyan px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {importing ? '⏳ Importando...' : '⚡ Importar a Cuadrícula'}
              </button>
            </div>
          </div>

          {/* Filter & Asset view mode row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filtrar importados..."
                className="w-44 px-2.5 py-1 rounded-lg bg-panel border border-cyberBorder text-[11px] text-slate-200 focus:outline-none focus:border-cyberCyan"
              />
              <button
                type="button"
                onClick={() => setSourceFilter('all')}
                className={`px-2 py-1 rounded-lg border font-mono text-[10px] font-bold cursor-pointer ${
                  sourceFilter === 'all'
                    ? 'bg-cyberCyan/20 border-cyberCyan text-cyberCyan'
                    : 'bg-panel border-cyberBorder text-slate-400 hover:text-slate-200'
                }`}
              >
                Todos ({importedGames.length})
              </button>
              {availableSources.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`px-2 py-1 rounded-lg border font-mono text-[10px] font-bold cursor-pointer ${
                    sourceFilter === src
                      ? 'bg-cyberCyan/20 border-cyberCyan text-cyberCyan'
                      : 'bg-panel border-cyberBorder text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {src} ({importedGames.filter((g) => g.sourceApi === src).length})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono text-slate-400 uppercase">Vista de Arte:</span>
              {(
                [
                  ['all', 'Todo'],
                  ['cover', 'Carátulas'],
                  ['logo', 'Logotipos'],
                  ['banner', 'Banners'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setAssetMode(mode)}
                  className={`px-2 py-1 rounded-lg border font-mono text-[10px] font-bold cursor-pointer ${
                    assetMode === mode
                      ? 'bg-cyberMagenta/20 border-cyberMagenta text-cyberMagenta'
                      : 'bg-panel border-cyberBorder text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
              {importedGames.length > 0 && onClearImportedGames && (
                <button
                  type="button"
                  onClick={onClearImportedGames}
                  className="ml-1 px-2 py-1 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 font-mono text-[10px] font-bold cursor-pointer"
                  title="Vaciar cuadrícula de importados"
                >
                  🗑️ Limpiar
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Grid Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {filteredGames.length === 0 ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center border border-dashed border-cyberBorder rounded-2xl bg-void/40 p-8">
              <div className="text-4xl mb-3">🎮</div>
              <h3 className="text-sm font-extrabold text-white mb-1">
                {importedGames.length === 0
                  ? 'Aún no hay videojuegos importados en tu cuadrícula'
                  : 'Ningún videojuego coincide con el filtro actual'}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mb-4">
                Escribe el título de un juego arriba y pulsa{' '}
                <span className="text-cyberCyan font-bold">Importar a Cuadrícula</span> para traer sus carátulas, logotipos y banners desde TheGamesDB, RAWG e IGDB.
              </p>
              {importedGames.length === 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {['Elden Ring', 'Resident Evil 4', 'Hollow Knight', 'Cyberpunk 2077'].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={async () => {
                        setImportQuery(sample);
                        setImporting(true);
                        const res = await searchGamesCatalogFromApis(sample, config, importSource);
                        setImporting(false);
                        if (res.ok && res.items.length > 0) {
                          onAddImportedGames(res.items);
                          setSelectedId(res.items[0].id);
                          onToast(`✔ ${res.items.length} resultado(s) de "${sample}" importados.`, 'success');
                        } else {
                          onToast(res.error || 'No se encontraron resultados.', 'warning');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-elevated hover:bg-panel border border-cyberBorder hover:border-cyberCyan text-[11px] font-mono text-cyberCyan cursor-pointer transition-colors"
                    >
                      + Buscar "{sample}"
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGames.map((game) => {
                const isSelected = selectedGame?.id === game.id;
                const badgeCls =
                  SOURCE_BADGE_CLASS[game.sourceApi] ||
                  'bg-elevated border-cyberBorder text-slate-300';

                return (
                  <div
                    key={game.id}
                    onClick={() => setSelectedId(game.id)}
                    className={`group flex flex-col rounded-2xl border overflow-hidden cursor-pointer transition-all bg-elevated/85 ${
                      isSelected
                        ? 'border-cyberCyan ring-2 ring-cyberCyan/35 shadow-[0_0_24px_rgba(0,240,255,0.18)]'
                        : 'border-cyberBorder hover:border-cyberCyan/50'
                    }`}
                  >
                    {/* Banner Header */}
                    {(assetMode === 'all' || assetMode === 'banner') && (
                      <div
                        className={`relative w-full overflow-hidden bg-void ${
                          assetMode === 'banner' ? 'h-40' : 'h-24'
                        }`}
                      >
                        <img
                          src={game.bannerUrl || game.coverUrl}
                          alt={`Banner ${game.name}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
                        <div className="absolute top-2 left-2 flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded border font-mono text-[9px] font-extrabold ${badgeCls}`}
                          >
                            {game.sourceApi}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/10 font-mono text-[9px] text-slate-200">
                            BANNER
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveImportedGame(game.id);
                          }}
                          title="Quitar del GameDashboard"
                          className="absolute top-2 right-2 w-6 h-6 rounded-md bg-black/70 hover:bg-red-500/80 text-slate-300 hover:text-white text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    {/* Cover & Logo Showcase */}
                    <div className="p-3.5 flex-1 flex flex-col gap-3">
                      <div className="flex items-start gap-3">
                        {(assetMode === 'all' || assetMode === 'cover') && (
                          <div
                            className={`relative shrink-0 rounded-xl overflow-hidden border border-cyberBorder bg-void ${
                              assetMode === 'cover' ? 'w-28 h-40' : 'w-20 h-28'
                            }`}
                          >
                            <img
                              src={game.coverUrl}
                              alt={`Carátula ${game.name}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/75 font-mono text-[8px] font-bold text-cyberCyan">
                              CARÁTULA
                            </span>
                          </div>
                        )}

                        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-xs font-extrabold text-white leading-snug line-clamp-2">
                              {game.name}
                            </h3>
                            {isSelected && (
                              <span className="px-1.5 py-0.5 rounded bg-cyberCyan/20 border border-cyberCyan text-cyberCyan font-mono text-[9px] font-bold shrink-0">
                                ✔
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                            <span className="px-1.5 py-0.5 rounded bg-void border border-cyberBorder text-cyberGreen">
                              {game.year || '2024'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-void border border-cyberBorder text-slate-300 truncate max-w-[140px]">
                              {game.genre}
                            </span>
                          </div>

                          <div className="text-[10px] text-slate-400 truncate">
                            <span className="text-slate-500">Dev:</span> {game.developer}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            <span className="text-slate-500">Plat:</span> {game.platform}
                          </div>

                          {/* Logo Strip */}
                          {(assetMode === 'all' || assetMode === 'logo') && (
                            <div
                              className={`mt-1 rounded-lg bg-void/90 border border-cyberBorder px-2 py-1 flex items-center justify-between gap-2 ${
                                assetMode === 'logo' ? 'h-20' : 'h-10'
                              }`}
                            >
                              <img
                                src={game.logoUrl}
                                alt={`Logo ${game.name}`}
                                referrerPolicy="no-referrer"
                                className="max-h-full max-w-[80%] object-contain"
                              />
                              <span className="font-mono text-[8px] text-slate-500 shrink-0">
                                LOGO
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="mt-auto pt-2 border-t border-cyberBorder/60 flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] text-slate-500">
                          {assetMode === 'banner' ? game.sourceApi : 'Carátula · Logo · Banner'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onApplyGameToActiveDoc(game);
                            onClose();
                          }}
                          className="px-3 py-1 rounded-lg bg-cyberCyan/15 hover:bg-cyberCyan/30 border border-cyberCyan/60 text-cyberCyan font-mono text-[10px] font-extrabold cursor-pointer transition-colors"
                        >
                          ⚡ Aplicar al Post
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Bottom Selected Game Action Bar */}
        {selectedGame && (
          <div className="px-5 py-3 bg-elevated border-t border-cyberBorder flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={selectedGame.coverUrl}
                alt={selectedGame.name}
                referrerPolicy="no-referrer"
                className="w-10 h-12 rounded-lg object-cover border border-cyberCyan/50 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white truncate">
                  Seleccionado: {selectedGame.name} ({selectedGame.year})
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {selectedGame.developer} · {selectedGame.genre} · {selectedGame.platform}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-void hover:bg-panel border border-cyberBorder text-xs font-bold text-slate-300 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyGameToActiveDoc(selectedGame);
                  onClose();
                }}
                className="neon-btn-cyan px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
              >
                🚀 Aplicar Datos Automáticamente al Documento
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
