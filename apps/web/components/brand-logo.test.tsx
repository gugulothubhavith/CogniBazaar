import { Logo } from "@cognibazaar/brand";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("storefront brand Logo (@cognibazaar/brand)", () => {
  it("renders the accessible mark and wordmark", () => {
    render(<Logo />);
    expect(screen.getByLabelText("CogniBazaar")).toBeInTheDocument();
    expect(screen.getByText("Bazaar")).toBeInTheDocument();
  });

  it("renders mark-only when the wordmark is suppressed", () => {
    render(<Logo showWordmark={false} />);
    expect(screen.getByLabelText("CogniBazaar")).toBeInTheDocument();
    expect(screen.queryByText("Bazaar")).not.toBeInTheDocument();
  });

  /**
   * SVG ids are document-global and `url(#id)` resolves to the first match in
   * document order. With a hardcoded gradient id, a page carrying more than one
   * logo — header, footer and drawer all do — had every mark painting from the
   * first definition; once one of those sat inside a `display:none` subtree the
   * reference stopped resolving and the visible marks went flat black.
   */
  it("gives every mark its own gradient id", () => {
    const { container } = render(
      <>
        <Logo />
        <Logo />
        <Logo showWordmark={false} />
      </>,
    );
    const ids = [...container.querySelectorAll("linearGradient")].map((g) => g.id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });

  it("points each tile at its own gradient", () => {
    const { container } = render(
      <>
        <Logo />
        <Logo />
      </>,
    );
    const gradientIds = [...container.querySelectorAll("linearGradient")].map((g) => g.id);
    const fills = [...container.querySelectorAll("rect")].map((r) => r.getAttribute("fill"));
    expect(fills).toEqual(gradientIds.map((id) => `url(#${id})`));
  });
});
