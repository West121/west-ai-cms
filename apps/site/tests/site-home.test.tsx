import React from "react";
import { render, screen } from "@testing-library/react";
import HomePage from "../src/app/[locale]/page";

describe("HomePage", () => {
  it("默认渲染中文首页并提供英文切换", async () => {
    render(
      await HomePage({
        params: Promise.resolve({ locale: "zh-CN" })
      })
    );

    expect(
      screen.getByRole("heading", { name: "示例网站" })
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "首页" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "博客" })).toHaveAttribute(
      "href",
      "/blog"
    );
    expect(screen.getByRole("link", { name: "切换到 English" })).toHaveAttribute(
      "href",
      "/en"
    );
  });
});
