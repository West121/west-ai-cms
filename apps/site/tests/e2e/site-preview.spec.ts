import { expect, test } from "@playwright/test";

test.describe("site preview links", () => {
  test("首页默认显示中文并暴露预览链接", async ({ page }) => {
    await page.goto("/");

    const previewLink = page.getByRole("link", { name: /查看 CMS 预览/ });

    await expect(previewLink).toBeVisible();
    await expect(previewLink).toHaveAttribute(
      "href",
      /\/api\/preview\/acme\/entries\/page_home\?token=/
    );
  });

  test("博客页暴露中文预览链接", async ({ page }) => {
    await page.goto("/blog");

    const previewLink = page.getByRole("link", { name: /查看 CMS 预览/ });

    await expect(previewLink).toBeVisible();
    await expect(previewLink).toHaveAttribute(
      "href",
      /\/api\/preview\/acme\/entries\/post_hello_world\?token=/
    );
  });

  test("支持切换到英文 URL", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "切换到 English" }).click();

    await expect(page).toHaveURL(/\/en$/);
    await expect(
      page.getByRole("heading", { name: "Example Website" })
    ).toBeVisible();
  });
});
