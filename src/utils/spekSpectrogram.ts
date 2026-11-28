export interface SpekAudioMetadata {
  fileName?: string;
  codec?: string;
  bitrateKbps?: number;
  fileSizeBytes?: number;
  sampleRate?: number;
  bitsPerSample?: number;
  channels?: number;
  durationSec?: number;
}

export type SpekPaletteId = 'spectrum' | 'inferno' | 'mono';
export type SpekFftSize = 1024 | 2048 | 4096;
export type SpekMinDb = -120 | -100 | -90;

export interface SpekRenderOptions {
  fftSize?: SpekFftSize;
  palette?: SpekPaletteId;
  minDb?: SpekMinDb;
}

export interface SpekPlotMetrics {
  width: number;
  height: number;
  plotX: number;
  plotY: number;
  plotW: number;
  plotH: number;
}

export const SPEK_CANVAS_METRICS: SpekPlotMetrics = {
  width: 920,
  height: 540,
  plotX: 68,
  plotY: 54,
  plotW: 772,
  plotH: 436,
};

export interface SpekAnalysisResult {
  meta: SpekAudioMetadata;
  fftSize: SpekFftSize;
  numChannels: number;
  decodedSampleRate: number;
  displaySampleRate: number;
  durationSec: number;
  nyquistKhz: number;
  estimatedCutoffKhz: number | null;
  plotW: number;
  plotH: number;
  /** Matriz [py * plotW + x] con valores reales en dBFS [-120..0] */
  dbMatrix: Float32Array;
}

interface FftTables {
  size: SpekFftSize;
  half: number;
  hann: Float32Array;
  bitReverse: Uint16Array;
  twiddleCos: Float64Array;
  twiddleSin: Float64Array;
}

const FFT_TABLE_CACHE = new Map<SpekFftSize, FftTables>();

function getFftTables(size: SpekFftSize): FftTables {
  const cached = FFT_TABLE_CACHE.get(size);
  if (cached) return cached;

  const half = size >> 1;
  const log2N = Math.round(Math.log2(size));
  const hann = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (size - 1)));
  }

  const bitReverse = new Uint16Array(size);
  for (let i = 0; i < size; i++) {
    let rev = 0;
    let v = i;
    for (let b = 0; b < log2N; b++) {
      rev = (rev << 1) | (v & 1);
      v >>= 1;
    }
    bitReverse[i] = rev;
  }

  const twiddleCos = new Float64Array(half);
  const twiddleSin = new Float64Array(half);
  for (let k = 0; k < half; k++) {
    const angle = (-2 * Math.PI * k) / size;
    twiddleCos[k] = Math.cos(angle);
    twiddleSin[k] = Math.sin(angle);
  }

  const tables: FftTables = { size, half, hann, bitReverse, twiddleCos, twiddleSin };
  FFT_TABLE_CACHE.set(size, tables);
  return tables;
}

/**
 * Paleta clásica Spek "Spectrum" (Dan Bruton modificada, spek-palette.cc).
 */
function spekSpectrumRgb(levelRaw: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, levelRaw));
  const level = clamped * 0.6625;

  let r = 0;
  let g = 0;
  let b = 0;

  if (level >= 0 && level < 0.15) {
    r = (0.15 - level) / (0.15 + 0.075);
    g = 0;
    b = 1;
  } else if (level >= 0.15 && level < 0.275) {
    r = 0;
    g = (level - 0.15) / (0.275 - 0.15);
    b = 1;
  } else if (level >= 0.275 && level < 0.325) {
    r = 0;
    g = 1;
    b = (0.325 - level) / (0.325 - 0.275);
  } else if (level >= 0.325 && level < 0.5) {
    r = (level - 0.325) / (0.5 - 0.325);
    g = 1;
    b = 0;
  } else if (level >= 0.5 && level <= 0.6625) {
    r = 1;
    g = (0.6625 - level) / (0.6625 - 0.5);
    b = 0;
  } else {
    r = 1;
    g = 0;
    b = 0;
  }

  let cf = 1;
  if (level >= 0 && level < 0.1) {
    cf = level / 0.1;
  }
  cf *= 255;

  return [
    Math.min(255, Math.max(0, Math.round(r * cf))),
    Math.min(255, Math.max(0, Math.round(g * cf))),
    Math.min(255, Math.max(0, Math.round(b * cf))),
  ];
}

function spekInfernoRgb(levelRaw: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, levelRaw));
  const stops: Array<[number, number, number, number]> = [
    [0.0, 0, 0, 4],
    [0.2, 40, 11, 84],
    [0.42, 120, 28, 109],
    [0.64, 196, 60, 78],
    [0.82, 245, 136, 26],
    [1.0, 252, 255, 164],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, r0, g0, b0] = stops[i];
    const [t1, r1, g1, b1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const f = (t - t0) / Math.max(1e-6, t1 - t0);
      return [
        Math.round(r0 + (r1 - r0) * f),
        Math.round(g0 + (g1 - g0) * f),
        Math.round(b0 + (b1 - b0) * f),
      ];
    }
  }
  return [252, 255, 164];
}

function spekMonoRgb(levelRaw: number): [number, number, number] {
  const v = Math.min(255, Math.max(0, Math.round(Math.max(0, Math.min(1, levelRaw)) * 255)));
  return [v, v, v];
}

interface PaletteLut {
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
}

const PALETTE_LUTS: Record<SpekPaletteId, PaletteLut> = (() => {
  const build = (fn: (lvl: number) => [number, number, number]): PaletteLut => {
    const r = new Uint8Array(256);
    const g = new Uint8Array(256);
    const b = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const [cr, cg, cb] = fn(i / 255);
      r[i] = cr;
      g[i] = cg;
      b[i] = cb;
    }
    return { r, g, b };
  };
  return {
    spectrum: build(spekSpectrumRgb),
    inferno: build(spekInfernoRgb),
    mono: build(spekMonoRgb),
  };
})();

function runFftInPlace(re: Float64Array, im: Float64Array, tables: FftTables): void {
  const { size: n, bitReverse, twiddleCos, twiddleSin } = tables;
  for (let i = 0; i < n; i++) {
    const j = bitReverse[i];
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      let twIdx = 0;
      for (let j = i; j < i + half; j++) {
        const k = j + half;
        const cos = twiddleCos[twIdx];
        const sin = twiddleSin[twIdx];
        const tre = re[k] * cos - im[k] * sin;
        const tim = re[k] * sin + im[k] * cos;
        re[k] = re[j] - tre;
        im[k] = im[j] - tim;
        re[j] += tre;
        im[j] += tim;
        twIdx += step;
      }
    }
  }
}

export function formatSpekAxisTime(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function chooseTimeStep(durationSec: number): number {
  const candidates = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 600];
  for (const step of candidates) {
    if (durationSec / step <= 9) return step;
  }
  return 600;
}

function chooseFreqStepKHz(nyquistKhz: number): number {
  if (nyquistKhz <= 12) return 1;
  if (nyquistKhz <= 26) return 2;
  if (nyquistKhz <= 55) return 5;
  return 10;
}

function fitTextEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export function computeSpekAnalysis(
  audioBuf: AudioBuffer,
  meta: SpekAudioMetadata,
  options: SpekRenderOptions = {}
): SpekAnalysisResult {
  const fftSize: SpekFftSize = options.fftSize || 2048;
  const tables = getFftTables(fftSize);
  const { plotW, plotH } = SPEK_CANVAS_METRICS;

  const numChannels = Math.max(1, audioBuf.numberOfChannels);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuf.getChannelData(c));
  }

  const totalSamples = audioBuf.length;
  const displaySampleRate =
    meta.sampleRate && audioBuf.sampleRate
      ? Math.min(meta.sampleRate, audioBuf.sampleRate)
      : audioBuf.sampleRate || meta.sampleRate || 44100;
  const durationSec = meta.durationSec || audioBuf.duration || totalSamples / audioBuf.sampleRate;
  const nyquistKhz = displaySampleRate / 2000;

  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const colPeakMag = new Float32Array(tables.half + 1);
  const dbMatrix = new Float32Array(plotW * plotH);

  const normFactor = fftSize * 0.25;
  const maxStart = Math.max(0, totalSamples - fftSize);
  const samplesPerCol = totalSamples / Math.max(1, plotW);
  const subFrames = samplesPerCol > fftSize * 2 ? 3 : samplesPerCol > fftSize ? 2 : 1;
  const nyquistBinRatio =
    audioBuf.sampleRate > 0 ? Math.min(1, displaySampleRate / audioBuf.sampleRate) : 1;
  const usableBins = tables.half * nyquistBinRatio;

  const colCutoffs: number[] = [];

  for (let x = 0; x < plotW; x++) {
    colPeakMag.fill(0);
    const baseStart = plotW > 1 ? Math.floor((x / (plotW - 1)) * maxStart) : 0;

    for (let sf = 0; sf < subFrames; sf++) {
      const offset =
        subFrames === 1
          ? 0
          : Math.floor(((sf - (subFrames - 1) / 2) * samplesPerCol) / subFrames);
      const startIdx = Math.max(0, Math.min(maxStart, baseStart + offset));

      for (let n = 0; n < fftSize; n++) {
        const sampleIdx = startIdx + n;
        let sample = 0;
        if (sampleIdx < totalSamples) {
          for (let c = 0; c < numChannels; c++) {
            sample += channels[c][sampleIdx];
          }
          sample /= numChannels;
        }
        re[n] = sample * tables.hann[n];
        im[n] = 0;
      }

      runFftInPlace(re, im, tables);

      for (let k = 0; k <= tables.half; k++) {
        const mag = Math.hypot(re[k], im[k]);
        if (mag > colPeakMag[k]) {
          colPeakMag[k] = mag;
        }
      }
    }

    let highestActivePy = plotH;
    let colMaxDb = -120;

    for (let py = 0; py < plotH; py++) {
      const fLow = ((plotH - 1 - py) / plotH) * usableBins;
      const fHigh = ((plotH - py) / plotH) * usableBins;
      const b0 = Math.max(0, Math.min(tables.half, Math.floor(fLow)));
      const b1 = Math.max(b0, Math.min(tables.half, Math.ceil(fHigh)));

      let mag = 0;
      for (let b = b0; b <= b1; b++) {
        if (colPeakMag[b] > mag) mag = colPeakMag[b];
      }

      const norm = mag / normFactor;
      const db = norm > 1e-7 ? Math.max(-120, Math.min(0, 20 * Math.log10(norm))) : -120;
      dbMatrix[py * plotW + x] = db;

      if (db > colMaxDb) colMaxDb = db;
      if (db > -92 && py < highestActivePy) {
        highestActivePy = py;
      }
    }

    // Solo considerar columnas con señal musical real (no silencios de inicio/fin)
    if (colMaxDb > -50 && highestActivePy < plotH) {
      const freqKhz = ((plotH - 1 - highestActivePy) / Math.max(1, plotH - 1)) * nyquistKhz;
      colCutoffs.push(freqKhz);
    }
  }

  let estimatedCutoffKhz: number | null = null;
  if (colCutoffs.length >= 12) {
    colCutoffs.sort((a, b) => a - b);
    // Percentil 88 para estimar el techo real evitando picos aislados
    const p88 = colCutoffs[Math.min(colCutoffs.length - 1, Math.floor(colCutoffs.length * 0.88))];
    estimatedCutoffKhz = Math.round(p88 * 10) / 10;
  }

  return {
    meta,
    fftSize,
    numChannels,
    decodedSampleRate: audioBuf.sampleRate,
    displaySampleRate,
    durationSec,
    nyquistKhz,
    estimatedCutoffKhz,
    plotW,
    plotH,
    dbMatrix,
  };
}

export function paintSpekCanvas(
  canvas: HTMLCanvasElement,
  analysis: SpekAnalysisResult,
  options: SpekRenderOptions = {}
): void {
  const { width, height, plotX, plotY, plotW, plotH } = SPEK_CANVAS_METRICS;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const paletteId: SpekPaletteId = options.palette || 'spectrum';
  const minDb: SpekMinDb = options.minDb || -120;
  const lut = PALETTE_LUTS[paletteId] || PALETTE_LUTS.spectrum;
  const dbSpan = Math.abs(minDb);

  // Fondo negro puro estilo Spek
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  const imgData = ctx.createImageData(plotW, plotH);
  const pixels = imgData.data;
  const totalPixels = plotW * plotH;
  const { dbMatrix, meta, numChannels, displaySampleRate, durationSec, nyquistKhz } = analysis;

  for (let i = 0; i < totalPixels; i++) {
    const db = dbMatrix[i];
    const level = Math.max(0, Math.min(1, (db - minDb) / dbSpan));
    const lutIdx = Math.min(255, Math.max(0, Math.round(level * 255)));
    const pIdx = i * 4;
    pixels[pIdx] = lut.r[lutIdx];
    pixels[pIdx + 1] = lut.g[lutIdx];
    pixels[pIdx + 2] = lut.b[lutIdx];
    pixels[pIdx + 3] = 255;
  }

  ctx.putImageData(imgData, plotX, plotY);

  // Borde fino blanco/gris alrededor del gráfico (estilo Spek)
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1;
  ctx.strokeRect(plotX - 0.5, plotY - 0.5, plotW + 1, plotH + 1);

  // Cabecera superior estilo Spek
  const titleName = meta.fileName || 'Audio';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(fitTextEllipsis(ctx, titleName, plotW - 140), plotX, 21);

  const effectiveBitrateKbps =
    meta.bitrateKbps && Number.isFinite(meta.bitrateKbps)
      ? meta.bitrateKbps
      : meta.fileSizeBytes && durationSec > 0
      ? Math.round((meta.fileSizeBytes * 8) / durationSec / 1000)
      : undefined;

  const infoParts = [
    meta.codec || 'AUDIO',
    effectiveBitrateKbps && Number.isFinite(effectiveBitrateKbps)
      ? `${Math.round(effectiveBitrateKbps)} kbps`
      : null,
    `${displaySampleRate} Hz`,
    meta.bitsPerSample ? `${meta.bitsPerSample} bits` : null,
    `${numChannels} ${numChannels === 1 ? 'channel' : 'channels'}`,
  ].filter(Boolean);

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillText(fitTextEllipsis(ctx, infoParts.join(', '), plotW), plotX, 39);

  ctx.fillStyle = '#71717a';
  ctx.font = '10px Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`Spek Acoustic Spectrum · FFT ${analysis.fftSize}`, plotX + plotW, 21);

  // Eje Y: Frecuencia (kHz)
  const freqStep = chooseFreqStepKHz(nyquistKhz);
  ctx.fillStyle = '#e5e7eb';
  ctx.strokeStyle = '#e5e7eb';
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let khz = 0; khz <= nyquistKhz + 0.001; khz += freqStep) {
    const ratio = khz / nyquistKhz;
    const y = Math.round(plotY + plotH - ratio * plotH) + 0.5;
    if (y < plotY - 1 || y > plotY + plotH + 1) continue;
    ctx.beginPath();
    ctx.moveTo(plotX - 5, y);
    ctx.lineTo(plotX, y);
    ctx.stroke();
    ctx.fillText(`${Math.round(khz)} kHz`, plotX - 8, y);
  }

  // Eje X: Tiempo (M:SS)
  const timeStep = chooseTimeStep(durationSec);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let t = 0; t <= durationSec + 0.01; t += timeStep) {
    const ratio = durationSec > 0 ? Math.min(1, t / durationSec) : 0;
    const x = Math.round(plotX + ratio * plotW) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, plotY + plotH + 1);
    ctx.lineTo(x, plotY + plotH + 6);
    ctx.stroke();
    ctx.fillText(formatSpekAxisTime(t), x, plotY + plotH + 9);
  }

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Time', plotX + plotW / 2, plotY + plotH + 26);

  // Barra lateral derecha de densidad espectral (dBFS)
  const barX = plotX + plotW + 16;
  const barY = plotY;
  const barW = 14;
  const barH = plotH;

  const barImg = ctx.createImageData(barW, barH);
  const barPixels = barImg.data;
  for (let row = 0; row < barH; row++) {
    const level = 1 - row / Math.max(1, barH - 1);
    const lutIdx = Math.min(255, Math.max(0, Math.round(level * 255)));
    const r = lut.r[lutIdx];
    const g = lut.g[lutIdx];
    const b = lut.b[lutIdx];
    for (let col = 0; col < barW; col++) {
      const idx = (row * barW + col) * 4;
      barPixels[idx] = r;
      barPixels[idx + 1] = g;
      barPixels[idx + 2] = b;
      barPixels[idx + 3] = 255;
    }
  }
  ctx.putImageData(barImg, barX, barY);
  ctx.strokeStyle = '#e5e7eb';
  ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('dBFS', barX + barW / 2, barY - 6);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const dbStep = minDb === -90 ? 15 : 20;
  for (let db = 0; db >= minDb; db -= dbStep) {
    const ratio = (db - minDb) / dbSpan;
    const y = Math.round(barY + barH - ratio * barH) + 0.5;
    ctx.beginPath();
    ctx.moveTo(barX + barW + 1, y);
    ctx.lineTo(barX + barW + 5, y);
    ctx.stroke();
    ctx.fillText(`${db} dB`, barX + barW + 8, y);
  }
}

export async function decodeAudioFileForSpek(
  file: File,
  targetSampleRate?: number
): Promise<AudioBuffer | null> {
  if (typeof AudioContext === 'undefined') return null;
  if (file.size > 180 * 1024 * 1024) return null;

  let ctx: AudioContext | null = null;
  try {
    if (targetSampleRate && targetSampleRate >= 8000 && targetSampleRate <= 192000) {
      try {
        ctx = new AudioContext({ sampleRate: targetSampleRate });
      } catch {
        ctx = new AudioContext();
      }
    } else {
      ctx = new AudioContext();
    }

    const buf = await file.arrayBuffer();
    return await ctx.decodeAudioData(buf);
  } catch {
    return null;
  } finally {
    if (ctx) {
      await ctx.close().catch(() => {});
    }
  }
}

export function renderSpekSpectrogramFromAudioBuffer(
  audioBuf: AudioBuffer,
  meta: SpekAudioMetadata,
  options: SpekRenderOptions = {}
): string | undefined {
  const canvas = document.createElement('canvas');
  const analysis = computeSpekAnalysis(audioBuf, meta, options);
  paintSpekCanvas(canvas, analysis, options);
  return canvas.toDataURL('image/png');
}

export async function generateSpekSpectrogramFromFile(
  file: File,
  meta: SpekAudioMetadata,
  options: SpekRenderOptions = {}
): Promise<string | undefined> {
  const audioBuf = await decodeAudioFileForSpek(file, meta.sampleRate);
  if (!audioBuf) return undefined;
  return renderSpekSpectrogramFromAudioBuffer(
    audioBuf,
    {
      ...meta,
      fileName: meta.fileName || file.name,
      fileSizeBytes: meta.fileSizeBytes ?? file.size,
    },
    options
  );
}
