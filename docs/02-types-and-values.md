# 2. Types, Variables & Built-in Helpers

[← Lexical Structure](01-lexical-structure.md) · [Reference Index](README.md) · [Next: Shapes & Properties →](03-shapes-and-properties.md)

## Plain-Language Summary

Every named item in `aniproc` has a **type**—such as a visual shape, a number, a piece of text, or a collection of items. You can save numbers and text under friendly names, update them as your animation progresses with `is`, join text with `concatenate`, and perform calculations on dedicated lines using `operation` and standard math helpers.

---

## 2.1 Core Types

`aniproc` defines the following core types:

| Type | Declared With | Purpose | Example |
| :--- | :--- | :--- | :--- |
| **Shape** | `shape` | A visual geometric object placed and animated in the view (`square`, `circle`, `triangle`, `oval`). | `shape badge is circle` |
| **Group** | `group` | A composite visual object that binds shapes (or nested groups) to animate together as one unit (see [Chapter 7](07-hierarchy-and-grouping.md)). | `group car of cabin, wheel1` |
| **Point** | `point` | A named `(vertical, horizontal)` coordinate pair for placement, path vertices, and Bézier control points (see [Chapter 8](08-points-and-paths.md)). | `point apex is 20 vertical and 80 horizontal` |
| **Path** | `path` | A single-line or multi-segment straight/Bézier route for drawing and motion paths (see [Chapter 8](08-points-and-paths.md)). | `path rail is line from p1 to p2` |
| **Number** | `number` | Integer or decimal quantities (positive or negative) used for coordinates, lengths, weights, angles, and durations. | `number offset is -10.5` |
| **String** | `string` | Quoted text used for shape captions, reusable labels, or color strings (`"#12aabb"`). | `string salute is "Hello"` |
| **Collection (`set`)** | `set` | An ordered group of items for loop iteration and indexed lookup (see [Chapter 6](06-collections-and-activities.md)). | `set row of box1, box2` |

---

## 2.2 Numbers: Negatives, Decimals & Precision Bounds

- **Negative numbers**: Supported anywhere a signed quantity makes sense, including coordinates and directional movement instructions (for example, `move box -10 right` moves `box` 10 pixels in the opposite horizontal direction).
- **Decimals**: Fractional numbers written with a decimal point (e.g., `0.5`, `-12.75`, `3.14159`) are valid across variables, helpers, and properties.

> [!NOTE]
> **Precision & Numeric Bounds (JavaScript IEEE 754):**
> `aniproc` numbers follow JavaScript's standard **IEEE 754 double-precision (64-bit) floating-point** rules:
> - **Safe exact integers**: `-(2^53 - 1)` to `2^53 - 1` (`-9,007,199,254,740,991` to `9,007,199,254,740,991`, `Number.MIN_SAFE_INTEGER` to `Number.MAX_SAFE_INTEGER`).
> - **Finite magnitude range**: Up to `±1.7976931348623157e+308` (`±Number.MAX_VALUE`), with smallest positive non-zero magnitude `5e-324` (`Number.MIN_VALUE`).
> - **Decimal precision**: Approximately 15–17 significant decimal digits.

---

## 2.3 Declaring & Reassigning Variables (`is`)

`is` is the standard assignment keyword across `aniproc` for both initial declarations and later updates.

### Initial Declaration

```text
number {identifier} is {numberLiteral | $otherVar | mathHelper}
string {identifier} is {quotedString | $otherVar | concatenateHelper}
```

### Variable Reassignment

Once a variable exists, update its value on any subsequent line using `{identifier} is ...` (without repeating `number` or `string`):

```text
{identifier} is {numberLiteral | stringLiteral | $otherVar | helperCall}
```

```aniproc
number stepOffset is 10
string statusLabel is "Starting"

# Reassign to new values later in the script
stepOffset is -25
statusLabel is "Finished"
```

> [!WARNING]
> **Dynamic Type Reassignment & Undefined Behavior:**
> Reassigning an existing variable to a value of a **different type** (for example, declaring `number count is 10` and later writing `count is "Hello"`) is permitted by the language, but **can cause undefined behavior** if subsequent instructions access properties expecting the old type or pass the variable into an incompatible instruction. Keep each variable's type consistent throughout a script whenever possible.

---

## 2.4 Referencing Variables (`$` and `${}`)

Substitute a variable's current value inside instructions and conditions by prefixing its identifier with `$` or wrapping it in `${...}`:

| Form | Syntax | When to Use |
| :--- | :--- | :--- |
| **Shorthand** | `$identifier` | Anywhere a value or shape parameter is expected. |
| **Braced** | `${identifier}` | Helpful in conditions or complex lines to visually separate the variable name from surrounding words. |

```aniproc
number customNumber is 10
shape myShape is square with position $customNumber vertical

when position vertical from myShape is ${customNumber} then
	move myShape -10 up
```

---

## 2.5 Built-in Helpers

### 2.5.1 Random Number Generation (`random`)

Generates a random number (including decimals) within an explicit closed range.

#### Syntax Pattern

```text
[number] {identifier} is random from {minNumber} to {maxNumber}
```

#### Rules & Guarantees

1. **Decimals supported**: Bounds may be integers or decimals (positive or negative), and generated values can include decimal fractions. Pair with `round`, `floor`, or `ceil` (Section 2.5.4) when whole numbers are required.
2. **Inclusive bounds**: Both `{minNumber}` and `{maxNumber}` are included in the possible results (`[min, max]`).
3. **Closed ranges only**: Both `from` and `to` are required; open-ended ranges are not allowed.

```aniproc
number randomDrift is random from -5.5 to 5.5
number randomSpot is random from 10 to 20
```

---

### 2.5.2 Explicit String Concatenation (`concatenate`)

`aniproc` uses an explicit `concatenate` helper to join multiple variables or string literals using a separator string.

#### Syntax Pattern

```text
[string] {identifier} is concatenate [{val1}, {val2}, ...] with {separatorString}
```

- `[{val1}, {val2}, ...]`: Comma-separated list of variables (`$var` or identifier) or quoted string literals to join in order.
- `with {separatorString}`: Quoted string (or string variable) inserted between each pair of items (use `""` for no separator).

#### Example

```aniproc
string prefix is "Stage"
string currentStage is "Intro"
string bannerTitle is concatenate $prefix, $currentStage with ": "

shape header is square
header contains $bannerTitle # Displays "Stage: Intro"
```

---

### 2.5.3 Arithmetic Expressions (`operation of`)

**Inline math is not allowed** inside regular shape or animation instructions (for example, writing `move box (10 + 5) right` is invalid). Keeping math out of motion lines ensures animation scripts stay readable for non-technical authors.

To evaluate standard arithmetic formulas, assign the result of `operation of` to a variable:

#### Syntax Pattern

```text
[number] {identifier} is operation of {arithmeticExpression}
```

- **Supported operators**: `+` (addition), `-` (subtraction / negation), `*` (multiplication), `/` (division), `%` (remainder), and `(...)` for grouping.
- **Precedence**: Standard math precedence (`(...)` first, then `*`, `/`, `%`, then `+`, `-`).
- **Variables in expressions**: Reference numeric variables directly by identifier (or `$identifier`) inside the expression.

#### Example

```aniproc
number myVar1 is 15
number myVar2 is 4
number myVar is operation of (myVar1 + 10 * 2) - myVar2

shape marker is circle with position $myVar horizontal
```

---

### 2.5.4 Standard Math Calculation Helpers

For trigonometry, exponents, logarithms, and rounding, `aniproc` provides dedicated calculation helpers backed by standard IEEE 754 math routines:

#### Syntax Pattern

```text
[number] {identifier} is {calcHelper} of {arg1}[, {arg2}]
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
number wave is sin of 45deg
number scaledWave is operation of wave * 80
number cleanPixel is round of scaledWave
number area is pow of 12, 2
```

---

## 2.6 Automatic Type Conversion (Type Compatibility)

`aniproc` converts a value automatically **only when the source and target types are listed as compatible below** and the instruction, property, or helper expects that target type. **Every rejected or unlisted type pair must throw an explicit runtime error** ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)).

### Confirmed Conversion Rules

| Source → Target | When Triggered | Conversion Rule | Example Result |
| :--- | :--- | :--- | :--- |
| **`string` → `number`** | A `string` is used where a `number` is expected (coordinates, durations, `operation of`, math helpers, numeric comparisons) | **Numeric-first with length fallback**: if the string represents a valid number, parses it as that number; if numeric conversion is not possible, extracts the string's **character length** | `"42"` → `42`<br>`"-12.5"` → `-12.5`<br>`"Hello"` → `5`<br>`""` → `0` |
| **`number` → `string`** | A `number` is used where a `string` is expected (`contains`, `concatenate`) | Converts the number to its **decimal text representation** | `10` → `"10"`<br>`-12.5` → `"-12.5"` |
| **`set` → `number`** | A `set` collection is used where a `number` is expected | Extracts the **item count** of the collection | `set` of 3 items → `3`<br>empty `set` → `0` |
| **`set` → `string`** | A `set` collection is used where a `string` is expected (`contains`, `concatenate`) | Converts each element to a `string` (using compatible item → `string` rules) and joins them with `", "` | `set` of `"A", "B"` → `"A, B"`<br>empty `set` → `""` |
| **`shape` → `point`** | A `shape` is used where a `point` is expected (see [Chapter 8 §8.1](08-points-and-paths.md#81-named-points-point)) | Extracts the shape's current `(vertical, horizontal)` `position` and creates a new **`point`** *(throws a runtime error if `none position`)* | `box` at `(40, 120)` → `point` `(40 vertical, 120 horizontal)` |
| **`point` → `set`** | A `point` is used where a `set` collection is expected (`while ... in`, `get {index} item from`) | Splits the `point` into a 2-item numeric `set` ordered **`[vertical, horizontal]`** | `point` `(40, 120)` → `set` of `40, 120` |
| **`point` → `string`** | A `point` is used where a `string` is expected (`contains`, `concatenate`) | Formats the coordinate pair as **`"({vertical}, {horizontal})"`** | `point` `(40, 120)` → `"(40, 120)"` |

> [!NOTE]
> **Two-step `string` → `number` rule:**
> Numeric strings such as `"42"` or `"-3.5"` convert directly to their numeric value (`42`, `-3.5`). Non-numeric strings such as `"Welcome"` cannot be parsed as numbers, so `aniproc` falls back to their character count (`7`). Note that an empty or whitespace-only string (`""`) falls back to its character count (`0` for `""`).

### Examples

```aniproc
# 1. string -> number (numeric parse first, character-length fallback second)
string numericText is "25"
string wordText is "Hello"
number parsedShift is operation of $numericText + 5 # 25 + 5 = 30
number lengthShift is operation of $wordText * 10 # 5 * 10 = 50

# 2. number -> string, set -> number, and set -> string
set stages of "Plan", "Draw", "Animate"
number totalStages is operation of $stages + 0 # 3 items
string summary is concatenate "Total", $totalStages, $stages with ": "
shape card is square with position 80 vertical and 120 horizontal
card contains $summary # Displays "Total: 3: Plan, Draw, Animate"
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
| **`point`** | ❌ Runtime Error | `"(v, h)"` text | `[vertical, horizontal]` | ❌ Runtime Error | ❌ Runtime Error | — | ❌ Runtime Error |
| **`path`** | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | ❌ Runtime Error | — |

### Key Rejection Reasons

| Rejected Conversion | Reason |
| :--- | :--- |
| **`shape` → `string`** | Shapes do not implicitly convert to text; store or reference label strings in `string` variables instead. |
| **`shape` → `number` / `path` → `number`** | Ambiguous across multiple numeric properties (`size width`, `size height`, `orientation`, geometry, arc `length`); read the specific property with `from` instead. |
| **Single `number` / `string` / `shape` → `set`** | Single scalars and shapes are never implicitly wrapped into collections; declare a `set ... of` explicitly. |
| **Anything → `shape` / `path` / `group`** | Visual and composite objects must always be created explicitly via `shape`, `path`, or `group` declarations. |
| **`number` / `string` / `set` → `point`** | Cannot synthesize a 2D `(vertical, horizontal)` coordinate pair from a scalar or arbitrary collection. |
| **Hidden `shape` (`none position`) → `point`** | No active canvas position exists to extract. |
| **Any `group` conversion (`group` ↔ anything)** | Composite groups *(see [Chapter 7](07-hierarchy-and-grouping.md))* never implicitly cast to or from other types. |

### Explicitly Out of Scope

- **Explicit Type Casting**: Manual cast functions or conversion operators (such as `string(10)` or `10 as string`) are **out of scope** by design.
