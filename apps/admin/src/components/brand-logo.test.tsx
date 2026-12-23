import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Logo, LogoMark } from "./brand-logo";

describe("brand-logo (shared from @cognibazaar/brand)", () => {
  it("renders the accessible CogniBazaar mark", () => {
    render(<LogoMark />);
    expect(screen.getByLabelText("CogniBazaar")).toBeInTheDocument();
  });

  it("renders the full lockup with the wordmark", () => {
    render(<Logo />);
    expect(screen.getByText("Cogni")).toBeInTheDocument();
    expect(screen.getByText("Bazaar")).toBeInTheDocument();
  });
});
