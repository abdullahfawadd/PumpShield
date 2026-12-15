"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Sun,
} from "@/components/icons";
import { browserDb } from "@/lib/supabase/client";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { PASSWORD_MIN_LENGTH, newPasswordError } from "@/lib/password-policy";
import { useHydrated } from "@/lib/use-hydrated";
import {
  setWorkspaceAppearance,
  useWorkspaceAppearance,
} from "@/lib/workspace-appearance";
export function Login() {
  const router = useRouter();
  const ready = useHydrated();
  const appearance = useWorkspaceAppearance();
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function changeMode(next: typeof mode) {
    if (busy) return;
    setMode(next);
    requestAnimationFrame(() =>
      document.getElementById("station-auth-title")?.focus(),
    );
    setVisible(false);
    setMessage("");
    setError("");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    try {
      const db = browserDb();
      if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/app");
        router.refresh();
      } else if (mode === "signup") {
        const passwordError = newPasswordError(password);
        if (passwordError) throw new Error(passwordError);
        const { error } = await db.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        setMessage("Check your inbox to confirm your email, then sign in.");
      } else {
        const { error } = await db.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/password`,
        });
        if (error) throw error;
        setMessage(
          "If this account exists, a password reset link has been sent.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="station-auth" data-workspace-theme={appearance}>
      <section
        className="station-auth-panel"
        aria-labelledby="station-auth-title"
      >
        <header>
          <Brand />
          <button
            type="button"
            className="station-auth-theme"
            aria-label={
              appearance === "dark"
                ? "Use light appearance"
                : "Use dark appearance"
            }
            onClick={() =>
              setWorkspaceAppearance(appearance === "dark" ? "light" : "dark")
            }
          >
            {appearance === "dark" ? (
              <Sun size={20} aria-hidden="true" />
            ) : (
              <Moon size={20} aria-hidden="true" />
            )}
          </button>
        </header>
        <div className="station-auth-content">
          <h1 tabIndex={-1} id="station-auth-title">
            {mode === "signup"
              ? "Create your account"
              : mode === "reset"
                ? "Reset your password"
                : "Sign in"}
          </h1>
          <p className="station-auth-intro">
            {mode === "login"
              ? "Open your station workspace."
              : mode === "signup"
                ? "Use the email address you’ll sign in with."
                : "Enter your account email to receive a reset link."}
          </p>
          <form method="post" onSubmit={submit} className="station-auth-form">
            <label>
              <span>Email address</span>
              <input
                autoComplete={mode === "login" ? "username" : "email"}
                name="email"
                type="email"
                required
                maxLength={254}
              />
            </label>
            {mode !== "reset" && (
              <label>
                <span>Password</span>
                <span className="password-input">
                  <input
                    name="password"
                    aria-label="Password"
                    type={visible ? "text" : "password"}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    minLength={mode === "signup" ? PASSWORD_MIN_LENGTH : 1}
                    maxLength={mode === "signup" ? 256 : undefined}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? "Hide password" : "Show password"}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
            )}
            {mode === "signup" && (
              <p className="station-auth-note">
                Use {PASSWORD_MIN_LENGTH} or more characters.
              </p>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="form-success">
                {message}
              </p>
            )}
            <Button disabled={busy || !ready} className="station-auth-submit">
              {busy ? (
                <>
                  <Loader2 className="spin" size={18} /> Please wait…
                </>
              ) : mode === "login" ? (
                "Sign in"
              ) : mode === "signup" ? (
                "Create account"
              ) : (
                "Send reset link"
              )}
              <ArrowRight size={18} />
            </Button>
          </form>
          <div className="station-auth-switch">
            {mode === "login" && (
              <button type="button" onClick={() => changeMode("reset")}>
                Forgot password?
              </button>
            )}
            <span>
              {mode === "login" ? (
                <>
                  New to PumpShield?{" "}
                  <button type="button" onClick={() => changeMode("signup")}>
                    Create an account <ArrowUpRight size={13} />
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => changeMode("login")}>
                  Back to sign in <ArrowRight size={13} />
                </button>
              )}
            </span>
          </div>
        </div>
      </section>
      <aside className="station-auth-forecourt" aria-hidden="true">
        <Image
          src="/brand/forecourt-model.webp"
          alt=""
          fill
          unoptimized
          loading="eager"
          fetchPriority="high"
        />
      </aside>
    </main>
  );
}
