export class MoyasarApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export function toApiError(status: number, body: unknown): MoyasarApiError {
  const parsed: ErrorBody =
    typeof body === "object" && body !== null ? (body as ErrorBody) : {};

  if (status === 401) {
    return new MoyasarApiError(
      status,
      "Authentication failed — the API key is missing or invalid. Set MOYASAR_SECRET_KEY to a valid sk_test_ key and restart the server.",
    );
  }
  if (status === 404) {
    return new MoyasarApiError(
      status,
      "Resource not found. Check the ID — use moyasar_list_payments or moyasar_list_invoices to find valid IDs.",
    );
  }
  if (status >= 500) {
    return new MoyasarApiError(
      status,
      "Moyasar's API is temporarily unavailable. Wait a moment and retry the same call.",
    );
  }

  const fieldErrors = Object.entries(parsed.errors ?? {}).map(
    ([field, messages]) => `${field} ${messages.join(" and ")}`,
  );
  const detail =
    fieldErrors.length > 0 ? fieldErrors.join("; ") : (parsed.message ?? "Request rejected");
  return new MoyasarApiError(status, `Moyasar rejected the request: ${detail}.`);
}
