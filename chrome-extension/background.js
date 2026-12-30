/**
 * Lara: read my tab. The Preparation app can't call an extension, so the extension asks the app:
 * "does Lara need a tab?" (a request the app holds open for up to 20 s). Only when it does is a tab
 * read, once, and sent to the app on this computer. Nothing on a page is changed.
 *
 * Chrome itself enforces which sites can be read: host_permissions in manifest.json. Tabs on any
 * other site have no address or title here and can't be read.
 */
const [APP, ...SITES] = chrome.runtime.getManifest().host_permissions;
const API = APP.replace("*", "api/v1/browser-tabs");
const HEADERS = { "X-Lara-Extension": "1", "Content-Type": "application/json" };
/** Account pages on allowed sites that may show keys or billing details */
const PRIVATE = /^https:\/\/(?:github\.com\/(?:settings|organizations\/[^/]+\/settings|[^/]+\/[^/]+\/settings|login|sessions)|leetcode\.com\/(?:accounts|subscribe|profile\/account))(?:[/?#]|$)/;

let running = false;

async function run() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      await chrome.runtime.getPlatformInfo(); // any API call keeps Chrome from stopping this worker
      const res = await fetch(`${API}/next`, { headers: HEADERS, cache: "no-store" });
      if (res.status === 204) continue;
      if (!res.ok) break;
      const { data: job } = await res.json();
      const body = JSON.stringify(await answer(job.site));
      await fetch(`${API}/jobs/${job.id}`, { method: "POST", headers: HEADERS, body });
    }
  } catch {
    // The app isn't running: the alarm tries again
  } finally {
    running = false;
  }
}

/** `site`: the host Lara was asked about, or null for "this tab". */
async function answer(site) {
  try {
    const readable = (await chrome.tabs.query({ url: SITES })).filter((t) => t.url && !PRIVATE.test(t.url));
    readable.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
    const tabs = readable.slice(0, 10).map((t) => ({ title: (t.title ?? "").slice(0, 120), url: t.url.slice(0, 200) }));
    const [front] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    // "This tab" = the one in front. If that one may not be read, the study tab used last
    const candidates = site ? readable.filter((t) => new URL(t.url).hostname === site) : readable;
    const tab = candidates.find((t) => t.id === front?.id) ?? candidates[0];
    if (!tab) return { error: site ? "not-open" : "not-allowed", tabs };
    const page = await read(tab.id).catch(() => null);
    return page ? { page, front: tab.id === front?.id, tabs } : { error: "unreadable", tabs };
  } catch {
    return { error: "unreadable", tabs: [] };
  }
}

async function read(tabId) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000));
  // MAIN world: the code editor's full text is only in the page's own `monaco` object
  const [{ result }] = await Promise.race([chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: readPage }), timeout]);
  return result;
}

/** Runs inside the page. Only reads. */
function readPage() {
  const cap = (s, n) => String(s ?? "").slice(0, n);
  const code = [];
  const add = (language, text) => {
    if (typeof text === "string" && text.trim() && !code.some((c) => c.text === text)) code.push({ language, text });
  };
  try {
    // LeetCode and NeetCode: the editor draws only the lines on screen, its model has all of them
    const editor = window.monaco?.editor;
    const shown = (editor?.getEditors?.() ?? []).map((e) => e.getModel()).filter(Boolean);
    for (const m of shown.length ? shown : (editor?.getModels?.() ?? [])) add(m.getLanguageId?.() ?? "", m.getValue());
  } catch {
    // no editor, or a changed one: the page text still has the visible lines
  }
  // GitHub's file view keeps the whole file here
  add("", document.querySelector("#read-only-cursor-text-area")?.value);

  const root = document.querySelector("main, article, [role=main]") ?? document.body;
  let text = root?.innerText ?? "";
  if (code.length) for (const el of document.querySelectorAll(".monaco-editor")) if (el.innerText) text = text.replace(el.innerText, "");
  return {
    title: cap(document.title, 200),
    url: cap(location.origin + location.pathname, 300),
    selection: cap(getSelection()?.toString().trim(), 2000),
    code: code.slice(0, 3).map((c) => ({ language: cap(c.language, 30), text: cap(c.text, 20000) })),
    text: cap(text.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(), 20000),
  };
}

chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
chrome.alarms.onAlarm.addListener(() => void run());
function start() {
  void chrome.alarms.create("connect", { periodInMinutes: 0.5 });
  void run();
}
