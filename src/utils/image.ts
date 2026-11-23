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
