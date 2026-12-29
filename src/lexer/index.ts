import type { Diagnostic, Token } from "../types.js";
import { CONTEXTUAL_WORDS, CORE_KEYWORDS, classifyWord, isValidIdentifier } from "./keywords.js";
import { scan } from "./scanner.js";

export type { Token, TokenType } from "../types.js";
export { CORE_KEYWORDS, CONTEXTUAL_WORDS, isValidIdentifier, classifyWord };

export function tokenizeWithDiagnostics(source: string): {
  tokens: Token[];
  diagnostics: Diagnostic[];
} {
  return scan(source);
}

export function tokenize(source: string): Token[] {
  return scan(source).tokens;
}
