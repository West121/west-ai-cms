"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

export type ContentFieldType =
  | "text"
  | "rich_text"
  | "slug"
  | "boolean"
  | "number"
  | "json"
  | "date_time";

export type ContentFieldDefinition = {
  name: string;
  slug: string;
  type: ContentFieldType;
  required: boolean;
  localized?: boolean;
  aiEnabled?: boolean;
};

type FieldEditorProps = {
  field: ContentFieldDefinition;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
};

function isEmpty(value: unknown) {
  return value === null || value === undefined || value === "";
}

function formatJsonValue(value: unknown) {
  if (isEmpty(value)) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}

function parseJsonValue(value: string, invalidJsonMessage: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return { value: undefined as unknown, error: null };
  }

  try {
    return { value: JSON.parse(trimmed) as unknown, error: null };
  } catch {
    return { value: undefined as unknown, error: invalidJsonMessage };
  }
}

export function FieldEditor({
  field,
  value,
  onChange,
  disabled = false
}: FieldEditorProps) {
  const inputId = useMemo(() => `field-${field.slug}`, [field.slug]);

  if (field.type === "boolean") {
    return (
      <label
        htmlFor={inputId}
        style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
      >
        <input
          id={inputId}
          type="checkbox"
          checked={Boolean(value)}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{field.name}</span>
      </label>
    );
  }

  if (field.type === "json") {
    return (
      <JsonFieldEditor
        inputId={inputId}
        field={field}
        disabled={disabled}
        value={value}
        onChange={onChange}
      />
    );
  }

  if (field.type === "number") {
    return (
      <label htmlFor={inputId} style={{ display: "grid", gap: "0.5rem" }}>
        <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{field.name}</span>
        <input
          id={inputId}
          type="number"
          disabled={disabled}
          value={isEmpty(value) ? "" : String(value)}
          onChange={(event) => {
            const nextValue = event.target.value;
            const parsedValue = nextValue.trim() ? Number(nextValue) : undefined;
            onChange(
              typeof parsedValue === "number" && Number.isFinite(parsedValue)
                ? parsedValue
                : undefined
            );
          }}
          style={inputStyle()}
        />
      </label>
    );
  }

  if (field.type === "date_time") {
    return (
      <label htmlFor={inputId} style={{ display: "grid", gap: "0.5rem" }}>
        <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{field.name}</span>
        <input
          id={inputId}
          type="datetime-local"
          disabled={disabled}
          value={isEmpty(value) ? "" : String(value)}
          onChange={(event) => onChange(event.target.value || undefined)}
          style={inputStyle()}
        />
      </label>
    );
  }

  if (field.type === "rich_text") {
    return (
      <label htmlFor={inputId} style={{ display: "grid", gap: "0.5rem" }}>
        <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{field.name}</span>
        <textarea
          id={inputId}
          disabled={disabled}
          value={isEmpty(value) ? "" : String(value)}
          onChange={(event) => onChange(event.target.value)}
          rows={8}
          style={{ ...inputStyle(), resize: "vertical", minHeight: "12rem" }}
        />
      </label>
    );
  }

  return (
    <label htmlFor={inputId} style={{ display: "grid", gap: "0.5rem" }}>
      <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{field.name}</span>
      <input
        id={inputId}
        type="text"
        disabled={disabled}
        value={isEmpty(value) ? "" : String(value)}
        onChange={(event) => onChange(event.target.value)}
        style={inputStyle()}
      />
    </label>
  );
}

function JsonFieldEditor({
  inputId,
  field,
  value,
  onChange,
  disabled
}: Readonly<{
  inputId: string;
  field: ContentFieldDefinition;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled: boolean;
}>) {
  const [draft, setDraft] = useState(() => formatJsonValue(value));
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations("fieldEditor");

  useEffect(() => {
    setDraft(formatJsonValue(value));
    setError(null);
  }, [value]);

  return (
    <label htmlFor={inputId} style={{ display: "grid", gap: "0.5rem" }}>
      <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{field.name}</span>
      <textarea
        id={inputId}
        disabled={disabled}
        value={draft}
        onChange={(event) => {
          const nextDraft = event.target.value;
          setDraft(nextDraft);
          const parsed = parseJsonValue(nextDraft, t("invalidJson"));
          setError(parsed.error);

          if (parsed.error === null) {
            onChange(parsed.value);
          }
        }}
        rows={8}
        style={{ ...inputStyle(), resize: "vertical", minHeight: "12rem" }}
      />
      {error ? (
        <span style={{ color: "#a03e17", fontSize: "0.85rem" }}>{error}</span>
      ) : null}
    </label>
  );
}

function inputStyle() {
  return {
    width: "100%",
    padding: "0.9rem 1rem",
    borderRadius: "0.85rem",
    border: "1px solid #ccb998",
    background: "#fffdf8",
    color: "#2d2417"
  } as const;
}
