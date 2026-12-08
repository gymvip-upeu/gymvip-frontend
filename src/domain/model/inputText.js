// Callers retain their own type checks, trimming and length constraints.
export function hasControlCharacters(value, { includeC1 = false, allowLineBreaks = false } = {}) {
  for (const character of value) {
    const code = character.codePointAt(0);
    if (allowLineBreaks && (code === 10 || code === 13)) continue;
    if (code <= 31 || code === 127 || includeC1 && code >= 128 && code <= 159) return true;
  }
  return false;
}
