# 1. Lexical Structure & Formatting

[← Back to Reference Index](README.md) · [Language Guide](../README.md) · [Next: Types, Variables & Helpers →](02-types-and-values.md)

## Plain-Language Summary

`aniproc` is designed to read like a clean storyboard or checklist. Instead of curly braces (`{}`), semicolons (`;`), or nested parentheses, the language relies on **one instruction per line**, **indentation** to group nested steps, and **case-sensitive keywords** to distinguish built-in words from names you choose yourself.

---

## 1.1 Line Structure

- **One instruction per line**: Every non-empty line must contain at most one instruction.
- Multi-property declarations belong on a single line using `,` and `and` (see [Shapes & Properties](03-shapes-and-properties.md#35-assigning-properties-with-and-have)), or split across separate lines using `have`.

```aniproc
shape Card is square
Card have border "#2ec111" color, position at (100, 200)
move Card 20 up
```

---

## 1.2 Indentation & Block Scopes

Control-flow blocks (`when`, `else`, `while`), reusable routines (`activity`), and multi-segment routes (`path`) use **indentation** to mark which lines belong inside the block.

- **Tabs are the only allowed indentation character.** Spaces cannot be used to indent a block.
- Add one tab per nesting level on the lines immediately following a block header (`when ... then`, `else`, `while ...`, `activity ...`, `path ...`).
- Return to the previous indentation level when the block ends.

```aniproc
when position vertical from Card is 200 then
	move OtherCard 10 left
else
	move Card 10 up
```

> [!WARNING]
> Use tabs only. Indenting with spaces is not valid, which keeps block boundaries unambiguous.

---

## 1.3 Case Sensitivity

`aniproc` uses **case sensitivity** to keep built-in syntax words and user-defined variable names completely separate:

- **Built-in words are lowercase**: Reserved keywords ([Chapter 10 §10.2](10-keywords-and-grammar.md#102-core-reserved-keywords)) and contextual syntax words ([Chapter 10 §10.3](10-keywords-and-grammar.md#103-additional-contextual-words-in-language-syntax)) are strictly lowercase (for example, `is`, `with`, `have`, `move`, `when`, `while`, `square`, `size`, `min`).
- **Custom identifiers start with an uppercase letter (`A-Z`)**: Every user-defined name begins with an initial capital letter, making it lexically distinct from every lowercase keyword.
  - Example: `is` is a reserved keyword, whereas `Is` or `IS` starts with an uppercase letter and is a valid user identifier.
  - Example: shape types are lowercase keywords (`square`, `rectangle`, `circle`, `triangle`, `oval`). `Square` starts with an uppercase letter and is treated as a user identifier, so `shape Box is Square` does not create a square.

> [!TIP]
> Even though capitalized words like `Is` or `Move` are technically valid custom names, choosing descriptive `PascalCase` names like `MainBox` or `HeaderCircle` makes your animation much easier to read.

---

## 1.4 Identifiers (Custom Names)

Identifiers are the names you give to every variable and element in `aniproc`: shapes, groups, points, paths, numbers, strings, collections (`set`), activities, activity parameters, and `while ... in` loop variables.

- **First character**: **strictly an uppercase ASCII letter (`A-Z`)**. Identifiers starting with a lowercase letter (`a-z`), an underscore (`_`), or a digit (`0-9`) are invalid and rejected before playback ([Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)).
- **Remaining characters**: strictly letters (`A-Z`, `a-z`), digits (`0-9`), or underscores (`_`). Hyphens, spaces, and other symbols are not allowed.
- **Pattern**: `[A-Z][A-Za-z0-9_]*`
- **Common conventions**:
  - `PascalCase` (e.g., `MyShape2`, `CustomNumber`, `ShapesCollection`, `AlignShapes`)
  - Capitalized `Upper_snake_case` (e.g., `My_shape1`, `A_circle`)
- **Zero keyword collisions**: Because all reserved keywords and contextual properties, modifiers, curves, and math helpers in [Chapter 10: Keywords & Grammar Reference](10-keywords-and-grammar.md) start with a lowercase letter (`a-z`), initial-uppercase identifiers (`Size`, `Min`, `Down`, `Center`) never collide with language syntax—even when referenced bare without `$` inside conditions, `operation of` formulas, or `path` steps.

---

## 1.5 Literals

### String Literals (Text & Colors)

Strings hold text content (such as labels inside shapes) as well as **color values** (`HEX`, `RGB`, and `RGBA`).

- **Quotes required**: Every string literal—including every color value—must be enclosed in either double quotes (`"..."`) or single quotes (`'...'`).
- **Color strings**: `HEX`, `RGB`, and `RGBA` values follow standard string rules:
  - `HEX`: `"#12aabb"`
  - `RGB`: `"rgb(10, 20, 30)"`
  - `RGBA`: `"rgba(10, 20, 30, 0.1)"`
- **Escape characters**: Use a backslash (`\`) to include quote characters inside a string without ending it early.

```aniproc
string Greeting is "Hello, world!"
string SingleQuoted is 'Welcome to Aniproc'
string QuotedSpeech is "She said \"Hello\"!"
shape Swatch is square with background "#12aabb" color, border "rgba(10, 20, 30, 0.1)" color
```

### Numeric & Unit Tokens

- **Numbers**: Written as positive or negative integers and decimals (e.g., `10`, `-10`, `200`, `0.5`, `-12.75`), following JavaScript IEEE 754 precision and bounds (see [Chapter 2](02-types-and-values.md#22-numbers-negatives-decimals--precision-bounds)).
- **Angles**: Written with an attached unit suffix—`deg` for degrees or `rad` for radians (e.g., `10deg`, `-45deg`, `1.5rad`).
- **Durations**: Written as a number followed by a space and an explicit time unit keyword (`milliseconds`, `seconds`, `minutes`), e.g., `10 seconds`, `0.5 seconds`, `300 milliseconds`.
- **Percentages**: Written as a number followed by a space and `percent` (e.g., `150 percent`, `50 percent`), usable across positions/points, `resize` scale factors, and motion-path ranges (see [Chapter 8 §8.2](08-points-and-paths.md#82-general-percent-unit)).

---

## 1.6 Comments

Comments are notes for human readers and are ignored by the engine.

- **Single-line `#` comments**: Any `#` character **outside a quoted string** begins a comment; all text following `#` to the end of that line is ignored.
- **Full-line and trailing comments**: A comment can occupy its own line or follow an instruction on the same line.
- **No block comments**: Multi-line block comments do **not** exist. Prefix each comment line with its own `#`.
- **No conflict with `HEX` colors**: Because `HEX` colors are quoted strings (such as `"#12aabb"`), a `#` inside quotes is part of the string literal, while an unquoted `#` always starts a comment.

```aniproc
# Draw and style the title card
shape Card is square
Card have border "#12aabb" color # Inline comment after a quoted HEX color
```
