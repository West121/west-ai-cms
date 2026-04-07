import { expect, test } from "@playwright/test";

async function openNewDraft(page: import("@playwright/test").Page) {
  await expect(page.getByRole("button", { name: /你好，世界/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "新建条目" })).toBeVisible();
  await page.getByRole("button", { name: "新建条目" }).click();
  await expect(page.getByRole("heading", { name: "新条目" })).toBeVisible();
  await expect(page.getByRole("button", { name: "创建条目" })).toBeVisible();
}

test.describe("CMS authoring", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("邮箱").fill("admin@acme.test");
    await page.getByLabel("工作区 Slug").fill("acme");
    await page.getByRole("button", { name: "登录" }).click();
    await expect(page).toHaveURL(/\/content$/);
  });

  test("creates a draft, requests a preview link, and walks the publish flow", async ({
    page
  }) => {
    await expect(
      page.getByRole("heading", { name: "内容条目" })
    ).toBeVisible();

    await openNewDraft(page);
    await page.getByLabel("内容类型 Slug").fill("posts");
    await page.getByLabel("条目标题").fill("Playwright 草稿");
    await page.getByLabel("条目 Slug").fill("playwright-draft");
    await page.getByLabel("正文").fill("来自 Playwright 的草稿正文");
    await page.getByRole("button", { name: "创建条目" }).click();

    await expect(page.getByRole("button", { name: /Playwright 草稿/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "提交审核" })).toBeVisible();

    await page.getByRole("button", { name: "预览" }).click();
    await expect(page.getByRole("link", { name: /api\/preview\/acme\/entries/ })).toBeVisible();
  });

  test("publishes an existing entry through review and approval", async ({
    page
  }) => {
    await openNewDraft(page);
    await page.getByLabel("内容类型 Slug").fill("posts");
    await page.getByLabel("条目标题").fill("Playwright 发布流程");
    await page.getByLabel("条目 Slug").fill("playwright-publish-flow");
    await page.getByLabel("正文").fill("来自 Playwright 的发布流程正文");
    await page.getByRole("button", { name: "创建条目" }).click();
    await expect(page.getByRole("button", { name: /Playwright 发布流程/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "提交审核" })).toBeVisible();

    await page.getByRole("button", { name: /^提交审核$/ }).click();
    await page.getByRole("button", { name: /^批准$/ }).click();
    await page.getByRole("button", { name: /^发布$/ }).click();

    await expect(
      page.getByText(/当前修订版 #\d+ 处于 已发布 状态。/)
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^归档$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^发布$/ })).toHaveCount(0);
  });
});
