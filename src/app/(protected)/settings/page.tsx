import type { Metadata } from "next";
import { KeyRound, Mail, ShieldCheck, User } from "lucide-react";
import { ThemeSelector } from "@/components/settings/ThemeSelector";
import { requireMasterSession } from "@/lib/auth/guards";
import styles from "@/components/dashboard/DashboardComponents.module.css";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireMasterSession();

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Terminal <span className={styles.titleAccent}>Settings</span>
          </h1>
          <p className="page-subtitle">
            Master account security posture and persistent terminal appearance.
          </p>
        </div>
        <span className="badge badge-positive">Neon Persisted</span>
      </div>

      <ThemeSelector />

      <section className="panel" aria-label="Master account summary">
        <div className="section-heading">
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionSlash} aria-hidden="true" />
            <h2 className="section-title">Master Account &amp; Watch-Only Security</h2>
          </div>
          <span className="badge badge-accent">Single User Mode</span>
        </div>

        <div className="dashboard-grid grid-2">
          <div className={styles.settingsMetricBox}>
            <span className={styles.settingsMetricIcon} aria-hidden="true">
              <User size={16} />
            </span>
            <div>
              <p className={styles.settingsMetricLabel}>Username</p>
              <p className={`mono ${styles.settingsMetricValue}`}>{session.username}</p>
            </div>
          </div>

          <div className={styles.settingsMetricBox}>
            <span className={styles.settingsMetricIcon} aria-hidden="true">
              <Mail size={16} />
            </span>
            <div>
              <p className={styles.settingsMetricLabel}>Master Email</p>
              <p className={`mono ${styles.settingsMetricValue}`}>{session.email}</p>
            </div>
          </div>

          <div className={styles.settingsMetricBox}>
            <span className={styles.settingsMetricIcon} aria-hidden="true">
              <KeyRound size={16} />
            </span>
            <div>
              <p className={styles.settingsMetricLabel}>Password Hashing</p>
              <p className={`mono ${styles.settingsMetricValue}`}>
                Argon2id (server-side verified)
              </p>
            </div>
          </div>

          <div className={styles.settingsMetricBox}>
            <span className={styles.settingsMetricIcon} aria-hidden="true">
              <ShieldCheck size={16} />
            </span>
            <div>
              <p className={styles.settingsMetricLabel}>Wallet Permissions</p>
              <p className={`mono ${styles.settingsMetricValue}`}>
                Watch-only · Zero private keys · Zero signing
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
