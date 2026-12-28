# 2. Types, Variables & Built-in Helpers

[← Lexical Structure](01-lexical-structure.md) · [Reference Index](README.md) · [Next: Shapes & Properties →](03-shapes-and-properties.md)

## Plain-Language Summary

Every named item in `aniproc` has a **type**—such as a visual shape, a number, a piece of text, or a collection of items. You can save numbers and text under friendly names, update them as your animation progresses with `is`, join text with `concatenate`, and perform calculations on dedicated lines using `operation` and standard math helpers.

---

## 2.1 Core Types

`aniproc` defines the following core types:

| Type | Declared With | Purpose | Example |
| :--- | :--- | :--- | :--- |
| **Shape** | `shape` | A visual geometric object placed and animated in the view (`square`, `rectangle`, `circle`, `triangle`, `oval`). | `shape Badge is circle` |
| **Group** | `group` | A composite visual object that binds shapes (or nested groups) to animate together as one unit (see [Chapter 7](07-hierarchy-and-grouping.md)). | `group Car of Cabin, Wheel1` |
| **Point** | `point` | A named `(horizontal, vertical)` coordinate pair (with mandatory parentheses) for placement, path vertices, and Bézier control points (see [Chapter 8](08-points-and-paths.md)). | `point Apex is (80, 20)` |
| **Path** | `path` | A single-line or multi-segment straight/Bézier route for drawing and motion paths (see [Chapter 8](08-points-and-paths.md)). | `path Rail is line from P1 to P2` |
| **Number** | `number` | Integer or decimal quantities (positive or negative) used for coordinates, lengths, weights, angles, and durations. | `number Offset is -10.5` |
| **String** | `string` | Quoted text used for shape captions, reusable labels, or color strings (`"#12aabb"`). | `string Salute is "Hello"` |
| **Collection (`set`)** | `set` | An ordered group of items for loop iteration and indexed lookup (see [Chapter 6](06-collections-and-activities.md)). | `set Row of Box1, Box2` |

---

## 2.2 Numbers: Negatives, Decimals & Precision Bounds

- **Negative numbers**: Supported anywhere a signed quantity makes sense, including coordinates and directional movement instructions (for example, `move Box -10 right` moves `Box` 10 pixels in the opposite horizontal direction).
- **Decimals**: Fractional numbers written with a decimal point (e.g., `0.5`, `-12.75`, `3.14159`) are valid across variables, helpers, and properties.

> [!NOTE]
> **Precision, Numeric Bounds & Exact Comparisons (JavaScript IEEE 754):**
> `aniproc` numbers follow JavaScript's standard **IEEE 754 double-precision (64-bit) floating-point** rules:
> - **Safe exact integers**: `-(2^53 - 1)` to `2^53 - 1` (`-9,007,199,254,740,991` to `9,007,199,254,740,991`, `Number.MIN_SAFE_INTEGER` to `Number.MAX_SAFE_INTEGER`).
> - **Finite magnitude range**: Up to `±1.7976931348623157e+308` (`±Number.MAX_VALUE`), with smallest positive non-zero magnitude `5e-324` (`Number.MIN_VALUE`).
> - **Decimal precision & `is` equality**: Approximately 15–17 significant decimal digits. Because `when` / `while` comparisons ([Chapter 5 §5.2](05-control-flow.md#52-comparison--negation-operators)) compare raw IEEE 754 floating-point values directly (`===`, without hidden epsilon rounding), binary decimal arithmetic such as `operation of 0.1 + 0.2` (`0.30000000000000004`) is not strictly equal to `0.3`. Use `round` (Section 2.5.4) or relational range checks (`is greater than` / `is less than`) when checking calculated decimals.

---

## 2.3 Declaring & Reassigning Variables (`is`)

`is` is the standard assignment keyword across `aniproc` for both initial declarations and later updates. Every variable `{Identifier}` must begin with an uppercase letter (`[A-Z][A-Za-z0-9_]*`; see [Chapter 1 §1.4](01-lexical-structure.md#14-identifiers-custom-names)).

### Initial Declaration

```text
number {Identifier} is {numberLiteral | $OtherVar | mathHelper | getExpression}
string {Identifier} is {quotedString | $OtherVar | concatenateHelper | getExpression}
{shape | group | point | path} {Identifier} is get {index} item from {SetIdentifier}
```

*(Note: Declaring a variable with `get {index} item from {SetIdentifier}` uses **1-based indexing** and binds `{Identifier}` **by reference** to the existing element stored at that collection position; see [Chapter 6 §6.4](06-collections-and-activities.md#64-reading--replacing-items-by-position-get-item).)*

### Variable Reassignment & Scoping Rules (Mutation Only, Never Local Creation)

Once a variable exists, update its value on any subsequent line using `{Identifier} is ...` (without repeating the type keyword):

```text
{Identifier} is {numberLiteral | stringLiteral | $OtherVar | helperCall | getExpression}
```

- **Global declarations only**: Typed variable and element declarations (`number`, `string`, `shape`, `group`, `point`, `path`, `set`) create bindings in the main script scope and **cannot be declared locally inside an `activity`** ([Chapter 6 §6.5](06-collections-and-activities.md#65-activities-activity-and-do)).
- **Mutation, never local creation**: Writing `{Identifier} is ...` inside an `activity`, `when`, `else`, or `while` block **always mutates an existing variable** (either an `activity` parameter passed by reference or an outer script variable). If `{Identifier}` has not been declared, playback stops with an explicit runtime error rather than creating a local variable.
- **Sole local-variable exception (`while ... in`)**: Across the entire language, **only `while {Item} in {Set}`** creates a block-local variable (`{Item}`), scoped strictly to that loop body and bound by reference to each collection item ([Chapter 6 §6.2](06-collections-and-activities.md#62-iterating-over-a-collection-while--in)).

```aniproc
number StepOffset is 10
string StatusLabel is "Starting"

# Reassign (mutate) existing variables later in the script
StepOffset is -25
StatusLabel is "Finished"
```

> [!WARNING]
> **Dynamic Type Reassignment & Undefined Behavior:**
> Reassigning an existing variable to a value of a **different type** (for example, declaring `number Count is 10` and later writing `Count is "Hello"`) is permitted by the language, but **can cause undefined behavior** if subsequent instructions access properties expecting the old type or pass the variable into an incompatible instruction. Keep each variable's type consistent throughout a script whenever possible.

---

## 2.4 Referencing Variables (`$` and `${}`)

Substitute a variable's current value inside instructions and conditions by prefixing its initial-uppercase identifier with `$` or wrapping it in `${...}`:

| Form | Syntax | When to Use |
| :--- | :--- | :--- |
| **Shorthand** | `$Identifier` | Anywhere a value or shape parameter is expected. |
| **Braced** | `${Identifier}` | Helpful in conditions or complex lines to visually separate the variable name from surrounding words. |

```aniproc
number CustomNumber is 10
shape MyShape is square with position at (current, $CustomNumber)

when position vertical from MyShape is ${CustomNumber} then
	move MyShape -10 up
```

---

## 2.5 Built-in Helpers

### 2.5.1 Random Number Generation (`random`)

Generates a random number (including decimals) within an explicit closed range.

#### Syntax Pattern

```text
[number] {Identifier} is random from {minNumber} to {maxNumber}
```

#### Rules & Guarantees

1. **Decimals supported**: Bounds may be integers or decimals (positive or negative), and generated values can include decimal fractions. Pair with `round`, `floor`, or `ceil` (Section 2.5.4) when whole numbers are required.
2. **Inclusive bounds**: Both `{minNumber}` and `{maxNumber}` are included in the possible results (`[min, max]`).
3. **Closed ranges only**: Both `from` and `to` are required; open-ended ranges are not allowed.

```aniproc
number RandomDrift is random from -5.5 to 5.5
number RandomSpot is random from 10 to 20
```

---

### 2.5.2 Explicit String Concatenation (`concatenate`)

`aniproc` uses an explicit `concatenate` helper to join multiple variables or string literals using a separator string.

#### Syntax Pattern

```text
[string] {Identifier} is concatenate [{val1}, {val2}, ...] with {separatorString}
```

- `[{val1}, {val2}, ...]`: Comma-separated list of variables (`$Var` or initial-uppercase identifier) or quoted string literals to join in order.
- `with {separatorString}`: Quoted string (or string variable) inserted between each pair of items (use `""` for no separator).

#### Example

```aniproc
string Prefix is "Stage"
string CurrentStage is "Intro"
string BannerTitle is concatenate $Prefix, $CurrentStage with ": "

shape Header is square
Header contains $BannerTitle # Displays "Stage: Intro"
```

---

### 2.5.3 Arithmetic Expressions (`operation of`)

**Inline math is not allowed** inside regular shape or animation instructions (for example, writing `move Box (10 + 5) right` is invalid). Keeping math out of motion lines ensures animation scripts stay readable for non-technical authors.

To evaluate standard arithmetic formulas, assign the result of `operation of` to a variable:

#### Syntax Pattern

```text
[number] {Identifier} is operation of {arithmeticExpression}
```

- **Supported operators**: `+` (addition), `-` (subtraction / negation), `*` (multiplication), `/` (division), `%` (remainder), and `(...)` for grouping.
- **Precedence**: Standard math precedence (`(...)` first, then `*`, `/`, `%`, then `+`, `-`).
- **Variables in expressions**: Reference numeric variables directly by their initial-uppercase identifier (or `$Identifier`) inside the expression—because variables always start with `A-Z`, names like `Min` or `Size` never collide with lowercase helpers or properties.
- **Pure numbers only (no `percent` or unit suffixes)**: `percent`, time units (`milliseconds`, `seconds`, `minutes`), and angle suffixes (`deg`, `rad`) are **not allowed** inside `operation of` arithmetic formulas (nor inside `min`, `max`, `pow`, `sqrt`, `log`, `log10`, `abs`, `round`, `floor`, `ceil`; trigonometry helpers `sin`, `cos`, `tan` accept `deg`, `rad`, or numeric radians—see Section 2.5.4 and [Chapter 8 §8.2](08-points-and-paths.md#82-general-percent-unit)).

#### Example

```aniproc
number MyVar1 is 15
number MyVar2 is 4
number MyVar is operation of (MyVar1 + 10 * 2) - MyVar2

shape Marker is circle with position at ($MyVar, current)
```

---

### 2.5.4 Standard Math Calculation Helpers

For trigonometry, exponents, logarithms, and rounding, `aniproc` provides dedicated calculation helpers backed by standard IEEE 754 math routines:

#### Syntax Pattern

```text
[number] {Identifier} is {calcHelper} of {arg1}[, {arg2}]
```

| Helper | Syntax | Description |
| :--- | :--- | :--- |
| **`sin`** | `sin of {angle}` | Sine of `{angle}` (accepts `deg`, `rad`, or a plain numeric radian value) |
| **`cos`** | `cos of {angle}` | Cosine of `{angle}` (accepts `deg`, `rad`, or numeric radians) |
| **`tan`** | `tan of {angle}` | Tangent of `{angle}` (accepts `deg`, `rad`, or numeric radians) |
| **`pow`** | `pow of {base}, {exponent}` | Raises `{base}` to `{exponent}` ($\text{base}^{\text{exponent}}$) |
| **`sqrt`** | `sqrt of {value}` | Square root of `{value}` |
| **`log`** | `log of {value}` | Natural logarithm ($\ln$) of `{value}` |
| **`log10`** | `log10 of {value}` | Base-10 logarithm of `{value}` |
| **`abs`** | `abs of {value}` | Absolute (non-negative) value |
| **`round`** | `round of {value}` | Rounds to the nearest whole integer |
| **`floor`** | `floor of {value}` | Rounds down toward negative infinity |
| **`ceil`** | `ceil of {value}` | Rounds up toward positive infinity |
| **`min`** | `min of [{v1}, {v2}, ...]` | Smallest value from the list |
| **`max`** | `max of [{v1}, {v2}, ...]` | Largest value from the list |

#### Example

```aniproc
number Wave is sin of 45deg
number ScaledWave is operation of Wave * 80
number CleanPixel is round of ScaledWave
number Area is pow of 12, 2
```

---

## 2.6 Automatic Type Conversion (Type Compatibility)

`aniproc` converts a value automatically **only when the source and target types are listed as compatible below** and the instruction, property, comparison, or helper expects that target type. **Every rejected or unlisted type pair must throw an explicit runtime error** ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)).

### Confirmed Conversion Rules

| Source → Target | When Triggered | Conversion Rule | Example Result |
| :--- | :--- | :--- | :--- |
| **`string` → `number`** | A `string` is used where a `number` is expected (coordinates, durations, `operation of`, math helpers, numeric `is` / `greater` / `less` comparisons) | **Numeric-first with length fallback**: if the string represents a valid number, parses it as that number; if numeric conversion is not possible, extracts the string's **character length** | `"42"` → `42`<br>`"-12.5"` → `-12.5`<br>`"Hello"` → `5`<br>`""` → `0` |
| **`number` → `string`** | A `number` is used where a `string` is expected (`contains`, `concatenate`) | Converts the number to its **decimal text representation** | `10` → `"10"`<br>`-12.5` → `"-12.5"` |
| **`set` → `number`** | A `set` collection is used where a `number` is expected (including numeric comparisons) | Extracts the **item count** of the collection | `set` of 3 items → `3`<br>empty `set` → `0` |
| **`set` → `string`** | A `set` collection is used where a `string` is expected (`contains`, `concatenate`) | Converts each element to a `string` (using compatible item → `string` rules) and joins them with `", "` | `set` of `"A", "B"` → `"A, B"`<br>empty `set` → `""` |
| **`shape` → `point`** | A `shape` is used where a `point` is expected (see [Chapter 8 §8.1](08-points-and-paths.md#81-named-points--horizontal-vertical-coordinates-point-current)) | Extracts the shape's current `(horizontal, vertical)` `position` and creates a new **`point`** *(throws a runtime error if `none position`; when referenced directly inside a `path` step, subtracts the path's `position` so the step lands on the shape—see [Chapter 8 §8.3.2](08-points-and-paths.md#832-multi-segment-path-tab-indented-block))* | `Box` at `(120, 40)` → `point` `(120, 40)` |
| **`point` → `set`** | A `point` is used where a `set` collection is expected (`while ... in`, `get {index} item from`) | Splits the `point` into a 2-item, 1-based numeric `set` ordered **`[horizontal, vertical]`** (`item 1` = `horizontal`, `item 2` = `vertical`) | `point` `(120, 40)` → `set` of `120, 40` |
| **`point` → `string`** | A `point` is used where a `string` is expected (`contains`, `concatenate`) | Formats the coordinate pair as **`"({horizontal}, {vertical})"`** | `point` `(120, 40)` → `"(120, 40)"` |

> [!NOTE]
> **Two-step `string` → `number` rule (and mixed-type `is` comparisons):**
> Numeric strings such as `"42"` or `"-3.5"` convert directly to their numeric value (`42`, `-3.5`). Non-numeric strings such as `"Welcome"` cannot be parsed as numbers, so `aniproc` falls back to their character count (`7`; an empty string `""` converts to `0`).
> Because `when` and `while` conditions apply this same conversion table when comparing a `string` to a `number` ([Chapter 5 §5.2](05-control-flow.md#52-comparison--negation-operators)), checking `"Hello" is 5` converts `"Hello"` to its 5-character length and evaluates to **`true`**. Always compare text variables against quoted strings (`$WordText is "5"` or `$WordText is "Hello"`) when checking text content rather than string length.

### Examples

```aniproc
# 1. string -> number (numeric parse first, character-length fallback second)
string NumericText is "25"
string WordText is "Hello"
number ParsedShift is operation of $NumericText + 5 # 25 + 5 = 30
number LengthShift is operation of $WordText * 10 # 5 * 10 = 50

# 2. number -> string, set -> number, and set -> string
set Stages of "Plan", "Draw", "Animate"
number TotalStages is operation of $Stages + 0 # 3 items
string Summary is concatenate "Total", $TotalStages, $Stages with ": "
shape Card is square with position at (120, 80)
Card contains $Summary # Displays "Total: 3: Plan, Draw, Animate"
```

### Type Compatibility Matrix Reference

The matrix below is the complete reference of allowed automatic conversions across all core types (`number`, `string`, `set`, `shape`, `group`, `point`, `path`). Every cell marked **`❌ Runtime Error`** is incompatible and must halt playback with an explicit runtime error:

| Source ↓ \ Target → | `number` | `string` | `set` | `shape` | `group` | `point` | `path` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`number`** | — | Decimal text (`"10"`) | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error |
| **`string`** | Parse number, else char length | — | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error |
| **`set`** | Item count | `", "`-joined text | — | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error |
| **`shape`** | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | — | ❌ Runtime Error | Active `position` snapshot *(error if `none`)* | ❌ Runtime Error |
| **`group`** | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | — | ❌ Runtime Error | ❌ Runtime Error |
| **`point`** | ❌ Runtime Error | `"(h, v)"` text | `[horizontal, vertical]` | ❌ Runtime Error | ❌ Runtime Error | — | ❌ Runtime Error |
| **`path`** | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | — |

### Key Rejection Reasons

| Rejected Conversion | Reason |
| :--- | :--- |
| **`shape` → `string`** | Shapes do not implicitly convert to text; store or reference label strings in `string` variables instead. |
| **`shape` → `number` / `path` → `number`** | Ambiguous across multiple numeric properties (`size width`, `size height`, `orientation`, geometry, arc `length`); read the specific property with `from` instead. |
| **Single `number` / `string` / `shape` → `set`** | Single scalars and shapes are never implicitly wrapped into collections; declare a `set ... of` explicitly. |
| **Anything → `shape` / `path` / `group`** | Visual and composite objects must always be created explicitly via `shape`, `path`, or `group` declarations. |
| **`number` / `string` / `set` → `point`** | Cannot synthesize a 2D `(horizontal, vertical)` coordinate pair from a scalar or arbitrary collection. |
| **Hidden `shape` (`none position`) → `point`** | No active canvas position exists to extract. |
| **Any `group` conversion (`group` ↔ anything)** | Composite groups *(see [Chapter 7](07-hierarchy-and-grouping.md))* never implicitly cast to or from other types. |

### Explicitly Out of Scope

- **Explicit Type Casting**: Manual cast functions or conversion operators (such as `string(10)` or `10 as string`) are **out of scope** by design.
