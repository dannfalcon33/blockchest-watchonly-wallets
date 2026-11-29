"use client";

import { Eye, EyeOff, LogOut, Menu, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/features/auth/actions";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import styles from "@/components/layout/AppShell.module.css";

interface TopbarProps {
  username: string;
  email: string;
  menuOpen: boolean;
  onOpenMenu: () => void;
}

export function Topbar({ username, email, menuOpen, onOpenMenu }: TopbarProps) {
  const { hideBalances, toggleHideBalances, savingPreference } = usePreferences();

  return (
    <header className={styles.topbar}>
      <div className={styles.topbarLeft}>
        <button
          type="button"
          className={`btn-secondary ${styles.menuButton}`}
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          aria-expanded={menuOpen}
          aria-controls="blockchest-sidebar"
        >
          <Menu size={18} aria-hidden="true" />
        </button>

        <span className={styles.terminalPill}>
          <span className={styles.terminalPillDot} aria-hidden="true" />
          WATCH-ONLY TERMINAL
        </span>
      </div>

      <div className={styles.topbarRight}>
        <span className={styles.statusChip} aria-label="Session status: online">
          <span className={styles.liveDot} aria-hidden="true" />
          <span>Online</span>
        </span>

        <button
          type="button"
          className={`btn-secondary ${styles.topbarActionBtn}`}
          onClick={() => void toggleHideBalances()}
          disabled={savingPreference}
          aria-pressed={hideBalances}
          aria-label={hideBalances ? "Show portfolio values" : "Hide portfolio values"}
          title={hideBalances ? "Show portfolio values" : "Hide portfolio values"}
        >
          {hideBalances ? (
            <Eye size={15} aria-hidden="true" />
          ) : (
            <EyeOff size={15} aria-hidden="true" />
          )}
          <span className={styles.topbarActionLabel}>{hideBalances ? "Show" : "Hide"}</span>
        </button>

        <span className={styles.userChip} title={email}>
          <ShieldCheck size={14} aria-hidden="true" />
          <span className={styles.userChipName}>{username}</span>
        </span>

        <form action={logoutAction}>
          <button
            type="submit"
            className={`btn-secondary ${styles.topbarActionBtn}`}
            aria-label="Sign out"
          >
            <LogOut size={15} aria-hidden="true" />
            <span className={styles.topbarActionLabel}>Sign Out</span>
          </button>
        </form>
      </div>
    </header>
  );
}
