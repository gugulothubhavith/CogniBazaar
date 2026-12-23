import { type INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";

/**
 * End-to-end smoke test: boots the real Nest application (Prisma → the seeded
 * SQLite dev.db, in-memory cache fallback) and exercises the public surface and
 * RBAC the same way the storefront/admin do. Mirrors main.ts: global `/api`
 * prefix + whitelisting ValidationPipe.
 */
describe("CogniBazaar API (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("GET /api/health reports ok with DB counts", async () => {
    const res = await request(app.getHttpServer()).get("/api/health").expect(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("cognibazaar-api");
    expect(res.body.db.products).toBeGreaterThan(0);
  });

  it("GET /api/catalog/categories returns the seeded taxonomy", async () => {
    const res = await request(app.getHttpServer()).get("/api/catalog/categories").expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty("slug");
  });

  it("rejects an admin-only route without a bearer token", async () => {
    await request(app.getHttpServer()).get("/api/auth/users").expect(401);
  });

  it("rejects login with invalid credentials", async () => {
    await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "nobody@cognibazaar.dev", password: "wrong-password" })
      .expect(401);
  });

  it("422/400s a malformed login payload via the ValidationPipe", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "not-an-email" });
    expect([400, 422]).toContain(res.status);
  });
});
