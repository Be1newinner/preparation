/**
 * What the page is about, e.g. "LC 567 · Permutation in String", read from its own heading.
 * Null on the home page.
 */
export function pageLabel(pathname: string): string | null {
  if (pathname === "/") return null;
  const h1 = document.querySelector("main h1");
  // Join the heading's parts (the "LC 567" badge, the title…) so they don't run together
  const parts = h1 ? Array.from(h1.childNodes, (n) => n.textContent?.trim() ?? "").filter(Boolean) : [];
  return parts.join(" · ") || pathname;
}
