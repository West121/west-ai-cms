import { getTranslations } from "next-intl/server";

export default async function DashboardPage() {
  const t = await getTranslations("dashboard");

  return (
    <section>
      <p
        style={{
          margin: 0,
          color: "#7f5a18",
          fontSize: "0.875rem",
          textTransform: "uppercase",
          letterSpacing: "0.08em"
        }}
      >
        {t("eyebrow")}
      </p>
      <h1 style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>
        {t("title")}
      </h1>
      <p style={{ fontSize: "1.05rem", lineHeight: 1.7, margin: 0 }}>
        {t("description")}
      </p>
    </section>
  );
}
