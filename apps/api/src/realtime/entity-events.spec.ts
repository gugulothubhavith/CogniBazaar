import { actionFromMethod, resourceFromPath } from "./entity-events";

/**
 * The route → resource mapping runs only on the API, which is the only place that
 * sees a request path, so it is tested here alongside it.
 */

describe("resourceFromPath", () => {
  it("maps module routes onto the admin's cache keys", () => {
    // The whole point: /api/cms/ads is cached under ["ads"], not ["cms"].
    expect(resourceFromPath("/api/cms/ads")).toBe("ads");
    expect(resourceFromPath("/api/cms/banners")).toBe("banners");
    expect(resourceFromPath("/api/catalog/products")).toBe("products");
    expect(resourceFromPath("/api/support/complaints")).toBe("complaints");
    expect(resourceFromPath("/api/rbac/staff")).toBe("staff");
  });

  it("prefers the longest matching prefix", () => {
    // "catalog/categories" must not be swallowed by the "catalog" fallback.
    expect(resourceFromPath("/api/catalog/categories")).toBe("categories");
    expect(resourceFromPath("/api/catalog/categories/electronics")).toBe("categories");
    expect(resourceFromPath("/api/catalog/anything-else")).toBe("products");
  });

  it("ignores the id and any nested segments", () => {
    expect(resourceFromPath("/api/cms/ads/clx123")).toBe("ads");
    expect(resourceFromPath("/api/support/complaints/clx1/messages")).toBe("complaints");
  });

  it("tolerates the shapes a path actually arrives in", () => {
    for (const path of [
      "/api/cms/ads",
      "api/cms/ads",
      "/api/cms/ads/",
      "//api//cms/ads",
      "/api/cms/ads?placement=home",
      "http://localhost:4000/api/cms/ads",
    ]) {
      expect({ path, resource: resourceFromPath(path) }).toEqual({ path, resource: "ads" });
    }
  });

  it("returns null for traffic that must not be broadcast", () => {
    // Auth is excluded so a token refresh does not tell every connected admin
    // that someone just authenticated.
    for (const path of [
      "/api/auth/login",
      "/api/auth/refresh",
      "/api/security/oauth/google",
      "/api/consent",
      "/api/aiops/fe-error",
      "/api/health",
    ]) {
      expect({ path, resource: resourceFromPath(path) }).toEqual({ path, resource: null });
    }
  });

  it("does not treat a longer name as an ignored prefix", () => {
    // "authors" starts with "auth" but is not auth traffic.
    expect(resourceFromPath("/api/authors")).toBe("authors");
    expect(resourceFromPath("/api/consenting-adults")).toBe("consenting-adults");
  });

  it("maps the support surfaces the admin actually caches", () => {
    // Pinned because the admin's query keys are ["bug-reports"] and ["returns"];
    // a mismatch here means a mutation fires an event nothing listens for, and
    // the panel silently goes back to needing a manual refresh.
    expect(resourceFromPath("/api/bugs")).toBe("bug-reports");
    expect(resourceFromPath("/api/bugs/clx1")).toBe("bug-reports");
    expect(resourceFromPath("/api/returns")).toBe("returns");
    expect(resourceFromPath("/api/returns/clx1/status")).toBe("returns");
    expect(resourceFromPath("/api/orders/clx1/delivery/confirm")).toBe("admin-orders");
  });

  it("falls back to the first segment for an unmapped module", () => {
    // A new module should invalidate something rather than be silently dropped —
    // being dropped is the exact bug this mechanism exists to fix.
    expect(resourceFromPath("/api/warranties/clx1")).toBe("warranties");
  });

  it("returns null for an empty path", () => {
    expect(resourceFromPath("")).toBeNull();
    expect(resourceFromPath("/api")).toBeNull();
    expect(resourceFromPath("/")).toBeNull();
  });
});

describe("actionFromMethod", () => {
  it("classifies writes", () => {
    expect(actionFromMethod("POST")).toBe("create");
    expect(actionFromMethod("PUT")).toBe("update");
    expect(actionFromMethod("PATCH")).toBe("update");
    expect(actionFromMethod("DELETE")).toBe("delete");
  });

  it("is case-insensitive", () => {
    expect(actionFromMethod("patch")).toBe("update");
  });

  it("returns null for reads, so no event is emitted for them", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      expect({ method, action: actionFromMethod(method) }).toEqual({ method, action: null });
    }
  });
});
