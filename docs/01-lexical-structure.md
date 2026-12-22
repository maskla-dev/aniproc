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
card have border #2ec111 color, position 200 vertical and 100 horizontal
move card 20 up
```

---

## 1.2 Indentation & Block Scopes

Control-flow blocks (`when`, `else`, `while`) and reusable routines (`activity`) use **indentation** to mark which lines belong inside the block.

- **Tabs are the only allowed indentation character.** Spaces cannot be used to indent a block.
- Add one tab per nesting level on the lines immediately following a block header (`when ... then`, `else`, `while ...`, `activity ...`).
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

Identifiers are the names you give to shapes, numbers, strings, collections (`set`), activities, and activity parameters.

- **First character**: an underscore (`_`), an uppercase letter (`A-Z`), or a lowercase letter (`a-z`).
- **Remaining characters**: strictly letters (`A-Z`, `a-z`), digits (`0-9`), or underscores (`_`). Hyphens, spaces, and other symbols are not allowed.
- Pattern: `[A-Za-z_][A-Za-z0-9_]*`
- Common conventions:
  - `snake_case` (e.g., `my_shape1`, `a_circle`)
  - `camelCase` (e.g., `myShape2`, `customNumber`, `shapesCollection`)
- Identifiers **must not** match any exact lowercase reserved keyword listed in [Chapter 8: Keywords & Grammar Reference](08-keywords-and-grammar.md).

---

## 1.5 Literals

### String Literals

Strings hold text content (such as labels inside shapes) or formatted text tokens.

- **Quotes required**: Every string literal must be enclosed in either double quotes (`"..."`) or single quotes (`'...'`).
- **Escape characters**: Use a backslash (`\`) to include quote characters inside a string without ending it early.

```aniproc
string greeting is "Hello, world!"
string singleQuoted is 'Welcome to Aniproc'
string quotedSpeech is "She said \"Hello\"!"
```

### Numeric, Unit & Color Tokens

- **Numbers**: Written as plain numerals (e.g., `10`, `200`, `2`).
- **Angles**: Written with an attached unit suffix—`deg` for degrees or `rad` for radians (e.g., `10deg`).
- **Durations**: Written as a number followed by a space and a time unit keyword (`miliseconds`, `seconds`, `minutes`), e.g., `10 seconds`.
- **Colors**: Written in `HEX` (e.g., `#ff22ff`, `#0343da`), `RGB`, or `RGBA` notation.

---

## 1.6 Comments

Comments are notes for human readers and are ignored by the engine. A comment is written with the `#` character.

```aniproc
# Draw the title card
shape card is square
```

> [!NOTE]
> `#` also starts hex colors such as `#ff22ff`. How a color is told apart from a comment (for example, a comment only starting at the beginning of a line or after whitespace) is not yet specified, see below.

---

## 1.7 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **Comment vs. Hex Color** | `[Pending]` | Define whether comments may follow an instruction on the same line (`move box 5 up # note`) and how `#` is disambiguated from hex color literals. |
| **Comment End** | `[Pending]` | Confirm that a comment runs to the end of the line and that no block-comment form exists. |
