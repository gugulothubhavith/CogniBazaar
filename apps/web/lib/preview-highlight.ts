/**
 * Preview highlighting — re-exported from the shared package.
 *
 * The implementation lives in `@cognibazaar/ui` (`src/preview-highlight.ts`)
 * because the admin builds the `highlight` parameter and the storefront parses
 * it. Two copies of that grammar would drift, and the failure is silent: the
 * admin would emit tokens the storefront quietly discards, so highlighting would
 * just stop working with nothing logged anywhere.
 */
export {
  MAX_HIGHLIGHTS,
  buildHighlightParam,
  isPreviewRequest,
  parseHighlightIds,
} from "@cognibazaar/ui";
