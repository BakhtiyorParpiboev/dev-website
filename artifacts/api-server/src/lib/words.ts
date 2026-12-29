export const WORD_NAME_MAX = 60;
export const WORD_DESCRIPTION_MAX = 1000;

export type NormalizedWord = { name: string; description: string; nameKey: string };

/**
 * Trims a Word Bubbles entry and builds its case-insensitive uniqueness key.
 * Inner whitespace runs in the name collapse to one space, so "Event  loop"
 * and "event loop" are treated as the same word.
 */
export function normalizeWordInput(input: { name: unknown; description: unknown }):
  { ok: true; value: NormalizedWord } | { ok: false; error: string } {
  if (typeof input.name !== "string" || typeof input.description !== "string") {
    return { ok: false, error: "Enter a name and a description." };
  }
  const name = input.name.trim().replace(/\s+/g, " ");
  const description = input.description.trim();
  // In Unicode mode this range matches only unpaired surrogate code units.
  const invalidText = /[\0\uD800-\uDFFF]/u;
  if (invalidText.test(name) || invalidText.test(description)) {
    return { ok: false, error: "Enter valid text for the name and description." };
  }
  if (!name) return { ok: false, error: "Enter a name." };
  if (!description) return { ok: false, error: "Enter a description." };
  if (name.length > WORD_NAME_MAX) return { ok: false, error: `Keep the name to ${WORD_NAME_MAX} characters or fewer.` };
  if (description.length > WORD_DESCRIPTION_MAX) {
    return { ok: false, error: `Keep the description to ${WORD_DESCRIPTION_MAX} characters or fewer.` };
  }
  return { ok: true, value: { name, description, nameKey: name.toLowerCase() } };
}
