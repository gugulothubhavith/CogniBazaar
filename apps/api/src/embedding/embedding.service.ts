import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

const LOCAL_DIMS = 256;

/**
 * Text embeddings for semantic / vector search.
 *
 * When `NVIDIA_API_KEY` + `NVIDIA_EMBED_MODEL` are set, it calls NVIDIA NIM's
 * OpenAI-compatible `/embeddings` endpoint. Otherwise it falls back to a
 * deterministic, dependency-free local encoder (feature-hashed uni/bi-grams,
 * L2-normalized) so vector search works fully offline. The provider is stable
 * per-process, so products and queries always share one vector space — switch
 * providers ⇒ re-run the reindex so stored vectors match.
 */
@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger("Embedding");
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly model?: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>("NVIDIA_API_KEY") || undefined;
    this.baseUrl = (
      this.config.get<string>("NVIDIA_BASE_URL") || "https://integrate.api.nvidia.com/v1"
    ).replace(/\/$/, "");
    this.model = this.config.get<string>("NVIDIA_EMBED_MODEL") || undefined;
  }

  /** True when embeddings come from the deterministic local encoder. */
  get isLocal(): boolean {
    return !(this.apiKey && this.model);
  }

  get provider(): string {
    return this.isLocal ? "local-hash-256" : (this.model as string);
  }

  async embed(text: string, kind: "query" | "passage" = "passage"): Promise<number[]> {
    const clean = (text || "").trim();
    if (!clean) return new Array(LOCAL_DIMS).fill(0);
    if (this.isLocal) return this.localEmbed(clean);
    try {
      return await this.remoteEmbed(clean, kind);
    } catch (e) {
      this.logger.warn(`remote embed failed, using local: ${(e as Error).message}`);
      return this.localEmbed(clean);
    }
  }

  cosine(a: number[], b: number[]): number {
    if (!a?.length || !b?.length || a.length !== b.length) return 0;
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    if (na === 0 || nb === 0) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  // ── deterministic local encoder ──
  private localEmbed(text: string): number[] {
    const v = new Array(LOCAL_DIMS).fill(0);
    const tokens = text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const add = (term: string, w: number) => {
      const h = this.hash(term);
      const idx = h % LOCAL_DIMS;
      const sign = (h >>> 31) & 1 ? -1 : 1; // signed hashing reduces collisions
      v[idx] += sign * w;
    };
    for (let i = 0; i < tokens.length; i++) {
      add(tokens[i], 1);
      if (i + 1 < tokens.length) add(`${tokens[i]}_${tokens[i + 1]}`, 0.5); // bigram
    }
    let norm = 0;
    for (const x of v) norm += x * x;
    norm = Math.sqrt(norm) || 1;
    return v.map((x) => x / norm);
  }

  private hash(s: string): number {
    // FNV-1a (32-bit)
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  private async remoteEmbed(text: string, kind: "query" | "passage"): Promise<number[]> {
    const res = await fetch(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        input: [text],
        input_type: kind,
        encoding_format: "float",
      }),
    });
    if (!res.ok) throw new Error(`embeddings ${res.status}`);
    const json = (await res.json()) as { data?: { embedding: number[] }[] };
    const emb = json.data?.[0]?.embedding;
    if (!emb?.length) throw new Error("empty embedding");
    return emb;
  }
}
