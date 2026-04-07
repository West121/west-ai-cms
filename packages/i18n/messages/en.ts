import type { Messages } from "../src/types";

const en = {
  localeNames: {
    "zh-CN": "Simplified Chinese",
    en: "English"
  },
  site: {
    brand: {
      title: "West AI Content Platform",
      description: "A headless CMS reference site for Chinese-first content flows"
    },
    navigation: {
      home: "Home",
      blog: "Blog"
    },
    home: {
      kicker: "Reference frontend",
      title: "A Chinese-first headless CMS site",
      description:
        "This public frontend consumes the CMS delivery layer with Chinese default content and an English URL variant.",
      previewLabel: "Open CMS preview",
      switchLocaleLabel: "Switch to 简体中文"
    },
    blog: {
      kicker: "Public content",
      title: "Blog",
      description: "Browse published posts, preview drafts, and inspect navigation content.",
      previewLabel: "Open CMS preview",
      publishedLabel: "Published on",
      notFoundTitle: "Post not found",
      notFoundDescription: "The public post list does not include an entry for this slug.",
      articleNote: "This article view is assembled from the CMS delivery layer."
    }
  }
} satisfies Messages;

export default en;

