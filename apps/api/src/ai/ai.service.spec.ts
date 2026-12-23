import { NotFoundException } from "@nestjs/common";
import type { EmbeddingService } from "../embedding/embedding.service";
import type { PrismaService } from "../prisma/prisma.service";
import { AiService } from "./ai.service";
import type { LlmService } from "./llm.service";

/**
 * Builds an AiService backed by an in-memory product + price-history fixture, so
 * the least-squares forecast logic is exercised without a database. The LLM and
 * embedding collaborators are unused by priceForecast and stubbed out.
 */
function makeService(opts: {
  product: { id: string; price: number } | null;
  points: { date: string; price: number }[];
}) {
  const prisma = {
    product: { findUnique: async () => opts.product },
    pricePoint: { findMany: async () => opts.points },
  } as unknown as PrismaService;
  const llm = { enabled: false } as unknown as LlmService;
  const embeddings = {} as unknown as EmbeddingService;
  return new AiService(prisma, llm, embeddings);
}

const monthly = (prices: number[]) =>
  prices.map((price, i) => ({ date: `2026-${String(i + 1).padStart(2, "0")}-01`, price }));

describe("AiService.priceForecast", () => {
  it("throws NotFound when the product does not exist", async () => {
    const svc = makeService({ product: null, points: [] });
    await expect(svc.priceForecast("missing")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("returns flat with no forecast when history is too short", async () => {
    const svc = makeService({ product: { id: "p1", price: 1000 }, points: monthly([1000, 990]) });
    const res = await svc.priceForecast("p1");
    expect(res.trend).toBe("flat");
    expect(res.forecast).toHaveLength(0);
  });

  it("detects a downward trend and recommends buying near the historical low", async () => {
    const svc = makeService({
      product: { id: "p1", price: 8000 },
      points: monthly([12000, 11000, 10000, 9000, 8000]),
    });
    const res = await svc.priceForecast("p1", 3);
    expect(res.trend).toBe("down");
    expect(res.forecast).toHaveLength(3);
    expect(res.lowest).toBe(8000);
    expect(res.current).toBe(8000);
    // current sits at the historical low → "good time to buy"
    expect(res.recommendation).toMatch(/good time to buy/i);
    // slope is strongly negative
    expect(res.slopePerMonth).toBeLessThan(0);
  });

  it("detects an upward trend", async () => {
    const svc = makeService({
      product: { id: "p1", price: 14000 },
      points: monthly([10000, 11000, 12000, 13000, 14000]),
    });
    const res = await svc.priceForecast("p1");
    expect(res.trend).toBe("up");
    expect(res.slopePerMonth).toBeGreaterThan(0);
  });

  it("clamps forecast confidence into the 0.4..0.95 band", async () => {
    const svc = makeService({
      product: { id: "p1", price: 5000 },
      points: monthly([5000, 5010, 4990, 5005, 4995]),
    });
    const res = await svc.priceForecast("p1");
    expect(res.confidence).toBeGreaterThanOrEqual(0.4);
    expect(res.confidence).toBeLessThanOrEqual(0.95);
  });
});
