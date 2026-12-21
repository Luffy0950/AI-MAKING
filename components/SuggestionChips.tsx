/** Clickable follow-up suggestions shown under the latest answer. */
export function SuggestionChips({ items, onPick }: { items: string[]; onPick: (text: string) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col items-start gap-1.5">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onPick(item)}
          className="rounded-full border border-zinc-300 px-3 py-1 text-left text-sm text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          → {item}
        </button>
      ))}
    </div>
  );
}
