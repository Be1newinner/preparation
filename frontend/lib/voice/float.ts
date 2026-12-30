/**
 * A small window for the voice chat that stays on top of everything, so Lara is there in any tab or
 * app. In the desktop app it's an always-on-top window (electron/main.cjs, "lara-float"); in Chrome,
 * a Document Picture-in-Picture window. React draws into it with a portal.
 */
const WIDTH = 380;
const HEIGHT = 300;

declare global {
  interface Window {
    documentPictureInPicture?: { requestWindow(o: { width: number; height: number }): Promise<Window> };
  }
}

export const isDesktop = () => Boolean(window.electronAPI?.isElectron);
export const canFloat = () => isDesktop() || Boolean(window.documentPictureInPicture);

/** null = refused: Chrome wants a click for it, unless it asked for the window itself. */
export async function openFloat(): Promise<Window | null> {
  try {
    const w = isDesktop()
      ? window.open("about:blank", "lara-float", `popup,width=${WIDTH},height=${HEIGHT}`)
      : ((await window.documentPictureInPicture?.requestWindow({ width: WIDTH, height: HEIGHT })) ?? null);
    if (!w) return null;
    const doc = w.document;
    doc.title = "Lara";
    doc.documentElement.className = document.documentElement.className; // theme and fonts
    doc.documentElement.style.cssText = document.documentElement.style.cssText;
    for (const el of document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>("link[rel=stylesheet], style")) {
      const copy = doc.importNode(el, true);
      if ("href" in el && "href" in copy) copy.href = el.href; // absolute: about:blank has no address of its own
      doc.head.append(copy);
    }
    return w;
  } catch {
    return null;
  }
}
