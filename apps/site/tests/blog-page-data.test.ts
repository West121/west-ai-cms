import { getPosts } from "../src/lib/cms-client";

describe("cms client", () => {
  it("默认返回中文文章 fallback", async () => {
    const result = await getPosts("acme", "zh-CN");
    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.title).toBe("你好，世界");
  });
});
