import React from 'react';

interface NuanceStickerProps {
  id: string;
  isSelected?: boolean;
  size?: 'sm' | 'md';
}

export const NuanceSticker: React.FC<NuanceStickerProps> = ({ id, isSelected, size = 'md' }) => {
  const isSm = size === 'sm';
  const boxSize = isSm ? 'w-5 h-5' : 'w-7 h-7';
  const svgSize = isSm ? 'w-3 h-3' : 'w-4 h-4';
  const baseRing = isSm
    ? isSelected
      ? 'ring-1 ring-white shadow-sm scale-105'
      : 'ring-1 ring-white shadow-xs'
    : isSelected
      ? 'ring-2 ring-white shadow-md scale-105'
      : 'ring-2 ring-white shadow-sm';

  switch (id) {
    case 'neutral':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-slate-200 to-slate-300 text-slate-700 flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <circle cx="9" cy="10" r="1.4" fill="currentColor" />
            <circle cx="15" cy="10" r="1.4" fill="currentColor" />
            <path
              d="M9 15.2c1.8 1 4.2 1 6 0"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'animated':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-fuchsia-500 via-purple-500 to-indigo-600 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M5 19L9.2 8.2L15.8 14.8L5 19Z"
              fill="currentColor"
              fillOpacity="0.95"
            />
            <circle cx="16.5" cy="6.5" r="1.4" fill="#FDE047" />
            <circle cx="19.5" cy="11" r="1.1" fill="#67E8F9" />
            <circle cx="12" cy="4.8" r="1.1" fill="#F9A8D4" />
            <path
              d="M14.5 9.5c1.2-1.2 2.8-1.5 4.2-1"
              stroke="#FDE047"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'happy':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 text-amber-950 flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M7.8 10.2c.6-.9 1.8-.9 2.4 0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M13.8 10.2c.6-.9 1.8-.9 2.4 0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M7.5 14c1.2 2.4 3 3.4 4.5 3.4s3.3-1 4.5-3.4H7.5Z"
              fill="currentColor"
            />
          </svg>
        </span>
      );

    case 'energetic':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-sky-400 via-cyan-500 to-blue-600 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M13.2 3.5L6.5 13h5l-1 7.5 7-9.5h-5l.7-7.5Z"
              fill="#FEF08A"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );

    case 'excited':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M8.5 7.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2.8-1.6Z"
              fill="#FEF08A"
            />
            <path
              d="M15.5 7.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2.8-1.6Z"
              fill="#FEF08A"
            />
            <path
              d="M8.2 14.5c1.1 2.1 2.5 3 3.8 3s2.7-.9 3.8-3H8.2Z"
              fill="currentColor"
            />
          </svg>
        </span>
      );

    case 'serious':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M7.5 8.8l3 .6M16.5 8.8l-3 .6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="9.2" cy="11.2" r="1.2" fill="currentColor" />
            <circle cx="14.8" cy="11.2" r="1.2" fill="currentColor" />
            <path
              d="M9 15.8h6"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'calm':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-teal-400 to-emerald-600 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M7.5 10.5c.8.9 2.2.9 3 0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M13.5 10.5c.8.9 2.2.9 3 0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M9.5 15c1.5 1.1 3.5 1.1 5 0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'whisper':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-violet-400 to-indigo-600 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <circle cx="9" cy="9.5" r="1.2" fill="currentColor" />
            <circle cx="15" cy="9.5" r="1.2" fill="currentColor" />
            <circle cx="12" cy="14" r="1.3" fill="currentColor" />
            <path
              d="M12 13.5v6"
              stroke="#FEF08A"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'sad':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-blue-400 to-indigo-700 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <circle cx="9" cy="10" r="1.2" fill="currentColor" />
            <circle cx="15" cy="10" r="1.2" fill="currentColor" />
            <path
              d="M8.8 16.5c1.8-1.5 4.6-1.5 6.4 0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M16.8 12.2c.6 1 .9 1.8.9 2.4a.9.9 0 0 1-1.8 0c0-.6.3-1.4.9-2.4Z"
              fill="#93C5FD"
            />
          </svg>
        </span>
      );

    case 'angry':
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-gradient-to-br from-red-500 to-rose-700 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={svgSize} fill="none">
            <path
              d="M7.2 8.2l3.4 1.6M16.8 8.2l-3.4 1.6"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <circle cx="9.2" cy="11.5" r="1.2" fill="currentColor" />
            <circle cx="14.8" cy="11.5" r="1.2" fill="currentColor" />
            <path
              d="M8.8 16.6c1.8-1.4 4.6-1.4 6.4 0"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    default:
      return (
        <span
          aria-hidden="true"
          className={`${boxSize} rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 ${baseRing}`}
        >
          <svg viewBox="0 0 24 24" className={isSm ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} fill="currentColor">
            <circle cx="12" cy="12" r="5" />
          </svg>
        </span>
      );
  }
};

interface ToneStickerProps {
  level: number;
  isSelected?: boolean;
}

export const ToneSticker: React.FC<ToneStickerProps> = ({ level, isSelected }) => {
  const baseRing = isSelected
    ? 'ring-2 ring-white/95 shadow-md scale-105'
    : 'ring-2 ring-white shadow-sm';

  if (level === 1) {
    // Sério: deep slate/navy low-frequency grave wave sticker
    return (
      <span
        aria-hidden="true"
        className={`w-7 h-7 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-sky-300 flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <path d="M6 15v-3M10 17V9M14 16v-5M18 14v-2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  if (level === 2) {
    // Médio / Equilibrado: balanced teal/indigo wave sticker
    return (
      <span
        aria-hidden="true"
        className={`w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-teal-500 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
          <path d="M5.5 12h13" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" strokeLinecap="round" />
          <path d="M6 14v-4M10 16V8M14 16V8M18 14v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  // Nível 3 — Animado: energetic amber/rose rising wave + sparkle sticker
  return (
    <span
      aria-hidden="true"
      className={`w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
        <path d="M5.5 16v-3M9.5 17V9M13.5 17V6.5M17.5 15V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="18" cy="5.5" r="1.4" fill="#FEF08A" />
      </svg>
    </span>
  );
};

interface VoiceGenderStickerProps {
  gender: 'Feminino' | 'Masculino';
  isSelected?: boolean;
  size?: 'sm' | 'md';
}

export const VoiceGenderSticker: React.FC<VoiceGenderStickerProps> = ({
  gender,
  isSelected,
  size = 'md',
}) => {
  const isSm = size === 'sm';
  const boxSize = isSm ? 'w-4 h-4' : 'w-7 h-7';
  const svgSize = isSm ? 'w-2.5 h-2.5' : 'w-4 h-4';
  const baseRing = isSm
    ? isSelected
      ? 'ring-1 ring-white shadow-sm'
      : 'ring-1 ring-white/90 shadow-xs'
    : isSelected
      ? 'ring-2 ring-white shadow-md scale-105'
      : 'ring-2 ring-white shadow-sm';

  if (gender === 'Feminino') {
    return (
      <span
        aria-hidden="true"
        className={`${boxSize} rounded-full bg-gradient-to-br from-pink-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
      >
        <svg viewBox="0 0 24 24" className={svgSize} fill="none">
          {/* Studio headphone band + feminine presenter silhouette */}
          <path
            d="M6.2 12a5.8 5.8 0 0 1 11.6 0"
            stroke="#FDE68A"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="12" cy="10.2" r="3" fill="currentColor" />
          <path
            d="M8.5 10.2c-.3 1.8-.9 3.1-1.3 3.7M15.5 10.2c.3 1.8.9 3.1 1.3 3.7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M7.2 18.8c1-2.2 2.7-3.3 4.8-3.3s3.8 1.1 4.8 3.3"
            fill="currentColor"
          />
        </svg>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${boxSize} rounded-full bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white flex items-center justify-center shrink-0 transition-transform ${baseRing}`}
    >
      <svg viewBox="0 0 24 24" className={svgSize} fill="none">
        {/* Studio headphone band + masculine presenter silhouette */}
        <path
          d="M6.2 12a5.8 5.8 0 0 1 11.6 0"
          stroke="#93C5FD"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="12" cy="10.2" r="3" fill="currentColor" />
        <path
          d="M6.8 18.8c1-2.3 2.8-3.4 5.2-3.4s4.2 1.1 5.2 3.4"
          fill="currentColor"
        />
      </svg>
    </span>
  );
};
