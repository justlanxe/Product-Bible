import type { Settings } from '@/lib/types';

// The Oracle Petroleum logo, used when an image watermark is chosen but none uploaded.
export const DEFAULT_WATERMARK = '/logo.svg';

// Used when the watermark is on but no text was entered.
export const DEFAULT_WATERMARK_TEXT = 'CONFIDENTIAL';

type Viewer = { name: string; role: string } | null;
const when = (now: Date) => ({
  date: now.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }),
  time: now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
});

// The small viewer line in the corner of every watermarked image, so a leaked copy shows
// who opened it and when: "Juan Dela Cruz · Quality / Check Assurance · Nov 26, 2026 09:52 AM".
export function viewerStamp(viewer: Viewer, now = new Date()) {
  const { date, time } = when(now);
  return [viewer?.name ?? 'Unknown user', viewer?.role, `${date} ${time}`].filter(Boolean).join(' · ');
}

// The main watermark text. It may also use {name}, {role}, {date} and {time}.
export function watermarkText(s: Settings, viewer: Viewer, now = new Date()) {
  const t = s.watermarkText.trim() || DEFAULT_WATERMARK_TEXT;
  const { date, time } = when(now);
  return t
    .replace(/\{name\}/gi, viewer?.name ?? 'Unknown user')
    .replace(/\{role\}/gi, viewer?.role ?? '')
    .replace(/\{date\}/gi, date)
    .replace(/\{time\}/gi, time)
    .replace(/(\s*·\s*)+$/, '')
    .trim();
}

const load = (src: string, cors: boolean) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image could not be loaded.'));
    img.src = src;
  });

const toUrl = (c: HTMLCanvasElement) =>
  new Promise<string>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('Could not draw the image.'))), 'image/webp', 0.92),
  );

const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const ANGLE = (-28 * Math.PI) / 180;

// Draws the watermark onto a W×H canvas. Sizes follow the image width, so the mark looks
// the same on any image size. Text gets a dark outline under white, so it shows on light
// and dark photos alike.
function drawMarks(ctx: CanvasRenderingContext2D, W: number, H: number, s: Settings, text: string, logo: HTMLImageElement | null) {
  ctx.save();
  ctx.globalAlpha = s.watermarkOpacity / 100;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const textAt = (x: number, y: number, px: number) => {
    ctx.font = `bold ${px}px ${FONT}`;
    ctx.lineWidth = Math.max(1, px * 0.14);
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  };
  const logoSize = (w: number) => {
    const ratio = logo && logo.naturalWidth ? logo.naturalHeight / logo.naturalWidth : 1;
    return [w, w * ratio] as const;
  };

  if (s.watermarkPosition === 'diagonal') {
    // A tiled pattern over the whole image, rotated, with every other row shifted by half
    // a step, so no crop can cut it out.
    const D = Math.hypot(W, H);
    let stepX: number, stepY: number;
    const px = Math.max(12, W * 0.028);
    if (logo) {
      // Logos stay upright: a straight, staggered grid.
      const [lw, lh] = logoSize(W * 0.14);
      stepX = lw * 2.2;
      stepY = lh * 2;
      for (let r = 0, y = stepY / 2; y < H + stepY; y += stepY, r++)
        for (let x = r % 2 ? 0 : stepX / 2; x < W + stepX; x += stepX)
          ctx.drawImage(logo, x - lw / 2, y - lh / 2, lw, lh);
    } else {
      ctx.translate(W / 2, H / 2);
      ctx.rotate(ANGLE);
      ctx.font = `bold ${px}px ${FONT}`;
      stepX = ctx.measureText(text).width + px * 4;
      stepY = px * 4.5;
      for (let r = 0, y = -D / 2; y < D / 2 + stepY; y += stepY, r++)
        for (let x = -D / 2 - (r % 2 ? stepX / 2 : 0); x < D / 2 + stepX; x += stepX) textAt(x, y, px);
    }
  } else if (s.watermarkPosition === 'center') {
    if (logo) {
      const [lw, lh] = logoSize(W * 0.42);
      ctx.drawImage(logo, (W - lw) / 2, (H - lh) / 2, lw, lh);
    } else {
      let px = Math.max(13, W * 0.05);
      ctx.font = `bold ${px}px ${FONT}`;
      const w = ctx.measureText(text).width;
      if (w > W * 0.85) px *= (W * 0.85) / w; // shrink long text to fit
      textAt(W / 2, H / 2, px);
    }
  } else {
    // Bottom banner.
    if (logo) {
      const [lw, lh] = logoSize(W * 0.14);
      ctx.drawImage(logo, W - lw - W * 0.03, H - lh - W * 0.03, lw, lh);
    } else {
      let px = Math.max(12, W * 0.026);
      ctx.font = `bold ${px}px ${FONT}`;
      const w = ctx.measureText(text).width;
      if (w > W * 0.92) px *= (W * 0.92) / w;
      const band = px * 2.2;
      ctx.globalAlpha = Math.max(s.watermarkOpacity / 100, 0.5);
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(0, H - band, W, band);
      ctx.font = `bold ${px}px ${FONT}`;
      ctx.fillStyle = '#fff';
      ctx.fillText(text, W / 2, H - band / 2);
    }
  }
  ctx.restore();
}

// The viewer line: small, in a dark pill in a bottom corner (top corner when the bottom
// banner is in use), clearly readable whatever the watermark opacity.
function drawStamp(ctx: CanvasRenderingContext2D, W: number, H: number, s: Settings, stamp: string) {
  if (!stamp) return;
  ctx.save();
  let px = Math.max(10, W * 0.017);
  ctx.font = `600 ${px}px ${FONT}`;
  const max = W * 0.9;
  const tw = ctx.measureText(stamp).width;
  if (tw > max) {
    px = Math.max(8, (px * max) / tw);
    ctx.font = `600 ${px}px ${FONT}`;
  }
  const w = ctx.measureText(stamp).width + px * 1.4;
  const h = px * 1.9;
  const m = Math.max(4, W * 0.015);
  const top = s.watermarkPosition === 'bottom' && s.watermarkKind !== 'image';
  const y = top ? m : H - m - h;
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath();
  ctx.roundRect(m, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stamp, m + px * 0.7, y + h / 2);
  ctx.restore();
}

// Draws the watermark into the image's own pixels and returns a blob URL of the result,
// so saving or opening the image keeps the mark. If the image comes from a server that
// does not allow this (no CORS), it returns a transparent watermark-only image to lay over
// the original instead (`burned: false`).
// With `blur`, also returns, for the "blurred, hover to preview" mode, `blurUrl`: the image
// heavily blurred with the watermark on top, and `cleanUrl`: the sharp image with no
// watermark, shown only inside the preview circle. `w`/`h` are the drawn image's size.
export async function renderWatermarked(
  src: string,
  s: Settings,
  text: string,
  stamp = '',
  blur = false,
  maxSide = 2000,
): Promise<{ url: string; burned: boolean; w: number; h: number; blurUrl?: string; cleanUrl?: string }> {
  const local = src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('/');
  let base: HTMLImageElement;
  let cors = true;
  try {
    base = await load(src, !local);
  } catch {
    if (local) throw new Error('Image could not be loaded.');
    base = await load(src, false); // loads, but cannot be drawn into
    cors = false;
  }
  const logo = s.watermarkKind === 'image' ? await load(s.watermarkImage || DEFAULT_WATERMARK, false).catch(() => null) : null;

  const scale = Math.min(1, maxSide / Math.max(base.naturalWidth || 1, base.naturalHeight || 1));
  const W = Math.max(1, Math.round((base.naturalWidth || 800) * scale));
  const H = Math.max(1, Math.round((base.naturalHeight || 600) * scale));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  if (cors) ctx.drawImage(base, 0, 0, W, H);
  drawMarks(ctx, W, H, s, text, logo);
  drawStamp(ctx, W, H, s, stamp);
  try {
    const url = await toUrl(c);
    let blurUrl: string | undefined;
    let cleanUrl: string | undefined;
    if (blur && cors) {
      // Blur by shrinking to a tiny copy and stretching it back: works in every browser.
      const tiny = document.createElement('canvas');
      tiny.width = Math.max(4, Math.round(W / 40));
      tiny.height = Math.max(4, Math.round(H / 40));
      const t = tiny.getContext('2d')!;
      t.imageSmoothingQuality = 'high';
      t.drawImage(base, 0, 0, tiny.width, tiny.height);
      const b = document.createElement('canvas');
      b.width = W;
      b.height = H;
      const bctx = b.getContext('2d')!;
      bctx.imageSmoothingQuality = 'high';
      bctx.drawImage(tiny, 0, 0, W, H);
      drawMarks(bctx, W, H, s, text, logo);
      drawStamp(bctx, W, H, s, stamp);
      blurUrl = await toUrl(b);
      const clean = document.createElement('canvas');
      clean.width = W;
      clean.height = H;
      clean.getContext('2d')!.drawImage(base, 0, 0, W, H);
      cleanUrl = await toUrl(clean);
    }
    return { url, burned: cors, w: W, h: H, blurUrl, cleanUrl };
  } catch {
    // Canvas was tainted after all: redraw the marks alone.
    const o = document.createElement('canvas');
    o.width = W;
    o.height = H;
    const octx = o.getContext('2d')!;
    drawMarks(octx, W, H, s, text, logo);
    drawStamp(octx, W, H, s, stamp);
    return { url: await toUrl(o), burned: false, w: W, h: H };
  }
}
