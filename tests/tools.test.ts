import { describe, expect, it } from "vitest";
import { runTool } from "../src/tool-runner.js";
import { MoyasarApiError } from "../src/moyasar/errors.js";

describe("runTool", () => {
  it("returns content and structuredContent on success", async () => {
    const result = await runTool("done", async () => ({ payment: { id: "pay_1" } }));
    expect(result.content).toBe("done");
    expect(result.structuredContent).toEqual({ payment: { id: "pay_1" } });
  });

  it("supports a content function derived from data", async () => {
    const result = await runTool(
      (data: { count: number }) => `Found ${data.count} payments.`,
      async () => ({ count: 3 }),
    );
    expect(result.content).toBe("Found 3 payments.");
  });

  it("converts MoyasarApiError into guidance output, never throws", async () => {
    const result = await runTool("unused", async () => {
      throw new MoyasarApiError(404, "Resource not found. Use moyasar_list_payments.");
    });
    expect(result.content).toMatch(/Resource not found/);
    expect(result.structuredContent).toEqual({
      error: "Resource not found. Use moyasar_list_payments.",
    });
  });

  it("converts unexpected errors into a generic guidance string", async () => {
    const result = await runTool("unused", async () => {
      throw new Error("boom");
    });
    expect(result.content).toMatch(/Unexpected error: boom/);
  });
});
