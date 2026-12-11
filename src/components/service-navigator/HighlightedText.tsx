import { findRanges } from './searchText';

export function HighlightedText({
  text,
  words,
}: {
  text: string;
  words: readonly string[];
}) {
  if (words.length === 0) return <>{text}</>;

  const ranges = findRanges(text, words);
  if (ranges.length === 0) return <>{text}</>;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach(([start, end], index) => {
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <mark
        key={index}
        className="rounded-sm bg-amber-soft px-0.5 text-emerald-ink"
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}
