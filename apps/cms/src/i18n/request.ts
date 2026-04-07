import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { messagesByLocale } from "./messages";
import { localeCookieName, resolveCmsLocale } from "./routing";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = resolveCmsLocale(cookieStore.get(localeCookieName)?.value);

  return {
    locale,
    messages: messagesByLocale[locale]
  };
});

export { defaultLocale, localeCookieName } from "./routing";
