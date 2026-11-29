import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  isValidThemeId,
  normalizeThemeId,
} from "@/features/settings/theme";
import { formatPercent, formatQuantity, formatUsd, shortenAddress } from "@/lib/utils/format";
import { updatePreferencesSchema } from "@/lib/validators/settings";

describe("Design System, Themes, Formatters & Guardrails", () => {
  it("defines all 5 required theme presets with Crimson Protocol as default", () => {
    expect(DEFAULT_THEME).toBe("CRIMSON_PROTOCOL");
    expect(THEME_PRESETS.map((t) => t.id)).toEqual([
      "CRIMSON_PROTOCOL",
      "CYBER_GREEN",
      "ELECTRIC_BLUE",
      "VIOLET_MATRIX",
      "AMBER_TERMINAL",
    ]);
    expect(isValidThemeId("CYBER_GREEN")).toBe(true);
    expect(isValidThemeId("INVALID_THEME")).toBe(false);
    expect(normalizeThemeId("UNKNOWN")).toBe("CRIMSON_PROTOCOL");
  });

  it("validates settings preference payloads cleanly", () => {
    expect(updatePreferencesSchema.safeParse({ theme: "ELECTRIC_BLUE" }).success).toBe(true);
    expect(updatePreferencesSchema.safeParse({ hideBalances: true }).success).toBe(true);
    expect(updatePreferencesSchema.safeParse({}).success).toBe(false);
    expect(updatePreferencesSchema.safeParse({ theme: "NEON_PINK" }).success).toBe(false);
  });

  it("formats financial USD, percentages, quantities, hidden values, and addresses", () => {
    expect(formatUsd("148620.45")).toBe("$148,620.45");
    expect(formatUsd("148620.45", { hidden: true })).toBe("••••••");
    expect(formatUsd(null)).toBe("Unpriced");
    expect(formatPercent("2.35")).toBe("+2.35%");
    expect(formatPercent("-1.14")).toBe("-1.14%");
    expect(formatQuantity("0.800000")).toBe("0.8");
    expect(formatQuantity("0.800000", { hidden: true })).toBe("••••");
    expect(shortenAddress("0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", 6, 4)).toBe(
      "0xA0b8...eB48",
    );
  });

  it("does not include GSAP in package.json dependencies", () => {
    const pkgPath = path.resolve(process.cwd(), "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.gsap).toBeUndefined();
    expect(pkg.devDependencies?.gsap).toBeUndefined();
  });
});
