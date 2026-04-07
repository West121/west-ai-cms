import React from "react";
import { render, screen } from "@testing-library/react";
import DashboardPage from "../src/app/(dashboard)/dashboard/page";

describe("DashboardPage", () => {
  it("renders the Chinese dashboard heading by default", async () => {
    render(await DashboardPage());
    expect(
      screen.getByRole("heading", { name: "工作区控制台" })
    ).toBeInTheDocument();
  });
});
