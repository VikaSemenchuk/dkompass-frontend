/** Lowercase and drop accents: "Über" and "uber" become the same word. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Shared empty list, so components get a stable default. */
export const NO_HIGHLIGHT: readonly string[] = [];

/** Splits a search query into normalized words. */
export function getSearchWords(query: string): string[] {
  return normalizeText(query).split(/\s+/).filter(Boolean);
}

/** Finds [start, end) ranges of the words in the original text (accent-insensitive). */
export function findRanges(text: string, words: readonly string[]): Array<[number, number]> {
  // Normalize char by char, so every normalized char knows its original index.
  let normalized = '';
  const originalIndex: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const piece = normalizeText(text.charAt(i));
    for (let j = 0; j < piece.length; j += 1) {
      normalized += piece.charAt(j);
      originalIndex.push(i);
    }
  }

  const ranges: Array<[number, number]> = [];
  for (const word of words) {
    let from = 0;
    while (from <= normalized.length - word.length) {
      const index = normalized.indexOf(word, from);
      if (index === -1) break;
      const start = originalIndex[index] ?? 0;
      const end = (originalIndex[index + word.length - 1] ?? start) + 1;
      ranges.push([start, end]);
      from = index + word.length;
    }
  }

  // Merge overlapping ranges so <mark> tags never nest.
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push([range[0], range[1]]);
    }
  }
  return merged;
}
