import React, { useState } from 'react';
import { Cpu } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  priority?: boolean;
}

export function SafeImage({ src, alt, className = '', fallbackTitle, priority = false }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#141722] via-[#0C0D12] to-[#1A102E] text-[var(--text-secondary)] p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Cpu className="w-9 h-9 text-[#00F0FF]/80 mb-2" />
        <span className="text-xs font-medium text-slate-300 line-clamp-2 max-w-[180px]">
          {fallbackTitle ?? alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
