/**
 * Browser entry point: ONLY the pure modules (no `node:*` imports), so
 * Vite/VitePress can bundle it. The website's VerifyForm imports `canonicalize`
 * from here, guaranteeing it uses the exact same algorithm as the Node signer.
 */
export * from "./canonicalize.js";
export * from "./types.js";
export * from "./status.js";
export * from "./embed.js";
