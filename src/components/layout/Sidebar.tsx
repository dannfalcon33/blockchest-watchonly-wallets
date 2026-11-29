"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Coins,
  LayoutDashboard,
  Lock,
  Settings,
  Shield,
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

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}
      aria-label="Primary navigation"
    >
      <div>
        <div className={styles.brandBlock}>
          <span className={styles.brandMark} aria-hidden="true">
            <Shield size={18} />
          </span>
          <div>
            <span className={styles.brandName}>BLOCKCHEST</span>
            <span className={styles.brandTag}>Watch-Only Terminal</span>
          </div>
          <button
            type="button"
            className={`btn-ghost ${styles.closeMobileBtn}`}
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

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

      <div className={styles.sidebarFooter}>
        <span className="badge badge-positive">LIVE · NEON SYNC</span>
        <span className={styles.watchOnlyNote}>
          <Lock size={13} aria-hidden="true" />
          Public addresses only · Zero signing
        </span>
      </div>
    </aside>
  );
}
