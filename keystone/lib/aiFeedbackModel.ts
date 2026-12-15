// Sends a feedback-help prompt (lib/aiFeedbackHelp.js) to the configured
// model. Two providers, chosen by AI_FEEDBACK_PROVIDER:
//
//   anthropic          Claude through the Anthropic SDK. Key from
//                      AI_FEEDBACK_API_KEY, else ANTHROPIC_API_KEY.
//   openai-compatible  Any server with an OpenAI-style /chat/completions
//                      endpoint: Ollama or vLLM on our own machine, or OpenAI.
//                      Needs AI_FEEDBACK_BASE_URL (e.g. http://host:11434/v1
//                      for Ollama) and AI_FEEDBACK_MODEL.
//
// Unset provider: no model; the mutation uses the fixed template.
import Anthropic from "@anthropic-ai/sdk";

export type FeedbackModelConfig = {
  provider: "anthropic" | "openai-compatible";
  model: string;
  baseUrl?: string;
  apiKey?: string;
  timeoutMs: number;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
};

export type FeedbackPrompt = { system: string; user: string };

const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";
const DEFAULT_TIMEOUT_MS = 60_000;
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

// Claude models that accept server-side refusal fallbacks ("default" routing).
const FALLBACK_MODELS = /^claude-(opus-5|fable-5-[12]|sonnet-5-5)/;

// null when no provider is set. Throws on a half-done configuration, so a
// typo shows up as an error on the thread instead of silently using the
// template forever.
export function readFeedbackModelConfig(
  env: NodeJS.ProcessEnv = process.env
): FeedbackModelConfig | null {
  const provider = env.AI_FEEDBACK_PROVIDER?.trim();
  if (!provider) return null;
  if (provider !== "anthropic" && provider !== "openai-compatible") {
    throw new Error(
      `AI_FEEDBACK_PROVIDER must be "anthropic" or "openai-compatible", not "${provider}".`
    );
  }
  const model =
    env.AI_FEEDBACK_MODEL?.trim() ||
    (provider === "anthropic" ? DEFAULT_ANTHROPIC_MODEL : "");
  const baseUrl = env.AI_FEEDBACK_BASE_URL?.trim().replace(/\/+$/, "");
  if (provider === "openai-compatible" && (!model || !baseUrl)) {
    throw new Error(
      "The openai-compatible provider needs AI_FEEDBACK_BASE_URL and AI_FEEDBACK_MODEL."
    );
  }
  const timeoutMs = Number(env.AI_FEEDBACK_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const effortSetting = env.AI_FEEDBACK_EFFORT?.trim() || "low";
  const effort = (EFFORTS as readonly string[]).includes(effortSetting)
    ? (effortSetting as FeedbackModelConfig["effort"])
    : "low";
  return {
    provider,
    model,
    baseUrl: baseUrl || undefined,
    apiKey: env.AI_FEEDBACK_API_KEY?.trim() || undefined,
    timeoutMs,
    effort,
  };
}

// The model's text and the model that actually answered.
export async function generateFeedbackText(
  config: FeedbackModelConfig,
  prompt: FeedbackPrompt
): Promise<{ text: string; model: string }> {
  return config.provider === "anthropic"
    ? generateWithAnthropic(config, prompt)
    : generateWithOpenAICompatible(config, prompt);
}

async function generateWithAnthropic(
  config: FeedbackModelConfig,
  prompt: FeedbackPrompt
) {
  const client = new Anthropic({
    // Undefined falls back to ANTHROPIC_API_KEY.
    apiKey: config.apiKey,
    baseURL: config.baseUrl,
    timeout: config.timeoutMs,
    maxRetries: 1,
  });
  // Thinking can't be turned off on Claude Opus 5.5; effort sets how much it
  // does. Low is plenty for a short coaching note and keeps the wait short.
  const withFallbacks = FALLBACK_MODELS.test(config.model);
  const response = await client.beta.messages.create({
    model: config.model,
    max_tokens: 16000,
    output_config: { effort: config.effort },
    system: prompt.system,
    messages: [{ role: "user", content: prompt.user }],
    // On a safety decline, the API retries on a fallback model in the same call.
    ...(withFallbacks
      ? {
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default" as const,
        }
      : {}),
  });

  if (response.stop_reason === "refusal") {
    throw new Error(
      `The model declined (${response.stop_details?.category ?? "no category"}).`
    );
  }
  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim();
  if (!text) {
    throw new Error(`The model returned no text (stop: ${response.stop_reason}).`);
  }
  return { text, model: response.model };
}

async function generateWithOpenAICompatible(
  config: FeedbackModelConfig,
  prompt: FeedbackPrompt
) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (config.apiKey) headers.authorization = `Bearer ${config.apiKey}`;

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(config.timeoutMs),
      body: JSON.stringify({
        model: config.model,
        stream: false,
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
      }),
    });
  } catch (err: any) {
    const reason =
      err?.name === "TimeoutError"
        ? `no answer within ${config.timeoutMs} ms`
        : err?.cause?.code ||
          err?.cause?.errors?.[0]?.code ||
          err?.message ||
          String(err);
    throw new Error(`Could not reach the model server at ${config.baseUrl}: ${reason}`);
  }
  if (!response.ok) {
    const body = (await response.text()).slice(0, 300);
    throw new Error(`Model server answered ${response.status}: ${body}`);
  }
  const payload: any = await response.json();
  const text = String(payload?.choices?.[0]?.message?.content ?? "").trim();
  if (!text) {
    throw new Error("The model server returned no text.");
  }
  return { text, model: String(payload?.model || config.model) };
}
