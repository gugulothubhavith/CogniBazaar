import { isScope, resolveScope, routeComplaint, scopeLabel } from "./complaint-scope";

describe("resolveScope", () => {
  it("honours an explicit, valid scope", () => {
    expect(resolveScope({ requested: "platform" })).toBe("platform");
    expect(resolveScope({ requested: "product", productId: "p1" })).toBe("product");
  });

  it("ignores a scope it does not recognise", () => {
    // Comes off a request body. An unknown value must fall back to inference
    // rather than being written to the column as-is.
    expect(resolveScope({ requested: "nonsense", orderId: "o1" })).toBe("order");
    expect(resolveScope({ requested: "" })).toBe("general");
    expect(resolveScope({ requested: "PLATFORM" })).toBe("general");
  });

  it("infers product from an attached product", () => {
    expect(resolveScope({ productId: "p1" })).toBe("product");
  });

  it("infers order from an attached order", () => {
    // Clients written before scopes existed send only an orderId. Filing those
    // as "general" would make the new filters understate the order backlog.
    expect(resolveScope({ orderId: "o1" })).toBe("order");
  });

  it("prefers the product when both are attached", () => {
    // "This item arrived broken" is about the item, even though it came from an
    // order — and the seller wants it in their per-product view.
    expect(resolveScope({ productId: "p1", orderId: "o1" })).toBe("product");
  });

  it("falls back to general with nothing attached", () => {
    expect(resolveScope({})).toBe("general");
  });
});

describe("routeComplaint", () => {
  it("forces a platform complaint to the platform", () => {
    // The rule that matters most: "your checkout is broken" must never land in a
    // merchant's queue, where they can neither fix nor close it.
    const routed = routeComplaint({ scope: "platform", target: "seller", sellerId: "s1" });
    expect(routed).toEqual({ scope: "platform", target: "admin", sellerId: undefined });
  });

  it("downgrades a seller-scoped complaint with no seller", () => {
    // Left as scope=seller it would match no seller queue and sit unactioned.
    expect(routeComplaint({ scope: "seller", target: "admin" })).toEqual({
      scope: "general",
      target: "admin",
      sellerId: undefined,
    });
  });

  it("keeps a seller-scoped complaint that names a seller", () => {
    expect(routeComplaint({ scope: "seller", target: "seller", sellerId: "s1" })).toEqual({
      scope: "seller",
      target: "seller",
      sellerId: "s1",
    });
  });

  it("keeps the seller on an admin-handled product complaint", () => {
    // Escalations are answered by the platform but still concern a merchant;
    // dropping the id would lose which one.
    expect(routeComplaint({ scope: "product", target: "admin", sellerId: "s1" })).toEqual({
      scope: "product",
      target: "admin",
      sellerId: "s1",
    });
  });

  it("leaves order and general routing untouched", () => {
    for (const scope of ["order", "general"] as const) {
      expect({ scope, routed: routeComplaint({ scope, target: "seller", sellerId: "s1" }) }).toEqual({
        scope,
        routed: { scope, target: "seller", sellerId: "s1" },
      });
    }
  });

  it("returns a new object rather than mutating its input", () => {
    const input = { scope: "platform" as const, target: "seller" as const, sellerId: "s1" };
    routeComplaint(input);
    expect(input).toEqual({ scope: "platform", target: "seller", sellerId: "s1" });
  });
});

describe("isScope", () => {
  it("accepts every declared scope and nothing else", () => {
    for (const scope of ["general", "order", "product", "seller", "platform"]) {
      expect({ scope, ok: isScope(scope) }).toEqual({ scope, ok: true });
    }
    for (const bad of ["", "admin", "Product", null, undefined, 1, {}]) {
      expect({ bad, ok: isScope(bad) }).toEqual({ bad, ok: false });
    }
  });
});

describe("scopeLabel", () => {
  it("labels every scope", () => {
    expect(scopeLabel("order")).toBe("Order");
    expect(scopeLabel("product")).toBe("Product");
    expect(scopeLabel("seller")).toBe("Seller");
    expect(scopeLabel("platform")).toBe("Platform");
    expect(scopeLabel("general")).toBe("General");
  });

  it("labels an unknown scope rather than rendering a blank cell", () => {
    expect(scopeLabel("something-new")).toBe("General");
  });
});
