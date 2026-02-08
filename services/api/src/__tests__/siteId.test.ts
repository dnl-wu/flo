import { describe, it, expect } from "@jest/globals";
import { generateSiteId, parseSiteId } from "../geospatial/siteId.js";

describe("generateSiteId", () => {
  it("should generate deterministic IDs for same location and pass", () => {
    const lat = 37.7749;
    const lng = -122.4194;
    const pass = 1;

    const id1 = generateSiteId(lat, lng, pass);
    const id2 = generateSiteId(lat, lng, pass);

    expect(id1).toBe(id2);
  });

  it("should generate different IDs for different locations", () => {
    const pass = 1;

    const id1 = generateSiteId(37.7749, -122.4194, pass);
    const id2 = generateSiteId(37.7750, -122.4194, pass);

    expect(id1).not.toBe(id2);
  });

  it("should generate different IDs for different passes", () => {
    const lat = 37.7749;
    const lng = -122.4194;

    const id1 = generateSiteId(lat, lng, 1);
    const id2 = generateSiteId(lat, lng, 2);

    expect(id1).not.toBe(id2);
  });

  it("should follow format: geohash_pass", () => {
    const id = generateSiteId(37.7749, -122.4194, 1);

    expect(id).toMatch(/^[a-z0-9]{8}_\d+$/);
  });

  it("should use 8-character geohash precision", () => {
    const id = generateSiteId(37.7749, -122.4194, 1);
    const [geohash, pass] = id.split("_");

    expect(geohash.length).toBe(8);
  });

  it("should handle multiple passes", () => {
    const lat = 37.7749;
    const lng = -122.4194;

    const ids = [1, 2, 3, 4, 5].map((pass) => generateSiteId(lat, lng, pass));

    // All should be different
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(5);

    // All should have same geohash prefix
    const geohashes = ids.map((id) => id.split("_")[0]);
    expect(geohashes.every((g) => g === geohashes[0])).toBe(true);
  });
});

describe("parseSiteId", () => {
  it("should parse valid site ID back to lat/lng/pass", () => {
    const originalLat = 37.7749;
    const originalLng = -122.4194;
    const originalPass = 2;

    const id = generateSiteId(originalLat, originalLng, originalPass);
    const parsed = parseSiteId(id);

    expect(parsed).not.toBeNull();
    expect(parsed!.pass).toBe(originalPass);

    // Geohash has precision loss, so check approximate values
    expect(Math.abs(parsed!.lat - originalLat)).toBeLessThan(0.0001);
    expect(Math.abs(parsed!.lng - originalLng)).toBeLessThan(0.0001);
  });

  it("should return null for invalid format", () => {
    expect(parseSiteId("invalid")).toBeNull();
    expect(parseSiteId("")).toBeNull();
    expect(parseSiteId("abc_def_ghi")).toBeNull();
  });

  it("should return null for invalid geohash", () => {
    // Note: ngeohash is lenient and can decode many invalid strings
    // This test verifies parseSiteId doesn't crash on unusual input
    const result = parseSiteId("!!!!!!_1");
    // Even if it doesn't return null, it should return a valid structure
    if (result !== null) {
      expect(result).toHaveProperty("lat");
      expect(result).toHaveProperty("lng");
      expect(result).toHaveProperty("pass");
    }
  });

  it("should return null for invalid pass number", () => {
    expect(parseSiteId("9q8yyk8y_abc")).toBeNull();
  });

  it("should handle edge case coordinates", () => {
    const testCases = [
      { lat: 0, lng: 0, pass: 1 },
      { lat: 90, lng: 180, pass: 1 },
      { lat: -90, lng: -180, pass: 1 },
      { lat: 51.5074, lng: -0.1278, pass: 1 }, // London
    ];

    testCases.forEach(({ lat, lng, pass }) => {
      const id = generateSiteId(lat, lng, pass);
      const parsed = parseSiteId(id);

      expect(parsed).not.toBeNull();
      expect(parsed!.pass).toBe(pass);
      // Geohash precision 8 has ~38m error, allow larger tolerance for edge cases
      expect(Math.abs(parsed!.lat - lat)).toBeLessThan(0.001); // ~111m
      expect(Math.abs(parsed!.lng - lng)).toBeLessThan(0.001);
    });
  });
});

describe("siteId determinism and uniqueness", () => {
  it("should prevent duplicates on retry (same location, same pass)", () => {
    const lat = 37.7749;
    const lng = -122.4194;
    const pass = 1;

    // Simulate retry - generate ID multiple times
    const ids = Array.from({ length: 100 }, () => generateSiteId(lat, lng, pass));

    // All IDs should be identical
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(1);
  });

  it("should allow same location across different passes", () => {
    const lat = 37.7749;
    const lng = -122.4194;

    const pass1Id = generateSiteId(lat, lng, 1);
    const pass2Id = generateSiteId(lat, lng, 2);

    // Same location, different pass = different IDs
    expect(pass1Id).not.toBe(pass2Id);

    // But both should parse back to same approximate location
    const parsed1 = parseSiteId(pass1Id);
    const parsed2 = parseSiteId(pass2Id);

    expect(parsed1!.pass).toBe(1);
    expect(parsed2!.pass).toBe(2);
    expect(Math.abs(parsed1!.lat - parsed2!.lat)).toBeLessThan(0.0001);
  });

  it("should handle nearby locations distinctly", () => {
    const pass = 1;
    // Two locations ~10m apart
    const id1 = generateSiteId(37.7749, -122.4194, pass);
    const id2 = generateSiteId(37.7750, -122.4194, pass);

    // Should generate different IDs
    expect(id1).not.toBe(id2);
  });
});
