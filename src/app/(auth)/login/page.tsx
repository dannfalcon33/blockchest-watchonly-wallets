import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { getMasterSession } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Sign In",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getMasterSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="login-heading">
        <div className="auth-header">
          <div className="auth-brand-row">
            <span className="auth-brand-mark" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 64 64" fill="none">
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
            </span>
            <div>
              <span className="badge badge-accent">WATCH-ONLY TERMINAL</span>
              <h1 id="login-heading">BLOCKCHEST</h1>
            </div>
          </div>
          <p className="auth-subtitle">
            Private Watch-Only Terminal — Master Account Access
          </p>
        </div>

        <LoginForm />

        <div className="auth-footer">
          <Lock size={13} aria-hidden="true" />
          <span>Public addresses only · Zero signing · Argon2id session guard</span>
        </div>
      </section>
    </main>
  );
}
