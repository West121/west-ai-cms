import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FieldEditor } from "./field-editor";

describe("FieldEditor", () => {
  it("updates text fields", () => {
    const onChange = vi.fn();

    render(
      <FieldEditor
        field={{
          name: "Title",
          slug: "title",
          type: "text",
          required: true
        }}
        value="Hello"
        onChange={onChange}
      />
    );

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Updated title" }
    });

    expect(onChange).toHaveBeenCalledWith("Updated title");
  });

  it("updates boolean fields", () => {
    const onChange = vi.fn();

    render(
      <FieldEditor
        field={{
          name: "Featured",
          slug: "featured",
          type: "boolean",
          required: false
        }}
        value={false}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByLabelText("Featured"));

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("updates number fields with numeric values", () => {
    const onChange = vi.fn();

    render(
      <FieldEditor
        field={{
          name: "Rank",
          slug: "rank",
          type: "number",
          required: false
        }}
        value={1}
        onChange={onChange}
      />
    );

    fireEvent.change(screen.getByLabelText("Rank"), {
      target: { value: "42" }
    });

    expect(onChange).toHaveBeenCalledWith(42);
  });
});
