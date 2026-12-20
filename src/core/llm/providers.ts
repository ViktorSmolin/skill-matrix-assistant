export interface LlmProvider {
  name: string;
  model: string;
  complete(input: { system: string; user: string }): Promise<string>;
}

export class LlmNotConfiguredError extends Error {
  constructor(message = 'LLM недоступна: задайте LLM_BASE_URL и LLM_MODEL') {
    super(message);
    this.name = 'LlmNotConfiguredError';
  }
}

export class GatewayProvider implements LlmProvider {
  name = 'gateway';
  model: string;
  private baseUrl: string;
  private apiKey?: string;
  private timeoutMs: number;

  constructor(baseUrl: string, model: string, apiKey?: string, timeoutMs = 30000) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.model = model;
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
  }

  async complete(input: { system: string; user: string }): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          temperature: 0,
          messages: [
            { role: 'system', content: input.system },
            { role: 'user', content: input.user },
          ],
        }),
      });
      if (!response.ok) throw new Error(`LLM HTTP ${response.status}`);
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== 'string') throw new Error('LLM вернула ответ без choices[0].message.content');
      return content;
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createProvider(env: Record<string, string | undefined> = process.env): LlmProvider {
  const baseUrl = env.LLM_BASE_URL?.trim();
  const model = env.LLM_MODEL?.trim();
  if (!baseUrl || !model) throw new LlmNotConfiguredError();
  const timeout = Number(env.LLM_TIMEOUT_MS);
  return new GatewayProvider(baseUrl, model, env.LLM_API_KEY, Number.isFinite(timeout) && timeout > 0 ? timeout : 30000);
}
