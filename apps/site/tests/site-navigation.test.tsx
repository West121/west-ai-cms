import React from "react";
import { render, screen } from "@testing-library/react";
import HomePage from "../src/app/[locale]/page";

describe("site navigation", () => {
  it("渲染中文导航文案", async () => {
    render(
      await HomePage({
        params: Promise.resolve({ locale: "zh-CN" })
      })
    );

    expect(screen.getByRole("link", { name: "首页" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "博客" })).toBeInTheDocument();
  });
});
