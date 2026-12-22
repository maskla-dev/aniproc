# Aniproc for Obsidian

An Obsidian plugin for illustrating ideas in your notes with **`aniproc`**—a tiny, plain-English language for drawing shapes and describing step-by-step animations.

> [!NOTE]
> In Reading View, the plugin currently renders ```` ```aniproc ```` fenced code blocks as clean, scrollable blocks while the procedural animation parser and renderer are in active development.

---

## Why `aniproc`?

Most animation tools ask you to either learn complex timeline software or write programming code in JavaScript, Go, or Lua. **`aniproc`** takes a different approach: you describe shapes and how they move using everyday English sentences right inside your Markdown notes.

If you can write a checklist, you can read and write `aniproc`.

### Quick Look

Inside any Obsidian note, wrap your instructions in an `aniproc` code block:

````markdown
```aniproc
shape sun is circle with background #ffcc00 color, position 100 vertical and 120 horizontal
sun contains "Hello!"
move sun 40 right in 2 seconds with ease-out
```
````

---

## Table of Contents

- [The `aniproc` Language Guide](#the-aniproc-language-guide)
  - [1. The Golden Rule: One Step Per Line](#1-the-golden-rule-one-step-per-line)
  - [2. Drawing Shapes](#2-drawing-shapes)
  - [3. Styling, Placing & Labeling Shapes](#3-styling-placing--labeling-shapes)
  - [4. Animating Your Shapes](#4-animating-your-shapes)
  - [5. Timing: Step-by-Step vs. All at Once](#5-timing-step-by-step-vs-all-at-once)
  - [6. Saving Numbers, Text & Random Values](#6-saving-numbers-text--random-values)
  - [7. Making Decisions & Repeating Steps](#7-making-decisions--repeating-steps)
  - [8. Grouping Shapes & Reusable Actions](#8-grouping-shapes--reusable-actions)
- [Technical Language Reference (`docs/`)](#technical-language-reference)
- [Plugin Development](#plugin-development)

---

## The `aniproc` Language Guide

This guide walks through how `aniproc` works in plain language. Whenever you want exact property tables, edge-case rules, or the full list of reserved words, follow the links to the **[Language Reference](docs/README.md)**.

### 1. The Golden Rule: One Step Per Line

Every line in `aniproc` holds **one instruction**. There are no semicolons or curly brackets—keeping one clear action on each line makes your animation read like a storyboard. Use a `#` to leave yourself a note; `aniproc` ignores comments.

```aniproc
# A simple card that slides over
shape box is square
box contains "Step 1"
move box 30 right
```

---

### 2. Drawing Shapes

`aniproc` comes with four built-in shapes:

- **`square`**
- **`circle`**
- **`triangle`**
- **`oval`**

To place a shape on the canvas, write `shape`, give it a name you will recognize later, and write `is` followed by the kind of shape:

```aniproc
shape my_shape1 is square
shape myShape2 is circle
```

> [!TIP]
> Names may use letters, numbers, and underscores, and cannot start with a number (for example `blue_card2`, `_temp`). Avoid lowercase built-in words like `is`, `move`, `shape`, or `square` as names. `aniproc` is case-sensitive: shape kinds are always written in lowercase (`square`, not `Square`).

---

### 3. Styling, Placing & Labeling Shapes

Every shape automatically starts with sensible default styling so it appears right away. When you want to customize how a shape looks or where it sits, you can configure:

- **`border`** (`color` and `weight`)
- **`background`** (`color`)
- **`text`** (`color`, `weight`, and `format` such as `bold`, `italics`, `underline`, or `normal`)
- **`position`** (`vertical` and `horizontal`, or `center`)
- **`orientation`** (rotation angle in `deg` or `rad`)
- **Shape dimensions** (such as `length` for a `square` or `radius` for a `circle`)

*(Each shape also tracks its overall `size`—`width` and `height`—automatically as a read-only measurement you can check later.)*

#### Styling right away (`with`) or later (`have`)

Add `with` on the same line when creating a shape, or use `have` on a later line to update it:

```aniproc
shape badge is square with border #ff22ff color

shape dot is circle
dot have border #0f02ff color
```

When setting several details at once:
- Use **`and`** to bundle settings that belong to the same group (like border `color` **and** `weight`).
- Use a **comma (`,`)** to separate different property groups (like `border`, `background`, and `position`).

```aniproc
shape heroCircle is circle with border #0343da color and 2 weight, background #234211 color, position 200 vertical and 10 horizontal
```

#### Adding text inside a shape (`contains`)

Use `contains` with quoted text to put a caption inside any shape:

```aniproc
heroCircle contains "Start Here"
```

#### Removing a default style (`none`)

If you want to turn off a default visual style—such as removing a border completely—use `none`:

```aniproc
heroCircle have none border
```

> [!CAUTION]
> Using `none position` hides the shape from view (it still exists in your script, just off-display), while applying `none` to only `vertical` or `horizontal` resets that coordinate to `0`.

📖 *Full property & geometry tables: [Chapter 3 — Shapes & Properties](docs/03-shapes-and-properties.md)*

---

### 4. Animating Your Shapes

While `with` and `have` change a shape **instantly**, four animation instructions transition a shape **smoothly over time**:

- **`move`** — glides a shape `up`, `down`, `left`, or `right`
- **`resize`** — grows or shrinks a shape's dimensions
- **`rotate`** — spins a shape `left` or `right` by degrees (`deg`) or radians (`rad`)
- **`recolor`** — blends a shape to a new color

```aniproc
shape a_circle is circle
move a_circle 20 up and 10 left
move a_circle 20 down
```

#### Controlling speed and feel (`in` and `with`)

You can specify how long an animation takes (`miliseconds`, `seconds`, or `minutes`) and pick a **transition curve** so the motion feels natural:

- `linear` — steady, even speed
- `ease` — gentle start and gentle stop
- `ease-in` — starts slowly, then speeds up
- `ease-out` — starts briskly, then glides softly to a stop
- `ease-in-out` — smooth start, faster middle, soft landing

```aniproc
move a_circle 40 right in 2 seconds with ease-out
rotate a_circle 45deg left in 500 miliseconds with ease
```

> [!TIP]
> If you want two movements to use *different* motion curves, write them on two separate lines:
> ```aniproc
> move a_circle 20 left with ease-in
> move a_circle 10 right with ease-out
> ```

#### Gliding to match another shape (`to` and `offset`)

Instead of guessing pixel numbers, tell one shape to match another shape's position using `to`. Add `offset` if you want it to park right next to the target rather than directly on top of it:

```aniproc
move square1 to square2 with 10 up offset and ease-out
```

📖 *Detailed timing & transition specs: [Chapter 4 — Animations & Transitions](docs/04-animations.md)*

---

### 5. Timing: Step-by-Step vs. All at Once

By default, `aniproc` plays animations **one after another**—each line finishes before the next line begins.

When you want an animation to start **without making the next line wait**, put **`async`** in front of it:

```aniproc
shape spinner is square
async move spinner 60 right in 2 seconds
async rotate spinner 180deg right in 2 seconds
```

Here, `spinner` glides right and rotates **at the exact same time**.

> [!IMPORTANT]
> `aniproc` prevents a shape from fighting with itself: if you run two `async move` steps on the *same* shape, the second `move` politely waits in line until the first `move` finishes. Different properties (like `move` + `rotate`) always run together in parallel.

📖 *Concurrency & queuing rules: [Chapter 7 — Execution Model & Concurrency](docs/07-execution-model.md)*

---

### 6. Saving Numbers, Text & Random Values

If you use the same number or label in several places, save it under a name with `number` or `string`, then plug it in anywhere using `$name` (or `${name}`):

```aniproc
number startSpot is 10
string greeting is "Hello"

shape card is square with position $startSpot vertical
card contains $greeting
```

*(Wrap text in double quotes `"..."` or single quotes `'...'`, and put `\` before a quote if you need one inside the text.)*

Need a surprise value? Pick a random number within a closed range—both the `from` and `to` numbers are included:

```aniproc
number luckySpot is random from 10 to 20
```

📖 *Type & helper details: [Chapter 2 — Types, Variables & Built-in Helpers](docs/02-types-and-values.md)*

---

### 7. Making Decisions & Repeating Steps

You can make your animation respond to where shapes currently are by indenting lines under **`when`** (for one-time decisions) or **`while`** (for repeating loops).

#### Making a decision (`when ... then ... else`)

```aniproc
number targetY is 10
shape marker is square with position $targetY vertical
shape arrowLeft is circle
shape arrowUp is circle

when position vertical from marker is ${targetY} then
	move arrowLeft 10 left
else
	move arrowUp 10 up
```

#### Repeating while a condition holds (`while`)

```aniproc
number floorY is 10
shape block is square with position 50 vertical

while position vertical from block is greater or equals than ${floorY}
	move block 10 up
```

- Read a property from a shape with `from` (e.g., `position vertical from block`).
- Compare values with plain words: `is`, `is not`, `is greater than`, `is less than`, `is greater or equals than`, `is less or equals than`.
- Combine multiple checks with `and` or `or`.

> [!WARNING]
> Indentation matters, and only **tabs** are allowed (not spaces). Every tab-indented line underneath `when`, `else`, or `while` belongs to that step block.

📖 *Full comparison & loop specs: [Chapter 5 — Expressions & Control Flow](docs/05-control-flow.md)*

---

### 8. Grouping Shapes & Reusable Actions

#### Grouping items into a collection (`set`)

Group several shapes (or numbers, or strings) together with `set ... of` so you can animate every item in the group with a single loop:

```aniproc
set cards of card1, card2, card3, card4

while item in cards
	move $item to deckSpot with ease
```

*(Keep all items in a `set` of the same kind—for example, all shapes—so every item supports the same actions.)*

#### Saving reusable routines (`activity` and `do`)

If you repeat the same choreography in multiple places, define an **`activity`** once and trigger it whenever you want with **`do`**:

```aniproc
activity alignShapes with movingShape, anchorShape
	move $movingShape to $anchorShape with ease-out

shape boxA is square with position 10 vertical
shape boxB is square with position center

do alignShapes with boxA, boxB
```

📖 *Collections & activity scoping rules: [Chapter 6 — Collections & Activities](docs/06-collections-and-activities.md)*

---

## Technical Language Reference

Detailed technical specifications, exact syntax patterns, shape geometry tables, reserved keywords, and open specification templates live in the **[`docs/`](docs/README.md)** folder:

| Reference Chapter | What It Covers |
| :--- | :--- |
| **[Reference Overview & Notation](docs/README.md)** | Grammar notation (`{}`, `\|`, `[]`, `,`) and specification layout |
| **[1. Lexical Structure & Formatting](docs/01-lexical-structure.md)** | Line rules, indentation scoping, case sensitivity, identifiers, and string escaping |
| **[2. Types, Variables & Built-in Helpers](docs/02-types-and-values.md)** | Core types, `$var` / `${var}` substitution, and inclusive `random` ranges |
| **[3. Shapes & Properties](docs/03-shapes-and-properties.md)** | `square`, `circle`, `triangle`, and `oval` specs, read-only `size`, `with`/`have`, and `none` |
| **[4. Animations & Transitions](docs/04-animations.md)** | `move`, `resize`, `rotate`, `recolor`, duration units, curves, and `to` / `offset` |
| **[5. Expressions & Control Flow](docs/05-control-flow.md)** | Property lookups with `from`, comparisons, `and`/`or`/`not`, `when`, and `while` |
| **[6. Collections & Activities](docs/06-collections-and-activities.md)** | Homogeneous `set` groups, `while ... in`, and parameterized `activity` / `do` routines |
| **[7. Execution Model & Concurrency](docs/07-execution-model.md)** | Sequential playback, `async` non-blocking motion, and per-property animation queues |
| **[8. Keywords & Grammar Reference](docs/08-keywords-and-grammar.md)** | Complete case-sensitive keyword catalog and consolidated syntax cheat sheet |

---

## Plugin Development

To work on the Obsidian plugin locally:

| Command | Description |
| :--- | :--- |
| `npm install` | Install development dependencies |
| `npm run dev` | Run esbuild in watch mode for local Obsidian testing |
| `npm run build` | Type-check and create a production build |
| `npm run lint` | Run ESLint checks across the repository |
