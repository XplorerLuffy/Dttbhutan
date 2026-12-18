/**
 * The small line under a trip's "From $X" price: what the price covers. It is built from the
 * package's own "includes" and "excludes" lists, so it can never contradict them. (It used to be
 * fixed text that said the daily Sustainable Development Fee was included even on packages whose
 * admin had listed it under excludes.)
 *
 * The base claim is guide, transport and hotels; any of those the package lists under excludes is
 * dropped. The SDF is mentioned only when the package says something about it: included if listed
 * under includes, "not included" if listed under excludes, and left out when it says nothing.
 */
const SDF = /\bSDF\b|sustainable development fee/i;
const PARTS: { label: string; pattern: RegExp }[] = [
  { label: "guide", pattern: /\bguides?\b/i },
  { label: "transport", pattern: /transport|vehicle|driver/i },
  { label: "hotels", pattern: /hotel|accommodation/i },
];

export function buildPriceNote(includes: string[], excludes: string[]): string {
  const excluded = excludes.join(" | ");
  const included = includes.join(" | ");

  const covered = PARTS.filter((p) => !p.pattern.test(excluded)).map((p) => p.label);
  const sdfIncluded = SDF.test(included) && !SDF.test(excluded);
  if (sdfIncluded) covered.push("the daily SDF");

  const list = covered.length <= 1 ? covered.join("") : `${covered.slice(0, -1).join(", ")} and ${covered[covered.length - 1]}`;
  const parts: string[] = [];
  if (list) parts.push(`Includes ${list}`);
  if (SDF.test(excluded)) parts.push("SDF not included");
  return parts.join(". ");
}
