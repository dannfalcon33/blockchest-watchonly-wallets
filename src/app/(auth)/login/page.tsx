import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
        <h1 id="login-heading">BLOCKCHEST</h1>
        <p className="auth-subtitle">Private Watch-Only Terminal — Master Account Access</p>
        <LoginForm />
      </section>
    </main>
  );
}
