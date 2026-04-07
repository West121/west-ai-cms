import { getRequestConfig } from "next-intl/server";
import { getMessages, normalizeLocale } from "@west-ai-cms/i18n";

export default getRequestConfig(async ({ requestLocale }) => {
  const requestedLocale = await requestLocale;
  const locale = normalizeLocale(requestedLocale);

  return {
    locale,
    messages: getMessages(locale)
  };
});

