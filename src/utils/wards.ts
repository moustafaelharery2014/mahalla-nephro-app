export const CUSTOM_WARD_VALUE = '__custom__';
export const CUSTOM_WARD_OPTION_LABEL = 'مكان / قسم آخر (اكتب الاسم)';

/**
 * Normalizes a ward name by trimming leading/trailing spaces
 * and collapsing consecutive whitespace into a single space.
 */
export function normalizeWardName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Merges one or more ward lists into a deduplicated, normalized array
 * while preserving the original ordering of first appearance.
 */
export function mergeWardLists(...lists: (readonly (string | undefined | null)[])[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const list of lists) {
    for (const item of list) {
      if (!item) continue;
      const normalized = normalizeWardName(item);
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        merged.push(normalized);
      }
    }
  }

  return merged;
}

/**
 * Resolves the final normalized ward name from the selector value and optional custom input.
 */
export function resolveWardSelection(selectedOption: string, customWard: string): string {
  if (selectedOption === CUSTOM_WARD_VALUE) {
    return normalizeWardName(customWard);
  }
  return normalizeWardName(selectedOption);
}
