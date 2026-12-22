// Starred guidelines, kept in this browser.
const KEY = 'foresight-guideline-favourites';

export function readFavourites(): number[] {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

/** Returns the new list. */
export function toggleFavourite(id: number): number[] {
  const now = readFavourites();
  const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: lasts as long as the page */ }
  return next;
}
