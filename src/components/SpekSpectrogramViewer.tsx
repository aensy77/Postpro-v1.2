import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { MediaInfoAudioTrack, UserConfig } from '../types';
import { uploadImageToHost } from '../utils/apiClient';
import { pickSingleLocalFile } from '../utils/filePicker';
import {
  computeSpekAnalysis,
  decodeAudioFileForSpek,
  formatSpekAxisTime,
  paintSpekCanvas,
  SPEK_CANVAS_METRICS,
  type SpekAnalysisResult,
  type SpekFftSize,
  type SpekMinDb,
  type SpekPaletteId,
} from '../utils/spekSpectrogram';

interface SpekSpectrogramViewerProps {
  docId: string;
  docTitle?: string;
  audioFiles: File[];
  onAudioFilesLoaded?: (files: File[]) => void;
  existingSpectrogramBbcode?: string;
  mediainfoAudio?: MediaInfoAudioTrack;
  config: UserConfig;
  onApplyToSlot: (bbcode: string) => void;
  onInsertIntoEditor: (bbcode: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

function extractFirstImgSrc(bbcode?: string): string | null {
  if (!bbcode) return null;
  const m = bbcode.match(/\[img(?:\s+(?:size|width)=\d{2,4})?\]([\s\S]*?)\[\/img\]/i);
  const src = m?.[1]?.trim();
  if (!src) return null;
  if (src.startsWith('data:image/svg+xml')) return null;
  return src;
}

function parseBitrateNum(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\./g, '').replace(/,/g, '.');
  const m = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!m) return undefined;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function parseSampleRateHz(raw?: string): number | undefined {
  if (!raw) return undefined;
  const m = raw.match(/(\d+(?:\.\d+)?)\s*k?hz/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return /khz/i.test(raw) && n < 1000 ? Math.round(n * 1000) : Math.round(n);
}

function parseBitDepth(raw?: string): number | undefined {
  if (!raw) return undefined;
  const m = raw.match(/(\d+)/);
  if (!m) return undefined;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export const SpekSpectrogramViewer: React.FC<SpekSpectrogramViewerProps> = ({
  docId,
  docTitle,
  audioFiles,
  onAudioFilesLoaded,
  existingSpectrogramBbcode,
  mediainfoAudio,
  config,
  onApplyToSlot,
  onInsertIntoEditor,
  onToast,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [palette, setPalette] = useState<SpekPaletteId>('spectrum');
  const [fftSize, setFftSize] = useState<SpekFftSize>(2048);
  const [minDb, setMinDb] = useState<SpekMinDb>(-120);
  const [wrapCenter, setWrapCenter] = useState(true);

  const [decodedBuffer, setDecodedBuffer] = useState<AudioBuffer | null>(null);
  const [decoding, setDecoding] = useState(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [hostedCache, setHostedCache] = useState<{
    signature: string;
    url: string;
    thumbUrl?: string;
  } | null>(null);

  const [cursorTelemetry, setCursorTelemetry] = useState<{
    pxX: number;
    pxY: number;
    freqKhz: number;
    timeSec: number;
    db: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setSelectedIdx(0);
  }, [docId, audioFiles.length]);

  const activeFile = audioFiles[selectedIdx] || audioFiles[0] || null;

  useEffect(() => {
    let cancelled = false;
    if (!activeFile) {
      setDecodedBuffer(null);
      setDecodeError(null);
      return;
    }

    setDecoding(true);
    setDecodeError(null);

    const targetRate = parseSampleRateHz(mediainfoAudio?.sampleRate);
    decodeAudioFileForSpek(activeFile, targetRate)
      .then((buf) => {
        if (cancelled) return;
        if (!buf) {
          setDecodedBuffer(null);
          setDecodeError(
            'El navegador no pudo decodificar este códec o el archivo supera los 180 MB.'
          );
          return;
        }
        setDecodedBuffer(buf);
      })
      .catch(() => {
        if (!cancelled) {
          setDecodedBuffer(null);
          setDecodeError('Error al decodificar el audio para el análisis FFT.');
        }
      })
      .finally(() => {
        if (!cancelled) setDecoding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeFile, mediainfoAudio?.sampleRate]);

  const analysis: SpekAnalysisResult | null = useMemo(() => {
    if (!decodedBuffer || !activeFile) return null;
    const ext = activeFile.name.split('.').pop()?.toUpperCase() || 'AUDIO';
    const isPrimaryTrack = selectedIdx === 0;
    return computeSpekAnalysis(
      decodedBuffer,
      {
        fileName: activeFile.name,
        codec: (isPrimaryTrack && mediainfoAudio?.codec) || ext,
        bitrateKbps: isPrimaryTrack ? parseBitrateNum(mediainfoAudio?.bitrate) : undefined,
        fileSizeBytes: activeFile.size,
        sampleRate: isPrimaryTrack ? parseSampleRateHz(mediainfoAudio?.sampleRate) : undefined,
        bitsPerSample: isPrimaryTrack ? parseBitDepth(mediainfoAudio?.bitDepth) : undefined,
        channels: decodedBuffer.numberOfChannels,
        durationSec: decodedBuffer.duration,
      },
      { fftSize, palette, minDb }
    );
  }, [decodedBuffer, activeFile, selectedIdx, mediainfoAudio, fftSize, palette, minDb]);

  useEffect(() => {
    if (!analysis || !canvasRef.current) return;
    paintSpekCanvas(canvasRef.current, analysis, { fftSize, palette, minDb });
  }, [analysis, fftSize, palette, minDb]);

  const renderSignature = activeFile
    ? `${activeFile.name}|${activeFile.size}|${fftSize}|${palette}|${minDb}`
    : '';

  const existingImgSrc = useMemo(
    () => extractFirstImgSrc(existingSpectrogramBbcode),
    [existingSpectrogramBbcode]
  );

  const hasImgHost = Boolean(
    config.imgHostKey.trim() ||
      (config.imgHostProvider === 'chevereto' && config.imgHostEndpoint.trim())
  );

  const buildBbCodeFromSrc = (src: string, thumbUrl?: string): string => {
    const inner =
      config.imgHostFormat === 'thumb' && thumbUrl
        ? `[url=${src}][img]${thumbUrl}[/img][/url]`
        : `[img]${src}[/img]`;
    return wrapCenter ? `[center]${inner}[/center]` : inner;
  };

  const getCurrentPreviewSrc = (): string | null => {
    if (hostedCache && hostedCache.signature === renderSignature) {
      return hostedCache.url;
    }
    if (analysis && canvasRef.current) {
      return canvasRef.current.toDataURL('image/png');
    }
    return existingImgSrc;
  };

  const resolveBbCodeForExport = async (allowUpload: boolean): Promise<string | null> => {
    if (analysis && canvasRef.current) {
      if (hostedCache && hostedCache.signature === renderSignature) {
        return buildBbCodeFromSrc(hostedCache.url, hostedCache.thumbUrl);
      }

      const dataUrl = canvasRef.current.toDataURL('image/png');
      if (allowUpload && hasImgHost) {
        setUploading(true);
        try {
          const baseName =
            activeFile?.name.replace(/\.[^.]+$/, '') || docTitle || 'espectrograma_spek';
          const up = await uploadImageToHost({
            provider: config.imgHostProvider,
            apiKey: config.imgHostKey,
            endpoint: config.imgHostEndpoint,
            expiration: config.imgHostExpire,
            imageBase64: dataUrl,
            filename: `${baseName}_spek.png`,
          });
          if (up.ok && up.url) {
            setHostedCache({
              signature: renderSignature,
              url: up.url,
              thumbUrl: up.thumbUrl,
            });
            return buildBbCodeFromSrc(up.url, up.thumbUrl);
          }
          onToast(
            `No se pudo subir a ${config.imgHostProvider.toUpperCase()} (${up.error || 'Error'}). Se usará el gráfico local.`,
            'warning'
          );
        } finally {
          setUploading(false);
        }
      }
      return buildBbCodeFromSrc(dataUrl);
    }

    if (existingImgSrc) {
      return buildBbCodeFromSrc(existingImgSrc);
    }

    return null;
  };

  const handleBrowseAudio = async () => {
    const picked = await pickSingleLocalFile('.flac,.mp3,.wav,.ogg,.m4a,.aac,.opus,audio/*');
    if (!picked) return;
    onAudioFilesLoaded?.([picked.file]);
    setSelectedIdx(0);
    setHostedCache(null);
  };

  const handleDropAudio = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer?.files || []).filter((f) =>
      /\.(flac|mp3|wav|ogg|m4a|aac|opus)$/i.test(f.name)
    );
    if (dropped.length === 0) {
      onToast('Suelta un archivo de audio válido (.flac, .mp3, .wav, .m4a, .ogg, .opus).', 'warning');
      return;
    }
    const sorted = [...dropped].sort((a, b) => a.name.localeCompare(b.name));
    onAudioFilesLoaded?.(sorted);
    setSelectedIdx(0);
    setHostedCache(null);
  };

  const handleApplyToPostVar = async () => {
    const bb = await resolveBbCodeForExport(true);
    if (!bb) {
      onToast('Carga primero un archivo de audio para generar el espectrograma.', 'warning');
      return;
    }
    // Para {{espectrograma_bbcode}} guardamos la etiqueta limpia (las plantillas ya suelen envolver con [center])
    const slotTag = bb.replace(/^\[center\]|\[\/center\]$/gi, '').trim();
    onApplyToSlot(slotTag);
    onToast(
      hostedCache?.signature === renderSignature || /^\[(?:url|img)\]/i.test(slotTag) && slotTag.includes('http')
        ? '📈 Espectrograma subido y aplicado a {{espectrograma_bbcode}}'
        : '📈 Espectrograma aplicado a {{espectrograma_bbcode}}',
      'success'
    );
  };

  const handleInsertEditor = async () => {
    const bb = await resolveBbCodeForExport(true);
    if (!bb) {
      onToast('Carga primero un archivo de audio para insertar su BBCode.', 'warning');
      return;
    }
    onInsertIntoEditor(bb);
    onToast('📝 BBCode del espectrograma insertado en el Editor', 'success');
  };

  const handleCopyBbCode = async () => {
    const bb = await resolveBbCodeForExport(hasImgHost);
    if (!bb) {
      onToast('No hay espectrograma listo para copiar.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(bb);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = bb;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    onToast('📋 BBCode del espectrograma copiado al portapapeles', 'success');
  };

  const handleDownloadPng = () => {
    const src = getCurrentPreviewSrc();
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    const baseName = activeFile?.name.replace(/\.[^.]+$/, '') || docTitle || 'espectrograma';
    link.download = `${baseName}_spek.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onToast('⬇ Espectrograma PNG descargado', 'success');
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!analysis || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scaleX = SPEK_CANVAS_METRICS.width / rect.width;
    const scaleY = SPEK_CANVAS_METRICS.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    const { plotX, plotY, plotW, plotH } = SPEK_CANVAS_METRICS;
    if (cx < plotX || cx >= plotX + plotW || cy < plotY || cy >= plotY + plotH) {
      setCursorTelemetry(null);
      return;
    }

    const pxX = Math.min(plotW - 1, Math.max(0, Math.floor(cx - plotX)));
    const pxY = Math.min(plotH - 1, Math.max(0, Math.floor(cy - plotY)));
    const freqKhz = ((plotH - 1 - pxY) / Math.max(1, plotH - 1)) * analysis.nyquistKhz;
    const timeSec = (pxX / Math.max(1, plotW - 1)) * analysis.durationSec;
    const db = analysis.dbMatrix[pxY * plotW + pxX];

    setCursorTelemetry({
      pxX: ((plotX + pxX) / SPEK_CANVAS_METRICS.width) * 100,
      pxY: ((plotY + pxY) / SPEK_CANVAS_METRICS.height) * 100,
      freqKhz,
      timeSec,
      db,
    });
  };

  const previewBbCodeText = useMemo(() => {
    if (hostedCache && hostedCache.signature === renderSignature) {
      return buildBbCodeFromSrc(hostedCache.url, hostedCache.thumbUrl);
    }
    if (existingImgSrc && !analysis) {
      return buildBbCodeFromSrc(existingImgSrc);
    }
    if (analysis) {
      return wrapCenter
        ? '[center][img]data:image/png;base64,... (Spek 920×540)[/img][/center]'
        : '[img]data:image/png;base64,... (Spek 920×540)[/img]';
    }
    return '';
  }, [hostedCache, renderSignature, existingImgSrc, analysis, wrapCenter, config.imgHostFormat]);

  const cutoffQualityBadge = useMemo(() => {
    if (!analysis?.estimatedCutoffKhz) return null;
    const c = analysis.estimatedCutoffKhz;
    if (c >= 19.8) {
      return {
        label: `Techo ~${c} kHz (Rango completo)`,
        cls: 'bg-cyberGreen/15 border-cyberGreen/50 text-cyberGreen',
      };
    }
    if (c >= 16.5) {
      return {
        label: `Corte ~${c} kHz (Similar 320 kbps / AAC)`,
        cls: 'bg-amber-500/15 border-amber-400/50 text-amber-300',
      };
    }
    return {
      label: `Corte ~${c} kHz (Pérdida alta ≤192 kbps)`,
      cls: 'bg-red-500/15 border-red-400/50 text-red-300',
    };
  }, [analysis]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDropAudio}
      className={`rounded-xl border bg-void/95 p-2.5 space-y-2.5 transition-colors ${
        dragOver ? 'border-cyberCyan ring-2 ring-cyberCyan/30 bg-cyberCyan/5' : 'border-cyberBorder'
      }`}
    >
      {/* Cabecera y controles técnicos tipo Spek */}
      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-cyberBorder/60 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-cyberCyan/15 border border-cyberCyan/50 text-[10px] font-mono font-extrabold text-cyberCyan shrink-0">
            SPEK FFT
          </span>
          <span className="text-[11px] font-bold text-white truncate">
            {activeFile ? activeFile.name : 'Visualizador Acústico de Espectrogramas'}
          </span>
          {cutoffQualityBadge && (
            <span
              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold shrink-0 tabular-nums ${cutoffQualityBadge.cls}`}
            >
              {cutoffQualityBadge.label}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {audioFiles.length > 1 && (
            <select
              value={selectedIdx}
              onChange={(e) => {
                setSelectedIdx(Number(e.target.value));
                setHostedCache(null);
              }}
              title="Seleccionar pista del álbum para analizar su espectrograma"
              className="bg-panel text-slate-100 font-mono text-[10px] rounded px-1.5 py-0.5 border border-cyberBorder max-w-[170px] cursor-pointer"
            >
              {audioFiles.map((f, idx) => (
                <option key={`${f.name}-${idx}`} value={idx}>
                  #{String(idx + 1).padStart(2, '0')} · {f.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={palette}
            onChange={(e) => setPalette(e.target.value as SpekPaletteId)}
            title="Paleta de color de densidad espectral"
            className="bg-panel text-cyberCyan font-mono text-[10px] rounded px-1.5 py-0.5 border border-cyberBorder cursor-pointer"
          >
            <option value="spectrum">Paleta: Spek Clásica</option>
            <option value="inferno">Paleta: Inferno</option>
            <option value="mono">Paleta: Monocromo</option>
          </select>

          <select
            value={fftSize}
            onChange={(e) => {
              setFftSize(Number(e.target.value) as SpekFftSize);
              setHostedCache(null);
            }}
            title="Resolución FFT (ventanas Hann)"
            className="bg-panel text-slate-200 font-mono text-[10px] rounded px-1.5 py-0.5 border border-cyberBorder cursor-pointer"
          >
            <option value={1024}>FFT 1024</option>
            <option value={2048}>FFT 2048 (Spek)</option>
            <option value={4096}>FFT 4096 (HD)</option>
          </select>

          <select
            value={minDb}
            onChange={(e) => {
              setMinDb(Number(e.target.value) as SpekMinDb);
              setHostedCache(null);
            }}
            title="Piso dinámico en dBFS"
            className="bg-panel text-slate-200 font-mono text-[10px] rounded px-1.5 py-0.5 border border-cyberBorder cursor-pointer"
          >
            <option value={-120}>0 a -120 dB</option>
            <option value={-100}>0 a -100 dB</option>
            <option value={-90}>0 a -90 dB</option>
          </select>

          <button
            type="button"
            onClick={handleBrowseAudio}
            className="px-2 py-0.5 rounded bg-elevated hover:bg-panel border border-cyberCyan/50 text-cyberCyan font-mono text-[10px] font-bold cursor-pointer whitespace-nowrap"
          >
            📂 Cargar Audio
          </button>
        </div>
      </div>

      {/* Área del gráfico Spek */}
      {decoding ? (
        <div className="rounded-lg border border-cyberBorder bg-black/90 aspect-[920/540] flex flex-col items-center justify-center gap-2 text-xs font-mono text-cyberCyan">
          <div className="animate-pulse text-lg">∿</div>
          <div>Decodificando PCM y calculando transformada FFT ({fftSize} pts)...</div>
        </div>
      ) : analysis ? (
        <div className="relative rounded-lg overflow-hidden border border-cyberBorder bg-black select-none">
          <canvas
            ref={canvasRef}
            onMouseMove={handleCanvasMouseMove}
            onMouseLeave={() => setCursorTelemetry(null)}
            className="w-full h-auto block cursor-crosshair"
          />
          {cursorTelemetry && (
            <>
              <div
                aria-hidden="true"
                style={{ left: `${cursorTelemetry.pxX}%` }}
                className="pointer-events-none absolute top-[10%] bottom-[8.5%] w-px bg-white/35"
              />
              <div
                aria-hidden="true"
                style={{ top: `${cursorTelemetry.pxY}%` }}
                className="pointer-events-none absolute left-[7.4%] right-[8.5%] h-px bg-white/35"
              />
              <div className="pointer-events-none absolute bottom-1.5 right-2 px-2 py-0.5 rounded bg-black/85 border border-cyberCyan/60 font-mono text-[10px] text-cyberCyan tabular-nums shadow-lg">
                {cursorTelemetry.freqKhz.toFixed(2)} kHz · {formatSpekAxisTime(cursorTelemetry.timeSec)} ·{' '}
                {cursorTelemetry.db.toFixed(1)} dBFS
              </div>
            </>
          )}
        </div>
      ) : existingImgSrc ? (
        <div className="space-y-2">
          <div className="rounded-lg overflow-hidden border border-cyberBorder bg-black">
            <img
              src={existingImgSrc}
              alt="Espectrograma guardado en el post"
              className="w-full h-auto block"
            />
          </div>
          <div className="px-2.5 py-1.5 rounded bg-panel/80 border border-dashed border-cyberBorder flex items-center justify-between gap-2 text-[10px] font-mono text-slate-300 flex-wrap">
            <span>
              {decodeError ||
                'Mostrando espectrograma guardado en el post. Arrastra un FLAC/MP3/WAV para inspección interactiva FFT.'}
            </span>
            <button
              type="button"
              onClick={handleBrowseAudio}
              className="px-2 py-0.5 rounded bg-cyberCyan/15 border border-cyberCyan/50 text-cyberCyan font-bold cursor-pointer"
            >
              📂 Analizar pista local
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border-2 border-dashed border-cyberBorder hover:border-cyberCyan/60 bg-black/75 p-6 text-center space-y-2">
          <div className="text-2xl text-cyberCyan">∿</div>
          <div className="text-xs font-bold text-white">
            {decodeError || 'Suelta un archivo de audio para generar su espectrograma estilo Spek'}
          </div>
          <p className="text-[11px] text-slate-400 max-w-md mx-auto">
            Soporta FLAC, MP3, WAV, M4A, AAC, OGG y Opus. Calcula el espectro real de frecuencias en kHz, tiempo y densidad en dBFS listo para exportar como BBCode.
          </p>
          <button
            type="button"
            onClick={handleBrowseAudio}
            className="neon-btn-cyan px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer"
          >
            📂 Seleccionar Audio (FLAC / MP3 / WAV)
          </button>
        </div>
      )}

      {/* Barra de exportación a BBCode para el post */}
      {(analysis || existingImgSrc) && (
        <div className="rounded-lg bg-panel/90 border border-cyberBorder p-2 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="text-cyberGreen font-bold uppercase tracking-wider">
                Exportar BBCode
              </span>
              <label className="inline-flex items-center gap-1 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wrapCenter}
                  onChange={(e) => setWrapCenter(e.target.checked)}
                  className="accent-cyberCyan cursor-pointer"
                />
                <span>Centrar [center]</span>
              </label>
              {hostedCache?.signature === renderSignature ? (
                <span className="px-1.5 py-0.5 rounded bg-cyberGreen/15 border border-cyberGreen/40 text-cyberGreen text-[9px]">
                  ✔ Subido a {config.imgHostProvider.toUpperCase()}
                </span>
              ) : hasImgHost ? (
                <span className="text-slate-400 text-[9px]">
                  Host activo: {config.imgHostProvider.toUpperCase()}
                </span>
              ) : (
                <span className="text-amber-300/90 text-[9px]">
                  Sin API Key de host (usará PNG local o descarga)
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => void handleApplyToPostVar()}
                disabled={uploading}
                className="px-2.5 py-1 rounded bg-cyberGreen/15 hover:bg-cyberGreen/25 border border-cyberGreen/60 text-cyberGreen font-mono text-[10px] font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-50"
                title="Actualiza la variable {{espectrograma_bbcode}} del post actual"
              >
                {uploading ? '⏳ Subiendo...' : '📥 Aplicar a {{espectrograma_bbcode}}'}
              </button>
              <button
                type="button"
                onClick={() => void handleInsertEditor()}
                disabled={uploading}
                className="px-2.5 py-1 rounded bg-cyberCyan/15 hover:bg-cyberCyan/25 border border-cyberCyan/60 text-cyberCyan font-mono text-[10px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                title="Inserta la etiqueta BBCode directamente en la posición del cursor"
              >
                📝 Insertar en Editor
              </button>
              <button
                type="button"
                onClick={() => void handleCopyBbCode()}
                disabled={uploading}
                className="px-2 py-1 rounded bg-void hover:bg-elevated border border-cyberBorder hover:border-cyberCyan text-slate-200 font-mono text-[10px] cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                📋 Copiar BBCode
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="px-2 py-1 rounded bg-void hover:bg-elevated border border-cyberBorder hover:border-cyberMagenta text-cyberMagenta font-mono text-[10px] font-bold cursor-pointer whitespace-nowrap"
              >
                ⬇ PNG
              </button>
            </div>
          </div>

          {previewBbCodeText && (
            <div className="bg-void border border-cyberBorder/80 rounded px-2 py-1 font-mono text-[10px] text-slate-300 truncate select-all">
              {previewBbCodeText}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
