"use client";

import type { CSSProperties, FormEvent } from "react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const t = useTranslations("login");
  const router = useRouter();
  const [email, setEmail] = useState("admin@acme.test");
  const [workspaceSlug, setWorkspaceSlug] = useState("acme");
  const [nextPath, setNextPath] = useState("/content");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(params.get("next") || "/content");
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          workspaceSlug
        })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          payload?.error ?? t("failedWithStatus", { status: response.status })
        );
      }

      router.push(nextPath);
      router.refresh();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : t("failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem"
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "28rem",
          background: "#fffdf8",
          border: "1px solid #e6dcc8",
          borderRadius: "1.5rem",
          padding: "2rem"
        }}
      >
        <h1 style={{ marginTop: 0 }}>{t("title")}</h1>
        <p style={{ lineHeight: 1.6 }}>
          {t("description")}
        </p>
        <form
          onSubmit={handleSubmit}
          style={{ display: "grid", gap: "0.9rem", marginTop: "1.25rem" }}
        >
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span>{t("email")}</span>
            <input
              aria-label={t("email")}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span>{t("workspaceSlug")}</span>
            <input
              aria-label={t("workspaceSlug")}
              value={workspaceSlug}
              onChange={(event) => setWorkspaceSlug(event.target.value)}
              style={inputStyle}
            />
          </label>
          <button type="submit" disabled={saving} style={buttonStyle}>
            {saving ? t("signingIn") : t("signIn")}
          </button>
          {error ? (
            <p role="alert" style={errorStyle}>
              {error}
            </p>
          ) : null}
        </form>
      </section>
    </main>
  );
}

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "0.85rem 1rem",
  borderRadius: "0.85rem",
  border: "1px solid #d8ccb6",
  background: "#fff"
};

const buttonStyle: CSSProperties = {
  border: 0,
  borderRadius: "999px",
  padding: "0.9rem 1.15rem",
  background: "#1f3c34",
  color: "#fff",
  font: "inherit",
  cursor: "pointer"
};

const errorStyle: CSSProperties = {
  margin: 0,
  padding: "0.85rem 1rem",
  borderRadius: "0.85rem",
  background: "#fde8e4",
  color: "#8a1f11"
};
