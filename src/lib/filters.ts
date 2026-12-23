import { FilterId, FilterPreset } from '../types';

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'ccd2005',
    name: 'CCD 2005',
    shortLabel: 'CCD 2005',
    cssFilter: 'contrast(1.12) saturate(1.18) sepia(0.18) brightness(1.02)',
    tintColor: '#F2A818',
    tintOpacity: 0.08,
    grain: 0.14,
    vignette: 0.42,
  },
  {
    id: 'fuji400',
    name: 'Fuji 400',
    shortLabel: 'Fuji 400',
    cssFilter: 'contrast(1.06) saturate(1.12) hue-rotate(-6deg) brightness(1.04)',
    tintColor: '#4CAF6E',
    tintOpacity: 0.07,
    grain: 0.12,
    vignette: 0.34,
  },
  {
    id: 'y2kwarm',
    name: 'Y2K Warm',
    shortLabel: 'Y2K Warm',
    cssFilter: 'contrast(1.16) saturate(1.26) sepia(0.28) brightness(1.0)',
    tintColor: '#DF611C',
    tintOpacity: 0.12,
    grain: 0.18,
    vignette: 0.48,
  },
  {
    id: 'bwgrain',
    name: 'B&W Grain',
    shortLabel: 'B&W Grain',
    cssFilter: 'grayscale(1) contrast(1.25) brightness(0.98)',
    tintColor: '#26201D',
    tintOpacity: 0.05,
    grain: 0.24,
    vignette: 0.55,
  },
];

export function getPreset(id: FilterId): FilterPreset {
  return FILTER_PRESETS.find((f) => f.id === id) ?? FILTER_PRESETS[0];
}

export function formatRetroDate(date = new Date()): string {
  const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  const m = months[date.getMonth()];
  const d = String(date.getDate()).padStart(2, '0');
  const y = String(date.getFullYear()).slice(-2);
  return `${m} ${d} '${y}`;
}

export function playShutterSound() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // ignore if browser blocks audio
  }
}

export function renderFilteredPhoto(
  source: HTMLVideoElement | HTMLImageElement,
  filterId: FilterId,
  options: { showDateStamp: boolean; timestampLabel?: string; width?: number; height?: number }
): string {
  const preset = getPreset(filterId);
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth || 960 : source.naturalWidth || 960;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight || 1280 : source.naturalHeight || 1280;

  // Target 3:4 portrait aspect ratio matching the digicam viewfinder
  const targetRatio = 3 / 4;
  const outW = options.width ?? 900;
  const outH = options.height ?? 1200;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Cover-crop
  const srcRatio = srcW / srcH;
  let sx = 0, sy = 0, sw = srcW, sh = srcH;
  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.save();
  ctx.filter = preset.cssFilter;
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
  ctx.restore();

  // Color tint
  ctx.save();
  ctx.globalAlpha = preset.tintOpacity;
  ctx.fillStyle = preset.tintColor;
  ctx.fillRect(0, 0, outW, outH);
  ctx.restore();

  // Subtle film grain
  ctx.save();
  const dots = Math.floor(outW * outH * 0.012);
  for (let i = 0; i < dots; i++) {
    const gx = Math.random() * outW;
    const gy = Math.random() * outH;
    const a = Math.random() * preset.grain;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,248,230,${a})` : `rgba(20,12,8,${a})`;
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();

  // Vignette
  const grad = ctx.createRadialGradient(
    outW / 2, outH / 2, outW * 0.25,
    outW / 2, outH / 2, outH * 0.72
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(18,10,6,${preset.vignette})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, outW, outH);

  // Retro LED Date Stamp
  if (options.showDateStamp) {
    const stamp = options.timestampLabel ?? formatRetroDate();
    ctx.save();
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(stamp, outW - 38, outH - 36);
    ctx.fillStyle = '#F2A818';
    ctx.fillText(stamp, outW - 40, outH - 38);
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}

/** Generate crisp placeholder retro photo cards for first-run demo */
export function makeSampleDataUrl(
  c1: string,
  c2: string,
  c3: string,
  label: string,
  sunX = 0.65,
  sunY = 0.34
): string {
  const w = 600, h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, c1);
  bg.addColorStop(0.55, c2);
  bg.addColorStop(1, c3);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Retro sun orb
  ctx.beginPath();
  ctx.arc(w * sunX, h * sunY, 68, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 245, 220, 0.88)';
  ctx.fill();

  // Horizon silhouette
  ctx.fillStyle = 'rgba(26, 18, 14, 0.72)';
  ctx.fillRect(0, h * 0.68, w, h * 0.32);

  // Soft grain
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Stamp
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F2A818';
  ctx.fillText(label, w - 28, h - 28);

  return canvas.toDataURL('image/jpeg', 0.85);
}
