import { useColorScheme } from "react-native";

const light = {
  background: "#f6f6f7",
  card: "#ffffff",
  text: "#111113",
  muted: "#60646c",
  border: "#e2e3e7",
  subtle: "#f0f0f3",
  primary: "#2563eb",
  onPrimary: "#ffffff",
  success: "#15803d",
  successBg: "#dcfce7",
  warning: "#b45309",
  warningBg: "#fef3c7",
  danger: "#b91c1c",
  dangerBg: "#fee2e2",
  neutralBg: "#eef0f3",
};

const dark: typeof light = {
  background: "#0b0b0d",
  card: "#16171a",
  text: "#f2f2f3",
  muted: "#a1a5ad",
  border: "#2a2c31",
  subtle: "#1f2125",
  primary: "#5b8def",
  onPrimary: "#ffffff",
  success: "#4ade80",
  successBg: "#12301d",
  warning: "#fbbf24",
  warningBg: "#3a2c0c",
  danger: "#f87171",
  dangerBg: "#3b1414",
  neutralBg: "#24262b",
};

export type Colors = typeof light;
export const palettes = { light, dark };

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 6, md: 10, lg: 14 } as const;
