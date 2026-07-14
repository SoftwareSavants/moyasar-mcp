import { ConfigError } from "./config.js";
import { MoyasarApiError } from "./moyasar/errors.js";

export interface ToolResult<T extends Record<string, unknown>> {
  content: string;
  structuredContent: Partial<T> & { error?: string };
}

export async function runTool<T extends Record<string, unknown>>(
  content: string | ((data: T) => string),
  fn: () => Promise<T>,
): Promise<ToolResult<T>> {
  try {
    const data = await fn();
    return {
      content: typeof content === "function" ? content(data) : content,
      structuredContent: data,
    };
  } catch (error) {
    const message =
      error instanceof MoyasarApiError || error instanceof ConfigError
        ? error.message
        : `Unexpected error: ${error instanceof Error ? error.message : String(error)}`;
    const structuredContent: ToolResult<T>["structuredContent"] = {};
    structuredContent.error = message;
    return { content: message, structuredContent };
  }
}
