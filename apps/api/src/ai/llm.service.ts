import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

/**
 * LLM provider for CogniBazaar — NVIDIA NIM (build.nvidia.com).
 *
 * NVIDIA's inference API is OpenAI-compatible, so this talks to
 * `${NVIDIA_BASE_URL}/chat/completions` with a `Bearer` key via native fetch
 * (no SDK dependency). When NVIDIA_API_KEY is unset, `enabled` is false and the
 * callers (AiService) fall back to local heuristics, so the app still runs.
 *
 * Configure in apps/api/.env:
 *   NVIDIA_API_KEY="nvapi-..."
 *   NVIDIA_BASE_URL="https://integrate.api.nvidia.com/v1"
 *   NVIDIA_MODEL="meta/llama-3.3-70b-instruct"
 */
export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
};

type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ToolSpec = {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON schema
};

type CompletionResponse = {
  choices?: {
    message?: { role: string; content: string | null; tool_calls?: ToolCall[] };
    finish_reason?: string;
  }[];
};

@Injectable()
export class LlmService {
  private readonly logger = new Logger("LlmService");
  private readonly apiKey: string;
  private readonly baseUrl: string;
  readonly model: string;

  constructor(config: ConfigService) {
    this.apiKey = (config.get<string>("NVIDIA_API_KEY") ?? "").trim();
    this.baseUrl = (config.get<string>("NVIDIA_BASE_URL") ?? "https://integrate.api.nvidia.com/v1").replace(
      /\/$/,
      "",
    );
    this.model = (config.get<string>("NVIDIA_MODEL") ?? "meta/llama-3.3-70b-instruct").trim();
    if (this.enabled) this.logger.log(`NVIDIA NIM enabled · model=${this.model}`);
    else this.logger.warn("NVIDIA_API_KEY not set — AI features use local heuristics.");
  }

  get enabled() {
    return this.apiKey.length > 0;
  }

  get info() {
    return { provider: "nvidia", baseUrl: this.baseUrl, model: this.model, enabled: this.enabled };
  }

  private async call(body: Record<string, unknown>): Promise<CompletionResponse> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ model: this.model, ...body }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`NVIDIA API ${res.status}: ${text.slice(0, 300)}`);
    }
    return (await res.json()) as CompletionResponse;
  }

  /** Single completion. Set `json: true` to request a strict JSON object. */
  async complete(opts: {
    system?: string;
    messages: ChatMessage[];
    temperature?: number;
    maxTokens?: number;
    json?: boolean;
  }): Promise<string> {
    const messages: ChatMessage[] = [];
    if (opts.system) messages.push({ role: "system", content: opts.system });
    messages.push(...opts.messages);
    const body: Record<string, unknown> = {
      messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens ?? 1024,
    };
    if (opts.json) body.response_format = { type: "json_object" };
    const res = await this.call(body);
    return res.choices?.[0]?.message?.content ?? "";
  }

  /**
   * OpenAI-compatible tool-calling loop. `execute(name, args)` runs a tool and
   * returns a string result; the loop feeds results back until the model answers
   * or `maxTurns` is hit.
   */
  async runToolLoop(opts: {
    system: string;
    messages: ChatMessage[];
    tools: ToolSpec[];
    execute: (name: string, args: Record<string, unknown>) => Promise<string>;
    maxTurns?: number;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{ text: string; turns: number }> {
    const tools = opts.tools.map((t) => ({
      type: "function" as const,
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
    const messages: ChatMessage[] = [{ role: "system", content: opts.system }, ...opts.messages];
    const maxTurns = opts.maxTurns ?? 5;

    for (let turn = 0; turn < maxTurns; turn++) {
      const res = await this.call({
        messages,
        tools,
        tool_choice: "auto",
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens ?? 1024,
      });
      const msg = res.choices?.[0]?.message;
      if (!msg) break;
      const toolCalls = msg.tool_calls ?? [];
      messages.push({
        role: "assistant",
        content: msg.content ?? "",
        tool_calls: toolCalls.length ? toolCalls : undefined,
      });
      if (toolCalls.length === 0) {
        return { text: msg.content ?? "", turns: turn + 1 };
      }
      for (const tc of toolCalls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc.function.arguments || "{}");
        } catch {
          args = {};
        }
        let result: string;
        try {
          result = await opts.execute(tc.function.name, args);
        } catch (e) {
          result = `Error: ${(e as Error).message}`;
        }
        messages.push({ role: "tool", tool_call_id: tc.id, content: result });
      }
    }
    // Out of tool turns — one final answer without tools.
    const fin = await this.call({ messages, temperature: 0.2, max_tokens: opts.maxTokens ?? 1024 });
    return { text: fin.choices?.[0]?.message?.content ?? "", turns: maxTurns };
  }

  /**
   * Like {@link runToolLoop} but stops *before* the final answer: it resolves any
   * tool calls and returns the fully-grounded message list. The caller can then
   * stream the final answer with {@link streamChat}. (The model's "I'm ready to
   * answer" draft is discarded so the streamed answer is the one shown.)
   */
  async resolveTools(opts: {
    system: string;
    messages: ChatMessage[];
    tools: ToolSpec[];
    execute: (name: string, args: Record<string, unknown>) => Promise<string>;
    maxTurns?: number;
  }): Promise<ChatMessage[]> {
    const tools = opts.tools.map((t) => ({
      type: "function" as const,
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
    const messages: ChatMessage[] = [{ role: "system", content: opts.system }, ...opts.messages];
    const maxTurns = opts.maxTurns ?? 5;

    for (let turn = 0; turn < maxTurns; turn++) {
      const res = await this.call({
        messages,
        tools,
        tool_choice: "auto",
        temperature: 0.2,
        max_tokens: 1024,
      });
      const msg = res.choices?.[0]?.message;
      if (!msg) break;
      const toolCalls = msg.tool_calls ?? [];
      if (toolCalls.length === 0) return messages; // ready to answer → stream it
      messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: toolCalls });
      for (const tc of toolCalls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc.function.arguments || "{}");
        } catch {
          args = {};
        }
        let result: string;
        try {
          result = await opts.execute(tc.function.name, args);
        } catch (e) {
          result = `Error: ${(e as Error).message}`;
        }
        messages.push({ role: "tool", tool_call_id: tc.id, content: result });
      }
    }
    return messages;
  }

  /** Streaming chat completion — yields content deltas as they arrive (SSE). */
  async *streamChat(opts: {
    system?: string;
    messages: ChatMessage[];
    temperature?: number;
    maxTokens?: number;
  }): AsyncGenerator<string> {
    const messages: ChatMessage[] = [];
    if (opts.system) messages.push({ role: "system", content: opts.system });
    messages.push(...opts.messages);
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: opts.maxTokens ?? 1024,
        stream: true,
      }),
    });
    if (!res.ok || !res.body) {
      const t = await res.text().catch(() => "");
      throw new Error(`NVIDIA stream ${res.status}: ${t.slice(0, 200)}`);
    }
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        const s = line.trim();
        if (!s.startsWith("data:")) continue;
        const data = s.slice(5).trim();
        if (data === "[DONE]") return;
        try {
          const json = JSON.parse(data) as {
            choices?: { delta?: { content?: string } }[];
          };
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) yield delta;
        } catch {
          /* keepalive or partial chunk — ignore */
        }
      }
    }
  }
}
