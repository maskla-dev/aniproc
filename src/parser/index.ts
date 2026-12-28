import type { Diagnostic, ParseResult } from "../types.js";

export function parse(_source: string): ParseResult {
  return { ast: { statements: [] }, diagnostics: [] };
}

export function validate(source: string): Diagnostic[] {
  return parse(source).diagnostics;
}
