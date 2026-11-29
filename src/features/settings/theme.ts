export type ThemeId =
  | "CRIMSON_PROTOCOL"
  | "CYBER_GREEN"
  | "ELECTRIC_BLUE"
  | "VIOLET_MATRIX"
  | "AMBER_TERMINAL";

export const THEME_COOKIE_NAME = "blockchest_theme";
export const DEFAULT_THEME: ThemeId = "CRIMSON_PROTOCOL";

export interface ThemePresetMeta {
  id: ThemeId;
  name: string;
  code: string;
  description: string;
  swatches: {
    bg: string;
    surface: string;
    accent: string;
    secondary: string;
  };
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: "CRIMSON_PROTOCOL",
    name: "Crimson Protocol",
    code: "01",
    description: "Default obsidian industrial HUD with crimson emphasis and cyan telemetry.",
    swatches: {
      bg: "#07090D",
      surface: "#10151D",
      accent: "#F0203D",
      secondary: "#FF304F",
    },
  },
  {
    id: "CYBER_GREEN",
    name: "Cyber Green",
    code: "02",
    description: "Unified obsidian base paired with emerald phosphor signal accents.",
    swatches: {
      bg: "#07090D",
      surface: "#10151D",
      accent: "#00D69A",
      secondary: "#2EF2A0",
    },
  },
  {
    id: "ELECTRIC_BLUE",
    name: "Electric Blue",
    code: "03",
    description: "Unified obsidian base with cobalt telemetry channels and cyan highlights.",
    swatches: {
      bg: "#07090D",
      surface: "#10151D",
      accent: "#2F81F7",
      secondary: "#36D9F5",
    },
  },
  {
    id: "VIOLET_MATRIX",
    name: "Violet Matrix",
    code: "04",
    description: "Unified obsidian base accented with ultraviolet analytical channels.",
    swatches: {
      bg: "#07090D",
      surface: "#10151D",
      accent: "#8B5CF6",
      secondary: "#C084FC",
    },
  },
  {
    id: "AMBER_TERMINAL",
    name: "Amber Terminal",
    code: "05",
    description: "Unified obsidian base with warm amber institutional desk highlights.",
    swatches: {
      bg: "#07090D",
      surface: "#10151D",
      accent: "#F59E0B",
      secondary: "#FBBF24",
    },
  },
] as const;

const VALID_THEME_IDS = new Set<string>(THEME_PRESETS.map((preset) => preset.id));

export function isValidThemeId(value: string | undefined | null): value is ThemeId {
  return typeof value === "string" && VALID_THEME_IDS.has(value);
}

export function normalizeThemeId(value: string | undefined | null): ThemeId {
  return isValidThemeId(value) ? value : DEFAULT_THEME;
}
