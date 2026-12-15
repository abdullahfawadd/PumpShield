"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserDb } from "@/lib/supabase/client";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { PASSWORD_MIN_LENGTH, newPasswordError } from "@/lib/password-policy";
import { useHydrated } from "@/lib/use-hydrated";
import { useWorkspaceAppearance } from "@/lib/workspace-appearance";
export default function Password() {
  const router = useRouter();
  const ready = useHydrated();
  const appearance = useWorkspaceAppearance();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    const passwordError = newPasswordError(password);
    if (passwordError) {
      setMessage(passwordError);
      return;
    }
    setBusy(true);
    try {
      const { error } = await browserDb().auth.updateUser({ password });
      if (error) throw error;
      router.replace("/app");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update your password. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="station-auth" data-workspace-theme={appearance}>
      <section className="station-auth-panel">
        <header>
          <Brand />
        </header>
        <div className="station-auth-content">
          <h1>Choose a new password</h1>
          <p className="station-auth-intro">
            Use at least {PASSWORD_MIN_LENGTH} characters.
          </p>
          <form method="post" className="station-auth-form" onSubmit={submit}>
            <label>
              New password
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={PASSWORD_MIN_LENGTH}
                maxLength={256}
                required
              />
            </label>
            <p role="alert">{message}</p>
            <Button className="station-auth-submit" disabled={busy || !ready}>
              {busy ? "Updating…" : "Update password"}
            </Button>
          </form>
        </div>
      </section>
      <aside className="station-auth-forecourt" aria-hidden="true">
        <Image
          src="/brand/forecourt-model.webp"
          alt=""
          fill
          loading="eager"
          unoptimized
        />
      </aside>
    </main>
  );
}
