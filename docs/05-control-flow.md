# 5. Expressions & Control Flow

[← Animations & Transitions](04-animations.md) · [Reference Index](README.md) · [Next: Collections & Activities →](06-collections-and-activities.md)

## Plain-Language Summary

Control flow lets an animation react to what is on screen. You can tell `aniproc` to perform steps **only when** a condition is true (`when ... then ... else`), or to **keep repeating** a block of steps as long as a condition holds (`while`).

---

## 5.1 Reading Shape Properties (`from`)

To inspect a shape's current property inside a condition, name the property (and sub-property, if any) followed by `from {ShapeIdentifier}`:

### Syntax Pattern

```text
{propertyGroup} [{subProperty}] from {ShapeIdentifier}
```

### Examples

```text
position vertical from MyShape
position horizontal from MyShape
horizontal from MyPoint
size width from Banner
orientation from Dial
```

> [!NOTE]
> `horizontal` and `vertical` are used **exclusively for reading coordinates** via `from` (on `position` or on a `point`). Setting positions always uses `position at ({horizontal}, {vertical})` or a named `point` ([Chapter 3 §3.5](03-shapes-and-properties.md#35-assigning-properties-with-and-have)).

### When `from` Can Be Omitted

- **Required for property access**: Whenever a condition reads a shape (or point) property, `from {Identifier}` must name the owner of that property.
- **Omitted when no property is accessed**: If a check does not read a property (for example, comparing plain `number` or `string` variables), there is nothing to take the value *from*, so `from` is left out. Because user-defined variables always begin with an uppercase letter (`[A-Z][A-Za-z0-9_]*`), bare variable reads like `when Lap is less than ${MaxLaps}` or `when Size is 10` never collide with lowercase property names like `size` or `position`.

```aniproc
number Lap is 3
number MaxLaps is 5

# No property access: no 'from'
when Lap is less than ${MaxLaps} then
	move Runner 10 right

# Property access: 'from' is required
when position horizontal from Runner is greater than 200 then
	move Runner 200 left
```

---

## 5.2 Comparison & Negation Operators

Conditions in `aniproc` read like natural English phrases built around the `is` keyword:

| Check | Syntax Pattern | Meaning |
| :--- | :--- | :--- |
| **Equal to** | `{left} is {right}` | True when both sides match |
| **Not equal / Negated** | `{left} is not {right}` | Negates the check (`not` always follows `is`) |
| **Greater than** | `{left} is greater than {right}` | True when `{left}` > `{right}` |
| **Less than** | `{left} is less than {right}` | True when `{left}` < `{right}` |
| **Greater than or equal** | `{left} is greater or equals than {right}` | True when `{left}` ≥ `{right}` |
| **Less than or equal** | `{left} is less or equals than {right}` | True when `{left}` ≤ `{right}` |

> [!NOTE]
> **`not` placement rule:** `not` always comes immediately after `is` (for example, `is not 0` or `is not greater than 100`).

### Technical Notes: Equality, Type Conversion & Floating-Point Precision

Comparisons preserve `aniproc`'s standard **JavaScript IEEE 754 numeric rules** ([Chapter 2 §2.2](02-types-and-values.md#22-numbers-negatives-decimals--precision-bounds)) and **Automatic Type Conversion Matrix** ([Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility)):

1. **Mixed-type `is` / `is not` checks invoke §2.6 conversions**:
   - **`string` vs. `number`**: Converts the `string` to a `number` using §2.6's numeric-first, character-length fallback rule. Consequently, `"42" is 42` evaluates to `true` (numeric parse), **and `"Hello" is 5` also evaluates to `true`** (because `"Hello"` cannot parse as a number and falls back to its 5-character length). Always compare text variables against quoted string literals (`$Label is "5"` or `$Label is "Hello"`) when testing text content.
   - **`set` vs. `number`**: Converts the `set` to its item count (`$Cards is 3` is `true` when `Cards` has 3 items; `$Cards is 0` checks whether `Cards` is empty).
   - **`shape` vs. `point`**: Snapshots the visible shape's active `(horizontal, vertical)` `position` and compares both coordinates (throws a runtime error if the shape has `none position`).
   - **Incompatible mixed types**: Unlisted pairs (such as `$Box is 5` or `$Group is "Title"`) halt playback with an explicit runtime error.
2. **Same-type `is` / `is not` checks**:
   - **`number` vs. `number` (IEEE 754 precision)**: Uses exact IEEE 754 double-precision equality (`===`) with no hidden epsilon tolerance. Because binary decimal arithmetic like `operation of 0.1 + 0.2` yields `0.30000000000000004`, exact `is 0.3` checks on calculated decimals can evaluate to `false`—apply `round` ([Chapter 2 §2.5.4](02-types-and-values.md#254-standard-math-calculation-helpers)) or use `is greater than` / `is less than` bounds instead.
   - **`string` vs. `string` (including color strings)**: Compares exact case-sensitive characters. Color strings are **not** normalized across formats or capitalization (`"#ff0000"` does not equal `"#FF0000"` or `"rgb(255, 0, 0)"`), so keep a consistent color format when checking colors in `when` / `while`.
   - **`point` vs. `point`**: Evaluates to `true` when both `horizontal` and `vertical` coordinates match.
   - **`shape`, `group`, `path`, or `set` of the same type**: Checks whether both identifiers reference the exact same object *(for viewport layer checks such as `when Box1 is back from Box2`, see [Chapter 7 §7.1.3](07-hierarchy-and-grouping.md#713-front-and-back-as-shape-properties-with-have-and-conditions))*.
3. **Relational operators (`greater`, `less`, `or equals`) are strictly numeric**:
   - Both operands are evaluated as `number`s via Chapter 2 §2.6 (`number` directly, `string` via numeric parse or character length, `set` via item count). Passing a type that cannot convert to `number` (`shape`, `group`, `point`, or `path`) throws an explicit runtime error.

---

## 5.3 Combining Multiple Checks (`and`, `or`)

You can chain two or more logical checks together in a single condition:

- **`and`**: Every connected check must be true.
- **`or`**: At least one connected check must be true.

### Evaluation Order (Strictly Left to Right)

- `and` and `or` have **equal precedence** and are always evaluated **from left to right**, in the order they are written.
- **Grouping is not allowed**: Parentheses or other grouping symbols cannot be used to change the order inside a condition.

For example, `A or B and C` is evaluated as "(`A or B`), then `and C`", never as "`A or` (`B and C`)".

> [!TIP]
> If you need a different order, split the logic across nested `when` blocks (see Section 5.4), or calculate parts of it into variables first.

```aniproc
when position vertical from Box is 10 and position horizontal from Box is 20 then
	move Box 30 down
```

---

## 5.4 Conditional Branching (`when ... then ... else`)

Runs an indented block of instructions when a condition is met, with an optional `else` block when it is not. (`when` and `else` blocks share the script's scope: reassignments with `is` mutate existing variables rather than creating block-local variables; see [Chapter 2 §2.3](02-types-and-values.md#variable-reassignment--scoping-rules-mutation-only-never-local-creation).)

### Syntax Pattern

```text
when {condition} then
	{indentedInstructions}
else
	{indentedInstructions}
```

### Example

```aniproc
number CustomNumber is 10
shape MyShape is square with position at (current, $CustomNumber)
shape MyFirstShape is circle
shape MySecondShape is circle

when position vertical from MyShape is ${CustomNumber} then
	move MySecondShape 10 left
else
	move MyFirstShape 10 up
```

### Multiple Branches (Nested Indentation)

A single-line `else when` form does not exist. To check another condition, place a new `when` **inside** the `else` block, indented one more tab:

```aniproc
when position horizontal from Ball is less than 100 then
	recolor Ball background "#22c55e"
else
	when position horizontal from Ball is less than 200 then
		recolor Ball background "#f59e0b"
	else
		recolor Ball background "#ef4444"
```

---

## 5.5 Conditional Loops (`while`)

Repeats an indented block of instructions as long as `{condition}` evaluates to true. Once the condition is no longer met, execution continues after the indented block.

### Syntax Pattern

```text
while {condition}
	{indentedInstructions}
```

### Example

```aniproc
number CustomNumber is 10
shape MyShape is square with position at (current, 50)
shape Runner is circle

while position vertical from MyShape is greater or equals than ${CustomNumber}
	move MyShape 10 up
	move Runner 10 left
```

### Infinite Loops & Empty Blocks

- **Infinite loops are allowed**: A `while` loop whose condition never becomes false keeps running for as long as the animation plays. This is useful for endless effects such as a spinning loader or a bouncing ball.
- **Empty blocks are not allowed**: Every `while`, `when`, and `else` block must contain **at least one** indented instruction. A block header with zero instructions under it is invalid.

```aniproc
# Endless spinner: valid
while orientation from Loader is greater or equals than 0
	rotate Loader 360deg right in 1 seconds
```

> [!WARNING]
> **Infinite loops never end on their own (zero-time freeze protection):**
> Any line written after an infinite `while` block is never reached, so place infinite loops at the end of a script. Always include at least one blocking timed step (a non-`async` animation with duration `> 0` or a positive `wait`) inside an endless loop: if a `while` loop executes more than **`10,000` consecutive zero-time iterations** in a single frame (made only of instant instructions, `async` launches without `wait`, or `in 0 seconds` / `wait 0 seconds`), the engine halts playback safely with an explicit runtime error rather than freezing Obsidian ([Chapter 9 §9.4 & §9.7.2](09-execution-model.md#94-pauses--synchronization-wait)).

> [!TIP]
> Looking to loop through a list of shapes or values? See `while {Item} in {Collection}` in [Chapter 6: Collections & Activities](06-collections-and-activities.md#62-iterating-over-a-collection-while--in)—the **only** block construct in `aniproc` that creates a local loop variable.

---

## 5.6 Summary of Control-Flow Rules

| Rule | Specification |
| :--- | :--- |
| **`and` / `or` order** | Always left to right, equal precedence. Grouping is not allowed. |
| **Multiple branches** | No `else when`. Use a nested `when` inside `else`, one tab deeper. |
| **`from {Shape}`** | Required when reading a property; omitted when no property is accessed. |
| **Comparisons (`is`, `greater`, `less`)** | Keep IEEE 754 float semantics and §2.6 conversions (`"Hello" is 5` → `true`; color strings compare exact text). |
| **Block variable scoping** | `when`, `else`, and conditional `while` mutate existing outer variables (never local creation). |
| **Infinite loops** | Allowed. Lines after them are never reached. Must advance time (> `10,000` consecutive zero-time iterations in one frame throws a runtime error). |
| **Empty blocks** | Not allowed. Every block needs at least one instruction. |
