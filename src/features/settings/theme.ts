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
    description: "Default high-contrast obsidian terminal with crimson telemetry accents.",
    swatches: {
      bg: "#08090D",
      surface: "#11141B",
      accent: "#D7192D",
      secondary: "#FF4655",
    },
  },
  {
    id: "CYBER_GREEN",
    name: "Cyber Green",
    code: "02",
    description: "Deep emerald console tuned for phosphor signal clarity.",
    swatches: {
      bg: "#060B09",
      surface: "#0D1512",
      accent: "#00C87A",
      secondary: "#2EF2A0",
    },
  },
  {
    id: "ELECTRIC_BLUE",
    name: "Electric Blue",
    code: "03",
    description: "Cold cobalt telemetry grid with cyan highlight channels.",
    swatches: {
      bg: "#070A12",
      surface: "#0F1522",
      accent: "#2563EB",
      secondary: "#38BDF8",
    },
  },
  {
    id: "VIOLET_MATRIX",
    name: "Violet Matrix",
    code: "04",
    description: "Ultraviolet dark slate designed for long analytical sessions.",
    swatches: {
      bg: "#090710",
      surface: "#131020",
      accent: "#8B5CF6",
      secondary: "#C084FC",
    },
  },
  {
    id: "AMBER_TERMINAL",
    name: "Amber Terminal",
    code: "05",
    description: "Warm monochrome amber inspired by institutional trading desks.",
    swatches: {
      bg: "#0B0906",
      surface: "#16130D",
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
