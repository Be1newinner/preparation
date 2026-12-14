import * as SecureStore from "expo-secure-store";

/**
 * The site address and the Prep password (PREP_TOKEN), kept in the device keychain / keystore.
 * Nothing is hard-coded in the app: the person types both on the sign-in screen.
 */
const ORIGIN_KEY = "prep.origin";
const TOKEN_KEY = "prep.token";

const options: SecureStore.SecureStoreOptions = {
  // Readable once the phone has been unlocked after a restart; never synced to other devices
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export interface StoredSession {
  origin: string | null;
  token: string | null;
}

export async function loadSession(): Promise<StoredSession> {
  const [origin, token] = await Promise.all([
    SecureStore.getItemAsync(ORIGIN_KEY, options),
    SecureStore.getItemAsync(TOKEN_KEY, options),
  ]);
  return { origin, token };
}

export async function saveSession(origin: string, token: string): Promise<void> {
  await SecureStore.setItemAsync(ORIGIN_KEY, origin, options);
  await SecureStore.setItemAsync(TOKEN_KEY, token, options);
}

/** Forgets the password; the address stays so signing in again is quick. */
export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY, options);
}
