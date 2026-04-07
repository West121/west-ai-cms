import type { Messages } from "../src/types";

const zhCn = {
  localeNames: {
    "zh-CN": "简体中文",
    en: "English"
  },
  site: {
    brand: {
      title: "西部 AI 内容平台",
      description: "面向中文内容场景的 Headless CMS 示例站点"
    },
    navigation: {
      home: "首页",
      blog: "博客"
    },
    home: {
      kicker: "参考前台",
      title: "中文优先的 Headless CMS 站点",
      description:
        "这是一个消费公开内容 API 的示例前台，支持中文默认展示与英文 URL 切换。",
      previewLabel: "查看 CMS 预览",
      switchLocaleLabel: "切换到 English"
    },
    blog: {
      kicker: "公开内容",
      title: "博客",
      description: "查看已发布文章、预览草稿和导航内容。",
      previewLabel: "查看 CMS 预览",
      publishedLabel: "发布于",
      notFoundTitle: "文章未找到",
      notFoundDescription: "公开文章列表中没有找到这个 slug 对应的文章。",
      articleNote: "这篇文章由 CMS 公开内容层提供。"
    }
  }
} satisfies Messages;

export default zhCn;

