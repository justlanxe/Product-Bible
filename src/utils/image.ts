// Reads an image file as a JPEG data URL, scaled down so its longest side is at most `max` pixels.
// Keeps part photos small enough to store inside the product record. `transparent` keeps a PNG's
// see-through background (for a watermark logo) instead of filling it white.
export const shrinkImage = (file: File, max = 640, transparent = false) =>
  new Promise<string>((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Please choose an image file (PNG or JPG).'));
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      if (!transparent) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(transparent ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('That file could not be read as an image.'));
    img.src = URL.createObjectURL(file);
  });

// Product photo rules. Below MIN_SIDE the photo cannot look sharp at the size it is shown;
// below GOOD_SIDE it is accepted with a warning. Larger photos are scaled down to MAX_SIDE.
export const PHOTO = { MIN_SIDE: 600, GOOD_SIDE: 1000, MAX_SIDE: 2400, MAX_BYTES: 20e6 };

// How sharp a photo is: the variance of the Laplacian (edge strength) of a grayscale copy at
// up to 1000px, measured in 50px tiles and averaged over the most detailed 5% of tiles. So a
// sharp product on a plain background still scores high (its label edges are crisp), while a
// blurry or blown-up photo has no crisp tile anywhere.
export function sharpness(img: CanvasImageSource & { width: number; height: number }) {
  const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
  const w = Math.max(3, Math.round(img.width * scale));
  const h = Math.max(3, Math.round(img.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const T = 50;
  const tw = Math.ceil(w / T);
  const th = Math.ceil(h / T);
  const sum = new Float64Array(tw * th);
  const sq = new Float64Array(tw * th);
  const cnt = new Uint32Array(tw * th);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
      const t = Math.floor(y / T) * tw + Math.floor(x / T);
      sum[t] += v;
      sq[t] += v * v;
      cnt[t]++;
    }
  const vars: number[] = [];
  for (let t = 0; t < tw * th; t++)
    if (cnt[t] > 100) {
      const m = sum[t] / cnt[t];
      vars.push(sq[t] / cnt[t] - m * m);
    }
  vars.sort((a, b) => b - a);
  const top = vars.slice(0, Math.max(1, Math.round(vars.length * 0.05)));
  return top.reduce((a, b) => a + b, 0) / top.length;
}
// Below this the photo is flagged as probably blurry. Measured on sample photos: sharp ones
// score about 280–2900, ones with visible blur about 5–100.
export const BLUR_LIMIT = 100;

// Whether any pixel is see-through.
function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

// Checks and prepares an uploaded product photo. Throws (with a message to show) when the
// file is not an image, too large, or too small to look sharp. Otherwise returns it as a
// JPEG data URL (WebP for see-through cut-outs), scaled to at most PHOTO.MAX_SIDE, plus a warning when it is small or blurry.
export async function prepareProductPhoto(file: File): Promise<{ url: string; warning: string }> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (PNG or JPG).');
  if (file.size > PHOTO.MAX_BYTES) throw new Error(`Image must be smaller than ${PHOTO.MAX_BYTES / 1e6} MB.`);
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src);
    const { width: w, height: h } = img;
    const short = Math.min(w, h);
    if (short < PHOTO.MIN_SIDE)
      throw new Error(
        `This photo is only ${w} × ${h} pixels, so it would look blurry. Please upload one at least ${PHOTO.MIN_SIDE} pixels on its shorter side. Use the original photo, not a screenshot or a copy from a chat app.`,
      );
    const scale = Math.min(1, PHOTO.MAX_SIDE / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    // Cut-outs (PNG/WebP with a see-through background) stay see-through, saved as WebP;
    // everything else is saved as JPEG on white.
    const seeThrough = file.type !== 'image/jpeg' && hasTransparency(ctx, c.width, c.height);
    if (!seeThrough) {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    const warnings: string[] = [];
    if (short < PHOTO.GOOD_SIDE)
      warnings.push(`It is fairly small (${w} × ${h} pixels); a photo of ${PHOTO.GOOD_SIDE}+ pixels will look sharper.`);
    if (sharpness(img) < BLUR_LIMIT) warnings.push('It looks blurry or out of focus.');
    return {
      url: seeThrough ? c.toDataURL('image/webp', 0.9) : c.toDataURL('image/jpeg', 0.9),
      warning: warnings.length ? `${warnings.join(' ')} Consider retaking it in good light, holding the camera steady.` : '',
    };
  } finally {
    URL.revokeObjectURL(src);
  }
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That file could not be read as an image.'));
    img.src = src;
  });

// Joins a second photo onto the right of an existing image, both scaled to the same height,
// so two sides of a box can be marked up as one image. `share` is the old image's part of
// the new width (0–1), used to move existing parts to their place in the joined image.
export async function joinImages(left: string, file: File, maxHeight = 1200) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (PNG or JPG).');
  const url = URL.createObjectURL(file);
  try {
    const [a, b] = await Promise.all([loadImage(left), loadImage(url)]);
    if (Math.min(b.width, b.height) < PHOTO.MIN_SIDE)
      throw new Error(
        `This photo is only ${b.width} × ${b.height} pixels, so it would look blurry. Please upload one at least ${PHOTO.MIN_SIDE} pixels on its shorter side.`,
      );
    const h = Math.min(maxHeight, Math.max(a.height, b.height));
    const wa = Math.round((a.width * h) / a.height);
    const wb = Math.round((b.width * h) / b.height);
    const canvas = document.createElement('canvas');
    canvas.width = wa + wb;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(a, 0, 0, wa, h);
    ctx.drawImage(b, wa, 0, wb, h);
    return { image: canvas.toDataURL('image/jpeg', 0.9), share: wa / (wa + wb) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
