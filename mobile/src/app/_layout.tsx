import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { useColorScheme } from "react-native";
import { SwrProvider } from "@/api/swr-provider";
import { SessionProvider, useSession } from "@/auth/session";
import { palettes } from "@/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const cacheIds = new WeakMap<object, number>();
let lastCacheId = 0;
function cacheKeyFor(client: object): string {
  let id = cacheIds.get(client);
  if (id === undefined) {
    id = ++lastCacheId;
    cacheIds.set(client, id);
  }
  return `session-${id}`;
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <Root />
    </SessionProvider>
  );
}

function Root() {
  const scheme = useColorScheme();
  const { state } = useSession();
  const signedIn = state.status === "signedIn";
  const client = signedIn ? state.client : null;

  // A fresh data cache for every sign-in, so nothing from an earlier site or password lingers
  const cacheKey = client ? cacheKeyFor(client) : "signed-out";

  useEffect(() => {
    if (state.status !== "loading") void SplashScreen.hideAsync().catch(() => undefined);
  }, [state.status]);

  const theme = useMemo(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    const c = palettes[scheme === "dark" ? "dark" : "light"];
    return {
      ...base,
      colors: { ...base.colors, primary: c.primary, background: c.background, card: c.card, text: c.text, border: c.border },
    };
  }, [scheme]);

  // Keep the splash screen up while the saved password is read from the keychain
  if (state.status === "loading") return null;

  return (
    <ThemeProvider value={theme}>
      <SwrProvider cacheKey={cacheKey}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
        </Stack>
      </SwrProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
