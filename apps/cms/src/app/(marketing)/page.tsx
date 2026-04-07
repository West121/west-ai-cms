import { getTranslations } from "next-intl/server";

export default async function MarketingPage() {
  const t = await getTranslations("marketing");

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "3rem"
      }}
    >
      <section style={{ maxWidth: "48rem" }}>
        <p
          style={{
            margin: 0,
            color: "#8b3a1e",
            fontSize: "0.875rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase"
          }}
        >
          {t("eyebrow")}
        </p>
        <h1 style={{ fontSize: "3rem", lineHeight: 1, marginBottom: "1rem" }}>
          {t("title")}
        </h1>
        <p style={{ fontSize: "1.125rem", lineHeight: 1.6, margin: 0 }}>
          {t("description")}
        </p>
      </section>
    </main>
  );
}
