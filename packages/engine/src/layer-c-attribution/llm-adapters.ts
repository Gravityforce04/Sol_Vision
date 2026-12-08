import type { LlmAdapter } from "./attributor.js";

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Gemini Structured JSON Adapter (default: gemini-3.5-flash-lite).
 * Zero extra SDK dependencies — uses native fetch with strict JSON output mode.
 */
export class GeminiLlmAdapter implements LlmAdapter {
  readonly modelName: string;

  constructor(
    private readonly apiKey: string,
    modelName = "gemini-3.5-flash-lite",
  ) {
    this.modelName = modelName;
  }

  async generateJson(systemPrompt: string, userPrompt: string): Promise<unknown> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelName)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: 320,
          },
        }),
      });
    } catch {
      throw new Error(`Gemini API network timeout on ${this.modelName}`);
    }

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 200)}`);
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini API returned empty content");
    }

    return JSON.parse(stripJsonFences(text));
  }
}

/**
 * OpenAI Structured JSON Adapter (default: gpt-4o-mini).
 */
export class OpenAiLlmAdapter implements LlmAdapter {
  readonly modelName: string;

  constructor(
    private readonly apiKey: string,
    modelName = "gpt-4o-mini",
  ) {
    this.modelName = modelName;
  }

  async generateJson(systemPrompt: string, userPrompt: string): Promise<unknown> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`OpenAI API error ${res.status}: ${body.slice(0, 200)}`);
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error("OpenAI API returned empty content");
    }

    return JSON.parse(stripJsonFences(text));
  }
}

function isRealKey(val?: string): boolean {
  return Boolean(val && val.trim().length > 0 && !val.startsWith("your_"));
}

/**
 * Selects the configured Layer C LLM adapter from environment variables.
 */
export function createLlmAdapterFromEnv(
  env: Record<string, string | undefined>,
): LlmAdapter | undefined {
  const provider = (env.LLM_PROVIDER ?? "gemini").toLowerCase();

  if (provider === "openai" && isRealKey(env.OPENAI_API_KEY)) {
    return new OpenAiLlmAdapter(
      env.OPENAI_API_KEY!,
      env.OPENAI_MODEL || "gpt-4o-mini",
    );
  }

  if (isRealKey(env.GEMINI_API_KEY)) {
    return new GeminiLlmAdapter(
      env.GEMINI_API_KEY!,
      env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    );
  }

  if (isRealKey(env.OPENAI_API_KEY)) {
    return new OpenAiLlmAdapter(
      env.OPENAI_API_KEY!,
      env.OPENAI_MODEL || "gpt-4o-mini",
    );
  }

  return undefined;
}
