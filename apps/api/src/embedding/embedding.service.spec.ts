import type { ConfigService } from "@nestjs/config";
import { EmbeddingService } from "./embedding.service";

/** Minimal ConfigService stub — no NVIDIA key, so the local encoder is used. */
const localConfig = { get: () => undefined } as unknown as ConfigService;

describe("EmbeddingService (local encoder)", () => {
  const svc = new EmbeddingService(localConfig);

  it("reports the deterministic local provider when no API key is set", () => {
    expect(svc.isLocal).toBe(true);
    expect(svc.provider).toBe("local-hash-256");
  });

  it("produces fixed-width, L2-normalized vectors", async () => {
    const v = await svc.embed("wireless noise cancelling headphones");
    expect(v).toHaveLength(256);
    const norm = Math.sqrt(v.reduce((a, x) => a + x * x, 0));
    expect(norm).toBeCloseTo(1, 5);
  });

  it("is deterministic for the same input", async () => {
    const a = await svc.embed("gaming laptop");
    const b = await svc.embed("gaming laptop");
    expect(a).toEqual(b);
  });

  it("returns a zero vector for empty text", async () => {
    const v = await svc.embed("   ");
    expect(v).toHaveLength(256);
    expect(v.every((x) => x === 0)).toBe(true);
  });

  it("cosine is ~1 for identical vectors and ranks related text higher than unrelated", async () => {
    const headphones = await svc.embed("bluetooth headphones with great bass");
    expect(svc.cosine(headphones, headphones)).toBeCloseTo(1, 6);

    const earbuds = await svc.embed("bluetooth earbuds with bass");
    const tractor = await svc.embed("diesel farm tractor");
    expect(svc.cosine(headphones, earbuds)).toBeGreaterThan(svc.cosine(headphones, tractor));
  });

  it("guards against mismatched / empty vectors", () => {
    expect(svc.cosine([], [])).toBe(0);
    expect(svc.cosine([1, 2], [1, 2, 3])).toBe(0);
    expect(svc.cosine([0, 0], [0, 0])).toBe(0);
  });
});
