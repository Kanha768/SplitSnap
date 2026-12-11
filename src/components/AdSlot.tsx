import React from 'react';

interface AdSlotProps {
  variant: 'leaderboard' | 'rectangle';
}

/**
 * CLS-safe reserved-space advertisement container compliant with Google AdSense.
 * Explicit min-height prevents layout shift before/during ad render.
 */
export const AdSlot: React.FC<AdSlotProps> = ({variant}) => {
  const isLeaderboard = variant === 'leaderboard';

  return (
    <aside
      aria-label="Advertisement"
      className={`flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-100/70 px-4 py-3 text-center dark:border-slate-800 dark:bg-slate-900/50 ${
        isLeaderboard ? 'min-h-[90px]' : 'min-h-[250px]'
      }`}
    >
      <span className="text-[11px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
        Advertisement
      </span>
      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        {isLeaderboard
          ? 'Reserved Leaderboard Slot (728×90 / Responsive)'
          : 'Reserved Rectangle Slot (300×250 / Responsive)'}
      </p>
    </aside>
  );
};
