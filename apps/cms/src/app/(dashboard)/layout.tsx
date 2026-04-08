import { getTranslations } from "next-intl/server";

export default async function DashboardLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const tNavigation = await getTranslations("navigation");

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: "18rem 1fr",
        background: "#f1ece3"
      }}
    >
      <aside
        style={{
          padding: "2rem",
          borderRight: "1px solid #d9ceb8",
          background: "#fffaf0"
        }}
      >
        <h2 style={{ marginTop: 0 }}>west-ai-cms</h2>
        <p style={{ lineHeight: 1.6, marginBottom: 0 }}>
          {tNavigation("tagline")}
        </p>
        <nav style={{ marginTop: "2rem", display: "grid", gap: "0.75rem" }}>
          <a href="/dashboard" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("dashboard")}
          </a>
          <a href="/models" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("models")}
          </a>
          <a href="/content" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("content")}
          </a>
          <a href="/pages" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("pages")}
          </a>
          <a href="/posts" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("posts")}
          </a>
          <a href="/navigation" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("menus")}
          </a>
          <a href="/media" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("media")}
          </a>
          <a href="/tokens" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("tokens")}
          </a>
          <a href="/webhooks" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("webhooks")}
          </a>
          <a href="/audit" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("audit")}
          </a>
          <a href="/search" style={{ color: "#5f430f", textDecoration: "none" }}>
            {tNavigation("search")}
          </a>
        </nav>
      </aside>
      <main style={{ padding: "2rem 3rem" }}>{children}</main>
    </div>
  );
}
