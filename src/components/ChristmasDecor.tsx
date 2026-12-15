import React from 'react';
import { Sparkles, X } from 'lucide-react';

const SNOWFLAKES = [
  { left: '4%', size: 8, duration: '13s', delay: '0s', opacity: 0.55 },
  { left: '11%', size: 6, duration: '16s', delay: '2.5s', opacity: 0.45 },
  { left: '18%', size: 10, duration: '12s', delay: '1.2s', opacity: 0.6 },
  { left: '26%', size: 7, duration: '18s', delay: '4s', opacity: 0.4 },
  { left: '34%', size: 9, duration: '14s', delay: '0.6s', opacity: 0.5 },
  { left: '43%', size: 6, duration: '15s', delay: '3.2s', opacity: 0.45 },
  { left: '52%', size: 11, duration: '13.5s', delay: '5s', opacity: 0.55 },
  { left: '61%', size: 7, duration: '17s', delay: '1.8s', opacity: 0.4 },
  { left: '69%', size: 9, duration: '12.5s', delay: '3.8s', opacity: 0.6 },
  { left: '77%', size: 6, duration: '16.5s', delay: '0.9s', opacity: 0.45 },
  { left: '85%', size: 10, duration: '14.5s', delay: '2.1s', opacity: 0.5 },
  { left: '93%', size: 8, duration: '15.5s', delay: '4.5s', opacity: 0.55 },
];

export const ChristmasSnowOverlay: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="animate-snow absolute -top-6 select-none text-red-700/20 dark:text-amber-100/35"
          style={{
            left: flake.left,
            fontSize: `${flake.size}px`,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            opacity: flake.opacity,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
};

export const ChristmasLightsDivider: React.FC = () => {
  const bulbs = [
    '#DC2626',
    '#F59E0B',
    '#16A34A',
    '#EAB308',
    '#DC2626',
    '#16A34A',
    '#F59E0B',
    '#DC2626',
    '#16A34A',
    '#EAB308',
    '#DC2626',
    '#16A34A',
  ];
  return (
    <div
      aria-hidden="true"
      className="flex w-full items-center justify-between overflow-hidden px-3 py-1"
    >
      {bulbs.map((color, index) => (
        <span
          key={index}
          className="animate-twinkle h-2 w-2 rounded-full shadow-sm"
          style={{
            backgroundColor: color,
            animationDelay: `${(index % 4) * 0.65}s`,
          }}
        />
      ))}
    </div>
  );
};

interface ChristmasSeasonBannerProps {
  onOpenAiTutor: () => void;
  onDismiss: () => void;
}

export const ChristmasSeasonBanner: React.FC<ChristmasSeasonBannerProps> = ({
  onOpenAiTutor,
  onDismiss,
}) => {
  const now = new Date();
  const christmas = new Date(now.getFullYear(), 11, 25);
  const diffDays = Math.max(
    0,
    Math.ceil((christmas.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / (1000 * 60 * 60 * 24))
  );

  const countdownLabel =
    diffDays === 0
      ? 'Merry Christmas! Happy Holiday Studying'
      : `${diffDays} day${diffDays === 1 ? '' : 's'} to Christmas`;

  return (
    <section
      aria-label="December Christmas Study Season"
      className="relative overflow-hidden rounded-2xl border border-emerald-900/15 bg-gradient-to-br from-[#0F3D26] via-[#144D31] to-[#7F1D1D] p-5 sm:p-6 text-white shadow-sm dark:border-emerald-800/40"
    >
      <ChristmasLightsDivider />

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Hide holiday banner"
        className="absolute right-3 top-3 flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pr-8 sm:pr-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-amber-200">
            <span>December Holiday Edition</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{countdownLabel}</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
            Season’s Greetings from Prime Ed Solutions
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-emerald-50/90">
            Download lecture PDFs, past papers, and audio notes for offline holiday revision, or ask Prime Ed AI for instant Economics &amp; Accounting explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAiTutor}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ask Prime Ed AI</span>
          </button>
        </div>
      </div>
    </section>
  );
};
