import type { Diagnostic } from "../types.js";

export function formatDiagnostic(diagnostic: Diagnostic): string {
  const location = diagnostic.activity
    ? `Line ${diagnostic.line} (in ${diagnostic.activity})`
    : `Line ${diagnostic.line}`;
  const tip = diagnostic.fixTip ? ` Tip: ${diagnostic.fixTip}` : "";
  return `${location}: ${diagnostic.message}${tip}`;
}
