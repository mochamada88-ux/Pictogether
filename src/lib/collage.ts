import { CollageRatio, CollageTemplate, PhotoItem } from '../types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar kolase.'));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 12
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

export async function renderCollageDataUrl(
  photos: PhotoItem[],
  ratio: CollageRatio,
  template: CollageTemplate,
  title: string,
  meta: string
): Promise<string> {
  const dims =
    ratio === '9:16'
      ? { w: 1080, h: 1920 }
      : ratio === '4:5'
        ? { w: 1080, h: 1350 }
        : { w: 680, h: 1920 };

  const canvas = document.createElement('canvas');
  canvas.width = dims.w;
  canvas.height = dims.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Template surface colors
  const palette =
    template === 'scrapbook'
      ? { bg: '#F5DFB0', text: '#261A15', sub: '#4A2516', slotBg: '#26201D' }
      : template === 'polaroid'
        ? { bg: '#FDF8EE', text: '#261A15', sub: '#6B5E57', slotBg: '#DCD3C6' }
        : { bg: '#1A1513', text: '#F5DFB0', sub: '#F2A818', slotBg: '#26201D' };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, dims.w, dims.h);

  // Kodak top stripe
  const stripeColors = ['#C91E1E', '#DF611C', '#F2A818', template === 'film' ? '#F5DFB0' : '#4A2516'];
  const padX = ratio === 'strip' ? 68 : 72;
  const stripeW = (dims.w - padX * 2) / 4;
  stripeColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(padX + i * stripeW, 56, stripeW, 18);
  });

  // Film sprocket holes for Film Frame template
  if (template === 'film') {
    ctx.fillStyle = '#352D29';
    for (let y = 120; y < dims.h - 120; y += 68) {
      ctx.beginPath();
      ctx.roundRect(18, y, 24, 38, 6);
      ctx.roundRect(dims.w - 42, y, 24, 38, 6);
      ctx.fill();
    }
  }

  // Load up to 4 photos (reuse if < 4)
  const used = photos.length > 0 ? photos : [];
  const imgs: HTMLImageElement[] = [];
  for (let i = 0; i < 4; i++) {
    if (used.length === 0) break;
    imgs.push(await loadImage(used[i % used.length].dataUrl));
  }

  const gap = 28;
  const topY = 120;
  const footerH = 220;
  const areaH = dims.h - topY - footerH;
  const areaW = dims.w - padX * 2;

  if (ratio === 'strip') {
    const slotH = (areaH - gap * 3) / 4;
    imgs.forEach((img, idx) => {
      const y = topY + idx * (slotH + gap);
      drawCover(ctx, img, padX, y, areaW, slotH, template === 'polaroid' ? 4 : 14);
    });
  } else {
    const slotW = (areaW - gap) / 2;
    const slotH = (areaH - gap) / 2;
    imgs.forEach((img, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = padX + col * (slotW + gap);
      const y = topY + row * (slotH + gap);
      drawCover(ctx, img, x, y, slotW, slotH, template === 'polaroid' ? 6 : 18);
    });
  }

  // Bottom Auto-Metadata Stamp
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.text;
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title.toUpperCase(), dims.w / 2, dims.h - 122);

  ctx.fillStyle = palette.sub;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(meta, dims.w / 2, dims.h - 74);

  return canvas.toDataURL('image/png', 0.95);
}
