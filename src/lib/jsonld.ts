/**
 * Serialize structured data for <script type="application/ld+json">.
 * JSON.stringify alone does NOT escape "<", so a value like "</script><script>…" (e.g. from ?q=)
 * would break out of the tag. Escape the characters that matter inside an HTML script element.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
}
