import "server-only";
import { cookies } from "next/headers";
import {
  DEFAULT_THEME,
  THEME_COOKIE_NAME,
  normalizeThemeId,
  type ThemeId,
} from "@/features/settings/theme";
import { prisma } from "@/lib/db/prisma";

export interface MasterPreferences {
  theme: ThemeId;
  baseCurrency: string;
  hideBalances: boolean;
}

export async function getThemeFromCookie(): Promise<ThemeId> {
  const cookieStore = await cookies();
  return normalizeThemeId(cookieStore.get(THEME_COOKIE_NAME)?.value);
}

export async function getMasterPreferences(userId: string): Promise<MasterPreferences> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: {
      theme: true,
      baseCurrency: true,
      hideBalances: true,
    },
  });

  if (!settings) {
    return {
      theme: DEFAULT_THEME,
      baseCurrency: "USD",
      hideBalances: false,
    };
  }

  return {
    theme: normalizeThemeId(settings.theme),
    baseCurrency: settings.baseCurrency,
    hideBalances: settings.hideBalances,
  };
}
