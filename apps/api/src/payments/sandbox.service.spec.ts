import { BadRequestException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { SandboxGatewayService } from "./sandbox.service";

/**
 * The sandbox's whole reason to exist is that it exercises the *real*
 * verification path. These tests pin that: a signature it minted must verify,
 * and anything it did not mint must not — including a signature from another
 * installation, which is what would happen if the key were hardcoded.
 */
describe("SandboxGatewayService", () => {
  const configWith = (secret: string | undefined) =>
    ({ get: (key: string) => (key === "JWT_ACCESS_SECRET" ? secret : undefined) }) as ConfigService;

  const gateway = new SandboxGatewayService(configWith("a-test-access-secret-of-adequate-length"));

  describe("order creation", () => {
    it("mints a distinct id per order", async () => {
      const a = await gateway.createOrder(500, "receipt-a");
      const b = await gateway.createOrder(500, "receipt-b");
      expect(a.id).not.toEqual(b.id);
      expect(a.id.startsWith("order_sbx_")).toBe(true);
    });

    it("reports the amount in paise, as a real gateway does", async () => {
      const order = await gateway.createOrder(104562, "receipt");
      expect(order.amount).toBe(10456200);
      expect(order.currency).toBe("INR");
    });
  });

  describe("settlement", () => {
    it("signs a successful payment so verification passes", async () => {
      const order = await gateway.createOrder(1200, "receipt");
      const { paymentId, signature } = gateway.settle(order.id, "upi", "success");
      expect(gateway.verifySignature(order.id, paymentId, signature)).toBe(true);
    });

    it("refuses a declined payment instead of returning a signature", async () => {
      const order = await gateway.createOrder(1200, "receipt");
      expect(() => gateway.settle(order.id, "card", "failure")).toThrow(BadRequestException);
    });

    it("refuses a timed-out payment", async () => {
      const order = await gateway.createOrder(1200, "receipt");
      expect(() => gateway.settle(order.id, "card", "timeout")).toThrow(BadRequestException);
    });

    it("carries the instrument through to the settled payment", async () => {
      const order = await gateway.createOrder(1200, "receipt");
      const { paymentId } = gateway.settle(order.id, "netbanking", "success");
      await expect(gateway.fetchPayment(paymentId)).resolves.toMatchObject({
        method: "netbanking",
        status: "captured",
      });
    });
  });

  describe("signature verification", () => {
    it("rejects a signature for a different order", async () => {
      const a = await gateway.createOrder(100, "a");
      const b = await gateway.createOrder(100, "b");
      const { paymentId, signature } = gateway.settle(a.id, "upi", "success");
      expect(gateway.verifySignature(b.id, paymentId, signature)).toBe(false);
    });

    it("rejects a signature for a different payment", async () => {
      const order = await gateway.createOrder(100, "a");
      const first = gateway.settle(order.id, "upi", "success");
      const second = gateway.settle(order.id, "upi", "success");
      expect(gateway.verifySignature(order.id, second.paymentId, first.signature)).toBe(false);
    });

    it("rejects a forged signature of the right length", async () => {
      const order = await gateway.createOrder(100, "a");
      const { paymentId } = gateway.settle(order.id, "upi", "success");
      expect(gateway.verifySignature(order.id, paymentId, "f".repeat(64))).toBe(false);
    });

    it("rejects a signature minted by another installation", async () => {
      const other = new SandboxGatewayService(configWith("a-different-secret-entirely-here"));
      const order = await gateway.createOrder(100, "a");
      const { paymentId, signature } = other.settle(order.id, "upi", "success");
      expect(gateway.verifySignature(order.id, paymentId, signature)).toBe(false);
    });

    it("falls back to a per-process key when no secret is configured", async () => {
      const keyless = new SandboxGatewayService(configWith(undefined));
      const order = await keyless.createOrder(100, "a");
      const { paymentId, signature } = keyless.settle(order.id, "upi", "success");
      // It still signs and verifies its own payments…
      expect(keyless.verifySignature(order.id, paymentId, signature)).toBe(true);
      // …but a second process cannot verify them, which is the safe failure.
      const restarted = new SandboxGatewayService(configWith(undefined));
      expect(restarted.verifySignature(order.id, paymentId, signature)).toBe(false);
    });
  });

  describe("webhooks", () => {
    it("accepts no webhook, since nothing external can legitimately send one", () => {
      expect(gateway.verifyWebhook()).toBe(false);
    });
  });

  describe("payment lookup", () => {
    it("does not claim to know a payment it never issued", async () => {
      await expect(gateway.fetchPayment("pay_live_something")).resolves.toBeNull();
    });
  });
});
