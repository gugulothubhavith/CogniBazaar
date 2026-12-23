import { FraudService } from "./fraud.service";

describe("FraudService", () => {
  const svc = new FraudService();

  it("scores a clean, known-device login as low risk", () => {
    const r = svc.score({
      recentFailures: 0,
      newDevice: false,
      userAgent: "Mozilla/5.0",
      ip: "1.2.3.4",
      success: true,
    });
    expect(r.riskScore).toBe(0);
    expect(r.level).toBe("low");
    expect(r.reasons).toHaveLength(0);
  });

  it("escalates to high risk on a credential-stuffing pattern", () => {
    const r = svc.score({
      recentFailures: 6,
      newDevice: true,
      userAgent: null,
      ip: "1.2.3.4",
      success: false,
    });
    // 45 (>=5 fails) + 20 (new device) + 18 (no UA) + 10 (invalid creds) = 93
    expect(r.riskScore).toBe(93);
    expect(r.level).toBe("high");
    expect(r.reasons).toEqual(
      expect.arrayContaining([
        expect.stringContaining("failed attempts"),
        "sign-in from a new device",
        "missing User-Agent (possible bot)",
        "invalid credentials",
      ]),
    );
  });

  it("treats a moderate failure count + new device as medium risk", () => {
    const r = svc.score({ recentFailures: 2, newDevice: true, userAgent: "agent", ip: "1.2.3.4" });
    expect(r.riskScore).toBe(40); // 20 + 20
    expect(r.level).toBe("medium");
  });

  it("never returns a score outside 0..100", () => {
    const r = svc.score({
      recentFailures: 99,
      newDevice: true,
      userAgent: null,
      ip: null,
      success: false,
    });
    expect(r.riskScore).toBeLessThanOrEqual(100);
    expect(r.riskScore).toBeGreaterThanOrEqual(0);
  });
});
