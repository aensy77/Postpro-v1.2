import React, { useEffect, useState } from 'react';
import type { ThemePlugin } from '../types';
import {
  ASSOCIATED_APP_EXTENSIONS,
  buildWindowsIconsBundleZip,
  type GeneratedWinIconAsset,
  type GeneratedWindowsIconPack,
  generateThemeWindowsIconPack,
  syncThemeWindowsIconsToBackend,
} from '../utils/windowsIconGenerator';

interface WindowsIconsPanelProps {
  themes: ThemePlugin[];
  activeThemeId: string;
  onToast: (
    msg: string,
    type?: 'info' | 'success' | 'warning' | 'error',
    options?: { silent?: boolean }
  ) => void;
}

export const WindowsIconsPanel: React.FC<WindowsIconsPanelProps> = ({
  themes,
  activeThemeId,
  onToast,
}) => {
  const [selectedThemeId, setSelectedThemeId] = useState<string>(activeThemeId);
  const [pack, setPack] = useState<GeneratedWindowsIconPack | null>(null);
  const [generating, setGenerating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncInfo, setLastSyncInfo] = useState<{
    themeName: string;
    platform?: string;
    registryApplied?: boolean;
    savedDir?: string;
  } | null>(null);

  useEffect(() => {
    setSelectedThemeId(activeThemeId);
  }, [activeThemeId]);

  const targetTheme = themes.find((t) => t.id === selectedThemeId) || themes[0];

  useEffect(() => {
    let cancelled = false;
    if (!targetTheme) return;
    setGenerating(true);
    generateThemeWindowsIconPack(targetTheme)
      .then((res) => {
        if (!cancelled) setPack(res);
      })
      .catch((err) => {
        if (!cancelled) {
          onToast(
            `Error generando iconos Windows: ${err instanceof Error ? err.message : 'Error'}`,
            'error'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetTheme, onToast]);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadSingleIco = (asset: GeneratedWinIconAsset) => {
    triggerDownload(asset.icoBlob, asset.spec.fileName);
    onToast(`Descargado ${asset.spec.fileName} (${targetTheme.name})`, 'success');
  };

  const handleDownloadZipPack = () => {
    if (!pack) return;
    const zipBlob = buildWindowsIconsBundleZip(pack);
    const safeSlug = targetTheme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    triggerDownload(zipBlob, `PostPro-Windows-Icons-${safeSlug || targetTheme.id}.zip`);
    onToast(
      `Pack Windows (.ICO + Scripts Asociadores) descargado para "${targetTheme.name}"`,
      'success'
    );
  };

  const handleDownloadPs1 = () => {
    if (!pack) return;
    const blob = new Blob([pack.ps1Script], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, 'Asociar-Extensiones-PostPro.ps1');
    onToast('Script PowerShell de asociaciones descargado.', 'success');
  };

  const handleSyncToSystem = async (applyRegistry: boolean) => {
    if (!targetTheme) return;
    setSyncing(true);
    const res = await syncThemeWindowsIconsToBackend(targetTheme, {
      applyWindowsRegistry: applyRegistry,
    });
    setSyncing(false);

    if (!res.ok) {
      onToast(`No se pudo sincronizar con el backend: ${res.error || 'Error'}`, 'error');
      return;
    }

    setLastSyncInfo({
      themeName: targetTheme.name,
      platform: res.platform,
      registryApplied: res.registryApplied,
      savedDir: res.savedDir,
    });

    if (res.registryApplied) {
      onToast(
        `✔ Iconos de "${targetTheme.name}" aplicados en Windows (Barra de Tareas + .Post, .Themes, .psplugin, .bbcode).`,
        'success'
      );
    } else if (res.platform === 'win32') {
      onToast(
        `✔ Iconos .ICO de "${targetTheme.name}" sincronizados en la aplicación y compilador.`,
        'success'
      );
    } else {
      onToast(
        `✔ Iconos .ICO de "${targetTheme.name}" guardados en build/windows-icons. Descarga el ZIP para instalarlos en tu PC Windows.`,
        'success'
      );
    }
  };

  const appAsset = pack?.assets.find((a) => a.spec.role === 'app');
  const fileAssets = pack?.assets.filter((a) => a.spec.role.startsWith('file-')) || [];

  return (
    <div className="space-y-4 text-xs">
      {/* Cabecera de selección de tema y acciones globales */}
      <div className="rounded-xl bg-void border border-cyberCyan/40 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold text-white">
              🪟 Generador de Iconos Windows & Asociaciones de Archivo
            </span>
            <span className="px-2 py-0.5 rounded bg-cyberCyan/15 border border-cyberCyan/50 text-cyberCyan font-mono text-[9px] font-bold">
              Multi-ICO (16px → 256px)
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Genera iconos nativos <code className="text-cyberCyan font-mono">.ico</code> adaptados a la paleta de cualquier tema para el instalador NSIS, barra de tareas, aplicación y los archivos exclusivos de PostPro Studio (
            <span className="text-cyberCyan font-mono">.Post</span>,{' '}
            <span className="text-cyberMagenta font-mono">.Themes</span>,{' '}
            <span className="text-cyberGreen font-mono">.psplugin</span>,{' '}
            <span className="text-purple-300 font-mono">.bbcode</span>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedThemeId}
            onChange={(e) => setSelectedThemeId(e.target.value)}
            className="bg-panel text-slate-100 border border-cyberBorder rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-cyberCyan cursor-pointer"
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.id === activeThemeId ? '(Activo)' : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleSyncToSystem(true)}
            disabled={syncing || generating || !pack}
            className="px-3 py-1.5 rounded-lg bg-cyberGreen/15 hover:bg-cyberGreen/25 border border-cyberGreen/60 text-cyberGreen font-bold cursor-pointer disabled:opacity-50"
          >
            {syncing ? '⏳ Sincronizando...' : '⚡ Aplicar a Sistema / App'}
          </button>

          <button
            type="button"
            onClick={handleDownloadZipPack}
            disabled={generating || !pack}
            className="neon-btn-cyan px-3.5 py-1.5 rounded-lg font-extrabold cursor-pointer disabled:opacity-50"
          >
            📦 Descargar Pack (.ZIP)
          </button>
        </div>
      </div>

      {lastSyncInfo && (
        <div className="rounded-lg bg-cyberGreen/10 border border-cyberGreen/50 px-3 py-2 text-[11px] font-mono text-cyberGreen flex flex-wrap items-center justify-between gap-2">
          <span>
            ✔ Sincronizado tema "{lastSyncInfo.themeName}" · Iconos listos para Electron/NSIS y barra de tareas.
          </span>
          {lastSyncInfo.registryApplied ? (
            <span className="font-bold">Registro Windows HKCU actualizado ✔</span>
          ) : (
            <button
              type="button"
              onClick={handleDownloadPs1}
              className="underline hover:text-white cursor-pointer"
            >
              Descargar Asociar-Extensiones-PostPro.ps1
            </button>
          )}
        </div>
      )}

      {/* Previsualización realista: Barra de Tareas Windows 11 + Explorador de Archivos */}
      {pack && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Simulación Barra de Tareas */}
          <div className="rounded-xl bg-void border border-cyberBorder p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold uppercase text-cyberCyan">
                Vista Previa · Barra de Tareas & Ventana Windows
              </span>
              <span className="text-[9px] font-mono text-slate-400">
                Estilo: {pack.palette.logoStyle}
              </span>
            </div>
            <div className="rounded-lg bg-[#0c111b] border border-white/10 p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded bg-white/5 flex items-center justify-center text-[11px] text-sky-400">
                  ⊞
                </div>
                <div className="px-2 py-1 rounded bg-white/5 text-[10px] text-slate-400 font-mono">
                  🔍 Buscar
                </div>
                <div
                  className="relative w-8 h-8 rounded-md bg-white/10 border flex items-center justify-center shadow-lg"
                  style={{ borderColor: pack.palette.cyan }}
                  title="PostPro Studio en Barra de Tareas"
                >
                  {appAsset && (
                    <img
                      src={appAsset.png256DataUrl}
                      alt="Taskbar Icon"
                      className="w-6 h-6 object-contain"
                    />
                  )}
                  <span
                    className="absolute -bottom-0.5 w-3.5 h-0.5 rounded-full"
                    style={{ backgroundColor: pack.palette.cyan }}
                  />
                </div>
              </div>
              <div className="text-[9px] font-mono text-slate-400 text-right leading-tight">
                <div>PostPro Studio</div>
                <div style={{ color: pack.palette.green }}>{pack.themeName}</div>
              </div>
            </div>
          </div>

          {/* Simulación Explorador de Windows con archivos asociados */}
          <div className="rounded-xl bg-void border border-cyberBorder p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold uppercase text-cyberMagenta">
                Vista Previa · Archivos Asociados en Explorador
              </span>
              <span className="text-[9px] font-mono text-slate-400">
                Doble clic abre directo en la App
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {fileAssets.map((fa) => (
                <div
                  key={fa.spec.role}
                  className="rounded-lg bg-[#0c111b] border border-white/10 p-2 flex flex-col items-center text-center gap-1"
                >
                  <img
                    src={fa.png256DataUrl}
                    alt={fa.spec.extension || fa.spec.fileName}
                    className="w-9 h-9 object-contain"
                  />
                  <span className="text-[10px] font-mono text-slate-200 truncate w-full">
                    mi_archivo{fa.spec.extension}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Cuadrícula de los 7 iconos .ICO generados */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono font-bold uppercase text-slate-300">
            ICONOS WINDOWS GENERADOS ({pack?.assets.length || 0} PAQUETES MULTI-RESOLUCIÓN .ICO):
          </span>
          {generating && (
            <span className="text-[10px] font-mono text-cyberCyan animate-pulse">
              Renderizando 16→256px...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {pack?.assets.map((asset) => (
            <div
              key={asset.spec.role}
              className="rounded-xl bg-void border border-cyberBorder hover:border-cyberCyan/60 p-3 flex items-center gap-3 transition-colors"
            >
              <div className="w-14 h-14 rounded-xl bg-panel border border-cyberBorder/80 flex items-center justify-center shrink-0 p-1.5">
                <img
                  src={asset.png256DataUrl}
                  alt={asset.spec.title}
                  className="w-11 h-11 object-contain"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-white text-xs truncate">
                    {asset.spec.title}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-cyberCyan truncate">
                  {asset.spec.fileName} · {(asset.icoBytes.byteLength / 1024).toFixed(1)} KB
                </div>
                <p className="text-[10px] text-slate-400 leading-tight line-clamp-2">
                  {asset.spec.usage}
                </p>
                <div className="pt-0.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadSingleIco(asset)}
                    className="px-2 py-0.5 rounded bg-panel hover:bg-elevated border border-cyberBorder hover:border-cyberCyan text-[10px] font-mono text-slate-200 hover:text-cyberCyan cursor-pointer"
                  >
                    ⬇ .ICO
                  </button>
                  {asset.spec.extension && (
                    <span className="px-1.5 py-0.5 rounded bg-elevated border border-cyberBorder text-[9px] font-mono text-cyberGreen">
                      {asset.spec.extension}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabla de extensiones únicas registradas */}
      <div className="rounded-xl bg-void border border-cyberBorder p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-bold uppercase text-cyberGreen">
            Extensiones Únicas Asociadas a PostPro Studio
          </span>
          <button
            type="button"
            onClick={handleDownloadPs1}
            disabled={!pack}
            className="px-2.5 py-1 rounded bg-panel hover:bg-elevated border border-cyberBorder hover:border-cyberGreen text-[10px] font-mono text-cyberGreen font-bold cursor-pointer disabled:opacity-50"
          >
            📜 Descargar Script Registro Windows (.ps1)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ASSOCIATED_APP_EXTENSIONS.map((item) => (
            <div
              key={item.ext}
              className="rounded-lg bg-panel/70 border border-cyberBorder/70 px-2.5 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-extrabold text-cyberCyan text-[11px]">
                    *{item.ext}
                  </span>
                  <span className="text-[9px] font-mono text-slate-400 truncate">
                    {item.progId}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300 truncate">{item.description}</div>
              </div>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-void border border-cyberBorder text-slate-300 shrink-0">
                {item.iconFile}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
