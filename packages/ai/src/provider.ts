import { checkEntryQuality, type EntryQualityInput, type EntryQualityResult } from "./quality-check";

export type GenerateFieldInput = {
  fieldName: string;
  contentTypeName: string;
};

export type GenerateFieldResult = {
  value: string;
  confidence: number;
};

export type GenerateDraftInput = {
  contentTypeName: string;
  title: string;
};

export type GenerateDraftResult = {
  title: string;
  body: string;
  summary: string;
};

export type AiProvider = {
  name: string;
  generateField(input: GenerateFieldInput): Promise<GenerateFieldResult>;
  generateDraft(input: GenerateDraftInput): Promise<GenerateDraftResult>;
  checkEntry(input: EntryQualityInput): Promise<EntryQualityResult>;
};

type OpenAiProviderOptions = {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  fetchImpl?: typeof fetch;
};

function makeLabel(fieldName: string, contentTypeName: string): string {
  return `${fieldName.trim()} for ${contentTypeName.trim()}`.trim();
}

export function createMockAiProvider(): AiProvider {
  return {
    name: "mock",
    async generateField(input) {
      return {
        value: makeLabel(input.fieldName, input.contentTypeName),
        confidence: 1
      };
    },
    async generateDraft(input) {
      return {
        title: input.title.trim(),
        body: `${input.title.trim()}\n\nGenerated draft for ${input.contentTypeName.trim()}.`,
        summary: `Draft for ${input.contentTypeName.trim()}`
      };
    },
    async checkEntry(input) {
      return checkEntryQuality(input);
    }
  };
}

function extractTextFromChatCompletion(payload: any) {
  return payload?.choices?.[0]?.message?.content ?? "";
}

function extractJsonBlock<T>(value: string): T {
  const normalized = value.trim();
  const block = normalized.startsWith("```")
    ? normalized.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
    : normalized;

  return JSON.parse(block) as T;
}

export function createOpenAiProvider(options: OpenAiProviderOptions): AiProvider {
  const fetchImpl = options.fetchImpl ?? fetch;
  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const baseUrl = options.baseUrl ?? process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";

  async function requestJson<T>(system: string, prompt: string): Promise<T> {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        response_format: {
          type: "json_object"
        },
        messages: [
          {
            role: "system",
            content: system
          },
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI request failed with status ${response.status}`);
    }

    return extractJsonBlock<T>(extractTextFromChatCompletion(await response.json()));
  }

  return {
    name: "openai",
    async generateField(input) {
      return requestJson<GenerateFieldResult>(
        "You generate concise field values for a CMS. Return JSON with keys value and confidence.",
        `Generate a strong ${input.fieldName} value for a ${input.contentTypeName} content item.`
      );
    },
    async generateDraft(input) {
      return requestJson<GenerateDraftResult>(
        "You draft CMS content. Return JSON with keys title, body, and summary.",
        `Generate a draft for content type "${input.contentTypeName}" with the working title "${input.title}".`
      );
    },
    async checkEntry(input) {
      return requestJson<EntryQualityResult>(
        "You review CMS content quality. Return JSON with keys score and issues.",
        `Review this content.\nTitle: ${input.title ?? ""}\nBody: ${input.body ?? ""}`
      );
    }
  };
}

export function createDefaultAiProvider(): AiProvider {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return createMockAiProvider();
  }

  return createOpenAiProvider({
    apiKey
  });
}
