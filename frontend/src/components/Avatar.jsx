import React from 'react';

export default function Avatar({ src, name = '?', size = 'md', square = false }) {
  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-xl'
  };

  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const radius = square ? 'rounded-xl' : 'rounded-full';

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size]} ${radius} object-cover border border-emerald-200 dark:border-emerald-800 shrink-0 bg-slate-100 dark:bg-slate-800`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size]} ${radius} bg-gradient-to-br from-emerald-500 to-emerald-700 text-white font-bold flex items-center justify-center shrink-0 shadow-sm`}
    >
      {initials}
    </div>
  );
}
