# 2. Types, Variables & Built-in Helpers

[← Lexical Structure](01-lexical-structure.md) · [Reference Index](README.md) · [Next: Shapes & Properties →](03-shapes-and-properties.md)

## Plain-Language Summary

Every named item in `aniproc` has a **type**—such as a visual shape, a number, a piece of text, or a collection of items. You can store numbers and text under friendly names and reuse them across multiple shapes, conditions, and animations.

---

## 2.1 Core Types

`aniproc` defines three primary value types, plus collections for grouping them:

| Type | Declared With | Purpose | Example |
| :--- | :--- | :--- | :--- |
| **Shape** | `shape` | A visual geometric object placed and animated in the view (`square`, `circle`, `triangle`, `oval`). | `shape badge is circle` |
| **Number** | `number` | Numeric quantities used for positions, lengths, weights, counts, and random values. | `number startY is 10` |
| **String** | `string` | Quoted text used for shape captions or reusable text values. | `string salute is "Hello"` |
| **Collection (`set`)** | `set` | An ordered group of shapes, numbers, or strings for loop iteration (see [Chapter 6](06-collections-and-activities.md)). | `set row of box1, box2` |

---

## 2.2 Declaring Numbers and Strings

### Syntax Pattern

```text
number {identifier} is {numberExpression}
string {identifier} is {quotedString}
```

### Examples

```aniproc
number customNumber is 10
string salute is "Hello"
```

---

## 2.3 Referencing Variables (`$` and `${}`)

Once a variable (or an activity/loop parameter) is declared, substitute its value inside instructions and conditions by prefixing its identifier with `$` or wrapping it in `${...}`:

| Form | Syntax | When to Use |
| :--- | :--- | :--- |
| **Shorthand** | `${identifier}` or `$identifier` | Anywhere a value or shape parameter is expected. |
| **Braced** | `${identifier}` | Helpful in conditions or complex lines to visually separate the variable name from surrounding words. |

### Examples

```aniproc
number customNumber is 10
shape myShape is square with position $customNumber vertical

when position vertical from myShape is ${customNumber} then
	move myShape 20 down
```

---

## 2.4 Built-in Helpers

### Random Number Generation (`random`)

Generates a random number within an explicit lower and upper bound.

#### Syntax Pattern

```text
number {identifier} is random from {minNumber} to {maxNumber}
```

#### Rules & Guarantees

1. **Inclusive bounds**: Both `{minNumber}` and `{maxNumber}` are included in the possible results (`[min, max]`).
2. **Closed ranges only**: Both `from` and `to` are required. Open or half-open ranges (omitting `from` or `to`) are **not** allowed, keeping every range unambiguous.

#### Example

```aniproc
number customRandom is random from 10 to 20
```

---

## 2.5 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **Number Precision & Sign** | `[Pending]` | Confirm support for negative numbers (e.g., `-20`), decimals (e.g., `0.5`), and whether `random` returns integers only or decimals when given decimal bounds. |
| **Variable Reassignment** | `[Pending]` | Specify syntax for updating an existing `number` or `string` variable mid-animation (e.g., counters inside `while` loops). |
| **Arithmetic & String Concatenation** | `[Pending]` | Specify whether inline math (addition/subtraction) or string interpolation (`"Score: ${customNumber}"`) is supported. |
