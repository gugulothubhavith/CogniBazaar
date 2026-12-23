"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { isPreviewRequest, parseHighlightIds } from "@/lib/preview-highlight";

/**
 * Outlines the elements an operator just changed, inside the admin preview.
 *
 * The preview showed the published page, which answered "does it still look
 * right" but not "where did my edit land" — on a busy home page that meant
 * hunting for the thing you just saved. The admin now appends the changed record
 * ids and this marks them.
 *
 * Only runs when `preview=1`, so a link that somehow carries a `highlight`
 * parameter never draws outlines for a real shopper.
 *
 * Matching is done by reading `dataset.cbPreviewId` and comparing strings. The
 * ids come from a query parameter, and building a selector out of untrusted input
 * would undo the parser's strictness — `[data-cb-preview-id="…"]` with a crafted
 * value can escape the attribute selector.
 */
export function PreviewHighlight() {
  const params = useSearchParams();

  useEffect(() => {
    if (!isPreviewRequest(new URLSearchParams(params.toString()))) return;
    const ids = parseHighlightIds(params.get("highlight"));
    if (ids.length === 0) return;

    const wanted = new Set(ids);
    const marked: HTMLElement[] = [];

    // Re-run on mutation: ad rails and banners arrive from a client fetch after
    // first paint, so the elements often do not exist when this effect first runs.
    const apply = () => {
      for (const node of document.querySelectorAll<HTMLElement>("[data-cb-preview-id]")) {
        const id = node.dataset.cbPreviewId;
        if (!id || !wanted.has(id) || node.dataset.cbHighlighted === "1") continue;
        node.dataset.cbHighlighted = "1";
        node.classList.add("cb-preview-highlight");
        marked.push(node);
      }
      // Bring the first match into view so the operator does not have to scroll
      // to find their own edit.
      marked[0]?.scrollIntoView({ block: "center", behavior: "smooth" });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      for (const node of marked) {
        node.classList.remove("cb-preview-highlight");
        delete node.dataset.cbHighlighted;
      }
    };
  }, [params]);

  return null;
}
