import type { DiagnosticCode, DiagnosticSeverity } from "../types.js";

export const DIAGNOSTIC_CODES = {
  E_LEX_SPACE_INDENT: "E_LEX_SPACE_INDENT",
  E_LEX_BAD_INDENT: "E_LEX_BAD_INDENT",
  E_LEX_UNTERMINATED_STRING: "E_LEX_UNTERMINATED_STRING",
  E_LEX_INVALID_VAR_REF: "E_LEX_INVALID_VAR_REF",
  E_LEX_LOWER_IDENT: "E_LEX_LOWER_IDENT",
  E_LEX_INVALID_CHAR: "E_LEX_INVALID_CHAR",
  E_SYN_UNEXPECTED_TOKEN: "E_SYN_UNEXPECTED_TOKEN",
  E_SYN_EMPTY_BLOCK: "E_SYN_EMPTY_BLOCK",
  E_SYN_UNEXPECTED_INDENT: "E_SYN_UNEXPECTED_INDENT",
  E_SYN_ORPHAN_ELSE: "E_SYN_ORPHAN_ELSE",
  E_SYN_NESTED_ACTIVITY: "E_SYN_NESTED_ACTIVITY",
  E_SYN_DECL_IN_ACTIVITY: "E_SYN_DECL_IN_ACTIVITY",
  E_SYN_PARAM_SHADOW: "E_SYN_PARAM_SHADOW",
  E_SYN_COMPASS_AXIS: "E_SYN_COMPASS_AXIS",
  E_SYN_DISALLOWED_PERCENT: "E_SYN_DISALLOWED_PERCENT",
  E_SYN_READONLY_PROP: "E_SYN_READONLY_PROP",
  E_SYN_PAREN_IN_CONDITION: "E_SYN_PAREN_IN_CONDITION",
  E_SYN_BAD_PATH_STEP: "E_SYN_BAD_PATH_STEP",
  E_SYN_DUPLICATE_MODIFIER: "E_SYN_DUPLICATE_MODIFIER",
  E_RUN_UNDECLARED: "E_RUN_UNDECLARED",
  E_RUN_DUPLICATE_DECL: "E_RUN_DUPLICATE_DECL",
  E_RUN_READONLY_LITERAL: "E_RUN_READONLY_LITERAL",
  E_RUN_ARG_COUNT: "E_RUN_ARG_COUNT",
  E_RUN_TYPE_CONVERSION: "E_RUN_TYPE_CONVERSION",
  E_RUN_DIV_ZERO: "E_RUN_DIV_ZERO",
  E_RUN_MATH_DOMAIN: "E_RUN_MATH_DOMAIN",
  E_RUN_INDEX_RANGE: "E_RUN_INDEX_RANGE",
  E_RUN_MISSING_REMOVE: "E_RUN_MISSING_REMOVE",
  E_RUN_GROUP_MEMBERSHIP: "E_RUN_GROUP_MEMBERSHIP",
  E_RUN_INVALID_TRIANGLE: "E_RUN_INVALID_TRIANGLE",
  E_RUN_INVALID_SCALE: "E_RUN_INVALID_SCALE",
  E_RUN_NEGATIVE_DURATION: "E_RUN_NEGATIVE_DURATION",
  E_RUN_INVALID_COLOR: "E_RUN_INVALID_COLOR",
  E_RUN_HIDDEN_TARGET: "E_RUN_HIDDEN_TARGET",
  E_RUN_NONE_PROPERTY: "E_RUN_NONE_PROPERTY",
  E_RUN_MISSING_PROPERTY: "E_RUN_MISSING_PROPERTY",
  E_RUN_ZERO_TIME_LOOP: "E_RUN_ZERO_TIME_LOOP",
  E_RUN_STACK_DEPTH: "E_RUN_STACK_DEPTH",
} as const satisfies Record<DiagnosticCode, DiagnosticCode>;

export interface DiagnosticTemplate {
  severity: DiagnosticSeverity;
  defaultMessage: string;
  defaultFixTip?: string;
}

export const DIAGNOSTIC_MESSAGES: Record<DiagnosticCode, DiagnosticTemplate> = {
  E_LEX_SPACE_INDENT: {
    severity: "syntax",
    defaultMessage: "Indented step uses spaces instead of a tab.",
    defaultFixTip:
      "Indent lines inside when, else, while, activity, or path using the Tab key.",
  },
  E_LEX_BAD_INDENT: {
    severity: "syntax",
    defaultMessage: "Indentation level does not match the surrounding block.",
    defaultFixTip:
      "Use one Tab per nested block and align unindented lines with an outer block.",
  },
  E_LEX_UNTERMINATED_STRING: {
    severity: "syntax",
    defaultMessage: "Text value is missing its closing quote before the end of the line.",
    defaultFixTip: "Close every text string on the same line with a matching \" or ' quote.",
  },
  E_LEX_INVALID_VAR_REF: {
    severity: "syntax",
    defaultMessage: "Variable reference after '$' is incomplete or invalid.",
    defaultFixTip:
      "Write variable references as $Name or ${Name}, starting Name with an uppercase letter (A-Z).",
  },
  E_LEX_LOWER_IDENT: {
    severity: "syntax",
    defaultMessage: "Custom name must start with an uppercase letter (A-Z), or keyword is unknown.",
    defaultFixTip:
      "Start all variable and element names with a capital letter (e.g., Card), and write built-in keywords in lowercase (use 'up' and 'down', not 'top' or 'bottom').",
  },
  E_LEX_INVALID_CHAR: {
    severity: "syntax",
    defaultMessage: "Unexpected character or malformed number on this line.",
    defaultFixTip:
      "Wrap color codes like \"#12aabb\" in quotes (# alone starts a comment) and check for stray symbols.",
  },
  E_SYN_UNEXPECTED_TOKEN: {
    severity: "syntax",
    defaultMessage: "This line could not be understood as a valid instruction.",
    defaultFixTip: "Check the instruction wording, missing words, or extra values on this line.",
  },
  E_SYN_EMPTY_BLOCK: {
    severity: "syntax",
    defaultMessage: "This block has no indented steps inside it.",
    defaultFixTip:
      "Add at least one Tab-indented instruction inside when, else, while, activity, or path.",
  },
  E_SYN_UNEXPECTED_INDENT: {
    severity: "syntax",
    defaultMessage: "Indented line found after a statement that does not open a block.",
    defaultFixTip:
      "Only indent lines under when, else, while, activity, or multi-step path blocks.",
  },
  E_SYN_ORPHAN_ELSE: {
    severity: "syntax",
    defaultMessage: "'else' can only appear immediately after a 'when ... then' block.",
    defaultFixTip:
      "Place 'else' at the same indentation level directly after a 'when ... then' block.",
  },
  E_SYN_NESTED_ACTIVITY: {
    severity: "syntax",
    defaultMessage: "'activity' blocks must be declared at the top level, not inside another block.",
    defaultFixTip: "Move the 'activity' block out to the leftmost column with no indentation.",
  },
  E_SYN_DECL_IN_ACTIVITY: {
    severity: "syntax",
    defaultMessage: "New variables or elements cannot be declared inside an 'activity'.",
    defaultFixTip:
      "Declare the variable or element outside the 'activity' and update it inside with 'Name is ...'.",
  },
  E_SYN_PARAM_SHADOW: {
    severity: "syntax",
    defaultMessage: "Parameter or loop variable name duplicates or shadows an existing name.",
    defaultFixTip:
      "Choose a unique uppercase name that is not already declared or used as another parameter.",
  },
  E_SYN_COMPASS_AXIS: {
    severity: "syntax",
    defaultMessage: "Compass direction combines words from the same axis or uses retired words.",
    defaultFixTip:
      "Pair one vertical word (up, center, down) with one horizontal word (left, center, right), such as 'position at up left' or 'anchor down right' (use 'up' and 'down', not 'top' or 'bottom').",
  },
  E_SYN_DISALLOWED_PERCENT: {
    severity: "syntax",
    defaultMessage: "'percent' cannot be used in this formula, weight, or static dimension.",
    defaultFixTip:
      "Use plain numbers in 'operation of', math helpers, weights, and shape dimensions; use 'percent' directly in positions, 'move', 'resize', 'offset', or 'along'.",
  },
  E_SYN_READONLY_PROP: {
    severity: "syntax",
    defaultMessage: "This property is read-only or cannot be cleared with 'none'.",
    defaultFixTip:
      "Read 'size', 'horizontal', or 'vertical' using 'from', and use 'none' only on border, background, text, position, anchor, or draw.",
  },
  E_SYN_PAREN_IN_CONDITION: {
    severity: "syntax",
    defaultMessage: "Parentheses cannot be used to group conditions in 'when' or 'while'.",
    defaultFixTip:
      "Remove parentheses around conditions; 'and' / 'or' checks run left to right.",
  },
  E_SYN_BAD_PATH_STEP: {
    severity: "syntax",
    defaultMessage: "Path block must begin with 'start at', include a drawing step, and put 'close' last.",
    defaultFixTip:
      "Start the path block with 'start at ...', add at least one 'line to ...' or 'curve to ...', and place 'close' strictly at the end if used.",
  },
  E_SYN_DUPLICATE_MODIFIER: {
    severity: "syntax",
    defaultMessage: "Repeated or unsupported option in 'with' clause.",
    defaultFixTip:
      "Include each allowed option (duration, curve, pivot, offset, reverse, facing) at most once in 'with'.",
  },
  E_RUN_UNDECLARED: {
    severity: "runtime",
    defaultMessage: "Cannot use an element, variable, collection, or activity that has not been declared yet.",
    defaultFixTip: "Check the spelling or declare it earlier in the script.",
  },
  E_RUN_DUPLICATE_DECL: {
    severity: "runtime",
    defaultMessage: "Cannot declare a name that already exists in scope.",
    defaultFixTip: "Update the existing variable with 'Name is ...' instead of re-declaring its type.",
  },
  E_RUN_READONLY_LITERAL: {
    severity: "runtime",
    defaultMessage: "Cannot modify a parameter that received a fixed literal value.",
    defaultFixTip: "Pass a declared variable or element name to 'do' so the activity can modify it.",
  },
  E_RUN_ARG_COUNT: {
    severity: "runtime",
    defaultMessage: "The number of values passed to 'do' does not match the activity's parameters.",
    defaultFixTip: "Pass the exact same number of arguments listed in the 'activity' header.",
  },
  E_RUN_TYPE_CONVERSION: {
    severity: "runtime",
    defaultMessage: "Incompatible value types cannot be converted or assigned here.",
    defaultFixTip: "Make sure the value type matches the target variable, property, or collection.",
  },
  E_RUN_DIV_ZERO: {
    severity: "runtime",
    defaultMessage: "Cannot divide or take modulo by 0.",
    defaultFixTip: "Make sure the number after '/' or '%' is not zero.",
  },
  E_RUN_MATH_DOMAIN: {
    severity: "runtime",
    defaultMessage: "Math calculation produced an invalid or out-of-range result.",
    defaultFixTip:
      "Check inputs to math helpers (such as non-negative values for 'sqrt', positive values for 'log', and min <= max for 'random').",
  },
  E_RUN_INDEX_RANGE: {
    severity: "runtime",
    defaultMessage: "Collection position is out of range.",
    defaultFixTip: "Collection positions are whole numbers starting at 1 up to the collection size.",
  },
  E_RUN_MISSING_REMOVE: {
    severity: "runtime",
    defaultMessage: "Cannot remove an item that is not in the collection or group.",
    defaultFixTip: "Check that the item or member exists in the target before calling 'remove'.",
  },
  E_RUN_GROUP_MEMBERSHIP: {
    severity: "runtime",
    defaultMessage: "Invalid group membership or cross-boundary layer comparison.",
    defaultFixTip:
      "Each element can belong to at most one group without cycles, and 'goes' or layer checks must compare elements in the same container.",
  },
  E_RUN_INVALID_TRIANGLE: {
    severity: "runtime",
    defaultMessage: "Triangle side lengths cannot form a closed triangle.",
    defaultFixTip:
      "Make sure all three sides are greater than 0 and each side is shorter than the other two added together.",
  },
  E_RUN_INVALID_SCALE: {
    severity: "runtime",
    defaultMessage: "Dimension, weight, or resize scale value is out of valid range.",
    defaultFixTip:
      "Use positive numbers (> 0) for dimensions, text weight, and resize scale (to hide an element, use 'have none position'), and >= 0 for border weight.",
  },
  E_RUN_NEGATIVE_DURATION: {
    severity: "runtime",
    defaultMessage: "Animation or wait duration cannot be negative or infinite.",
    defaultFixTip: "Use a duration of 0 or greater.",
  },
  E_RUN_INVALID_COLOR: {
    severity: "runtime",
    defaultMessage: "Color value is not a valid HEX, rgb(...), or rgba(...) color.",
    defaultFixTip:
      "Use quoted \"#RGB\", \"#RRGGBB\", \"#RRGGBBAA\", \"rgb(r, g, b)\", or \"rgba(r, g, b, a)\" colors.",
  },
  E_RUN_HIDDEN_TARGET: {
    severity: "runtime",
    defaultMessage: "Cannot move, match, or read position from a hidden element or empty group.",
    defaultFixTip: "Give the element a position or add visible members to the group first.",
  },
  E_RUN_NONE_PROPERTY: {
    severity: "runtime",
    defaultMessage: "Cannot read or match a property that is currently set to 'none'.",
    defaultFixTip: "Give the property a value before reading or matching it.",
  },
  E_RUN_MISSING_PROPERTY: {
    severity: "runtime",
    defaultMessage: "Target element does not have that property to match.",
    defaultFixTip:
      "Use 'size', 'size width', or 'size height' instead when matching across different shape kinds.",
  },
  E_RUN_ZERO_TIME_LOOP: {
    severity: "runtime",
    defaultMessage: "Loop repeated over 10,000 times without advancing animation time.",
    defaultFixTip: "Add a positive timed animation or 'wait' inside the loop.",
  },
  E_RUN_STACK_DEPTH: {
    severity: "runtime",
    defaultMessage: "Activity called itself too many times without stopping.",
    defaultFixTip: "Add a 'when' check so recursive calls eventually finish.",
  },
};

export function getDefaultDiagnosticMessage(code: DiagnosticCode): string {
  return DIAGNOSTIC_MESSAGES[code].defaultMessage;
}

export function getDefaultFixTip(code: DiagnosticCode): string | undefined {
  return DIAGNOSTIC_MESSAGES[code].defaultFixTip;
}
