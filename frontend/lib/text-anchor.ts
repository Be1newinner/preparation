export interface TextAnchor {
  quote: string;
  prefix: string;
  suffix: string;
}

export interface HighlightItem extends TextAnchor {
  id: string;
  count: number;
}

export interface TextSegment {
  node: Text;
  start: number;
  end: number;
}

const CONTEXT_LEN = 40;
const SKIP_SELECTOR =
  'button, input, textarea, select, script, style, noscript, .katex-mathml, [data-annotation-ui], [data-annotation-badge], [aria-label="breadcrumb"]';

/** Pure matcher: resolves an anchor to `[start, end)` in `fullText`, disambiguating repeats via `prefix`/`suffix`. */
export function findAnchorOffset(fullText: string, anchor: TextAnchor): [number, number] | null {
  const { quote, prefix, suffix } = anchor;
  if (!quote) return null;

  const hits: number[] = [];
  let from = 0;
  while (from <= fullText.length - quote.length) {
    const idx = fullText.indexOf(quote, from);
    if (idx < 0) break;
    hits.push(idx);
    from = idx + 1;
  }

  if (hits.length === 1) {
    return [hits[0], hits[0] + quote.length];
  }

  if (hits.length > 1) {
    let bestIdx = hits[0];
    let bestScore = -1;
    for (const idx of hits) {
      let score = 0;
      const before = fullText.slice(Math.max(0, idx - prefix.length), idx);
      for (let i = 1; i <= Math.min(before.length, prefix.length); i++) {
        if (before[before.length - i] === prefix[prefix.length - i]) score++;
        else break;
      }
      const afterStart = idx + quote.length;
      const after = fullText.slice(afterStart, afterStart + suffix.length);
      for (let i = 0; i < Math.min(after.length, suffix.length); i++) {
        if (after[i] === suffix[i]) score++;
        else break;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
    return [bestIdx, bestIdx + quote.length];
  }

  // Whitespace-tolerant fallback when formatting/newlines shifted slightly
  const tokens = quote.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  const match = new RegExp(escaped).exec(fullText);
  return match ? [match.index, match.index + match[0].length] : null;
}

function isSkippedElement(el: Element | null, root: HTMLElement): boolean {
  if (!el || el === root) return false;
  return Boolean(el.closest(SKIP_SELECTOR));
}

export function collectTextSegments(root: HTMLElement): { segments: TextSegment[]; fullText: string } {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
      return isSkippedElement(node.parentElement, root) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });

  const segments: TextSegment[] = [];
  const parts: string[] = [];
  let cursor = 0;
  let current = walker.nextNode();
  while (current) {
    const text = current as Text;
    const len = text.data.length;
    segments.push({ node: text, start: cursor, end: cursor + len });
    parts.push(text.data);
    cursor += len;
    current = walker.nextNode();
  }
  return { segments, fullText: parts.join("") };
}

/** Captures `{ quote, prefix, suffix, rect }` for a user selection inside `root`, or `null` if invalid/empty. */
export function captureSelectionAnchor(
  root: HTMLElement,
  selection: Selection
): (TextAnchor & { rect: DOMRect }) | null {
  if (selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;

  const startEl =
    range.startContainer.nodeType === Node.TEXT_NODE
      ? range.startContainer.parentElement
      : (range.startContainer as Element | null);
  const endEl =
    range.endContainer.nodeType === Node.TEXT_NODE
      ? range.endContainer.parentElement
      : (range.endContainer as Element | null);
  if (isSkippedElement(startEl, root) || isSkippedElement(endEl, root)) return null;

  const { segments, fullText } = collectTextSegments(root);
  let startOffset: number | null = null;
  let endOffset: number | null = null;
  const segRange = document.createRange();

  for (const seg of segments) {
    segRange.selectNodeContents(seg.node);
    if (range.compareBoundaryPoints(Range.END_TO_START, segRange) >= 0) continue;
    if (range.compareBoundaryPoints(Range.START_TO_END, segRange) <= 0) break;

    const localStart =
      range.compareBoundaryPoints(Range.START_TO_START, segRange) <= 0 ? 0 : range.startOffset;
    const localEnd =
      range.compareBoundaryPoints(Range.END_TO_END, segRange) >= 0 ? seg.node.data.length : range.endOffset;

    if (startOffset === null) startOffset = seg.start + localStart;
    endOffset = seg.start + localEnd;
  }

  if (startOffset === null || endOffset === null || endOffset <= startOffset) return null;

  // Trim outer whitespace so saved quotes stay exact
  while (startOffset < endOffset && /\s/.test(fullText[startOffset]!)) startOffset++;
  while (endOffset > startOffset && /\s/.test(fullText[endOffset - 1]!)) endOffset--;
  const quote = fullText.slice(startOffset, endOffset);
  if (!quote) return null;

  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  return {
    quote,
    prefix: fullText.slice(Math.max(0, startOffset - CONTEXT_LEN), startOffset),
    suffix: fullText.slice(endOffset, Math.min(fullText.length, endOffset + CONTEXT_LEN)),
    rect,
  };
}

/** Removes all injected `<mark data-annotation-id>` wrappers and `(N)` badges, restoring merged text nodes. */
export function clearHighlights(root: HTMLElement): void {
  const parents = new Set<Node>();
  root.querySelectorAll("[data-annotation-badge]").forEach((el) => {
    if (el.parentNode) parents.add(el.parentNode);
    el.remove();
  });
  root.querySelectorAll("mark[data-annotation-id]").forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    parents.add(parent);
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    mark.remove();
  });
  parents.forEach((p) => p.normalize());
}

/** Applies highlights and clickable `(N)` count badges for every matching item in `root`. */
export function applyHighlights(root: HTMLElement, items: HighlightItem[]): void {
  clearHighlights(root);
  if (items.length === 0) return;

  const { segments, fullText } = collectTextSegments(root);
  if (!fullText) return;

  type Resolved = { item: HighlightItem; start: number; end: number };
  const resolved: Resolved[] = [];
  for (const item of items) {
    const match = findAnchorOffset(fullText, item);
    if (match) resolved.push({ item, start: match[0], end: match[1] });
  }
  resolved.sort((a, b) => a.start - b.start || a.end - b.end);

  // Skip overlapping spans so `<mark>` tags never nest or invalidate sibling splits
  const nonOverlapping: Resolved[] = [];
  let lastEnd = -1;
  for (const r of resolved) {
    if (r.start < lastEnd) continue;
    nonOverlapping.push(r);
    lastEnd = r.end;
  }

  // Apply right-to-left so splitting a text node never shifts earlier offsets
  for (let i = nonOverlapping.length - 1; i >= 0; i--) {
    const { item, start, end } = nonOverlapping[i]!;
    const overlappingSegs = segments.filter((s) => s.end > start && s.start < end);
    let lastMark: HTMLElement | null = null;

    for (const seg of overlappingSegs) {
      const localStart = Math.max(0, start - seg.start);
      const localEnd = Math.min(seg.node.data.length, end - seg.start);
      if (localEnd <= localStart || !seg.node.parentNode) continue;

      const target = localStart > 0 ? seg.node.splitText(localStart) : seg.node;
      const sliceLen = localEnd - localStart;
      if (sliceLen < target.data.length) target.splitText(sliceLen);

      const mark = document.createElement("mark");
      mark.dataset.annotationId = item.id;
      mark.className =
        "cursor-pointer rounded-xs bg-amber-200/70 text-inherit underline decoration-amber-500/70 decoration-2 underline-offset-2 transition-colors hover:bg-amber-300/80 dark:bg-amber-400/25 dark:decoration-amber-400/80 dark:hover:bg-amber-400/40";
      target.parentNode!.insertBefore(mark, target);
      mark.appendChild(target);
      lastMark = mark;
    }

    if (lastMark && lastMark.parentNode) {
      const badge = document.createElement("button");
      badge.type = "button";
      badge.dataset.annotationBadge = item.id;
      badge.setAttribute("aria-label", `${item.count} saved Claude ${item.count === 1 ? "answer" : "answers"}`);
      badge.textContent = `(${item.count})`;
      badge.className =
        "ml-0.5 inline-flex cursor-pointer items-center rounded px-1 py-0 align-baseline text-[0.75em] font-semibold text-amber-700 transition-colors hover:bg-amber-200/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:text-amber-300 dark:hover:bg-amber-400/30";
      lastMark.after(badge);
    }
  }
}
