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

> [!TIP]
> Looking to loop through a list of shapes or values? See `while {item} in {collection}` in [Chapter 6: Collections & Activities](06-collections-and-activities.md#62-iterating-over-a-collection-while--in).

---

## 5.6 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **`and` / `or` Precedence** | `[Pending]` | Define evaluation order when `and` and `or` appear in the same condition without grouping. |
| **`else when` Chaining** | `[Pending]` | Confirm whether multi-branch `else when {condition} then` is supported on one line or requires nested indentation. |
| **Implicit Subject in Loops** | `[Pending]` | Confirm whether `from {shape}` is always required or can be omitted when a single shape is in context. |
| **Infinite Loop Safeguard** | `[Pending]` | Define maximum step/frame limit when a `while` loop condition never becomes false (or contains zero-duration instructions). |
