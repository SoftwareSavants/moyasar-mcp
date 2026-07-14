import { describe, expect, it } from "vitest";
import { ConfigError, resolveApiKey } from "../src/config.js";

describe("resolveApiKey", () => {
  it("returns the env key when set", () => {
    expect(resolveApiKey(undefined, { MOYASAR_SECRET_KEY: "sk_test_abc123" })).toBe(
      "sk_test_abc123",
    );
  });

  it("prefers an explicit override over env", () => {
    expect(
      resolveApiKey("sk_test_override", { MOYASAR_SECRET_KEY: "sk_test_env" }),
    ).toBe("sk_test_override");
  });

  it("throws guidance when no key is configured", () => {
    expect(() => resolveApiKey(undefined, {})).toThrowError(ConfigError);
    expect(() => resolveApiKey(undefined, {})).toThrowError(/MOYASAR_SECRET_KEY/);
  });

  it("rejects malformed keys", () => {
    expect(() => resolveApiKey("pk_test_abc123", {})).toThrowError(/secret key/i);
  });

  it("rejects live keys without ALLOW_LIVE", () => {
    expect(() => resolveApiKey("sk_live_abc123", {})).toThrowError(/test mode/i);
  });

  it("allows live keys when ALLOW_LIVE=true", () => {
    expect(resolveApiKey("sk_live_abc123", { ALLOW_LIVE: "true" })).toBe(
      "sk_live_abc123",
    );
  });
});
