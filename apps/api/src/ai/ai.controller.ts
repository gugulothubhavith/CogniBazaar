import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";
// Value imports: NestJS DI needs the runtime class reference (decorator metadata).
import { OptionalJwtAuthGuard } from "../common/guards/optional-jwt-auth.guard";
import { UserThrottlerGuard } from "../common/guards/user-throttler.guard";
import { AiService } from "./ai.service";
import { AssistantDto, CopilotDto } from "./dto";

@ApiTags("ai")
@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  // Reports the AI provider + whether the NVIDIA key is configured.
  @Get("status")
  status() {
    return this.ai.status();
  }

  // Conversational AI shopping assistant (NVIDIA LLM + catalog tool calls).
  // Per-user rate limit (20/min) on top of the global per-IP guard.
  @Post("assistant")
  @UseGuards(OptionalJwtAuthGuard, UserThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  assistant(@Body() dto: AssistantDto) {
    return this.ai.assistant(dto.messages);
  }

  // AI Shopping Copilot — natural-language goal → a ready-to-checkout cart plan.
  @Post("copilot")
  @UseGuards(OptionalJwtAuthGuard, UserThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  copilot(@Body() dto: CopilotDto) {
    return this.ai.copilot(dto.prompt);
  }

  // Streaming assistant over Server-Sent Events. POST body carries the
  // conversation, so this is a manual SSE writer (not @Sse, which is GET-only).
  // Each SSE frame is one AssistantStreamEvent: {type:"delta",text} per token,
  // an optional {type:"products",products} frame, then {type:"done",...}.
  @Post("assistant/stream")
  @UseGuards(OptionalJwtAuthGuard, UserThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async assistantStream(@Body() dto: AssistantDto, @Res() res: Response) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    try {
      for await (const event of this.ai.streamAssistant(dto.messages)) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    } catch (e) {
      res.write(`data: ${JSON.stringify({ type: "error", message: (e as Error).message })}\n\n`);
    } finally {
      res.end();
    }
  }

  // Semantic (vector) search — cosine similarity over product embeddings.
  @Get("semantic-search")
  @UseGuards(OptionalJwtAuthGuard, UserThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  semanticSearch(@Query("q") q = "", @Query("limit") limit?: string) {
    return this.ai.semanticSearch(q, limit ? Number(limit) : 12);
  }

  // Content-based recommendations. ?productId= for "similar to", or ?category= for "trending in".
  @Get("recommendations")
  recommendations(
    @Query("productId") productId?: string,
    @Query("category") category?: string,
    @Query("limit") limit?: string,
  ) {
    return this.ai.recommendations({ productId, category, limit: limit ? Number(limit) : undefined });
  }

  // Price forecast (regression on price history) + buy/wait recommendation.
  @Get("price-forecast/:productId")
  priceForecast(@Param("productId") productId: string, @Query("horizon") horizon?: string) {
    return this.ai.priceForecast(productId, horizon ? Number(horizon) : 3);
  }

  // AI product summary (NVIDIA LLM, heuristic fallback).
  @Get("summary/:productId")
  summary(@Param("productId") productId: string) {
    return this.ai.summary(productId);
  }

  // Search ranking with facets. ?smart=1 adds LLM query expansion when configured.
  @Get("search")
  search(@Query("q") q = "", @Query("limit") limit?: string, @Query("smart") smart?: string) {
    return this.ai.search(q, limit ? Number(limit) : 24, smart === "1" || smart === "true");
  }

  // Aggregate market insights for dashboards.
  @Get("market-insights")
  marketInsights() {
    return this.ai.marketInsights();
  }
}
