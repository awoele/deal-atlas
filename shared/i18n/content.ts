import catalogCopy from "./catalog-copy.json";
import type { MessageMap } from "./index";

/** Full catalog/server copy, keyed by the original source text. Server-only (large). */
export const contentMessages = catalogCopy as MessageMap;
