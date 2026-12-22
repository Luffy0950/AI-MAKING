'use client';

import type { Rating } from '@/lib/db/feedback';
import { ThumbDownIcon, ThumbUpIcon } from './icons';

/** Thumbs up/down under an answer. Clicking the chosen one again takes the vote back. */
export function Feedback({ rating, onRate }: { rating?: Rating; onRate: (r: Rating | null) => void }) {
  const button = (value: Rating, label: string, Icon: typeof ThumbUpIcon) => {
    const on = rating === value;
    return (
      <button
        type="button"
        onClick={() => onRate(on ? null : value)}
        aria-label={label}
        aria-pressed={on}
        title={label}
        className={`grid size-9 place-items-center rounded-lg transition duration-150 active:scale-90 motion-reduce:transform-none ${
          on
            ? value === 'up'
              ? 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300'
              : 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-300'
            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
        }`}
      >
        <Icon size={17} fill={on ? 'currentColor' : 'none'} fillOpacity={0.15} />
      </button>
    );
  };
  return (
    <div className="not-prose mt-2 flex items-center gap-1">
      {button('up', 'Good answer', ThumbUpIcon)}
      {button('down', 'Bad answer', ThumbDownIcon)}
      {rating && <span className="ml-1 text-xs text-slate-500">Thanks for the feedback.</span>}
    </div>
  );
}
