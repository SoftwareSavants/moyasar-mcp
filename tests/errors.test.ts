import { describe, expect, it } from "vitest";
import { MoyasarApiError, toApiError } from "../src/moyasar/errors.js";

describe("toApiError", () => {
  it("translates 401 into key guidance", () => {
    const err = toApiError(401, { message: "Unauthorized" });
    expect(err).toBeInstanceOf(MoyasarApiError);
    expect(err.status).toBe(401);
    expect(err.message).toMatch(/API key is missing or invalid/);
    expect(err.message).toMatch(/MOYASAR_SECRET_KEY/);
  });

  it("translates 404 into lookup guidance", () => {
    const err = toApiError(404, { message: "Not found" });
    expect(err.message).toMatch(/not found/i);
    expect(err.message).toMatch(/moyasar_list_payments or moyasar_list_invoices/);
  });

  it("flattens validation errors into readable sentences", () => {
    const err = toApiError(400, {
      message: "Validation failed",
      errors: { amount: ["must be greater than or equal to 100"], currency: ["is invalid"] },
    });
    expect(err.message).toMatch(/amount must be greater than or equal to 100/);
    expect(err.message).toMatch(/currency is invalid/);
  });

  it("keeps Moyasar's message when there are no field errors", () => {
    const err = toApiError(400, { message: "Insufficient funds for refund" });
    expect(err.message).toMatch(/Insufficient funds for refund/);
  });

  it("handles 5xx and non-JSON bodies", () => {
    const err = toApiError(502, undefined);
    expect(err.message).toMatch(/temporarily unavailable/i);
  });
});
