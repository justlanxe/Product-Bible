import { useId } from 'react';

// The company mark, drawn as vector so it stays sharp at any size.
// Same artwork as public/logo.svg (also used as the browser-tab icon via src/app/icon.svg).
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="Logo">
      <defs>
        <linearGradient id={`${id}g`} x1="0.7" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#0b6b35" />
          <stop offset="1" stopColor="#3f9a2c" />
        </linearGradient>
        <linearGradient id={`${id}y`} x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#fff200" />
          <stop offset="1" stopColor="#ecd900" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id}g)`} d="M102 9 L119 37 C95 50 70 65 60 82 C55 96 58 110 68 122 C75 132 90 142 95 155 C99 166 95 178 85 180 C67 182 47 168 39 147 C31 122 39 94 57 68 C71 47 91 30 102 9 Z" />
      <path fill={`url(#${id}y)`} d="M107 76 C104 66 113 58 124 59 C140 60 155 80 163 108 C170 135 162 162 142 178 C128 188 110 192 95 191 C118 183 135 168 141 150 C147 131 140 115 127 104 C116 95 109 86 107 76 Z" />
    </svg>
  );
}
