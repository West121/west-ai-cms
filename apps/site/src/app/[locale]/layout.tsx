import { notFound } from "next/navigation";
import { isLocale, locales } from "@west-ai-cms/i18n";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";

type LocaleLayoutProps = Readonly<{
  children: React.ReactNode;
  params: Promise<{
    locale: string;
  }>;
}>;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}

export function generateMetadata() {
  return {
    title: {
      default: "西部 AI 内容平台",
      template: "%s | 西部 AI 内容平台"
    },
    description: "面向中文内容场景的 Headless CMS 示例站点"
  };
}
