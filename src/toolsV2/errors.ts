/**
 * Every failure of the tools is a ToolError with a stable `code`, so callers
 * (and rule examples) can match on it. Nothing is ever guessed to avoid one.
 */
export class ToolError extends Error {
  code: string;
  details: Record<string, unknown>;

  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ToolError';
    this.code = code;
    this.details = details;
  }

  toJSON(): Record<string, unknown> {
    return { code: this.code, message: this.message, ...this.details };
  }
}
