import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSession } from "@/auth/session";
import { Body, Button, ErrorText, H1, Input, Notice, Small } from "@/components/ui";
import { configuredSiteUrl } from "@/lib/server-url";
import { space, useColors } from "@/theme";

/**
 * Asks for the site's address (unless configured in .env / app.json) and its password (the
 * PREP_TOKEN set on Vercel). The password is checked against the site, then kept in the phone's
 * keychain, never in the app's code.
 */
export default function SignIn() {
  const c = useColors();
  const { state, signIn } = useSession();
  const configured = configuredSiteUrl();
  const saved = state.status === "signedOut" ? state.origin : null;
  const notice = state.status === "signedOut" ? state.notice : null;
  const [address, setAddress] = useState(saved ?? "");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveAddress = configured || address;

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await signIn(effectiveAddress, token);
    // On success this screen goes away; only touch state when it stays
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.background }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.head}>
            <H1>Prep</H1>
            <Body muted>
              {configured
                ? "Enter your Prep site password (PREP_TOKEN on Vercel)."
                : "Sign in with your Prep site's address and its password (PREP_TOKEN on Vercel)."}
            </Body>
          </View>
          {notice ? (
            <Notice tone="warning">
              <Text style={{ color: c.text }}>{notice}</Text>
            </Notice>
          ) : null}
          {!configured ? (
            <Input
              label="Site address"
              value={address}
              onChangeText={setAddress}
              placeholder="your-app.vercel.app"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              textContentType="URL"
              returnKeyType="next"
            />
          ) : null}
          <Input
            label="Password"
            value={token}
            onChangeText={setToken}
            placeholder="PREP_TOKEN"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
          <ErrorText>{error}</ErrorText>
          <Button
            label={busy ? "Checking…" : "Sign in"}
            loading={busy}
            disabled={!effectiveAddress.trim() || !token.trim()}
            onPress={() => void submit()}
          />
          <Small>The password stays in this phone&apos;s secure storage. Signing out removes it.</Small>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { padding: space.xl, gap: space.lg, flexGrow: 1, justifyContent: "center" },
  head: { gap: space.sm },
});
