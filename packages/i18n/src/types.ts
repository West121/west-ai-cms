import type { Locale } from "./locales";

export type Messages = {
  localeNames: Record<Locale, string>;
  site: {
    brand: {
      title: string;
      description: string;
    };
    navigation: {
      home: string;
      blog: string;
    };
    home: {
      kicker: string;
      title: string;
      description: string;
      previewLabel: string;
      switchLocaleLabel: string;
    };
    blog: {
      kicker: string;
      title: string;
      description: string;
      previewLabel: string;
      publishedLabel: string;
      notFoundTitle: string;
      notFoundDescription: string;
      articleNote: string;
    };
  };
};

