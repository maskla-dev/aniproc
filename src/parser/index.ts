import { tokenizeWithDiagnostics } from "../lexer/index.js";
import type { Diagnostic, ParseResult } from "../types.js";
import { parseProgram } from "./statements.js";

export * from "./validators.js";
export * from "./expressions.js";
export { parseProgram } from "./statements.js";

export function parse(source: string): ParseResult {
  const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
  return parseProgram(tokens, diagnostics);
}

export function validate(source: string): Diagnostic[] {
  return parse(source).diagnostics;
}
