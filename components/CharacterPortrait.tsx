'use client';

import React from 'react';
import { CHARACTERS } from '@/lib/crewData';

interface CharacterPortraitProps {
  speaker: string;
  size?: number;
}

export function CharacterPortrait({ speaker, size = 56 }: CharacterPortraitProps) {
  const char = CHARACTERS.find(
    (c) => c.name.toUpperCase() === speaker.toUpperCase() || c.id.toUpperCase() === speaker.toUpperCase()
  );

  const color =
    char?.primaryColor ||
    (speaker === 'VANCE'
      ? '#EF4444'
      : speaker === 'KAEL'
      ? '#F59E0B'
      : '#A855F7');

  const initials = speaker.slice(0, 2).toUpperCase();

  return (
    <div
      style={{
        width: size,
        height: size,
        borderColor: color,
        background: `radial-gradient(circle at 35% 30%, ${color}33, #0B1120 75%)`,
      }}
      className="relative shrink-0 rounded-lg border flex items-center justify-center overflow-hidden"
    >
      <svg
        viewBox="0 0 64 64"
        className="w-full h-full"
        aria-label={speaker}
      >
        {/* Stylized geometric operative silhouette */}
        <circle cx="32" cy="24" r="11" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="2" />
        <path
          d="M14 58 C14 42, 50 42, 50 58"
          fill={color}
          fillOpacity="0.22"
          stroke={color}
          strokeWidth="2"
        />
        {/* Tactical visor */}
        <rect x="23" y="20" width="18" height="5" rx="2" fill={color} />
      </svg>
      <span
        style={{ color }}
        className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold tracking-tight"
      >
        {initials}
      </span>
    </div>
  );
}
