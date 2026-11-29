import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { requireMasterSession } from "@/lib/auth/guards";
import { getMasterPreferences } from "@/lib/settings/preferences";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const session = await requireMasterSession();
  const preferences = await getMasterPreferences(session.userId);

  return (
    <AppShell
      username={session.username}
      email={session.email}
      initialTheme={preferences.theme}
      initialHideBalances={preferences.hideBalances}
    >
      {children}
    </AppShell>
  );
}
