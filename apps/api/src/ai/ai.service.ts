import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { Product } from "@prisma/client";
// Value imports: NestJS DI needs the runtime class reference (decorator metadata).
import { leadImage } from "../catalog/product-images";
import { EmbeddingService } from "../embedding/embedding.service";
import { PrismaService } from "../prisma/prisma.service";
type ChatTurn = { role: "user" | "assistant"; content: string };
import { type ChatMessage, LlmService, type ToolSpec } from "./llm.service";

export type AssistantStreamEvent =
  | { type: "products"; products: unknown[] }
  | { type: "delta"; text: string }
  | { type: "done"; grounded: boolean; model: string | null }
  | { type: "error"; message: string };

/**
 * CogniBazaar AI service.
 *
 * Two layers, behind one set of method signatures:
 *  1. A real LLM (NVIDIA NIM via LlmService) powers the conversational shopping
 *     assistant (tool-calling, grounded in the catalog) and product summaries.
 *  2. Deterministic heuristics power recommendations, price forecasting,
 *     lexical search and market insights — and serve as the fallback for the LLM
 *     features whenever NVIDIA_API_KEY is not configured.
 *
 * Numeric work (forecast regression) stays in code; the LLM is used only where
 * language/judgment helps.
 */
// Words ignored when turning a copilot goal into catalog search tokens.
const STOP_WORDS = new Set([
  "the", "for", "and", "with", "under", "below", "within", "upto", "max", "budget",
  "build", "create", "make", "suggest", "best", "good", "need", "want", "buy", "get",
  "me", "my", "a", "an", "of", "to", "in", "on", "setup", "package", "routine",
  "around", "about", "less", "than", "year", "old", "gift", "gifts",
]);

@Injectable()
export class AiService {
  private readonly logger = new Logger("AiService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly embeddings: EmbeddingService,
  ) {}

  /** Which AI provider is active and whether the key is configured. */
  status() {
    return { ai: this.llm.info };
  }

  private discountPct(p: { mrp: number; price: number }) {
    return p.mrp > 0 ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
  }

  private parseJson<T>(s: string, fallback: T): T {
    try {
      return JSON.parse(s) as T;
    } catch {
      return fallback;
    }
  }

  private card(p: Product) {
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      emoji: p.emoji,
      // A Copilot plan that adds items straight to the basket has to carry the
      // photo with them, or every suggested line lands in the cart as a glyph.
      image: leadImage(p),
      categorySlug: p.categorySlug,
      subcategory: p.subcategory,
      price: p.price,
      mrp: p.mrp,
      discountPct: this.discountPct(p),
      rating: p.rating,
      ratingCount: p.ratingCount,
      inStock: p.inStock,
    };
  }

  // ── AI Shopping Copilot — turns a natural-language goal into a ready cart ──
  // e.g. "build a gaming setup under ₹50,000", "skincare routine", "gifts for a 25-year-old".
  async copilot(rawPrompt: string) {
    const prompt = (rawPrompt ?? "").trim();
    const budget = this.parseBudget(prompt);

    const tokens = prompt
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

    const approved = { seller: { status: "approved" }, inStock: true } as const;
    const candidates = tokens.length
      ? await this.prisma.product.findMany({
          where: {
            ...approved,
            OR: tokens.flatMap((t) => [
              { title: { contains: t } },
              { brand: { contains: t } },
              { subcategory: { contains: t } },
              { categorySlug: { contains: t } },
              { description: { contains: t } },
            ]),
          },
          take: 60,
        })
      : [];
    if (candidates.length < 3) {
      const top = await this.prisma.product.findMany({
        where: approved,
        orderBy: [{ rating: "desc" }, { ratingCount: "desc" }],
        take: 24,
      });
      const seen = new Set(candidates.map((c) => c.id));
      candidates.push(...top.filter((t) => !seen.has(t.id)));
    }

    // Score by value (rating + discount + popularity), then assemble a diverse
    // bundle: one best item per subcategory, greedily added while it fits budget.
    const scored = candidates
      .map((p) => ({ p, score: p.rating * 20 + this.discountPct(p) + Math.min(p.ratingCount, 500) / 100 }))
      .sort((a, b) => b.score - a.score);

    const pickedSubs = new Set<string>();
    const items: { product: Product; qty: number; reason: string }[] = [];
    let subtotal = 0;
    for (const { p } of scored) {
      if (pickedSubs.has(p.subcategory)) continue;
      if (budget && subtotal + p.price > budget && items.length >= 1) continue;
      items.push({
        product: p,
        qty: 1,
        reason: `Top pick in ${p.subcategory} — ${p.rating.toFixed(1)}★${this.discountPct(p) ? `, ${this.discountPct(p)}% off` : ""}.`,
      });
      pickedSubs.add(p.subcategory);
      subtotal += p.price;
      if (items.length >= 6) break;
      if (budget && subtotal >= budget * 0.9) break;
    }

    const coupon = await this.bestCoupon(subtotal);
    const couponDiscount = coupon?.discount ?? 0;
    const mrpSavings = items.reduce((s, i) => s + Math.max(0, i.product.mrp - i.product.price) * i.qty, 0);
    const totalAfterCoupon = Math.max(0, subtotal - couponDiscount);
    const delivery = totalAfterCoupon >= 499 ? 0 : 49;

    return {
      prompt,
      budget,
      summary: this.copilotSummary(prompt, items.length, totalAfterCoupon, budget),
      items: items.map((i) => ({ ...this.card(i.product), qty: i.qty, reason: i.reason })),
      subtotal,
      coupon: coupon ? { code: coupon.code, discount: couponDiscount } : null,
      delivery,
      total: totalAfterCoupon + delivery,
      savings: mrpSavings + couponDiscount,
      withinBudget: budget ? totalAfterCoupon <= budget : true,
    };
  }

  private parseBudget(prompt: string): number | null {
    const k = prompt.match(/(\d+(?:\.\d+)?)\s*k\b/i);
    if (k) return Math.round(Number(k[1]) * 1000);
    const num = prompt
      .replace(/[,₹]/g, "")
      .match(/(?:under|below|within|upto|up to|max|budget|less than)?\s*(\d{3,7})/i);
    return num ? Number(num[1]) : null;
  }

  private async bestCoupon(subtotal: number) {
    if (subtotal <= 0) return null;
    const now = new Date();
    const coupons = await this.prisma.coupon.findMany({
      where: { active: true, type: { in: ["percent", "fixed"] }, minSubtotal: { lte: subtotal } },
    });
    let best: { code: string; discount: number } | null = null;
    for (const c of coupons) {
      if (c.startsAt && c.startsAt > now) continue;
      if (c.endsAt && c.endsAt < now) continue;
      if (c.usageLimit != null && c.usedCount >= c.usageLimit) continue;
      const raw = c.type === "fixed" ? Math.min(c.value, subtotal) : (subtotal * c.value) / 100;
      const discount = Math.round(c.maxDiscount != null ? Math.min(raw, c.maxDiscount) : raw);
      if (!best || discount > best.discount) best = { code: c.code, discount };
    }
    return best;
  }

  private copilotSummary(prompt: string, count: number, total: number, budget: number | null): string {
    if (count === 0) return "I couldn't find matching products in the catalog yet — try rephrasing your goal.";
    const inr = `₹${total.toLocaleString("en-IN")}`;
    const within = budget ? ` (within your ₹${budget.toLocaleString("en-IN")} budget)` : "";
    return `Here's a curated ${count}-item cart for "${prompt}" totalling ${inr}${within}. I prioritised top-rated, best-value picks across categories and applied the best available coupon.`;
  }

  // ── Recommendation engine (content-based) ──
  async recommendations(opts: { productId?: string; category?: string; limit?: number }) {
    const limit = Math.min(24, opts.limit ?? 8);
    let base: Product | null = null;
    if (opts.productId) {
      base = await this.prisma.product.findUnique({ where: { id: opts.productId } });
      if (!base) throw new NotFoundException("Product not found");
    }
    const categorySlug = base?.categorySlug ?? opts.category;

    const pool = await this.prisma.product.findMany({
      where: {
        inStock: true,
        ...(base ? { id: { not: base.id } } : {}),
        ...(categorySlug ? { categorySlug } : {}),
      },
      take: 120,
    });

    const scored = pool
      .map((p) => {
        let score = 0;
        const reasons: string[] = [];
        if (base) {
          if (p.categorySlug === base.categorySlug) {
            score += 50;
            reasons.push("same category");
          }
          if (p.brand === base.brand) {
            score += 12;
            reasons.push(`also by ${p.brand}`);
          }
          if (p.subcategory === base.subcategory) {
            score += 18;
            reasons.push("similar type");
          }
          const proximity =
            1 - Math.min(1, Math.abs(p.price - base.price) / Math.max(1, base.price));
          score += Math.round(proximity * 28);
          if (proximity > 0.8) reasons.push("comparable price");
        }
        score += Math.min(20, p.rating * 4);
        score += Math.min(12, Math.log10(p.ratingCount + 1) * 4);
        if (this.discountPct(p) >= 30) {
          score += 8;
          reasons.push(`${this.discountPct(p)}% off`);
        }
        return { ...this.card(p), score: Math.round(score), reasons: reasons.slice(0, 3) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return {
      basedOn: base ? this.card(base) : null,
      strategy: base ? "content-based-similarity" : "trending-in-category",
      items: scored,
    };
  }

  // ── Price forecasting (least-squares regression on price history) ──
  async priceForecast(productId: string, horizon = 3) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException("Product not found");
    const points = await this.prisma.pricePoint.findMany({
      where: { productId },
      orderBy: { date: "asc" },
    });
    if (points.length < 3) {
      return { productId, trend: "flat", forecast: [], note: "Not enough history to forecast." };
    }

    const ys = points.map((p) => p.price);
    const n = ys.length;
    const xs = ys.map((_, i) => i);
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - meanX) * (ys[i] - meanY);
      den += (xs[i] - meanX) ** 2;
    }
    const slope = den === 0 ? 0 : num / den;
    const intercept = meanY - slope * meanX;

    // Volatility (std-dev of residuals) → naive confidence band.
    const residuals = ys.map((y, i) => y - (slope * i + intercept));
    const variance = residuals.reduce((a, r) => a + r * r, 0) / n;
    const std = Math.sqrt(variance);

    const lastDate = points[points.length - 1].date;
    const forecast = Array.from({ length: horizon }, (_, k) => {
      const i = n + k;
      const predicted = Math.max(
        Math.round(slope * i + intercept),
        Math.round(product.price * 0.5),
      );
      const d = new Date(lastDate);
      d.setMonth(d.getMonth() + k + 1);
      return {
        month: d.toLocaleString("en-US", { month: "short", year: "2-digit" }),
        predicted,
        low: Math.max(0, Math.round(predicted - std)),
        high: Math.round(predicted + std),
      };
    });

    const lowest = Math.min(...ys);
    const highest = Math.max(...ys);
    const current = product.price;
    const nearLow = current <= lowest * 1.05;
    const trend = slope < -2 ? "down" : slope > 2 ? "up" : "flat";

    return {
      productId,
      current,
      lowest,
      highest,
      average: Math.round(meanY),
      slopePerMonth: Math.round(slope),
      volatility: Math.round(std),
      trend,
      confidence: Math.max(0.4, Math.min(0.95, 1 - std / Math.max(1, meanY))),
      forecast,
      recommendation: nearLow
        ? "Good time to buy — current price is near its historical low."
        : trend === "down"
          ? "Consider waiting — the price is trending down."
          : "Buy if needed — the price is stable or rising.",
    };
  }

  // ── AI product summary (NVIDIA LLM, falling back to templated NLG) ──
  async summary(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { reviews: true, seller: { select: { name: true, rating: true } } },
    });
    if (!product) throw new NotFoundException("Product not found");

    const heuristic = this.heuristicSummary(product);
    if (!this.llm.enabled) return { ...heuristic, source: "heuristic" as const };

    try {
      const facts = {
        title: product.title,
        brand: product.brand,
        category: product.categorySlug.replace(/-/g, " "),
        subcategory: product.subcategory,
        priceINR: product.price,
        mrpINR: product.mrp,
        discountPct: this.discountPct(product),
        rating: product.rating,
        ratingCount: product.ratingCount,
        inStock: product.inStock,
        seller: product.seller?.name,
        highlights: this.parseJson<string[]>(product.highlights, []),
        reviewSnippets: product.reviews.slice(0, 4).map((r) => ({ rating: r.rating, body: r.body })),
      };
      const raw = await this.llm.complete({
        system:
          "You are a concise product copywriter for the CogniBazaar marketplace. Use ONLY the provided facts — never invent specs, prices, or claims. Prices are Indian Rupees (₹). Respond with a single JSON object and nothing else.",
        messages: [
          {
            role: "user",
            content:
              `Write a buyer-facing summary as JSON with keys: "summary" (2-3 sentences), "pros" (array of up to 4 short strings), "cons" (array of up to 3 short strings), "bestFor" (one short phrase). Facts:\n${JSON.stringify(facts)}`,
          },
        ],
        json: true,
        temperature: 0.4,
        maxTokens: 600,
      });
      const parsed = this.parseJson<{
        summary?: string;
        pros?: string[];
        cons?: string[];
        bestFor?: string;
      }>(raw, {});
      if (!parsed.summary) throw new Error("LLM returned no summary");
      return {
        productId,
        sentiment: heuristic.sentiment,
        summary: parsed.summary,
        pros: Array.isArray(parsed.pros) && parsed.pros.length ? parsed.pros.slice(0, 4) : heuristic.pros,
        cons: Array.isArray(parsed.cons) ? parsed.cons.slice(0, 3) : heuristic.cons,
        bestFor: parsed.bestFor || heuristic.bestFor,
        source: "nvidia" as const,
        model: this.llm.model,
      };
    } catch (e) {
      this.logger.warn(`LLM summary failed, using heuristic: ${(e as Error).message}`);
      return { ...heuristic, source: "heuristic" as const };
    }
  }

  /** Deterministic product summary — also the LLM fallback. */
  private heuristicSummary(
    product: Product & { reviews: { rating: number }[]; seller: { name: string; rating: number } | null },
  ) {
    const discount = this.discountPct(product);
    const highlights = this.parseJson<string[]>(product.highlights, []);
    const avgReview =
      product.reviews.length > 0
        ? product.reviews.reduce((a, r) => a + r.rating, 0) / product.reviews.length
        : product.rating;

    const sentiment = avgReview >= 4.3 ? "loved" : avgReview >= 3.5 ? "well-rated" : "mixed";
    const pros: string[] = [];
    const cons: string[] = [];
    if (product.rating >= 4.2)
      pros.push(
        `Strong ${product.rating.toFixed(1)}★ rating from ${product.ratingCount.toLocaleString("en-IN")} buyers`,
      );
    if (discount >= 25) pros.push(`Great value — ${discount}% off MRP`);
    if (product.seller?.rating && product.seller.rating >= 4.4)
      pros.push(`Trusted seller (${product.seller.name})`);
    if (product.inStock) pros.push("In stock & ready to ship");
    else cons.push("Currently out of stock");
    if (discount < 10) cons.push("Limited discount vs MRP right now");
    if (product.ratingCount < 100) cons.push("Relatively few reviews so far");

    const discountClause =
      discount > 0 ? `, and is currently ${discount}% below its ₹${product.mrp.toLocaleString("en-IN")} MRP` : "";
    const summary = `The ${product.title} by ${product.brand} is a ${sentiment} ${product.subcategory.toLowerCase()} in ${product.categorySlug.replace(/-/g, " ")}. It holds a ${product.rating.toFixed(1)}★ rating across ${product.ratingCount.toLocaleString("en-IN")} ratings${discountClause}. ${highlights[0] ?? "Built for everyday use."}`;

    return {
      productId: product.id,
      sentiment,
      summary,
      pros: pros.slice(0, 4),
      cons: cons.slice(0, 3),
      bestFor:
        product.categorySlug === "electronics" || product.categorySlug === "gaming"
          ? "tech enthusiasts who want performance and value"
          : "shoppers looking for quality at a fair price",
    };
  }

  // ── AI Shopping Assistant (NVIDIA LLM + tool calls grounded in the catalog) ──

  /**
   * Builds the shared assistant config (system prompt, tools, executor) used by
   * both the blocking {@link assistant} and the streaming {@link streamAssistant}
   * endpoints. The executor records products surfaced via tool calls into the
   * returned `referenced` map so the caller can render product cards.
   */
  private buildAssistant() {
    const referenced = new Map<string, ReturnType<AiService["card"]>>();

    const tools: ToolSpec[] = [
      {
        name: "search_products",
        description: "Search the CogniBazaar catalog by free-text query. Optionally restrict to a category slug.",
        parameters: {
          type: "object",
          properties: {
            query: { type: "string", description: "What the shopper is looking for" },
            category: { type: "string", description: "Optional category slug, e.g. electronics, fashion" },
          },
          required: ["query"],
        },
      },
      {
        name: "get_product",
        description: "Get full details (price, rating, highlights, seller) for one product id.",
        parameters: {
          type: "object",
          properties: { productId: { type: "string" } },
          required: ["productId"],
        },
      },
      {
        name: "price_forecast",
        description: "Get price-history analysis and a buy/wait recommendation for a product id.",
        parameters: {
          type: "object",
          properties: { productId: { type: "string" } },
          required: ["productId"],
        },
      },
      {
        name: "list_categories",
        description: "List all product categories with how many products each has.",
        parameters: { type: "object", properties: {} },
      },
    ];

    const execute = async (name: string, args: Record<string, unknown>): Promise<string> => {
      if (name === "search_products") {
        const res = await this.search(String(args.query ?? ""), 6);
        let items = res.items;
        const category = typeof args.category === "string" ? args.category : "";
        if (category) items = items.filter((i) => i.categorySlug === category);
        for (const it of items) referenced.set(it.id, it);
        return JSON.stringify(
          items.map((i) => ({
            id: i.id,
            title: i.title,
            brand: i.brand,
            category: i.categorySlug,
            priceINR: i.price,
            mrpINR: i.mrp,
            discountPct: i.discountPct,
            rating: i.rating,
            inStock: i.inStock,
          })),
        );
      }
      if (name === "get_product") {
        const p = await this.prisma.product.findUnique({ where: { id: String(args.productId ?? "") } });
        if (!p) return JSON.stringify({ error: "Product not found" });
        referenced.set(p.id, this.card(p));
        return JSON.stringify({
          ...this.card(p),
          highlights: this.parseJson<string[]>(p.highlights, []),
        });
      }
      if (name === "price_forecast") {
        return JSON.stringify(await this.priceForecast(String(args.productId ?? "")));
      }
      if (name === "list_categories") {
        const cats = await this.prisma.category.findMany({
          orderBy: { name: "asc" },
          include: { _count: { select: { products: true } } },
        });
        return JSON.stringify(cats.map((c) => ({ slug: c.slug, name: c.name, products: c._count.products })));
      }
      return JSON.stringify({ error: `Unknown tool ${name}` });
    };

    const system =
      "You are CogniBazaar's AI shopping assistant. Help shoppers discover and compare products. " +
      "Always ground product claims in the catalog by calling the tools — never invent products, prices, or specs. " +
      "Prices are in Indian Rupees (₹). Be concise and friendly; when you recommend products, give a one-line reason each. " +
      "For price-trend or buy-timing questions, use price_forecast.";

    return { system, tools, execute, referenced };
  }

  /** Normalize + bound conversation history to user/assistant turns with content. */
  private cleanHistory(history: ChatTurn[]): ChatTurn[] {
    return history
      .filter((m) => (m.role === "user" || m.role === "assistant") && m.content?.trim())
      .slice(-12);
  }

  /** Blocking conversational assistant (tool loop → single grounded reply). */
  async assistant(history: ChatTurn[]) {
    const cleaned = this.cleanHistory(history);
    if (cleaned.length === 0) {
      return { reply: "Ask me anything — products, prices, comparisons, recommendations.", products: [], grounded: false, model: null };
    }
    if (!this.llm.enabled) return this.assistantFallback(cleaned);

    const { system, tools, execute, referenced } = this.buildAssistant();
    const messages: ChatMessage[] = cleaned.map((m) => ({ role: m.role, content: m.content }));

    try {
      const { text } = await this.llm.runToolLoop({
        system,
        messages,
        tools,
        execute,
        maxTurns: 5,
        maxTokens: 1024,
      });
      return {
        reply: text || "I'm not sure how to help with that yet — try asking about a product or category.",
        products: [...referenced.values()].slice(0, 8),
        grounded: true,
        model: this.llm.model,
      };
    } catch (e) {
      this.logger.warn(`LLM assistant failed, using fallback: ${(e as Error).message}`);
      return this.assistantFallback(cleaned);
    }
  }

  /**
   * Streaming assistant: resolves tool calls first, then yields the final answer
   * token-by-token (for SSE). Always yields something — when the LLM is disabled
   * or errors, it falls back to the heuristic reply in a single chunk so the
   * endpoint works regardless of configuration.
   */
  async *streamAssistant(history: ChatTurn[]): AsyncGenerator<AssistantStreamEvent> {
    const cleaned = this.cleanHistory(history);
    if (cleaned.length === 0) {
      yield { type: "delta", text: "Ask me anything — products, prices, comparisons, recommendations." };
      yield { type: "done", grounded: false, model: null };
      return;
    }
    if (!this.llm.enabled) {
      const fb = await this.assistantFallback(cleaned);
      yield { type: "delta", text: fb.reply };
      if (fb.products.length) yield { type: "products", products: fb.products };
      yield { type: "done", grounded: false, model: null };
      return;
    }

    const { system, tools, execute, referenced } = this.buildAssistant();
    const messages: ChatMessage[] = cleaned.map((m) => ({ role: m.role, content: m.content }));

    try {
      // Resolve any tool calls into a fully-grounded message list, then stream
      // the final answer from those messages. Products surfaced by the tools are
      // captured in `referenced` and emitted as a final event so the client can
      // render cards alongside the streamed text.
      const grounded = await this.llm.resolveTools({ system, messages, tools, execute, maxTurns: 5 });
      let any = false;
      for await (const delta of this.llm.streamChat({ messages: grounded, maxTokens: 1024 })) {
        any = true;
        yield { type: "delta", text: delta };
      }
      if (!any) {
        yield {
          type: "delta",
          text: "I'm not sure how to help with that yet — try asking about a product or category.",
        };
      }
      const products = [...referenced.values()].slice(0, 8);
      if (products.length) yield { type: "products", products };
      yield { type: "done", grounded: true, model: this.llm.model };
    } catch (e) {
      this.logger.warn(`LLM stream failed, using fallback: ${(e as Error).message}`);
      const fb = await this.assistantFallback(cleaned);
      yield { type: "delta", text: fb.reply };
      if (fb.products.length) yield { type: "products", products: fb.products };
      yield { type: "done", grounded: false, model: null };
    }
  }

  /** No-LLM assistant: heuristic search over the last user message. */
  private async assistantFallback(history: { role: "user" | "assistant"; content: string }[]) {
    const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
    const res = await this.search(lastUser || "popular", 5);
    const note = "(Set NVIDIA_API_KEY in apps/api/.env to enable the full conversational AI assistant.)";
    const reply = res.items.length
      ? `Here are some matches for “${lastUser}”. ${note}`
      : `I couldn't find matches for “${lastUser}”. Try a product name, brand, or category. ${note}`;
    return { reply, products: res.items.slice(0, 5), grounded: false, model: null };
  }

  /**
   * Search ranking. Lexical token scoring + fuzzy by default; with `smart` and
   * an LLM configured, the query is first expanded into synonyms/keywords and a
   * best-matching category (NVIDIA), which then feed the same scorer.
   */
  async search(q: string, limit = 24, smart = false) {
    const query = q.trim().toLowerCase();
    if (!query) return { query: q, items: [], facets: { brands: [], categories: [] }, smart: false };
    const baseTokens = query.split(/\s+/).filter(Boolean);

    let tokens = baseTokens;
    let boostCategory: string | undefined;
    let expandedTerms: string[] = [];
    const usedSmart = smart && this.llm.enabled;
    if (usedSmart) {
      const exp = await this.expandQuery(q);
      expandedTerms = exp.terms;
      boostCategory = exp.category;
      tokens = [...new Set([...baseTokens, ...exp.terms])];
    }

    const pool = await this.prisma.product.findMany({
      include: { seller: { select: { name: true } } },
      take: 500,
    });

    const scored = pool
      .map((p) => {
        const hay = `${p.title} ${p.brand} ${p.subcategory} ${p.categorySlug}`.toLowerCase();
        const words = hay.split(/\s+/);
        let score = 0;
        for (const t of tokens) {
          if (p.title.toLowerCase().includes(t)) score += 40;
          if (p.brand.toLowerCase().includes(t)) score += 25;
          if (p.subcategory.toLowerCase().includes(t)) score += 18;
          if (p.categorySlug.includes(t)) score += 15;
          else if (hay.includes(t)) score += 8;
          // fuzzy: token is a prefix of any word
          if (words.some((w) => w.startsWith(t))) score += 5;
        }
        if (boostCategory && p.categorySlug === boostCategory) score += 22;
        if (score > 0) {
          score += Math.min(15, p.rating * 3);
          score += Math.min(10, Math.log10(p.ratingCount + 1) * 3);
        }
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    const brands = [...new Set(scored.map((x) => x.p.brand))].slice(0, 8);
    const categories = [...new Set(scored.map((x) => x.p.categorySlug))].slice(0, 8);

    return {
      query: q,
      total: scored.length,
      items: scored.map((x) => ({ ...this.card(x.p), score: Math.round(x.score) })),
      facets: { brands, categories },
      smart: usedSmart,
      ...(usedSmart ? { expandedTerms, matchedCategory: boostCategory ?? null } : {}),
    };
  }

  /**
   * Vector (semantic) search over the catalog. Embeds the query, then scores
   * every product by cosine similarity against its stored `embedding` vector
   * (seeded at write-time, same encoder). In-memory cosine — no vector DB — is
   * intentional for the seeded catalog size and keeps the API dependency-free.
   */
  async semanticSearch(q: string, limit = 12) {
    const query = (q ?? "").trim();
    if (!query) return { query: q, items: [], provider: this.embeddings.provider };

    const qv = await this.embeddings.embed(query, "query");
    const pool = await this.prisma.product.findMany({ take: 1000 });

    const scored: { p: Product; score: number }[] = [];
    for (const p of pool) {
      const pv = this.parseJson<number[]>(p.embedding, []);
      if (!Array.isArray(pv) || pv.length === 0) continue; // skip un-indexed products
      const score = this.embeddings.cosine(qv, pv);
      if (score <= 0) continue;
      scored.push({ p, score });
    }
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, Math.max(1, Math.min(48, limit)));

    return {
      query: q,
      total: top.length,
      provider: this.embeddings.provider,
      items: top.map((x) => ({ ...this.card(x.p), score: Number(x.score.toFixed(4)) })),
    };
  }

  /** LLM query understanding: expand a natural query into keywords + a category. */
  private async expandQuery(q: string): Promise<{ terms: string[]; category?: string }> {
    try {
      const cats = (await this.prisma.category.findMany({ select: { slug: true } })).map((c) => c.slug);
      const raw = await this.llm.complete({
        system: "You expand e-commerce search queries for better matching. Respond with a single JSON object only.",
        messages: [
          {
            role: "user",
            content:
              `Given the shopper query and available category slugs, return JSON: {"terms": string[] of 5-10 lowercase keywords/synonyms (include brands, attributes, product types), "category": one best-matching slug or null}.\nQuery: ${JSON.stringify(q)}\nCategories: ${JSON.stringify(cats)}`,
          },
        ],
        json: true,
        temperature: 0.2,
        maxTokens: 200,
      });
      const parsed = this.parseJson<{ terms?: string[]; category?: string | null }>(raw, {});
      const category = parsed.category && cats.includes(parsed.category) ? parsed.category : undefined;
      const terms = Array.isArray(parsed.terms)
        ? parsed.terms.map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 10)
        : [];
      return { terms, category };
    } catch (e) {
      this.logger.warn(`smart-search expansion failed: ${(e as Error).message}`);
      return { terms: [] };
    }
  }

  // ── Market insights (aggregate analytics) ──
  async marketInsights() {
    const products = await this.prisma.product.findMany();
    const byCategory = new Map<
      string,
      { count: number; sumPrice: number; sumDiscount: number; sumRating: number }
    >();
    for (const p of products) {
      const c = byCategory.get(p.categorySlug) ?? {
        count: 0,
        sumPrice: 0,
        sumDiscount: 0,
        sumRating: 0,
      };
      c.count += 1;
      c.sumPrice += p.price;
      c.sumDiscount += this.discountPct(p);
      c.sumRating += p.rating;
      byCategory.set(p.categorySlug, c);
    }
    const categories = [...byCategory.entries()]
      .map(([slug, c]) => ({
        category: slug,
        products: c.count,
        avgPrice: Math.round(c.sumPrice / c.count),
        avgDiscount: Math.round(c.sumDiscount / c.count),
        avgRating: Number((c.sumRating / c.count).toFixed(2)),
      }))
      .sort((a, b) => b.products - a.products);

    const trending = [...products]
      .sort((a, b) => b.ratingCount - a.ratingCount)
      .slice(0, 6)
      .map((p) => this.card(p));

    const bestDeals = [...products]
      .sort((a, b) => this.discountPct(b) - this.discountPct(a))
      .slice(0, 6)
      .map((p) => this.card(p));

    return {
      totalProducts: products.length,
      inStockRate: products.length
        ? Math.round((products.filter((p) => p.inStock).length / products.length) * 100)
        : 0,
      avgDiscount: products.length
        ? Math.round(products.reduce((a, p) => a + this.discountPct(p), 0) / products.length)
        : 0,
      categories,
      trending,
      bestDeals,
    };
  }
}
