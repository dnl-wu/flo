import { describe, it, expect } from "@jest/globals";

// Set environment variable before importing config
process.env.SERVER_SALT = "test-salt-123";

import { hashClientId } from "../utils/hash.js";

describe("hashClientId", () => {
  it("should generate consistent hash for same input", () => {
    const clientId = "client-abc-123";
    const hash1 = hashClientId(clientId);
    const hash2 = hashClientId(clientId);

    expect(hash1).toBe(hash2);
  });

  it("should generate different hashes for different inputs", () => {
    const hash1 = hashClientId("client-1");
    const hash2 = hashClientId("client-2");

    expect(hash1).not.toBe(hash2);
  });

  it("should generate 64-character hex string (SHA-256)", () => {
    const hash = hashClientId("test-client");

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash.length).toBe(64);
  });

  it("should include server salt in hash", () => {
    const clientId = "client-test";
    const hash = hashClientId(clientId);

    // Hash should be different than just hashing clientId alone
    const crypto = require("crypto");
    const hashWithoutSalt = crypto
      .createHash("sha256")
      .update(clientId)
      .digest("hex");

    expect(hash).not.toBe(hashWithoutSalt);
  });

  it("should be deterministic across multiple calls", () => {
    const clientId = "deterministic-test";
    const hashes = Array.from({ length: 100 }, () => hashClientId(clientId));

    const allSame = hashes.every((h) => h === hashes[0]);
    expect(allSame).toBe(true);
  });
});
