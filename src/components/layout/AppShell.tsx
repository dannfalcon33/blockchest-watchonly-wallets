"use client";

import { useEffect, useState, type ReactNode } from "react";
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

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <div className={styles.shell}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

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
          menuOpen={mobileMenuOpen}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />

        {preferenceError ? (
          <div className={styles.preferenceBanner}>
            <p className="auth-error" role="alert">
              {preferenceError}
            </p>
          </div>
        ) : null}

        <main id="main-content" tabIndex={-1} className={styles.content}>
          {children}
        </main>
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
