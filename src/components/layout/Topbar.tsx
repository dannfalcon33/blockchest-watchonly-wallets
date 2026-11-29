"use client";

import { Eye, EyeOff, LogOut, Menu } from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import styles from "@/components/layout/AppShell.module.css";

interface TopbarProps {
  username: string;
  email: string;
  onOpenMenu: () => void;
}

export function Topbar({ username, email, onOpenMenu }: TopbarProps) {
  const { hideBalances, toggleHideBalances, savingPreference } = usePreferences();

  return (
    <header className={styles.topbar}>
      <div className={styles.topbarLeft}>
        <button
          type="button"
          className={`btn-secondary ${styles.menuButton}`}
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>
        <span className="badge badge-accent">WATCH-ONLY TERMINAL</span>
      </div>

      <div className={styles.topbarRight}>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void toggleHideBalances()}
          disabled={savingPreference}
          aria-pressed={hideBalances}
          title={hideBalances ? "Show portfolio values" : "Hide portfolio values"}
        >
          {hideBalances ? <Eye size={15} /> : <EyeOff size={15} />}
          <span>{hideBalances ? "Show" : "Hide"}</span>
        </button>

        <span className={styles.userChip} title={email}>
          {username}
        </span>

        <form action={logoutAction}>
          <button type="submit" className="btn-secondary" aria-label="Sign out">
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </form>
      </div>
    </header>
  );
}
