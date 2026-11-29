import { NextResponse, type NextRequest } from "next/server";
import { THEME_COOKIE_NAME, normalizeThemeId } from "@/features/settings/theme";
import { requireApiMasterSession } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { getMasterPreferences } from "@/lib/settings/preferences";
import { updatePreferencesSchema } from "@/lib/validators/settings";

export async function GET() {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  const preferences = await getMasterPreferences(session.userId);
  return NextResponse.json(
    { preferences },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  const { session, errorResponse } = await requireApiMasterSession();
  if (errorResponse) {
    return errorResponse;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = updatePreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid preference values." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const updated = await prisma.userSettings.upsert({
    where: { userId: session.userId },
    update: {
      ...(parsed.data.theme !== undefined ? { theme: parsed.data.theme } : {}),
      ...(parsed.data.hideBalances !== undefined ? { hideBalances: parsed.data.hideBalances } : {}),
    },
    create: {
      userId: session.userId,
      theme: parsed.data.theme ?? "CRIMSON_PROTOCOL",
      hideBalances: parsed.data.hideBalances ?? false,
      baseCurrency: "USD",
    },
    select: {
      theme: true,
      baseCurrency: true,
      hideBalances: true,
    },
  });

  const normalizedTheme = normalizeThemeId(updated.theme);
  const response = NextResponse.json(
    {
      preferences: {
        theme: normalizedTheme,
        baseCurrency: updated.baseCurrency,
        hideBalances: updated.hideBalances,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );

  // Mirror non-sensitive UI theme preference in cookie so SSR renders zero-flash theme on next load.
  response.cookies.set(THEME_COOKIE_NAME, normalizedTheme, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
