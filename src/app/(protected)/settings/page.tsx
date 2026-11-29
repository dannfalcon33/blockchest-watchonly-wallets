import type { Metadata } from "next";
import { ThemeSelector } from "@/components/settings/ThemeSelector";
import { requireMasterSession } from "@/lib/auth/guards";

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
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Master account security posture and persistent terminal appearance.
          </p>
        </div>
        <span className="badge badge-positive">Neon Persisted</span>
      </div>

      <ThemeSelector />

      <section className="panel" aria-label="Master account summary">
        <div className="section-heading">
          <h2 className="section-title">Master Account &amp; Watch-Only Security</h2>
          <span className="badge badge-accent">Single User Mode</span>
        </div>

        <div className="dashboard-grid grid-2">
          <div>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.78rem" }}>
              Username
            </p>
            <p className="mono" style={{ margin: "0.2rem 0 0", fontWeight: 600 }}>
              {session.username}
            </p>
          </div>
          <div>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.78rem" }}>
              Master Email
            </p>
            <p className="mono" style={{ margin: "0.2rem 0 0", fontWeight: 600 }}>
              {session.email}
            </p>
          </div>
          <div>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.78rem" }}>
              Password Hashing
            </p>
            <p className="mono" style={{ margin: "0.2rem 0 0" }}>
              Argon2id (server-side verified)
            </p>
          </div>
          <div>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.78rem" }}>
              Wallet Permissions
            </p>
            <p className="mono" style={{ margin: "0.2rem 0 0" }}>
              Watch-only · Zero private keys · Zero signing
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
