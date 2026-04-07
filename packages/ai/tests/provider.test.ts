import {
  createDefaultAiProvider,
  createMockAiProvider,
  createOpenAiProvider
} from "../src/provider";

describe("createMockAiProvider", () => {
  it("returns deterministic field suggestions", async () => {
    const provider = createMockAiProvider();
    const result = await provider.generateField({
      fieldName: "Summary",
      contentTypeName: "Posts"
    });

    expect(result.value).toBe("Summary for Posts");
    expect(provider.name).toBe("mock");
  });
});

describe("createDefaultAiProvider", () => {
  it("falls back to the mock provider without an API key", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    const provider = createDefaultAiProvider();
    const result = await provider.generateDraft({
      contentTypeName: "Posts",
      title: "Launch update"
    });

    expect(result.summary).toBe("Draft for Posts");
    expect(provider.name).toBe("mock");

    if (previousKey) {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });
});

describe("createOpenAiProvider", () => {
  it("exposes the provider name", () => {
    const provider = createOpenAiProvider({
      apiKey: "test-key",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    value: "Generated",
                    confidence: 1
                  })
                }
              }
            ]
          }),
          { status: 200 }
        )
    });

    expect(provider.name).toBe("openai");
  });
});
