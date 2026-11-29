"use client";

import { useState, type ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import {
  PreferencesProvider,
  usePreferences,
} from "@/features/settings/PreferencesProvider";
import type { ThemeId } from "@/features/settings/theme";
import styles from "@/components/layout/AppShell.module.css";

interface AppShellProps {
  username: string;
  email: string;
  initialTheme: ThemeId;
  initialHideBalances: boolean;
  children: ReactNode;
}

function AppShellInner({
  username,
  email,
  children,
}: {
  username: string;
  email: string;
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { preferenceError } = usePreferences();

  return (
    <div className={styles.shell}>
      {mobileMenuOpen ? (
        <div
          className={styles.backdrop}
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <Sidebar open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      <div className={styles.mainColumn}>
        <Topbar
          username={username}
          email={email}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />

        {preferenceError ? (
          <div style={{ padding: "0.75rem var(--space-container) 0" }}>
            <p className="auth-error" role="alert">
              {preferenceError}
            </p>
          </div>
        ) : null}

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}

export function AppShell({
  username,
  email,
  initialTheme,
  initialHideBalances,
  children,
}: AppShellProps) {
  return (
    <PreferencesProvider
      initialTheme={initialTheme}
      initialHideBalances={initialHideBalances}
    >
      <AppShellInner username={username} email={email}>
        {children}
      </AppShellInner>
    </PreferencesProvider>
  );
}
