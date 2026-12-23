# 5. Expressions & Control Flow

[← Animations & Transitions](04-animations.md) · [Reference Index](README.md) · [Next: Collections & Activities →](06-collections-and-activities.md)

## Plain-Language Summary

Control flow lets an animation react to what is on screen. You can tell `aniproc` to perform steps **only when** a condition is true (`when ... then ... else`), or to **keep repeating** a block of steps as long as a condition holds (`while`).

---

## 5.1 Reading Shape Properties (`from`)

To inspect a shape's current property inside a condition, name the property (and sub-property, if any) followed by `from {shapeIdentifier}`:

### Syntax Pattern

```text
{propertyGroup} [{subProperty}] from {shapeIdentifier}
```

### Examples

```text
position vertical from myShape
size width from banner
orientation from dial
```

### When `from` Can Be Omitted

- **Required for property access**: Whenever a condition reads a shape (or point) property, `from {identifier}` must name the owner of that property.
- **Omitted when no property is accessed**: If a check does not read a property (for example, comparing plain `number` or `string` variables), there is nothing to take the value *from*, so `from` is left out.

```aniproc
number lap is 3
number maxLaps is 5

# No property access: no 'from'
when lap is less than ${maxLaps} then
	move runner 10 right

# Property access: 'from' is required
when position horizontal from runner is greater than 200 then
	move runner 200 left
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
when position vertical from box is 10 and position horizontal from box is 20 then
	move box 30 down
```

---

## 5.4 Conditional Branching (`when ... then ... else`)

Runs an indented block of instructions when a condition is met, with an optional `else` block when it is not.

### Syntax Pattern

```text
when {condition} then
	{indentedInstructions}
else
	{indentedInstructions}
```

### Example

```aniproc
number customNumber is 10
shape myShape is square with position $customNumber vertical
shape myFirstShape is circle
shape mySecondShape is circle

when position vertical from myShape is ${customNumber} then
	move mySecondShape 10 left
else
	move myFirstShape 10 up
```

### Multiple Branches (Nested Indentation)

A single-line `else when` form does not exist. To check another condition, place a new `when` **inside** the `else` block, indented one more tab:

```aniproc
when position horizontal from ball is less than 100 then
	recolor ball background "#22c55e"
else
	when position horizontal from ball is less than 200 then
		recolor ball background "#f59e0b"
	else
		recolor ball background "#ef4444"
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
number customNumber is 10
shape myShape is square with position 50 vertical
shape runner is circle

while position vertical from myShape is greater or equals than ${customNumber}
	move myShape 10 up
	move runner 10 left
```

### Infinite Loops & Empty Blocks

- **Infinite loops are allowed**: A `while` loop whose condition never becomes false keeps running for as long as the animation plays. This is useful for endless effects such as a spinning loader or a bouncing ball.
- **Empty blocks are not allowed**: Every `while`, `when`, and `else` block must contain **at least one** indented instruction. A block header with zero instructions under it is invalid.

```aniproc
# Endless spinner: valid
while orientation from loader is greater or equals than 0
	rotate loader 360deg right in 1 seconds
```

> [!WARNING]
> **Infinite loops never end on their own.** Any line written after an infinite `while` block is never reached, so place infinite loops at the end of a script. Also make sure an infinite loop contains at least one blocking timed step (such as a non-`async` `move` / `rotate` or a positive `wait` duration): a loop made only of instant instructions (`have`, `is`, `contains`), `async` animations without `wait`, or `wait 0 seconds` repeats without waiting for time to pass and can freeze the view.

> [!TIP]
> Looking to loop through a list of shapes or values? See `while {item} in {collection}` in [Chapter 6: Collections & Activities](06-collections-and-activities.md#62-iterating-over-a-collection-while--in).

---

## 5.6 Summary of Control-Flow Rules

| Rule | Specification |
| :--- | :--- |
| **`and` / `or` order** | Always left to right, equal precedence. Grouping is not allowed. |
| **Multiple branches** | No `else when`. Use a nested `when` inside `else`, one tab deeper. |
| **`from {shape}`** | Required when reading a property; omitted when no property is accessed. |
| **Infinite loops** | Allowed. Lines after them are never reached. Must contain at least one non-`async` timed animation or positive `wait`. |
| **Empty blocks** | Not allowed. Every block needs at least one instruction. |
