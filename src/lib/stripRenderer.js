import { BUILTIN_STICKERS } from '../stickerData.js';

export function getTemplateShotCount(template) {
  return Array.isArray(template?.slots) && template.slots.length > 0
    ? template.slots.length
    : Number(template?.shots) || 3;
}

export function getTemplateCaptureCount(template) {
  const shots = getTemplateShotCount(template);
  const configured = Number(template?.captureCount);
  return Number.isFinite(configured) && configured >= shots ? configured : Math.min(8, shots + 2);
}

/**
 * Returns normalized % slots while honoring padding and spacing adjustments cleanly.
 */
export function getTemplateSlots(template, photoConfig = {}) {
  const slots = Array.isArray(template?.slots) && template.slots.length > 0
    ? template.slots
    : Array.from({ length: getTemplateShotCount(template) }, (_, i) => ({
        id: i,
        x: 12,
        y: 8 + i * (82 / getTemplateShotCount(template)),
        w: 76,
        h: 82 / getTemplateShotCount(template) - 4,
      }));

  const padPct = Number(photoConfig?.padding ?? 5);
  const gapPct = Number(photoConfig?.spacing ?? 5);
  if (padPct === 5 && gapPct === 5) return slots;

  const padDelta = padPct - 5;
  const gapDelta = gapPct - 5;
  const minX = Math.min(...slots.map((s) => s.x));
  const minY = Math.min(...slots.map((s) => s.y));
  const maxX = Math.max(...slots.map((s) => s.x + s.w));
  const maxY = Math.max(...slots.map((s) => s.y + s.h));

  const origW = Math.max(1, maxX - minX);
  const origH = Math.max(1, maxY - minY);
  const targetMinX = Math.max(3, Math.min(20, minX + padDelta * 0.8));
  const targetMaxX = Math.min(97, Math.max(targetMinX + 20, maxX - padDelta * 0.8));
  const targetMinY = Math.max(3, Math.min(18, minY + padDelta * 0.5));
  const targetMaxY = Math.min(93, Math.max(targetMinY + 20, maxY - padDelta * 0.5));

  const scaleX = (targetMaxX - targetMinX) / origW;
  const scaleY = (targetMaxY - targetMinY) / origH;
  const insetGap = Math.max(-1.8, Math.min(4, gapDelta * 0.25));

  return slots.map((s) => ({
    ...s,
    x: targetMinX + (s.x - minX) * scaleX + insetGap,
    y: targetMinY + (s.y - minY) * scaleY + insetGap,
    w: Math.max(8, s.w * scaleX - insetGap * 2),
    h: Math.max(8, s.h * scaleY - insetGap * 2),
  }));
}

/**
 * Extracts normalized single-column layout metrics (top, side, gap, bottom) from slots,
 * returning null for multi-column grids.
 */
export function extractSlotMetrics(slots = []) {
  if (!Array.isArray(slots) || slots.length === 0) return null;
  const xs = slots.map((s) => Number(s.x) || 0);
  const ws = slots.map((s) => Number(s.w) || 0);
  const sameColumn =
    xs.every((x) => Math.abs(x - xs[0]) < 1.5) && ws.every((w) => Math.abs(w - ws[0]) < 1.5);
  if (!sameColumn) return null;

  const sorted = [...slots].sort((a, b) => a.y - b.y);
  const topMargin = Number(sorted[0].y.toFixed(1));
  const sideMargin = Number(sorted[0].x.toFixed(1));
  const gap =
    sorted.length > 1
      ? Math.max(0, Number((sorted[1].y - (sorted[0].y + sorted[0].h)).toFixed(1)))
      : 0;
  const last = sorted[sorted.length - 1];
  const bottomMargin = Math.max(3, Number((100 - (last.y + last.h)).toFixed(1)));
  return { topMargin, sideMargin, gap, bottomMargin };
}

/**
 * Rebuilds evenly sized vertical photo slots using exact top/side/gap/bottom percentages
 * while clamping safely so slots never collide or push past bottom footer bounds.
 */
export function rebuildVerticalSlots(
  count,
  { topMargin = 6, sideMargin = 12, gap = 3, bottomMargin = 9 } = {}
) {
  const n = Math.max(1, Math.round(count));
  const safeTop = Math.max(1, Math.min(25, Number(topMargin) || 0));
  const safeSide = Math.max(2, Math.min(24, Number(sideMargin) || 0));
  const safeBottom = Math.max(3, Math.min(25, Number(bottomMargin) || 0));
  const safeGap = Math.max(0, Math.min(12, Number(gap) || 0));

  const maxAvail = Math.max(n * 8, 100 - safeTop - safeBottom - safeGap * (n - 1));
  const slotH = Number((maxAvail / n).toFixed(2));
  const slotW = Number(Math.max(20, 100 - safeSide * 2).toFixed(2));

  return Array.from({ length: n }, (_, i) => ({
    id: i,
    x: safeSide,
    y: Number((safeTop + i * (slotH + safeGap)).toFixed(2)),
    w: slotW,
    h: slotH,
  }));
}

export function getCaptureAspect(template, shotIndex = 0, photoConfig = {}) {
  const vW = template?.vW || 800;
  const vH = template?.vH || 2400;
  const slots = getTemplateSlots(template, photoConfig);
  const slot = slots[Math.min(shotIndex, slots.length - 1)];
  return (slot.w * vW) / (slot.h * vH);
}

/**
 * Computes safe footer Y coordinate (%) below all photo slots so text never overlaps photos.
 */
export function getFooterCenterY(template, photoConfig = {}) {
  const slots = getTemplateSlots(template, photoConfig);
  const maxBottom = Math.max(...slots.map((s) => s.y + s.h));
  const remaining = Math.max(4, 100 - maxBottom);
  return Math.min(97.2, maxBottom + remaining * 0.52);
}

/**
 * Checks whether a sticker point (x%, y%) sits safely outside all photo slots.
 */
export function isSafeMarginPoint(x, y, slots, paddingPct = 1.5) {
  return !slots.some(
    (s) =>
      x > s.x - paddingPct &&
      x < s.x + s.w + paddingPct &&
      y > s.y - paddingPct &&
      y < s.y + s.h + paddingPct
  );
}

/**
 * Converts template decorations into canvas sticker objects, verifying every coordinate
 * or clamping it into outer safe margins so stickers never block faces.
 */
export function buildInitialStickersFromTemplate(template, photoConfig = {}) {
  const slots = getTemplateSlots(template, photoConfig);
  const list = Array.isArray(template?.decorations) ? template.decorations : [];
  return list.flatMap((dec, idx) => {
    const asset = BUILTIN_STICKERS.find((item) => item.id === dec.stickerId);
    if (!asset) return [];
    let x = Number(dec.x ?? 50);
    let y = Number(dec.y ?? 5);
    if (!isSafeMarginPoint(x, y, slots, 1.5)) {
      const minX = Math.min(...slots.map((s) => s.x));
      const maxX = Math.max(...slots.map((s) => s.x + s.w));
      const minY = Math.min(...slots.map((s) => s.y));
      const maxY = Math.max(...slots.map((s) => s.y + s.h));

      if (y < minY && minY >= 3.5) {
        y = Number((minY * 0.45).toFixed(2));
      } else if (minX >= 6 && idx % 2 === 0) {
        x = Number((minX * 0.48).toFixed(2));
      } else if (100 - maxX >= 6) {
        x = Number((maxX + (100 - maxX) * 0.52).toFixed(2));
      } else if (100 - maxY >= 4) {
        y = Number(Math.min(97.5, maxY + (100 - maxY) * 0.5).toFixed(2));
      }
      if (!isSafeMarginPoint(x, y, slots, 1.5)) return [];
    }
    return [
      {
        id: `tpl-${Date.now()}-${idx}`,
        content: asset.dataUri,
        x,
        y,
        scale: Math.max(0.28, Math.min(0.85, Number(dec.scale) || 0.35)),
        rotation: Number(dec.rotation) || 0,
        flipH: false,
      },
    ];
  });
}

export function isImageSource(value) {
  return (
    typeof value === 'string' &&
    (value.startsWith('data:image') || /^https?:\/\//i.test(value) || value.startsWith('blob:'))
  );
}

export function getContainDimensions(naturalWidth, naturalHeight, boxSize) {
  const w = Number(naturalWidth) || boxSize;
  const h = Number(naturalHeight) || boxSize;
  const ratio = w / Math.max(1, h);
  return ratio >= 1
    ? { width: boxSize, height: boxSize / ratio }
    : { width: boxSize * ratio, height: boxSize };
}

export function drawImageCover(ctx, img, x, y, width, height) {
  const imageAspect = img.width / img.height;
  const slotAspect = width / height;
  let sx;
  let sy;
  let sw;
  let sh;

  if (imageAspect > slotAspect) {
    sh = img.height;
    sw = img.height * slotAspect;
    sx = (img.width - sw) / 2;
    sy = 0;
  } else {
    sw = img.width;
    sh = img.width / slotAspect;
    sx = 0;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, width, height);
}

export function drawFrameBackground(ctx, width, height, frame) {
  if (!frame) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (frame.type === 'color') {
    ctx.fillStyle = frame.bg || '#ffffff';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (frame.type === 'image' || frame.type === 'background') {
    ctx.fillStyle = frame.baseColor || '#ffffff';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const design = frame.design || (frame.id === 'checkered' ? 'checkered' : 'default');
  const inset = Math.max(18, width * 0.035);

  if (design === 'checkered' || frame.id === 'checkered') {
    ctx.fillStyle = frame.baseColor || '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = frame.patternColor || '#cbd5e1';
    const cell = Math.max(16, width * 0.125);
    for (let y = 0; y < height; y += cell) {
      for (let x = 0; x < width; x += cell) {
        if (Math.floor(x / cell + y / cell) % 2 === 0) {
          ctx.fillRect(x, y, cell, cell);
        }
      }
    }
    return;
  }

  if (design === 'parchment') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(1, '#fde68a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(2.5, width * 0.005);
    ctx.setLineDash([width * 0.014, width * 0.009]);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  if (design === 'sky_clouds') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#cbe7ff');
    grad.addColorStop(1, '#a0c4ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    const step = Math.max(52, width * 0.12);
    for (let y = step / 2; y < height; y += step) {
      for (let x = step / 2; x < width; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2.5, width * 0.005), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.5, width * 0.005);
    ctx.setLineDash([width * 0.015, width * 0.01]);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  if (design === 'dark_glam') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#18181b');
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 85; i += 1) {
      const rx = (Math.sin(i * 123.45) * 0.5 + 0.5) * width;
      const ry = (Math.cos(i * 321.54) * 0.5 + 0.5) * height;
      const sz = (i % 3 === 0 ? 3.2 : 1.6) * (width / 800);
      ctx.globalAlpha = i % 2 === 0 ? 0.3 : 0.6;
      ctx.fillRect(rx, ry, sz, sz);
    }
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(2, width * 0.003);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.restore();
    return;
  }

  if (design === 'rodeo_pink') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#fdf2f8');
    grad.addColorStop(1, '#fbcfe8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = Math.max(2, width * 0.004);
    ctx.setLineDash([width * 0.012, width * 0.008]);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  if (frame.color1 && frame.color2) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, frame.color1);
    grad.addColorStop(1, frame.color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  ctx.fillStyle = frame.baseColor || frame.bg || '#ffffff';
  ctx.fillRect(0, 0, width, height);
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function drawFrameBackgroundAsync(ctx, width, height, frame, renderAsBackground = false) {
  if ((frame?.type === 'background' || renderAsBackground) && frame?.src) {
    const bgImg = await loadImage(frame.src);
    if (bgImg) {
      drawImageCover(ctx, bgImg, 0, 0, width, height);
      return;
    }
  }
  drawFrameBackground(ctx, width, height, frame);
}

const overlayProbeCache = new Map();

/**
 * Inspects an uploaded 'image' frame to confirm every photo slot center is genuinely transparent.
 * If an opaque wallpaper/JPEG was stored with type='image', returns false so it renders BEHIND photos.
 */
export async function probeFrameIsOverlay(frame, slots = []) {
  if (!frame || frame.type !== 'image' || !frame.src) return false;
  const cacheKey = `${frame.src.slice(0, 128)}:${frame.src.length}:${slots.map((s) => `${s.x},${s.y}`).join('|')}`;
  if (overlayProbeCache.has(cacheKey)) return overlayProbeCache.get(cacheKey);

  const img = await loadImage(frame.src);
  if (!img || !slots.length) return false;

  const w = 60;
  const h = Math.max(60, Math.round((60 * (img.naturalHeight || 3)) / Math.max(1, img.naturalWidth || 1)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return false;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const hasAllCutouts = slots.every((s) => {
    const px = Math.max(0, Math.min(w - 1, Math.round(((s.x + s.w / 2) / 100) * w)));
    const py = Math.max(0, Math.min(h - 1, Math.round(((s.y + s.h / 2) / 100) * h)));
    const alpha = ctx.getImageData(px, py, 1, 1).data[3];
    return alpha < 220;
  });

  overlayProbeCache.set(cacheKey, hasAllCutouts);
  return hasAllCutouts;
}

/**
 * Renders the final photostrip canvas with 1:1 parity against DecorateView DOM preview.
 * Applies the selected photo filter ONCE here on raw unfiltered captures.
 */
export async function renderFinalStrip({
  template,
  frame,
  photos,
  filter,
  stickers = [],
  brandText = 'STUDIO BOOTH',
  fontFamily = 'Kanit',
  photoConfig = {},
  scale = 2,
}) {
  if (document?.fonts?.ready) {
    await document.fonts.ready;
  }

  const vW = template?.vW || 800;
  const vH = template?.vH || 2400;
  const maxDim = Math.max(vW, vH);
  const safeScale = Math.max(1, Math.min(scale, Math.floor(3840 / maxDim) || 1));
  const cW = Math.round(vW * safeScale);
  const cH = Math.round(vH * safeScale);

  const canvas = document.createElement('canvas');
  canvas.width = cW;
  canvas.height = cH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้าง Canvas สำหรับบันทึกภาพได้');

  // 1. Frame background (renders uploaded background OR opaque legacy image BEHIND locked photos)
  const slots = getTemplateSlots(template, photoConfig);
  const renderOnTop = await probeFrameIsOverlay(frame, slots);
  await drawFrameBackgroundAsync(ctx, cW, cH, frame, frame?.type === 'image' && !renderOnTop);

  // 2. Photos in exact percentage slots (single filter pass!)
  const loadedPhotos = await Promise.all(
    slots.map((_, i) => (photos[i] ? loadImage(photos[i]) : Promise.resolve(null)))
  );

  loadedPhotos.forEach((img, i) => {
    const slot = slots[i];
    const x = (slot.x / 100) * cW;
    const y = (slot.y / 100) * cH;
    const width = (slot.w / 100) * cW;
    const height = (slot.h / 100) * cH;
    const radius = Math.min(width, height) * ((photoConfig?.borderRadius ?? 0) / 100);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.clip();

    ctx.fillStyle = '#e4e4e7';
    ctx.fillRect(x, y, width, height);
    if (img) {
      ctx.filter = filter?.css || 'none';
      drawImageCover(ctx, img, x, y, width, height);
      ctx.filter = 'none';
    }
    ctx.restore();

    const bw = (photoConfig?.borderWidth || 0) * (cW / 800);
    if (bw > 0) {
      ctx.save();
      ctx.strokeStyle = photoConfig.borderColor || '#ffffff';
      ctx.lineWidth = bw;
      ctx.beginPath();
      ctx.roundRect(x + bw / 2, y + bw / 2, Math.max(1, width - bw), Math.max(1, height - bw), radius);
      ctx.stroke();
      ctx.restore();
    }
  });

  // 3. Optional PNG Frame Overlay (only when photo slot centers are genuinely transparent!)
  if (renderOnTop && frame?.type === 'image' && frame.src) {
    const overlay = await loadImage(frame.src);
    if (overlay) {
      drawImageCover(ctx, overlay, 0, 0, cW, cH);
    }
  }

  // 4. Date Stamp (safe top margin above slot 0)
  const textColor = frame?.text || '#111827';
  if (photoConfig?.showDate !== false) {
    const today = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.78;
    ctx.font = `600 ${Math.round(cW * 0.022)}px '${fontFamily}', sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(today, cW * 0.045, cH * 0.02);
    ctx.restore();
  }

  // 5. Footer Brand Caption (strictly centered in safe bottom margin)
  if (brandText) {
    const footerY = (getFooterCenterY(template, photoConfig) / 100) * cH;
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(cW * 0.032)}px '${fontFamily}', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(brandText, cW / 2, footerY, cW * 0.88);
    ctx.restore();
  }

  // 6. Stickers (1:1 WYSIWYG parity with 12cqw * scale in DOM preview)
  for (const s of stickers) {
    ctx.save();
    const absX = (s.x / 100) * cW;
    const absY = (s.y / 100) * cH;
    ctx.translate(absX, absY);
    ctx.rotate(((s.rotation || 0) * Math.PI) / 180);
    if (s.flipH) ctx.scale(-1, 1);

    const size = cW * 0.12 * (s.scale || 1);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = size * 0.05;
    ctx.shadowOffsetY = size * 0.02;

    if (isImageSource(s.content)) {
      const img = await loadImage(s.content);
      if (img) {
        const dim = getContainDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, size);
        ctx.drawImage(img, -dim.width / 2, -dim.height / 2, dim.width, dim.height);
      }
    } else if (s.content) {
      const textSize = s.isText ? size * 0.42 : size;
      ctx.font = `${s.isText ? '700 ' : ''}${textSize}px '${s.fontFamily || fontFamily}', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (s.isText && s.bgPill) {
        const m = ctx.measureText(s.content);
        const pw = m.width + textSize * 0.96;
        const ph = textSize * 1.48;
        ctx.fillStyle = s.bgPill;
        ctx.beginPath();
        ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
        ctx.fill();
      }
      ctx.fillStyle = s.color || textColor;
      ctx.fillText(s.content, 0, 0);
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.95);
}

/**
 * Generates a blank transparent-cutout PNG stencil matching the exact slot geometry
 * so designers can decorate frames in Canva/Photoshop and re-upload as PNG overlays.
 */
export function generateBlankStencilDataUrl({
  template,
  frame = null,
  photoConfig = {},
  scale = 1,
  includeFrameStyle = false,
} = {}) {
  const vW = template?.vW || 800;
  const vH = template?.vH || 2400;
  const cW = Math.round(vW * scale);
  const cH = Math.round(vH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = cW;
  canvas.height = cH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้าง Canvas สำหรับแม่แบบ PNG ได้');

  if (includeFrameStyle && frame && frame.type !== 'image') {
    drawFrameBackground(ctx, cW, cH, frame);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cW, cH);
  }

  // Punch true alpha=0 transparent cutouts where customer photos sit underneath
  const slots = getTemplateSlots(template, photoConfig);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  for (const slot of slots) {
    const x = (slot.x / 100) * cW;
    const y = (slot.y / 100) * cH;
    const width = (slot.w / 100) * cW;
    const height = (slot.h / 100) * cH;
    const radius = Math.min(width, height) * ((photoConfig?.borderRadius ?? 4) / 100);
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
