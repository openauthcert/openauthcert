/**
 * Test-only Ed25519 keypair. NOT used in production — exists solely so the
 * test suite can sign and verify without provisioning real secrets.
 */
export const TEST_SEED_B64 = "/JBduQYv/7sguk4k4gVLh0fmtDI3nKe5dEWtLuk7B/k=";
export const TEST_PUBLIC_KEY_PEM =
  "-----BEGIN PUBLIC KEY-----\n" +
  "MCowBQYDK2VwAyEA9rlbjliuS8x2zKeD2lcl9qFqSkxRaEospGDoajGJF3o=\n" +
  "-----END PUBLIC KEY-----\n";
