// Small text and time helpers used by announcements (pure, unit-tested).

/** Plain-text preview of a markdown post: no symbols, at most 140 characters. */
export function previewText(markdown: string, max = 140): string {
  const text = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** An ISO time → "YYYY-MM-DDTHH:mm" in Malaysia time, for <input type="datetime-local">. */
export function toMytLocalInput(iso: string | null): string {
  if (!iso) return "";
  const myt = new Date(new Date(iso).getTime() + 8 * 60 * 60 * 1000);
  return myt.toISOString().slice(0, 16);
}
