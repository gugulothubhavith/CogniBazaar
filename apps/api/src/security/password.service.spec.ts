import bcrypt from "bcryptjs";
import { PasswordService } from "./password.service";

describe("PasswordService", () => {
  const svc = new PasswordService();

  it("hashes with argon2id and verifies the same password", async () => {
    const hash = await svc.hash("Sup3r$ecret!");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await svc.verify("Sup3r$ecret!", hash)).toBe(true);
    expect(await svc.verify("wrong-password", hash)).toBe(false);
  });

  it("still verifies legacy bcrypt hashes (seeded accounts keep working)", async () => {
    const legacy = bcrypt.hashSync("Admin@1234", 10);
    expect(await svc.verify("Admin@1234", legacy)).toBe(true);
    expect(await svc.verify("nope", legacy)).toBe(false);
  });

  it("flags non-argon2 hashes for transparent rehash on next login", () => {
    const legacy = bcrypt.hashSync("x", 10);
    expect(svc.needsRehash(legacy)).toBe(true);
  });

  it("does not flag fresh argon2 hashes for rehash", async () => {
    const hash = await svc.hash("whatever-123");
    expect(svc.needsRehash(hash)).toBe(false);
  });

  it("returns false for empty or malformed input rather than throwing", async () => {
    expect(await svc.verify("", "")).toBe(false);
    expect(await svc.verify("pw", "not-a-hash")).toBe(false);
  });
});
