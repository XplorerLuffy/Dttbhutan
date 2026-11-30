/**
 * A category's key is what packages store and links use (/packages?category=PILGRIMAGE).
 * Made once from the label and never changed, so renaming a category later does not
 * break a saved link or a package. Letters and digits only, upper case, "_" between words.
 */
export function keyFromLabel(label: string): string {
  const key = label
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40)
    .replace(/_+$/g, "");
  return key || "CATEGORY";
}

/** `key`, or `key_2`, `key_3`… when it is already taken. */
export function uniqueKey(label: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = keyFromLabel(label);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, 36)}_${n}`;
    if (!used.has(candidate)) return candidate;
  }
}
