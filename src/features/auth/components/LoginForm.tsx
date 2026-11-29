"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; retryAfterSeconds?: number }
        | null;

      if (!response.ok || !data?.ok) {
        if (response.status === 429 && data?.retryAfterSeconds) {
          setError(
            `Too many failed attempts. Try again in ${data.retryAfterSeconds} second(s).`,
          );
        } else {
          setError(data?.error ?? "Invalid credentials.");
        }
        setSubmitting(false);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Authentication request failed. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form" noValidate>
      <div className="field">
        <label htmlFor="identifier">Username or Email</label>
        <input
          id="identifier"
          name="identifier"
          type="text"
          autoComplete="username"
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="field">
        <label htmlFor="password">Master Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
        />
      </div>

      {error ? (
        <p role="alert" className="auth-error">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn-primary auth-submit" disabled={submitting}>
        <LogIn size={16} aria-hidden="true" />
        <span>{submitting ? "Verifying..." : "Sign In"}</span>
      </button>
    </form>
  );
}
