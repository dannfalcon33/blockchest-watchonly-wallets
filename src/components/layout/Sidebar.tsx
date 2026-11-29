"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Coins,
  LayoutDashboard,
  Lock,
  Settings,
  Wallet,
  X,
} from "lucide-react";
import styles from "@/components/layout/AppShell.module.css";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/wallets", label: "Wallets", icon: Wallet },
  { href: "/assets", label: "Assets", icon: Coins },
  { href: "/analytics", label: "Analytics", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function VaultEmblem() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M32 8L53 19.5V44.5L32 56L11 44.5V19.5L32 8Z"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M32 18L44 24.8V39.2L32 46L20 39.2V24.8L32 18Z"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M32 18V32M32 32L44 24.8M32 32L20 24.8"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="3.4" fill="var(--bc-text-primary)" />
    </svg>
  );
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      id="blockchest-sidebar"
      className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}
      aria-label="Primary navigation"
    >
      <div className={styles.sidebarTop}>
        <div className={styles.brandBlock}>
          <span className={styles.brandMark} aria-hidden="true">
            <VaultEmblem />
          </span>
          <div className={styles.brandIdentity}>
            <span className={styles.brandName}>BLOCKCHEST</span>
            <span className={styles.brandTag}>Watch-Only Terminal</span>
          </div>
          <button
            type="button"
            className={`btn-ghost ${styles.closeMobileBtn}`}
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div>
          <p className={styles.navSectionLabel}>Terminal Modules</p>
          <nav className={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className={styles.sidebarFooter}>
        <div className={styles.syncStatusCard}>
          <span className={styles.syncStatusRow}>
            <span className={styles.liveDot} aria-hidden="true" />
            LIVE · NEON SYNC
          </span>
          <span className={styles.watchOnlyNote}>
            <Lock size={13} aria-hidden="true" />
            <span>Public addresses only · Zero private keys or signing</span>
          </span>
        </div>

        <div className={styles.sidebarStamp} aria-hidden="true">
          <span>
            TRACK <span className={styles.sidebarStampAccent}>{"//"}</span> CRYPTO
          </span>
          <span>READ-ONLY</span>
        </div>
      </div>
    </aside>
  );
}
