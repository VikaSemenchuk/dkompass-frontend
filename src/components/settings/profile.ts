// Cities we have service data for (a fixed list, not free text).
export const CITIES = ['Koblenz', 'Andernach', 'Neuwied', 'Vallendar'] as const;
export type City = (typeof CITIES)[number];

// Optional personal data. Both fields may stay empty.
export interface Profile {
  displayName: string;
  city: City | '';
}

export const EMPTY_PROFILE: Profile = { displayName: '', city: '' };

export function isProfileEmpty(profile: Profile): boolean {
  return profile.displayName === '' && profile.city === '';
}

// "Anna Maria Schmidt" -> "AM", "anna" -> "A", "" -> "".
// Array.from splits by real characters, so letters outside the basic
// alphabet (Ukrainian, German umlauts) are not cut in half.
export function getInitials(displayName: string): string {
  return displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase();
}

// "Later" on Kompi's invitation hides it for this browser session only.
// This is not personal data, so sessionStorage is fine here.
const NUDGE_DISMISSED_KEY = 'dkompass_profile_nudge_dismissed';

export function wasNudgeDismissed(): boolean {
  try {
    return sessionStorage.getItem(NUDGE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberNudgeDismissed(): void {
  try {
    sessionStorage.setItem(NUDGE_DISMISSED_KEY, '1');
  } catch {
    // Storage is not available: the invitation simply shows again after a reload.
  }
}
