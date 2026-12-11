// Tailwind needs the full class names, so they are listed here.
const CLAMP_CLASSES: Record<number, string> = {
  1: 'line-clamp-1',
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
};

// Rough number of title characters that fit on one line of a tree card.
const TITLE_CHARS_PER_LINE = 23;
const TITLE_CHARS_PER_LINE_DENSE = 28;

/**
 * Picks how many description lines fit under the (up to 3 line) title, so the
 * description fills the free space of the fixed-height card. The title length
 * is only an estimate; the card also clips overflow as a safety net.
 */
export function getDescriptionClamp(
  title: string,
  isDense: boolean,
  isRoot: boolean,
): string {
  const charsPerLine = isDense ? TITLE_CHARS_PER_LINE_DENSE : TITLE_CHARS_PER_LINE;
  const titleLines = Math.min(3, Math.max(1, Math.ceil(title.length / charsPerLine)));
  const shortTitle = titleLines <= 2;
  const lines = isDense ? (shortTitle ? 4 : 3) : shortTitle ? 3 : 2;
  // The root card has an extra "Start" label above the title.
  return CLAMP_CLASSES[isRoot ? Math.max(1, lines - 1) : lines] ?? 'line-clamp-2';
}
