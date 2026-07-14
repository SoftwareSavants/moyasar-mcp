export class ConfigError extends Error {}

const KEY_PATTERN = /^sk_(test|live)_[A-Za-z0-9]+$/;

export function resolveApiKey(
  override?: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const key = override ?? env.MOYASAR_SECRET_KEY;
  if (!key) {
    throw new ConfigError(
      "No Moyasar API key configured. Set the MOYASAR_SECRET_KEY environment variable to a sandbox secret key (sk_test_...) and restart the server.",
    );
  }
  if (!KEY_PATTERN.test(key)) {
    throw new ConfigError(
      "Invalid Moyasar API key format. Expected a secret key starting with sk_test_ (sandbox) or sk_live_ (production). Publishable keys (pk_...) cannot be used by this server.",
    );
  }
  if (key.startsWith("sk_live_") && env.ALLOW_LIVE !== "true") {
    throw new ConfigError(
      "Live key rejected: this demo only runs against Moyasar test mode so no real money can move. Use an sk_test_ key, or set ALLOW_LIVE=true to explicitly opt in.",
    );
  }
  return key;
}
