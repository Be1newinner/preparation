/**
 * Renders every screen against a fake Prep API and checks that each one loads its data
 * without crashing, signs in, signs out, and asks for the password again when it stops working.
 */
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { fakeApi, TODAY, type FetchLog } from "./support/fixtures";

const mockStore = new Map<string, string>();

jest.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));

jest.mock("react-native-webview", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const WebView = (props: { source: { html: string } }) => <View testID="webview" accessibilityLabel={props.source.html.slice(0, 20)} />;
  return { WebView, default: WebView };
});

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({ type: "opened" })) }));

let log: FetchLog;

beforeEach(() => {
  mockStore.clear();
  log = [];
  globalThis.fetch = fakeApi(log) as unknown as typeof fetch;
});

const signedIn = () => {
  mockStore.set("prep.origin", "https://prep.example.com");
  mockStore.set("prep.token", "test-token");
};

const APP = "./src/app";

type Json = ReturnType<typeof screen.toJSON>;

/** All text on screen, joined, so a failure shows what the screen did say. */
function allText(node: Json | string = screen.toJSON()): string {
  if (node === null) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map((n) => allText(n)).join(" ");
  return (node.children ?? []).map((n) => allText(n as Json | string)).join(" ");
}

/** Waits for `text`, and checks no error box or 404 shows. */
async function expectLoaded(text: string | RegExp) {
  await waitFor(() => expect(allText()).toMatch(text), { timeout: 4000 });
  expect(allText()).not.toMatch(/No route|This screen doesn't exist|answered HTTP|Can't reach/i);
}

describe("signing in", () => {
  it("asks for the address and password, checks them and opens Today", async () => {
    await renderRouter(APP, { initialUrl: "/" });
    await expectLoaded(/Sign in/i);

    await fireEvent.changeText(screen.getByLabelText(/address/i), "prep.example.com");
    await fireEvent.changeText(screen.getByLabelText(/password/i), "wrong");
    await fireEvent.press(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(allText()).toMatch(/not accepted/i));
    expect(mockStore.has("prep.token")).toBe(false);

    await fireEvent.changeText(screen.getByLabelText(/password/i), "test-token");
    await fireEvent.press(screen.getByRole("button", { name: /sign in/i }));
    await expectLoaded("Heaps");
    expect(mockStore.get("prep.token")).toBe("test-token");
    expect(mockStore.get("prep.origin")).toBe("https://prep.example.com");
    expect(log.every((c) => c.url.startsWith("https://prep.example.com/api/v1/"))).toBe(true);
  });

  it("goes back to sign-in when the saved password stops working", async () => {
    mockStore.set("prep.origin", "https://prep.example.com");
    mockStore.set("prep.token", "rotated");
    await renderRouter(APP, { initialUrl: "/" });
    await waitFor(() => expect(allText()).toMatch(/not accepted/i), { timeout: 4000 });
    expect(mockStore.has("prep.token")).toBe(false);
    expect(mockStore.get("prep.origin")).toBe("https://prep.example.com");
  });

  it("keeps signed-out deep links on the sign-in screen", async () => {
    await renderRouter(APP, { initialUrl: "/team" });
    expect(await screen.findByLabelText(/password/i, undefined, { timeout: 4000 })).toBeTruthy();
    expect(log).toHaveLength(0);
  });

  describe("when site URL is given in .env", () => {
    const prevEnv = process.env.EXPO_PUBLIC_SITE_URL;

    beforeEach(() => {
      process.env.EXPO_PUBLIC_SITE_URL = "preparation-roan-one.vercel.app";
    });

    afterEach(() => {
      if (prevEnv === undefined) delete process.env.EXPO_PUBLIC_SITE_URL;
      else process.env.EXPO_PUBLIC_SITE_URL = prevEnv;
    });

    it("does not ask for the site address and signs in against the configured site", async () => {
      await renderRouter(APP, { initialUrl: "/" });
      await expectLoaded(/Sign in/i);

      expect(screen.queryByLabelText(/address/i)).toBeNull();
      await fireEvent.changeText(screen.getByLabelText(/password/i), "test-token");
      await fireEvent.press(screen.getByRole("button", { name: /sign in/i }));
      await expectLoaded("Heaps");
      expect(mockStore.get("prep.token")).toBe("test-token");
      expect(mockStore.get("prep.origin")).toBe("https://preparation-roan-one.vercel.app");
      expect(log.every((c) => c.url.startsWith("https://preparation-roan-one.vercel.app/api/v1/"))).toBe(true);
    });

    it("requires re-signing in if a different site was previously saved", async () => {
      mockStore.set("prep.origin", "https://old.example.com");
      mockStore.set("prep.token", "test-token");
      await renderRouter(APP, { initialUrl: "/" });
      await expectLoaded(/Sign in/i);
      expect(screen.queryByLabelText(/address/i)).toBeNull();
      expect(mockStore.has("prep.token")).toBe(false);
    });
  });
});

describe("every screen loads", () => {
  beforeEach(signedIn);

  it.each([
    ["/", "Heaps"],
    ["/practice", /min/],
    ["/dsa", /Kth Largest/],
    ["/design", /Parking lot|LLD/],
    ["/more", /Sign out/],
    ["/dsa/215", /Keep a min-heap/],
    ["/dsa/learnings", /Check bounds/],
    ["/dsa/plan", /Week\s+1\s+:\s+Heaps/],
    ["/check/7", /What happens when Redis is down/],
    ["/checks/hld", /rate limiter/i],
    ["/stories/hld", /rate limiter/i],
    ["/stories/fsd", /news feed/i],
    ["/design/lld/sessions", /Module 1 build/],
    ["/design/hld/mistakes", /Forgot edge/],
    ["/design/lld/plan", /Parking lot/],
    ["/design/hld/guides", /URL shortener/],
    [`/doc/lesson-41`, /Mark as read/i],
    ["/doc/story-7", /Take the check/],
    ["/lessons", /Graphs/],
    ["/review", /C12|min/],
    ["/team", /Two problems a day/],
    ["/scheduler", /Daily lesson/],
    ["/library", /System design/],
    ["/library/story", /rate limiter/i],
  ])("%s", async (url, text) => {
    await renderRouter(APP, { initialUrl: url });
    await expectLoaded(text);
  });

  it("opens a document by its repo path in the reader", async () => {
    await renderRouter(APP, { initialUrl: "/doc/source/interviews/system-design/hld/url-shortener.md" });
    expect(await screen.findByTestId("webview", {}, { timeout: 4000 })).toBeOnTheScreen();
    expect(log.map((c) => c.url)).toContain(
      "https://prep.example.com/api/v1/documents/by-source?path=interviews%2Fsystem-design%2Fhld%2Furl-shortener.md",
    );
  });

  it("shows not-found for bad parameters instead of calling the API", async () => {
    for (const url of ["/check/abc", "/design/xyz/sessions", "/checks/lld"]) {
      log.length = 0;
      await renderRouter(APP, { initialUrl: url });
      await waitFor(() => expect(allText()).toMatch(/not found|doesn't exist|isn't valid|Unknown/i), { timeout: 4000 });
      expect(log.some((c) => /undefined|NaN|xyz|abc/.test(c.url))).toBe(false);
      await screen.unmount();
    }
  });

  it("reveals the approved solution of a cleared problem on tap", async () => {
    await renderRouter(APP, { initialUrl: "/dsa/215" });
    await expectLoaded(/Approved solution/);
    expect(allText()).not.toMatch(/the top is the kth largest/);
    await fireEvent.press(await screen.findByRole("button", { name: /show solution/i }));
    await waitFor(() => expect(allText()).toMatch(/the top is the kth largest/));
  });

  it("records the request before showing a pending problem's solution", async () => {
    await renderRouter(APP, { initialUrl: "/dsa/704" });
    await expectLoaded(/haven't cleared this problem/);
    expect(allText()).not.toMatch(/Halve the closed range/);
    await fireEvent.press(await screen.findByRole("button", { name: /show the solution/i }));
    await waitFor(() =>
      expect(log.some((c) => c.method === "POST" && c.url.endsWith("/dsa/problems/704/solution/shown"))).toBe(true),
    );
  });

  it("marks today's lesson read", async () => {
    await renderRouter(APP, { initialUrl: "/doc/lesson-41" });
    await fireEvent.press(await screen.findByRole("button", { name: /mark as read/i }, { timeout: 4000 }));
    await waitFor(() => expect(log.some((c) => c.method === "POST" && c.url.endsWith("/documents/lesson-41/read"))).toBe(true));
    const post = log.find((c) => c.method === "POST")!;
    expect(JSON.parse(post.body!).readAt).toEqual(expect.any(String));
    expect(TODAY).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
