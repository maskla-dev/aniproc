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
shape sun is circle with background "#ffcc00" color, position 100 vertical and 120 horizontal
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
  - [9. Points, Paths & Motion Routes](#9-points-paths--motion-routes)
- [Technical Language Reference (`docs/`)](#technical-language-reference)
- [Plugin Development](#plugin-development)

---

## The `aniproc` Language Guide

This guide walks through how `aniproc` works in plain language. Whenever you want exact property tables, edge-case rules, or the full list of reserved words, follow the links to the **[Language Reference](docs/README.md)**.

### 1. The Golden Rule: One Step Per Line

Every line in `aniproc` holds **one instruction**. There are no semicolons or curly brackets—keeping one clear action on each line makes your animation read like a storyboard.

Use `#` to leave yourself a single-line note (either on its own line or after an instruction). Everything after an unquoted `#` on that line is ignored, and multi-line block comments do not exist:

```aniproc
# A simple card that slides over
shape box is square
box contains "Step 1"
move box 30 right # Glide to the right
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

*(All `HEX`, `RGB`, and `RGBA` color values are written inside quotes as strings—for example, `"#12aabb"`, `"rgb(10, 20, 30)"`, or `"rgba(10, 20, 30, 0.1)"`.)*
- **`position`** (`vertical` and `horizontal`, or `center`)
- **`anchor`** (which point of the shape's box sits on `position`—defaults to `center`, or edges/corners like `top-left`, `bottom`, `right`)
- **`orientation`** (rotation angle in `deg` or `rad`)
- **Shape dimensions** (such as `length` for a `square` or `radius` for a `circle`)

#### How the canvas measures position, `anchor`, and `size`

- **Responsive `640 × 360` canvas with frame clipping**: Every `aniproc` block draws on a `640 × 360` (`16:9`) logical pixel canvas that scales automatically to fit the width of your Obsidian note, so coordinates look the same on desktop and mobile. Anything moving past the canvas borders is neatly clipped at the frame edge so shapes can glide on and off screen without shifting your surrounding notes.
- **Top-left is `(0, 0)`**: Just like reading a page, `0 vertical` is the **top edge** and `0 horizontal` is the **left edge** of the drawing area (`position center` sits at `180 vertical` and `320 horizontal`).
  - Larger **`horizontal`** numbers place a shape further to the **right** (`move ... right` adds to `horizontal`; `move ... left` subtracts from it).
  - Larger **`vertical`** numbers place a shape further **down** (`move ... down` adds to `vertical`; `move ... up` subtracts from it toward `0`).
- **Center anchor by default**: By default, a shape's `position` places the **center of its wrapping box** (`anchor center`). If you prefer to line up a corner or edge instead, set `anchor` (for example, `anchor top-left`).
- **The wrapping box (`size`)**: Every drawn element is enclosed by an automatic rectangular frame—its **wrapping box**—that hugs its outermost pixels:
  - `size width` is the horizontal pixel span (the difference between the element's first leftmost pixel and last rightmost pixel).
  - `size height` is the vertical pixel length (the difference between the element's first topmost pixel and last bottommost pixel).
  - Because `aniproc` measures `size` automatically from the pixels actually drawn on screen (including if a shape rotates or uses a thicker border), `size` is **read-only**—and if a shape is hidden (`none position`), its `size` is **`0`**. To set a shape's dimensions, configure its own geometry properties (like `length` or `radius`) or animate it with `resize`.

#### Styling right away (`with`) or later (`have`)

Add `with` on the same line when creating a shape, or use `have` on a later line to update it:

```aniproc
shape badge is square with border "#ff22ff" color

shape dot is circle
dot have border "#0f02ff" color
```

When setting several details at once:
- Use **`and`** to bundle settings that belong to the same group (like border `color` **and** `weight`).
- Use a **comma (`,`)** to separate different property groups (like `border`, `background`, and `position`).

```aniproc
shape heroCircle is circle with border "#0343da" color and 2 weight, background "#234211" color, position 200 vertical and 10 horizontal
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
> Using `none position` hides the shape from view (it still exists in your script, off-display, with a `size` of `0`). Applying `none` to only `vertical` resets it to `0` (the **top edge**), and applying `none` to only `horizontal` resets it to `0` (the **left edge**).

#### Overlapping shapes (`front`, `back`, and `goes`)

When shapes overlap on the canvas, **newer shapes appear on top of older shapes** by default. To change which shape sits in front or behind—either relative to another shape or across the whole view—use `goes` (or set `front` / `back` with `with` and `have`):

```aniproc
shape sun is circle with background "#ffcc00" color, position 100 vertical and 140 horizontal
shape planet is circle with background "#38bdf8" color, position 100 vertical and 60 horizontal

move planet 160 right in 2 seconds # Passes in front of sun
planet goes back from sun
move planet 160 left in 2 seconds # Returns behind sun
```

📖 *Full property, geometry & layering specs: [Chapter 3 — Shapes & Properties](docs/03-shapes-and-properties.md) · [Chapter 7 — Visual Hierarchy & Shape Grouping](docs/07-hierarchy-and-grouping.md)*

---

### 4. Animating Your Shapes

While `with` and `have` change a shape **instantly**, four animation instructions transition a shape **smoothly over time**:

- **`move`** — glides a shape `up`, `down`, `left`, or `right`
- **`resize`** — scales a specific shape dimension (like `length` or `radius`) or its wrapping-box `size` using a decimal (`1.5`) or percentage (`150 percent`)
- **`rotate`** — spins a shape `left` or `right` by degrees (`deg`) or radians (`rad`)
- **`recolor`** — blends a specific color property (`background`, `border`, or `text`) to a new color string

```aniproc
shape a_circle is circle with position 100 vertical and 100 horizontal
move a_circle 20 up and 10 left
move a_circle 20 down

shape box is square with background "#1e293b" color, position 180 vertical and 140 horizontal
recolor box background "#ff0000" in 2 seconds
resize box length 1.5
resize box size 150 percent with pivot at top-left
```

*(Note: When resizing wrapping-box `size`, you can add `with pivot at ...`—such as `top-left` or `center`—to pin which spot stays still as the shape grows or shrinks.)*

#### Controlling speed and feel (`in` and `with`)

If you omit the time or curve, every animation runs in **`0.3 seconds`** at a steady **`linear`** speed by default. You can customize how long an animation takes (`milliseconds`, `seconds`, or `minutes`) and pick a **transition curve**:

- `linear` — **(default)** steady, even speed
- `ease` — gentle start and gentle stop
- `ease-in` — starts slowly, then speeds up
- `ease-out` — starts briskly, then glides softly to a stop
- `ease-in-out` — smooth start, faster middle, soft landing

```aniproc
move a_circle 40 right in 2 seconds with ease-out
rotate a_circle 45deg left in 500 milliseconds with ease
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

#### Adding pauses or waiting for `async` animations (`wait`)

Use `wait` to hold the scene for a moment (defaulting to `0.3 seconds` if you omit the time), or write `wait async` to pause until every active `async` motion finishes before starting the next step:

```aniproc
async move cardA 180 right in 1 seconds
async move cardB 180 right in 2 seconds

wait async # Waits until both cards finish moving
wait 1 seconds # Holds the pose for 1 second
cardA contains "Done!"
```

#### Playback controls & friendly error messages

- **Play / Pause and Stop**: Every `aniproc` view uses just two simple controls—**Play / Pause** (to start, freeze in place, or resume) and **Stop** (to reset everything back to the beginning).
- **Clear, human-friendly errors**:
  - **Before playing (typos & formatting)**: If a line has a typo (such as forgetting quotes around `"#12aabb"` or indenting with spaces instead of `Tab`), `aniproc` catches it right away and shows a short summary with a **how-to-fix tip**.
  - **While playing (missing names or math issues)**: If something goes wrong mid-animation (like moving a shape name that hasn't been created yet or dividing by `0`), playback stops safely and tells you the exact line and reason in plain English—never cryptic code errors.

📖 *Concurrency, `wait`, canvas frame & error rules: [Chapter 9 — Execution Model, Canvas, Playback & Error Handling](docs/09-execution-model.md)*

---

### 6. Saving Numbers, Text & Random Values

If you use the same number or label in several places, save it under a name with `number` or `string`, then plug it in anywhere using `$name` (or `${name}`). Numbers can be whole numbers, decimals, or negative (even in movements like `move card -10 right`):

```aniproc
number startSpot is 10.5
string greeting is "Hello"

shape card is square with position $startSpot vertical
card contains $greeting

# Update an existing variable later using 'is'
startSpot is 40
```

*(Wrap text in double quotes `"..."` or single quotes `'...'`, and put `\` before a quote if you need one inside the text. Numbers follow standard JavaScript precision limits.)*

> [!WARNING]
> While `aniproc` lets you reassign a variable with `is`, avoid switching a variable from a `number` to a `string` (or vice versa) mid-script—changing a variable's kind can cause unexpected behavior in later steps that rely on it.

#### Joining pieces of text (`concatenate`)

To combine several text variables or words with a separator between them, use `concatenate ... with`:

```aniproc
string titlePrefix is "Step"
string stepName is "One"
string fullCaption is concatenate $titlePrefix, $stepName with ": "
card contains $fullCaption # Shows "Step: One"
```

#### Calculating numbers (`operation` and math helpers)

To keep animation lines clean and easy to read, **inline math is not written inside motion commands**. Instead, compute math on its own line with `operation of`, or use built-in helpers like `sin`, `cos`, `pow`, `sqrt`, `log`, and `round`:

```aniproc
number baseOffset is 15
number gap is 4
number nextSpot is operation of (baseOffset + 10 * 2) - gap

number waveHeight is sin of 45deg
number roundedWave is round of waveHeight
```

#### Picking random numbers (`random`)

Pick a random number (including decimals) within an inclusive closed range—both `from` and `to` are required and included:

```aniproc
number luckySpot is random from -10.5 to 20.5
```

#### Automatic value conversions

`aniproc` converts compatible values automatically depending on what an instruction expects, so you never have to write conversion code:

- **Text → Number**: If the text represents a valid number, `aniproc` uses that number (`"42"` becomes `42`, `"-12.5"` becomes `-12.5`). If it cannot be read as a number, `aniproc` falls back to **how many characters long** the text is (`"Hello"` becomes `5`).
- **Number → Text**: Using a `number` inside `contains` or `concatenate` turns it into text automatically (`3` becomes `"3"`).
- **Collection (`set`) → Number**: Using a `set` where a `number` is expected gives **how many items** are in the collection (`0` when empty).
- **Collection (`set`) → Text**: Using a `set` inside `contains` or `concatenate` converts its items to text and joins them with `", "` (for example, `"Plan, Draw, Animate"`).
- **Shape → Point**: When working with `point` coordinates, using a visible `shape` where a `point` is expected snapshots the shape's current `position`.
- **Point → Collection (`set`) & Text**: Using a `point` as text formats it as `"(vertical, horizontal)"`, and using a `point` where a `set` is expected splits it into `[vertical, horizontal]` so you can loop through its two coordinates with `while {value} in {set}`.

> [!WARNING]
> **Incompatible type conversions stop playback with a runtime error.**
> Any conversion pair not listed above is rejected—for example, trying to use a `shape` directly as text or as a number, turning a number or text into a `shape`, extracting a `point` from a hidden shape (`none position`), or casting a `group` to another type will immediately stop the animation and display an explicit runtime error.

📖 *Precision bounds, all math helpers & type rules: [Chapter 2 — Types, Variables & Built-in Helpers](docs/02-types-and-values.md)*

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

Because `0 vertical` is at the top of the canvas, starting at `50 vertical` places `block` lower down, and each `move block 10 up` step reduces `vertical` toward `topLimit`:

```aniproc
number topLimit is 10
shape block is square with position 50 vertical

while position vertical from block is greater or equals than ${topLimit}
	move block 10 up
```

- Read a property from a shape with `from` (e.g., `position vertical from block`). When you only compare plain variables, no `from` is needed.
- Compare values with plain words: `is`, `is not`, `is greater than`, `is less than`, `is greater or equals than`, `is less or equals than`.
- Combine multiple checks with `and` or `or`. They are always read **left to right**, and brackets for grouping are not allowed.
- Need more than two branches? Put another `when` inside the `else` block, indented one more tab.
- Loops that never stop are allowed (great for spinners), and you can also loop through every element of a collection using **`while {element} in {set}`** (see [Section 8](#8-grouping-shapes--reusable-actions) below). Every `when`, `else`, or `while` block must have at least one step inside it, indented with **tabs** only (not spaces).

> [!CAUTION]
> Nothing written after a never-ending loop will run, so put it at the end of your animation. Always include a timed animation (without `async`) or a positive `wait` inside such a loop, otherwise it can freeze the view.

📖 *Full comparison & loop specs: [Chapter 5 — Expressions & Control Flow](docs/05-control-flow.md)*

---

### 8. Grouping Shapes & Reusable Actions

#### Grouping items into a collection (`set`) and looping with `while ... in`

Group several shapes (or numbers, or strings) together with `set ... of`, then step through every item in order using **`while {elementName} in {setName}`** (referencing the current item inside the tab-indented block as `$elementName`):

```aniproc
set cards of card1, card2, card3, card4

while card in cards
	move $card to deckSpot with ease
```

*(Keep all items in a `set` of the same kind—for example, all shapes—so every item supports the same actions. When using `point` values, `while coord in $myPoint` also works automatically by splitting the point into `[vertical, horizontal]`.)*

You can change a collection at any time, and pick or replace an item by its position:

```aniproc
add card5 to cards
remove card1 from cards

shape firstCard is get 0 item from cards
item 0 from cards is card6
```

#### Combining shapes into one moving unit (`group`)

While a `set` is a checklist to loop through one item at a time, a **`group`** binds multiple shapes into **one combined visual object** that behaves just like a single shape—moving, rotating, resizing, hiding, and changing layers (`goes`) together while keeping their spacing intact:

```aniproc
shape cabin is square with background "#3b82f6" color, position 40 vertical and 50 horizontal
shape wheelLeft is circle with background "#111827" color, position 80 vertical and 45 horizontal
shape wheelRight is circle with background "#111827" color, position 80 vertical and 85 horizontal

group car of cabin, wheelLeft, wheelRight

# Move or rotate the whole car together around its anchor (center by default)
move car 150 right in 2 seconds with ease-in-out
rotate car 15deg right
```

- **Dynamic members**: Attach or detach shapes at any point with `add trailer to car` and `remove trailer from car`.
- **Container-only styling (no inheritance)**: Styling a `group` (`car have border "#94a3b8" color`) draws an outer frame around the group's container box without overriding the individual colors of its member shapes.

#### Saving reusable routines (`activity` and `do`)

If you repeat the same choreography in multiple places, define an **`activity`** once and trigger it whenever you want with **`do`**:

```aniproc
activity alignShapes with movingShape, anchorShape
	move $movingShape to $anchorShape with ease-out

shape boxA is square with position 10 vertical
shape boxB is square with position center

do alignShapes with boxA, boxB
```

If an activity needs no inputs, leave out `with` and just write `do pulseBanner`.

📖 *Collections, composite groups & activity rules: [Chapter 6 — Collections & Activities](docs/06-collections-and-activities.md) · [Chapter 7 — Visual Hierarchy & Shape Grouping](docs/07-hierarchy-and-grouping.md)*

---

### 9. Points, Paths & Motion Routes

#### Named coordinates (`point`) and `percent` positions

Save reusable coordinate pairs with **`point`** (using pixels or proportional **`percent`** values on the `640 × 360` canvas):

```aniproc
point centerSpot is 50 percent vertical and 50 percent horizontal
point archPeak is 20 vertical and 160 horizontal
```

#### Drawing straight lines and smooth curves (`path`, `draw`, `erase`)

Create a single straight line on one line, or build a multi-segment route of straight lines and Bézier curves (`via` control points) inside a tab-indented **`path`** block. All step coordinates inside a `path` are **relative to the path's own `position`**:

```aniproc
path divider is line from 0 vertical and 0 horizontal to 0 vertical and 200 horizontal with position 40 vertical and 20 horizontal

path trail with position 40 vertical and 40 horizontal, border "#2ec111" color and 2 weight and dashed style
	start at 80 vertical and 0 horizontal
	line to 80 vertical and 100 horizontal
	curve to 20 vertical and 200 horizontal via archPeak
	close
```

- **Stroke & fill**: `border color` displays the stroke (`none border` hides it so the path acts as an invisible guide rail), and `background color` fills the shape only when the path ends with `close`.
- **Revealing & erasing**: `draw trail in 2 seconds` and `erase trail in 1 seconds` temporarily override the path's stroke display state to reveal or retract the line until the animation finishes.

#### Gliding along a path (`move ... along`)

Make any shape or `group` travel along a `path` using **`along`** (with optional `facing` to steer along curves, `reverse`, `offset`, or `from ... percent to ... percent` partial ranges):

```aniproc
shape orb is circle with background "#38bdf8" color
move orb along trail in 4 seconds with ease-in-out and facing
```

📖 *Full point, Bézier path & motion-path specs: [Chapter 8 — Points, Paths & Motion Paths](docs/08-points-and-paths.md)*

---

## Technical Language Reference

Detailed technical specifications, exact syntax patterns, shape geometry tables, reserved keywords, and open specification templates live in the **[`docs/`](docs/README.md)** folder:

| Reference Chapter | What It Covers |
| :--- | :--- |
| **[Reference Overview & Notation](docs/README.md)** | Grammar notation (`{}`, `\|`, `[]`, `,`) and specification layout |
| **[1. Lexical Structure & Formatting](docs/01-lexical-structure.md)** | Line rules, tab-only indentation, case sensitivity, identifiers, literals, and `#` comments |
| **[2. Types, Variables & Built-in Helpers](docs/02-types-and-values.md)** | Core types, `$var` / `${var}` substitution, math/string helpers, and the type compatibility matrix |
| **[3. Shapes & Properties](docs/03-shapes-and-properties.md)** | Top-left `(0, 0)` coordinates, `anchor`, wrapping-box `size`, `square`/`circle`/`triangle`/`oval` specs, `with`/`have`, and `none` |
| **[4. Animations & Transitions](docs/04-animations.md)** | `move`, `resize`, `rotate`, `recolor`, duration units, curves, `pivot at`, and `to` / `offset` |
| **[5. Expressions & Control Flow](docs/05-control-flow.md)** | Property lookups with `from`, comparisons, `and`/`or`/`not`, `when`, and `while` |
| **[6. Collections & Activities](docs/06-collections-and-activities.md)** | Homogeneous `set` collections, `add`/`remove`, indexing, `while ... in`, and `activity` / `do` routines |
| **[7. Visual Hierarchy & Shape Grouping](docs/07-hierarchy-and-grouping.md)** | Overlap ordering (`front`, `back`, `goes`), composite `group` objects, container-only styling, and anchor-pivoted motion |
| **[8. Points, Paths & Motion Paths](docs/08-points-and-paths.md)** | Named `point` type, general `percent` unit, relative Bézier/line `path` blocks, `draw`/`erase`, and `move ... along` |
| **[9. Execution Model, Canvas, Playback & Error Handling](docs/09-execution-model.md)** | Sequential playback, `async` queues, `wait` / `wait async`, `640 × 360` clipped canvas, Play/Pause & Stop, and error tips |
| **[10. Keywords & Grammar Reference](docs/10-keywords-and-grammar.md)** | Complete 59-keyword catalog and consolidated syntax cheat sheet |

Draft designs for upcoming language releases live in `docs/proposals/`:
- **[Line Connectors *(Future Release)*](docs/proposals/line-connectors.md)** — Live shape-to-shape `connector` lines (`line`, `elbow`, `curve`), wrapping-box anchors, and arrowheads.

---

## Plugin Development

To work on the Obsidian plugin locally:

| Command | Description |
| :--- | :--- |
| `npm install` | Install development dependencies |
| `npm run dev` | Run esbuild in watch mode for local Obsidian testing |
| `npm run build` | Type-check and create a production build |
| `npm run lint` | Run ESLint checks across the repository |
