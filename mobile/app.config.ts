import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const envUrl = (
    process.env.EXPO_PUBLIC_SITE_URL ??
    process.env.SITE_URL ??
    process.env.siteurl ??
    ""
  ).trim();
  const extraUrl = typeof config.extra?.apiBaseUrl === "string" ? config.extra.apiBaseUrl.trim() : "";

  return {
    ...config,
    name: config.name ?? "Prep",
    slug: config.slug ?? "prep-mobile",
    extra: {
      ...config.extra,
      apiBaseUrl: envUrl || extraUrl,
    },
  };
};
