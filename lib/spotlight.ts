/** Featured (spotlight) descriptions stay short so cards read cleanly. */
export const SPOTLIGHT_DESC_MAX = 200;

/** Cut a long description to the limit, ending on a full sentence where possible. */
export function shortDesc(text: string | null | undefined, max = SPOTLIGHT_DESC_MAX): string {
  const t = (text ?? "").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (end >= 60) return cut.slice(0, end + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:–-]$/, "") + "…";
}
