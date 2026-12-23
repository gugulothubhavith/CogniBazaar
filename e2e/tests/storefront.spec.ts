import { expect, test } from "@playwright/test";

/**
 * Storefront smoke flow: the landing page renders the brand and primary nav, and
 * the catalog is reachable. Kept resilient (role/text based) so it survives the
 * marketing copy changing.
 */
test.describe("storefront", () => {
  test("landing page loads and shows the CogniBazaar brand", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/CogniBazaar/i);
    // The brand mark is labelled "CogniBazaar" (shared @cognibazaar/brand Logo).
    await expect(page.getByLabel("CogniBazaar").first()).toBeVisible();
  });

  test("browses the catalog into a product detail page", async ({ page }) => {
    // The catalog index lists categories (/categories → /category/[slug]).
    await page.goto("/categories");
    await page.locator("a[href*='/category/']").first().click();
    // A category listing renders product cards linking to /product/[id].
    const product = page.locator("a[href*='/product/']").first();
    await expect(product).toBeVisible({ timeout: 15_000 });
    await product.click();
    await expect(page).toHaveURL(/\/product\//);
  });
});
