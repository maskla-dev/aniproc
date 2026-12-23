# 1. Lexical Structure & Formatting

[← Back to Reference Index](README.md) · [Language Guide](../README.md) · [Next: Types, Variables & Helpers →](02-types-and-values.md)

## Plain-Language Summary

`aniproc` is designed to read like a clean storyboard or checklist. Instead of curly braces (`{}`), semicolons (`;`), or nested parentheses, the language relies on **one instruction per line**, **indentation** to group nested steps, and **case-sensitive keywords** to distinguish built-in words from names you choose yourself.

---

## 1.1 Line Structure

- **One instruction per line**: Every non-empty line must contain at most one instruction.
- Multi-property declarations belong on a single line using `,` and `and` (see [Shapes & Properties](03-shapes-and-properties.md#35-assigning-properties-with-and-have)), or split across separate lines using `have`.

```aniproc
shape card is square
card have border "#2ec111" color, position 200 vertical and 100 horizontal
move card 20 up
```

---

## 1.2 Indentation & Block Scopes

Control-flow blocks (`when`, `else`, `while`), reusable routines (`activity`), and multi-segment routes (`path`) use **indentation** to mark which lines belong inside the block.

- **Tabs are the only allowed indentation character.** Spaces cannot be used to indent a block.
- Add one tab per nesting level on the lines immediately following a block header (`when ... then`, `else`, `while ...`, `activity ...`, `path ...`).
- Return to the previous indentation level when the block ends.

```aniproc
when position vertical from card is 10 then
	move otherCard 10 left
else
	move card 10 up
```

> [!WARNING]
> Use tabs only. Indenting with spaces is not valid, which keeps block boundaries unambiguous.

---

## 1.3 Case Sensitivity

`aniproc` keywords are **case-sensitive**:

- Reserved keywords are strictly lowercase (for example, `is`, `with`, `have`, `move`, `when`, `while`).
- Changing the capitalization of a keyword makes it a valid user identifier rather than a keyword.
  - Example: `is` is a reserved keyword, whereas `Is` or `IS` can be used as an identifier.
  - Example: shape types are lowercase keywords (`square`, `circle`, `triangle`, `oval`). `Square` is treated as an ordinary identifier, so `shape box is Square` does not create a square.

> [!TIP]
> Even though `Is` or `Move` are technically allowed as custom names, choosing descriptive names like `mainBox` or `headerCircle` makes your animation much easier to read.

---

## 1.4 Identifiers (Custom Names)

Identifiers are the names you give to shapes, groups, points, paths, numbers, strings, collections (`set`), activities, and activity parameters.

- **First character**: an underscore (`_`), an uppercase letter (`A-Z`), or a lowercase letter (`a-z`).
- **Remaining characters**: strictly letters (`A-Z`, `a-z`), digits (`0-9`), or underscores (`_`). Hyphens, spaces, and other symbols are not allowed.
- Pattern: `[A-Za-z_][A-Za-z0-9_]*`
- Common conventions:
  - `snake_case` (e.g., `my_shape1`, `a_circle`)
  - `camelCase` (e.g., `myShape2`, `customNumber`, `shapesCollection`)
- Identifiers **must not** match any exact lowercase reserved keyword listed in [Chapter 10: Keywords & Grammar Reference](10-keywords-and-grammar.md).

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
string greeting is "Hello, world!"
string singleQuoted is 'Welcome to Aniproc'
string quotedSpeech is "She said \"Hello\"!"
shape swatch is square with background "#12aabb" color, border "rgba(10, 20, 30, 0.1)" color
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
shape card is square
card have border "#12aabb" color # Inline comment after a quoted HEX color
```
