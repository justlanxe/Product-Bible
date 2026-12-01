import { useEffect, useState, type CSSProperties } from 'react';

// The width / height ratio of an image, once it has loaded (4:3 until then).
export function useImageRatio(src: string, fallback = 4 / 3) {
  const [loaded, setLoaded] = useState<{ src: string; ratio: number } | null>(null);
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (alive && img.naturalWidth && img.naturalHeight)
        setLoaded({ src, ratio: img.naturalWidth / img.naturalHeight });
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src]);
  return loaded?.src === src ? loaded.ratio : fallback;
}

// A box shaped exactly like the image, so it shows uncropped and hotspot percentages map onto it.
// Tall images are narrowed so the box is never taller than `maxH` (a CSS length).
export const imageBox = (ratio: number, maxH = '75vh'): CSSProperties => ({
  aspectRatio: ratio,
  width: `min(100%, calc(${maxH} * ${ratio}))`,
  marginInline: 'auto',
});
