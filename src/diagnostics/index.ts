import type { Diagnostic, DiagnosticCode } from "../types.js";
import { DIAGNOSTIC_MESSAGES } from "./messages.js";

export * from "./messages.js";

export interface SyntaxDiagnosticOptions {
  column?: number;
  message?: string;
  fixTip?: string;
}

export interface RuntimeDiagnosticOptions {
  column?: number;
  activity?: string;
  message?: string;
  fixTip?: string;
}

export function createSyntaxDiagnostic(
  code: DiagnosticCode,
  line: number,
  options: SyntaxDiagnosticOptions = {},
): Diagnostic {
  const template = DIAGNOSTIC_MESSAGES[code];
  const fixTip = options.fixTip ?? template.defaultFixTip;
  const diagnostic: Diagnostic = {
    severity: "syntax",
    code,
    line,
    message: options.message ?? template.defaultMessage,
  };
  if (options.column !== undefined) {
    diagnostic.column = options.column;
  }
  if (fixTip !== undefined) {
    diagnostic.fixTip = fixTip;
  }
  return diagnostic;
}

export function createRuntimeDiagnostic(
  code: DiagnosticCode,
  line: number,
  options: RuntimeDiagnosticOptions = {},
): Diagnostic {
  const template = DIAGNOSTIC_MESSAGES[code];
  const fixTip = options.fixTip ?? template.defaultFixTip;
  const diagnostic: Diagnostic = {
    severity: "runtime",
    code,
    line,
    message: options.message ?? template.defaultMessage,
  };
  if (options.column !== undefined) {
    diagnostic.column = options.column;
  }
  if (options.activity !== undefined) {
    diagnostic.activity = options.activity;
  }
  if (fixTip !== undefined) {
    diagnostic.fixTip = fixTip;
  }
  return diagnostic;
}

export function formatDiagnostic(diagnostic: Diagnostic): string {
  const location = diagnostic.activity
    ? `Line ${diagnostic.line} (in ${diagnostic.activity})`
    : `Line ${diagnostic.line}`;
  const tip = diagnostic.fixTip ? ` Tip: ${diagnostic.fixTip}` : "";
  return `${location}: ${diagnostic.message}${tip}`;
}
