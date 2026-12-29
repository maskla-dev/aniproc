import { createSyntaxDiagnostic } from "../diagnostics/index.js";
import { parseCompassIndicator } from "../geometry/index.js";
import type { CompassExpr, Diagnostic, Token } from "../types.js";

export const COMPASS_WORDS: ReadonlySet<string> = new Set([
  "up",
  "down",
  "left",
  "right",
  "center",
]);

export const RETIRED_COMPASS_WORDS: ReadonlySet<string> = new Set([
  "top",
  "bottom",
]);

export const READONLY_PROPERTIES: ReadonlySet<string> = new Set([
  "size",
  "horizontal",
  "vertical",
]);

export const NONE_ERASABLE_TARGETS = new Set([
  "border",
  "background",
  "text",
  "position",
  "anchor",
  "draw",
] as const);

export type NoneErasableTarget =
  | "border"
  | "background"
  | "text"
  | "position"
  | "anchor"
  | "draw";

export function isNoneErasableTarget(value: string): value is NoneErasableTarget {
  return (NONE_ERASABLE_TARGETS as ReadonlySet<string>).has(value);
}

export type AnimationModifierCategory =
  | "curve"
  | "offset"
  | "pivot"
  | "reverse"
  | "facing";

export type AnimationWithForm =
  | "moveDelta"
  | "moveTo"
  | "moveAlong"
  | "resizeGeom"
  | "resizeSize"
  | "rotate"
  | "recolor"
  | "draw"
  | "erase";

const ALLOWED_MODIFIERS_BY_FORM: Record<
  AnimationWithForm,
  ReadonlySet<AnimationModifierCategory>
> = {
  moveDelta: new Set(["curve"]),
  rotate: new Set(["curve"]),
  recolor: new Set(["curve"]),
  resizeGeom: new Set(["curve"]),
  draw: new Set(["curve"]),
  erase: new Set(["curve"]),
  moveTo: new Set(["curve", "offset"]),
  resizeSize: new Set(["curve", "pivot"]),
  moveAlong: new Set(["curve", "offset", "reverse", "facing"]),
};

export function isCompassToken(tok: Token | undefined): boolean {
  if (!tok) {
    return false;
  }
  if (tok.type === "KW_CORE" && COMPASS_WORDS.has(tok.value)) {
    return true;
  }
  if (tok.type === "ERROR" && RETIRED_COMPASS_WORDS.has(tok.value)) {
    return true;
  }
  return false;
}

export function validateCompassTokens(
  tokens: readonly Token[],
  diagnostics: Diagnostic[],
): CompassExpr | null {
  if (tokens.length === 0) {
    return null;
  }
  const first = tokens[0]!;
  const words = tokens.map((t) => t.value);

  for (const tok of tokens) {
    if (RETIRED_COMPASS_WORDS.has(tok.value)) {
      const replacement = tok.value === "top" ? "up" : "down";
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_COMPASS_AXIS", tok.line, {
          column: tok.column,
          message: `'${tok.value}' is retired in aniproc; use '${replacement}' instead.`,
          fixTip:
            "Pair one vertical word (up, center, down) with one horizontal word (left, center, right), such as 'position at up left' or 'anchor down right' (use 'up' and 'down', not 'top' or 'bottom').",
        }),
      );
      return null;
    }
  }

  const canonical = parseCompassIndicator(words);
  if (canonical === null) {
    const phrase = words.join(" ");
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_COMPASS_AXIS", first.line, {
        column: first.column,
        message: `'${phrase}' combines two words from the same axis or is not a valid compass indicator.`,
        fixTip:
          "Pair one vertical word (up, center, down) with one horizontal word (left, center, right), such as 'position at up left' or 'anchor down right' (use 'up' and 'down', not 'top' or 'bottom').",
      }),
    );
    return null;
  }

  return { kind: "compass", indicator: canonical };
}

export function emitDisallowedPercent(
  tok: Token,
  contextLabel: string,
  diagnostics: Diagnostic[],
): void {
  diagnostics.push(
    createSyntaxDiagnostic("E_SYN_DISALLOWED_PERCENT", tok.line, {
      column: tok.column,
      message: `'percent' cannot be used in ${contextLabel}.`,
    }),
  );
}

export function emitReadonlyProperty(
  tok: Token,
  message: string,
  diagnostics: Diagnostic[],
): void {
  diagnostics.push(
    createSyntaxDiagnostic("E_SYN_READONLY_PROP", tok.line, {
      column: tok.column,
      message,
    }),
  );
}

export function validateAnimationModifier(
  form: AnimationWithForm,
  category: AnimationModifierCategory,
  seen: Set<AnimationModifierCategory>,
  tok: Token,
  diagnostics: Diagnostic[],
): boolean {
  const allowed = ALLOWED_MODIFIERS_BY_FORM[form];
  if (!allowed.has(category)) {
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_DUPLICATE_MODIFIER", tok.line, {
        column: tok.column,
        message: `'${category}' is not supported inside 'with' for this animation.`,
      }),
    );
    return false;
  }
  if (seen.has(category)) {
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_DUPLICATE_MODIFIER", tok.line, {
        column: tok.column,
        message: `Duplicate '${category}' option in 'with' clause.`,
      }),
    );
    return false;
  }
  seen.add(category);
  return true;
}

export type PathStepKind = "start" | "line" | "curve" | "close";
export type PathDfaState = "hdr" | "started" | "hasSegment" | "closed";

export class PathBlockValidator {
  private state: PathDfaState = "hdr";
  private reportedError = false;

  public step(
    stepKind: PathStepKind,
    line: number,
    column: number,
    diagnostics: Diagnostic[],
  ): boolean {
    switch (this.state) {
      case "hdr":
        if (stepKind === "start") {
          this.state = "started";
          return true;
        }
        if (!this.reportedError) {
          this.reportedError = true;
          diagnostics.push(
            createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", line, {
              column,
              message: "Path block must begin with 'start at ...' as its first step.",
            }),
          );
        }
        if (stepKind === "line" || stepKind === "curve") {
          this.state = "hasSegment";
        } else if (stepKind === "close") {
          this.state = "closed";
        }
        return false;

      case "started":
        if (stepKind === "line" || stepKind === "curve") {
          this.state = "hasSegment";
          return true;
        }
        if (!this.reportedError) {
          this.reportedError = true;
          diagnostics.push(
            createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", line, {
              column,
              message:
                stepKind === "start"
                  ? "Path block cannot have more than one 'start at' step."
                  : "Path block needs at least one 'line to' or 'curve to' step after 'start at'.",
            }),
          );
        }
        if (stepKind === "close") {
          this.state = "closed";
        }
        return false;

      case "hasSegment":
        if (stepKind === "line" || stepKind === "curve") {
          return true;
        }
        if (stepKind === "close") {
          this.state = "closed";
          return true;
        }
        if (!this.reportedError) {
          this.reportedError = true;
          diagnostics.push(
            createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", line, {
              column,
              message: "Path block cannot have another 'start at' step after drawing segments.",
            }),
          );
        }
        return false;

      case "closed":
        if (!this.reportedError) {
          this.reportedError = true;
          diagnostics.push(
            createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", line, {
              column,
              message: "'close' must be the final step of a path block.",
            }),
          );
        }
        return false;
    }
  }

  public finish(headerLine: number, diagnostics: Diagnostic[]): void {
    if (this.reportedError) {
      return;
    }
    if (this.state === "hdr") {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", headerLine, {
          message: "Path block is missing 'start at' and a drawing segment.",
        }),
      );
    } else if (this.state === "started") {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", headerLine, {
          message:
            "Path block must include at least one 'line to' or 'curve to' segment after 'start at'.",
        }),
      );
    }
  }
}

export class ScopeTracker {
  private readonly outerDeclared: Set<string> = new Set();
  private readonly loopStack: string[] = [];
  private activeActivityParams: ReadonlySet<string> = new Set();
  private inActivityFlag = false;

  public get inActivity(): boolean {
    return this.inActivityFlag;
  }

  public isDeclaredOrBound(name: string): boolean {
    return (
      this.outerDeclared.has(name) ||
      this.activeActivityParams.has(name) ||
      this.loopStack.includes(name)
    );
  }

  public declareOuter(name: string): void {
    if (!this.inActivityFlag) {
      this.outerDeclared.add(name);
    }
  }

  public validateTopLevelDecl(
    tok: Token,
    diagnostics: Diagnostic[],
  ): boolean {
    if (this.inActivityFlag) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_DECL_IN_ACTIVITY", tok.line, {
          column: tok.column,
        }),
      );
      return false;
    }
    return true;
  }

  public enterActivity(
    activityName: string,
    activityTok: Token,
    paramTokens: readonly Token[],
    depth: number,
    diagnostics: Diagnostic[],
  ): {
    prevInActivity: boolean;
    prevParams: ReadonlySet<string>;
    params: string[];
  } {
    if (depth > 0 || this.inActivityFlag) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_NESTED_ACTIVITY", activityTok.line, {
          column: activityTok.column,
        }),
      );
    } else {
      this.outerDeclared.add(activityName);
    }

    const seenParams = new Set<string>();
    const params: string[] = [];

    for (const pTok of paramTokens) {
      const pName = pTok.value;
      if (
        pName === activityName ||
        seenParams.has(pName) ||
        this.isDeclaredOrBound(pName)
      ) {
        diagnostics.push(
          createSyntaxDiagnostic("E_SYN_PARAM_SHADOW", pTok.line, {
            column: pTok.column,
            message: `Parameter '${pName}' duplicates or shadows an existing identifier.`,
          }),
        );
      }
      seenParams.add(pName);
      params.push(pName);
    }

    const prevInActivity = this.inActivityFlag;
    const prevParams = this.activeActivityParams;
    this.inActivityFlag = true;
    this.activeActivityParams = seenParams;

    return { prevInActivity, prevParams, params };
  }

  public exitActivity(
    prevInActivity: boolean,
    prevParams: ReadonlySet<string>,
  ): void {
    this.inActivityFlag = prevInActivity;
    this.activeActivityParams = prevParams;
  }

  public enterWhileIn(
    itemTok: Token,
    diagnostics: Diagnostic[],
  ): void {
    const name = itemTok.value;
    if (this.isDeclaredOrBound(name)) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_PARAM_SHADOW", itemTok.line, {
          column: itemTok.column,
          message: `Loop variable '${name}' shadows an existing variable or parameter.`,
        }),
      );
    }
    this.loopStack.push(name);
  }

  public exitWhileIn(): void {
    this.loopStack.pop();
  }
}
