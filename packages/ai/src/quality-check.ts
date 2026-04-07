export type EntryQualityInput = {
  title?: string | null;
  body?: string | null;
};

export type EntryQualityResult = {
  passed: boolean;
  score: number;
  issues: string[];
};

function compactText(value: string | null | undefined): string {
  return (value ?? "").trim();
}

export function checkEntryQuality(input: EntryQualityInput): EntryQualityResult {
  const issues: string[] = [];
  const title = compactText(input.title);
  const body = compactText(input.body);

  if (!title) {
    issues.push("Missing title");
  }

  if (!body) {
    issues.push("Missing body");
  } else if (body.length < 20) {
    issues.push("Body is too short");
  }

  const score = Math.max(0, 100 - issues.length * 40);

  return {
    passed: issues.length === 0,
    score,
    issues
  };
}
