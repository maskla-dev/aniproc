import { createSyntaxDiagnostic } from "../diagnostics/index.js";
import type { Diagnostic, Token } from "../types.js";
import { CONTEXTUAL_WORDS, CORE_KEYWORDS } from "./keywords.js";

export interface ScanResult {
  tokens: Token[];
  diagnostics: Diagnostic[];
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function isUpperAscii(ch: string): boolean {
  return ch >= "A" && ch <= "Z";
}

function isLowerAscii(ch: string): boolean {
  return ch >= "a" && ch <= "z";
}

function isIdentContinue(ch: string): boolean {
  return (
    (ch >= "A" && ch <= "Z") ||
    (ch >= "a" && ch <= "z") ||
    (ch >= "0" && ch <= "9") ||
    ch === "_"
  );
}

function isWordContinueAfterAngle(ch: string): boolean {
  return isIdentContinue(ch) || ch === "-";
}

export function scan(source: string): ScanResult {
  const tokens: Token[] = [];
  const diagnostics: Diagnostic[] = [];

  const safeSource = typeof source === "string" ? source : String(source ?? "");
  const normalized = safeSource.replace(/\r\n|\r/g, "\n");
  const lines = normalized.split("\n");

  const indentStack: number[] = [0];

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx] ?? "";
    const lineNum = lineIdx + 1;

    let pos = 0;
    let tabs = 0;
    let sawSpace = false;
    let firstSpaceCol = 1;

    while (pos < line.length) {
      const ch = line.charAt(pos);
      if (ch === "\t") {
        if (!sawSpace) {
          tabs++;
        }
        pos++;
      } else if (ch === " ") {
        if (!sawSpace) {
          sawSpace = true;
          firstSpaceCol = pos + 1;
        }
        pos++;
      } else {
        break;
      }
    }

    // Blank line: do not alter indentStack and do not emit EOL.
    if (pos >= line.length) {
      continue;
    }

    // Comment-only line: do not alter indentStack and do not emit EOL.
    if (line.charAt(pos) === "#") {
      if (sawSpace) {
        diagnostics.push(
          createSyntaxDiagnostic("E_LEX_SPACE_INDENT", lineNum, {
            column: firstSpaceCol,
          }),
        );
      }
      continue;
    }

    if (sawSpace) {
      diagnostics.push(
        createSyntaxDiagnostic("E_LEX_SPACE_INDENT", lineNum, {
          column: firstSpaceCol,
        }),
      );
    }

    const top = indentStack[indentStack.length - 1] ?? 0;
    if (tabs > top) {
      if (!sawSpace && tabs !== top + 1) {
        diagnostics.push(
          createSyntaxDiagnostic("E_LEX_BAD_INDENT", lineNum, {
            column: 1,
          }),
        );
      }
      indentStack.push(tabs);
      tokens.push({
        type: "INDENT",
        value: "\t",
        line: lineNum,
        column: 1,
      });
    } else if (tabs < top) {
      while (indentStack.length > 1 && tabs < (indentStack[indentStack.length - 1] ?? 0)) {
        indentStack.pop();
        tokens.push({
          type: "DEDENT",
          value: "",
          line: lineNum,
          column: 1,
        });
      }
      const newTop = indentStack[indentStack.length - 1] ?? 0;
      if (tabs !== newTop) {
        if (!sawSpace) {
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_BAD_INDENT", lineNum, {
              column: 1,
            }),
          );
        }
        if (tabs > newTop) {
          indentStack.push(tabs);
        }
      }
    }

    // Scan tokens on the line.
    while (pos < line.length) {
      const ch = line.charAt(pos);
      const startCol = pos + 1;

      if (ch === " " || ch === "\t") {
        pos++;
        continue;
      }

      if (ch === "#") {
        break;
      }

      // Single-line string literal ("..." or '...')
      if (ch === '"' || ch === "'") {
        const quote = ch;
        const startPos = pos;
        pos++;
        let unescaped = "";
        let closed = false;

        while (pos < line.length) {
          const cur = line.charAt(pos);
          if (cur === quote) {
            pos++;
            closed = true;
            break;
          }
          if (cur === "\\") {
            pos++;
            if (pos >= line.length) {
              break;
            }
            const esc = line.charAt(pos);
            pos++;
            switch (esc) {
              case '"':
                unescaped += '"';
                break;
              case "'":
                unescaped += "'";
                break;
              case "\\":
                unescaped += "\\";
                break;
              case "n":
                unescaped += "\n";
                break;
              case "t":
                unescaped += "\t";
                break;
              default:
                unescaped += "\\" + esc;
                break;
            }
          } else {
            unescaped += cur;
            pos++;
          }
        }

        if (closed) {
          tokens.push({
            type: "STR",
            value: unescaped,
            line: lineNum,
            column: startCol,
            raw: line.slice(startPos, pos),
          });
        } else {
          const raw = line.slice(startPos);
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_UNTERMINATED_STRING", lineNum, {
              column: startCol,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: raw,
            line: lineNum,
            column: startCol,
            raw,
          });
        }
        continue;
      }

      // Variable reference: $Ident or ${Ident}
      if (ch === "$") {
        const startPos = pos;
        pos++;

        if (pos < line.length && line.charAt(pos) === "{") {
          pos++;
          if (pos < line.length && isUpperAscii(line.charAt(pos))) {
            const nameStart = pos;
            pos++;
            while (pos < line.length && isIdentContinue(line.charAt(pos))) {
              pos++;
            }
            const identName = line.slice(nameStart, pos);
            if (pos < line.length && line.charAt(pos) === "}") {
              pos++;
              tokens.push({
                type: "VAR_REF",
                value: identName,
                line: lineNum,
                column: startCol,
                raw: line.slice(startPos, pos),
              });
              continue;
            }
          }

          // Malformed ${...}
          while (pos < line.length) {
            const c = line.charAt(pos);
            if (c === "}" ) {
              pos++;
              break;
            }
            if (c === " " || c === "\t" || c === "#" || c === '"' || c === "'") {
              break;
            }
            pos++;
          }
          const badRaw = line.slice(startPos, pos);
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_INVALID_VAR_REF", lineNum, {
              column: startCol,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: badRaw,
            line: lineNum,
            column: startCol,
            raw: badRaw,
          });
          continue;
        }

        if (pos < line.length && isUpperAscii(line.charAt(pos))) {
          const nameStart = pos;
          pos++;
          while (pos < line.length && isIdentContinue(line.charAt(pos))) {
            pos++;
          }
          const identName = line.slice(nameStart, pos);
          tokens.push({
            type: "VAR_REF",
            value: identName,
            line: lineNum,
            column: startCol,
            raw: line.slice(startPos, pos),
          });
          continue;
        }

        // Malformed $...
        while (pos < line.length && isIdentContinue(line.charAt(pos))) {
          pos++;
        }
        const badRaw = line.slice(startPos, pos);
        diagnostics.push(
          createSyntaxDiagnostic("E_LEX_INVALID_VAR_REF", lineNum, {
            column: startCol,
          }),
        );
        tokens.push({
          type: "ERROR",
          value: badRaw,
          line: lineNum,
          column: startCol,
          raw: badRaw,
        });
        continue;
      }

      // Uppercase Identifier: [A-Z][A-Za-z0-9_]*
      if (isUpperAscii(ch)) {
        const startPos = pos;
        pos++;
        while (pos < line.length && isIdentContinue(line.charAt(pos))) {
          pos++;
        }
        const lexeme = line.slice(startPos, pos);
        tokens.push({
          type: "IDENT",
          value: lexeme,
          line: lineNum,
          column: startCol,
        });
        continue;
      }

      // Lowercase keyword, contextual word (incl. ease-in, ease-out, ease-in-out), or invalid lowercase ident
      if (isLowerAscii(ch)) {
        const startPos = pos;
        pos++;
        while (pos < line.length) {
          const cur = line.charAt(pos);
          if (isIdentContinue(cur)) {
            pos++;
          } else if (
            cur === "-" &&
            pos + 1 < line.length &&
            isIdentContinue(line.charAt(pos + 1))
          ) {
            pos++;
          } else {
            break;
          }
        }
        const word = line.slice(startPos, pos);
        if (CORE_KEYWORDS.has(word)) {
          tokens.push({
            type: "KW_CORE",
            value: word,
            line: lineNum,
            column: startCol,
          });
        } else if (CONTEXTUAL_WORDS.has(word)) {
          tokens.push({
            type: "KW_CTX",
            value: word,
            line: lineNum,
            column: startCol,
          });
        } else if (word === "top" || word === "bottom") {
          const replacement = word === "top" ? "up" : "down";
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_LOWER_IDENT", lineNum, {
              column: startCol,
              message: `'${word}' is not a valid direction keyword in aniproc.`,
              fixTip: `Use '${replacement}' instead of '${word}' (valid compass words are up, down, left, right, center).`,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: word,
            line: lineNum,
            column: startCol,
          });
        } else {
          const capitalized = word.charAt(0).toUpperCase() + word.slice(1);
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_LOWER_IDENT", lineNum, {
              column: startCol,
              message: `Custom name '${word}' must start with an uppercase letter (A-Z), or '${word}' is an unknown keyword.`,
              fixTip: `If '${word}' is a custom name, start it with a capital letter (e.g., '${capitalized}'). Built-in keywords must be spelled in lowercase.`,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: word,
            line: lineNum,
            column: startCol,
          });
        }
        continue;
      }

      // Leading underscore
      if (ch === "_") {
        const startPos = pos;
        pos++;
        if (pos < line.length && isIdentContinue(line.charAt(pos))) {
          while (pos < line.length && isIdentContinue(line.charAt(pos))) {
            pos++;
          }
          const badIdent = line.slice(startPos, pos);
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_LOWER_IDENT", lineNum, {
              column: startCol,
              message: `Custom name '${badIdent}' cannot start with '_'.`,
              fixTip: "Start all variable and element names with an uppercase letter (A-Z).",
            }),
          );
          tokens.push({
            type: "ERROR",
            value: badIdent,
            line: lineNum,
            column: startCol,
          });
        } else {
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_INVALID_CHAR", lineNum, {
              column: startCol,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: "_",
            line: lineNum,
            column: startCol,
          });
        }
        continue;
      }

      // Number or Angle literal, or standalone '-'
      if (isDigit(ch) || (ch === "-" && pos + 1 < line.length && isDigit(line.charAt(pos + 1)))) {
        const startPos = pos;
        if (ch === "-") {
          pos++;
        }
        while (pos < line.length && isDigit(line.charAt(pos))) {
          pos++;
        }

        let malformedNumber = false;
        if (pos < line.length && line.charAt(pos) === ".") {
          if (pos + 1 < line.length && isDigit(line.charAt(pos + 1))) {
            pos++;
            while (pos < line.length && isDigit(line.charAt(pos))) {
              pos++;
            }
            // Extra dot immediately following decimal digits (e.g., 10.5.2)
            while (pos < line.length && (line.charAt(pos) === "." || isDigit(line.charAt(pos)))) {
              malformedNumber = true;
              pos++;
            }
          } else {
            // Trailing dot or non-digit after dot (e.g., 10. or 10..5)
            malformedNumber = true;
            while (pos < line.length && (line.charAt(pos) === "." || isDigit(line.charAt(pos)))) {
              pos++;
            }
          }
        }

        if (malformedNumber) {
          while (pos < line.length && isIdentContinue(line.charAt(pos))) {
            pos++;
          }
          const badNum = line.slice(startPos, pos);
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_INVALID_CHAR", lineNum, {
              column: startCol,
              message: `Malformed number '${badNum}' on this line.`,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: badNum,
            line: lineNum,
            column: startCol,
            raw: badNum,
          });
          continue;
        }

        const numLexeme = line.slice(startPos, pos);

        // Check for angle unit (deg | rad) with word boundary
        if (
          (line.startsWith("deg", pos) || line.startsWith("rad", pos)) &&
          (pos + 3 >= line.length || !isWordContinueAfterAngle(line.charAt(pos + 3)))
        ) {
          const unit = line.slice(pos, pos + 3) as "deg" | "rad";
          pos += 3;
          tokens.push({
            type: "ANGLE",
            value: numLexeme,
            unit,
            line: lineNum,
            column: startCol,
            raw: numLexeme + unit,
          });
          continue;
        }

        // Unexpected letters/underscore immediately attached to number (e.g., 45degs, 10px)
        if (
          pos < line.length &&
          (isUpperAscii(line.charAt(pos)) || isLowerAscii(line.charAt(pos)) || line.charAt(pos) === "_")
        ) {
          while (pos < line.length && isWordContinueAfterAngle(line.charAt(pos))) {
            pos++;
          }
          const badLexeme = line.slice(startPos, pos);
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_INVALID_CHAR", lineNum, {
              column: startCol,
              message: `Unexpected suffix in literal '${badLexeme}'.`,
              fixTip:
                "Put a space between numbers and unit words like 'percent' or 'seconds', or use attached 'deg'/'rad' for angles.",
            }),
          );
          tokens.push({
            type: "ERROR",
            value: badLexeme,
            line: lineNum,
            column: startCol,
            raw: badLexeme,
          });
          continue;
        }

        tokens.push({
          type: "NUM",
          value: numLexeme,
          line: lineNum,
          column: startCol,
        });
        continue;
      }

      // Leading dot (e.g. .5)
      if (ch === ".") {
        const startPos = pos;
        pos++;
        while (pos < line.length && (isDigit(line.charAt(pos)) || line.charAt(pos) === ".")) {
          pos++;
        }
        const badNum = line.slice(startPos, pos);
        diagnostics.push(
          createSyntaxDiagnostic("E_LEX_INVALID_CHAR", lineNum, {
            column: startCol,
            message: `Malformed number '${badNum}' on this line.`,
            fixTip: "Write decimal numbers with a leading digit, such as '0.5'.",
          }),
        );
        tokens.push({
          type: "ERROR",
          value: badNum,
          line: lineNum,
          column: startCol,
          raw: badNum,
        });
        continue;
      }

      // Punctuation & Operators
      switch (ch) {
        case "(":
          tokens.push({ type: "LPAREN", value: "(", line: lineNum, column: startCol });
          pos++;
          break;
        case ")":
          tokens.push({ type: "RPAREN", value: ")", line: lineNum, column: startCol });
          pos++;
          break;
        case ",":
          tokens.push({ type: "COMMA", value: ",", line: lineNum, column: startCol });
          pos++;
          break;
        case "+":
          tokens.push({ type: "PLUS", value: "+", line: lineNum, column: startCol });
          pos++;
          break;
        case "-":
          tokens.push({ type: "MINUS", value: "-", line: lineNum, column: startCol });
          pos++;
          break;
        case "*":
          tokens.push({ type: "STAR", value: "*", line: lineNum, column: startCol });
          pos++;
          break;
        case "/":
          tokens.push({ type: "SLASH", value: "/", line: lineNum, column: startCol });
          pos++;
          break;
        case "%":
          tokens.push({ type: "PERCENT_OP", value: "%", line: lineNum, column: startCol });
          pos++;
          break;
        default:
          diagnostics.push(
            createSyntaxDiagnostic("E_LEX_INVALID_CHAR", lineNum, {
              column: startCol,
            }),
          );
          tokens.push({
            type: "ERROR",
            value: ch,
            line: lineNum,
            column: startCol,
          });
          pos++;
          break;
      }
    }

    // End of every non-blank, non-comment-only line emits EOL.
    tokens.push({
      type: "EOL",
      value: "\n",
      line: lineNum,
      column: pos + 1,
    });
  }

  const eofLine = Math.max(1, lines.length);
  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({
      type: "DEDENT",
      value: "",
      line: eofLine,
      column: 1,
    });
  }

  return { tokens, diagnostics };
}
