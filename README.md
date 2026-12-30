# Aniproc (`aniproc-core`)

**`aniproc`** is a tiny, plain-English language for drawing shapes and describing step-by-step procedural animations. This repository contains the **`aniproc-core`** zero-dependency TypeScript interpreter, parser, validator, and geometry engine, alongside the complete `v0.1.0` language specification (`docs/`).

---

## Why `aniproc`?

Most animation tools ask you to either learn complex timeline software or write programming code in JavaScript, Go, or Lua. **`aniproc`** takes a different approach: you describe shapes and how they move using everyday English sentences.

If you can write a checklist, you can read and write `aniproc`.

### Quick Look

Wrap your instructions in an `aniproc` code block or pass them directly to `aniproc-core`:

````markdown
```aniproc
shape Sun is circle with background "#ffcc00" color, position at (120, 100)
Sun contains "Hello!"
move Sun 40 right in 2 seconds with ease-out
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
- [Technical Language Reference (`docs/` Wiki)](#technical-language-reference)
- [Package Development (`aniproc-core`)](#package-development)

---

## The `aniproc` Language Guide

This guide walks through how `aniproc` works in plain language. Whenever you want exact property tables, edge-case rules, or the full list of reserved words, follow the links to the **[Language Reference Wiki](docs/Home.md)**.

### 1. The Golden Rule: One Step Per Line

Every line in `aniproc` holds **one instruction**. There are no semicolons or curly brackets—keeping one clear action on each line makes your animation read like a storyboard.

Use `#` to leave yourself a single-line note (either on its own line or after an instruction). Everything after an unquoted `#` on that line is ignored, and multi-line block comments do not exist:

```aniproc
# A simple card that slides over
shape Box is square
Box contains "Step 1"
move Box 30 right # Glide to the right
```

---

### 2. Drawing Shapes

`aniproc` comes with five built-in shapes:

- **`square`**
- **`rectangle`**
- **`circle`**
- **`triangle`**
- **`oval`**

To place a shape on the canvas, write `shape`, give it a capitalized name you will recognize later, and write `is` followed by the kind of shape:

```aniproc
shape My_shape1 is square
shape Banner is rectangle with width 160, height 60
shape MyShape2 is circle
```

> [!TIP]
> **Start all custom names with an uppercase letter (`A-Z`).**
> Every name you invent—for shapes, groups, points, paths, variables, collections, or activities—must start with a capital letter and use only letters, numbers, and underscores (for example `BlueCard2`, `My_shape1`, `StartSpot`). Because built-in words and shape kinds are always lowercase (`square`, not `Square`), starting your names with an uppercase letter guarantees they never clash with built-in language words.

---

### 3. Styling, Placing & Labeling Shapes

Every shape automatically starts centered at `(320, 180)` (`center`) with a sky-blue fill (`"#38bdf8"`) and dark slate border (`"#1e293b"`, weight `2`) so it appears right away. When you want to customize how a shape looks or where it sits, you can configure:

- **`border`** (`color` and `weight`)
- **`background`** (`color`)
- **`text`** (`color`, `weight`, and `format` such as `bold`, `italics`, `underline`, or `normal`)

*(All `HEX`, `RGB`, and `RGBA` color values are written inside quotes as strings—for example, `"#12aabb"`, `"rgb(10, 20, 30)"`, or `"rgba(10, 20, 30, 0.1)"`.)*
- **`position`** (`position at (horizontal, vertical)` using explicit parentheses, `position at MyPoint`, or any compass spot from `up`, `center`, `down`, `left`, `right` and space-separated pairs like `position at up left` or `position at down right`; use `current` to leave one coordinate unchanged, such as `(current, 50)`)
- **`anchor`** (which point of the shape's box sits on `position`—uses the exact same space-separated compass words, defaulting to `center`, or edges/corners like `anchor up left`, `anchor down`, `anchor right`)
- **`orientation`** (rotation angle in `deg` or `rad`)
- **Shape dimensions** (`length` for a `square`; `width` and `height` for a `rectangle`; `radius` for a `circle`; `hypotenuse`, `adjacent`, and `opposite` for a 3-sided `triangle`; or `major` and `minor` for an `oval`)

#### How the canvas measures position, `anchor`, and `size`

- **Responsive `640 × 360` canvas with frame clipping**: Every `aniproc` animation draws on a `640 × 360` (`16:9`) logical pixel canvas that scales automatically to fit its container width, so coordinates look the same on desktop and mobile. Anything moving past the canvas borders is neatly clipped at the frame edge so shapes can glide on and off screen without shifting surrounding content.
- **Top-left is `(0, 0)` in `(horizontal, vertical)` order**: Coordinates are always written inside parentheses as **`(horizontal, vertical)`**—`0` horizontal is the **left edge**, `0` vertical is the **top edge**, and `position at center` sits at `(320, 180)`.
  - Larger **`horizontal`** numbers (first slot) place a shape further to the **right** (`move ... right` adds to `horizontal`; `move ... left` subtracts from it).
  - Larger **`vertical`** numbers (second slot) place a shape further **down** (`move ... down` adds to `vertical`; `move ... up` subtracts from it toward `0`).
  - **Reading vs. setting**: `horizontal` and `vertical` words are used **only when reading** a coordinate (`position vertical from Card`); setting a position always uses `position at (horizontal, vertical)` (write `current` for any slot you do not want to change, e.g., `position at (current, 50)`).
- **Center anchor & unified `up` / `down` compass words**: By default, a shape's `position` places the **center of its wrapping box** (`anchor center`). Both `position at` and `anchor` use the same vertical words as `move`—**`up`** and **`down`** (`top` and `bottom` are not used)—alongside `center`, `left`, `right`, and space-separated pairs in either order (`up left` = `(0, 0)`, `center` = `(320, 180)`, `down right` = `(640, 360)`). To tuck a card flush into the top-left corner of the canvas, pair `with position at up left, anchor up left`.

> [!WARNING]
> **Do not pair two words from the same axis.**
> Compass pairs must combine one vertical word (`up`, `center`, `down`) and one horizontal word (`left`, `center`, `right`) separated by a space (no hyphens). Contradictory pairs such as `up down`, `down up`, `left right`, or `right left` (as well as retired words `top` and `bottom`) are rejected with a syntax error before the animation starts.

- **The wrapping box (`size`)**: Every drawn element is enclosed by an automatic rectangular frame—its **wrapping box**—that hugs its outermost pixels:
  - `size width` is the horizontal pixel span (the difference between the element's first leftmost pixel and last rightmost pixel).
  - `size height` is the vertical pixel length (the difference between the element's first topmost pixel and last bottommost pixel).
  - Because `aniproc` measures `size` automatically from the pixels actually drawn on screen (including if a shape rotates or uses a thicker border), `size` is **read-only**—and if a shape is hidden (`none position`) or an empty `group`, its `size` is **`0`**. To set a shape's dimensions, configure its own geometry properties (like `length`, `radius`, or a triangle's `hypotenuse`, `adjacent`, and `opposite`) or animate it with `resize`.

#### Styling right away (`with`) or later (`have`)

Add `with` on the same line when creating a shape, or use `have` on a later line to update it:

```aniproc
shape Badge is square with border "#ff22ff" color

shape Dot is circle
Dot have border "#0f02ff" color
```

When setting several details at once:
- Use **`and`** to bundle settings that belong to the same group (like border `color` **and** `weight`).
- Use a **comma (`,`)** to separate different property groups (like `border`, `background`, and `position`).

```aniproc
shape HeroCircle is circle with border "#0343da" color and 2 weight, background "#234211" color, position at (10, 200)
```

#### Adding text inside a shape (`contains`)

Use `contains` with quoted text to put a caption inside any shape:

```aniproc
HeroCircle contains "Start Here"
```

#### Removing a default style (`none`)

If you want to turn off an optional visual or placement setting—such as `border`, `background`, `text`, `position`, `anchor`, or `draw` on a `path`—use `none`:

```aniproc
HeroCircle have none border
```

> [!CAUTION]
> Using `none position` hides the shape from view (it still exists in your script, off-display, with a `size` of `0`). To reset just one axis to `0` while keeping the other coordinate unchanged, use `current`: `HeroCircle have position at (0, current)` (left edge) or `HeroCircle have position at (current, 0)` (top edge).

#### Overlapping shapes (`front`, `back`, and `goes`)

When shapes overlap on the canvas, **newer shapes appear on top of older shapes** by default. To change which shape sits in front or behind—either relative to another shape or across the whole view—use `goes` (or set `front` / `back` with `with` and `have`):

```aniproc
shape Sun is circle with background "#ffcc00" color, position at (140, 100)
shape Planet is circle with background "#38bdf8" color, position at (60, 100)

move Planet 160 right in 2 seconds # Passes in front of Sun
Planet goes back from Sun
move Planet 160 left in 2 seconds # Returns behind Sun
```

📖 *Full property, geometry & layering specs: [Chapter 3 — Shapes & Properties](docs/03-Shapes-and-Properties.md) · [Chapter 7 — Visual Hierarchy & Shape Grouping](docs/07-Hierarchy-and-Grouping.md)*

---

### 4. Animating Your Shapes

While `with` and `have` change a shape **instantly**, four animation instructions transition a shape **smoothly over time**:

- **`move`** — glides a shape `up`, `down`, `left`, or `right` (in pixels or canvas `percent`, e.g., `25 percent right`)
- **`resize`** — scales a specific shape dimension (like `length` or `radius`) or its wrapping-box `size` using a positive decimal (`1.5`) or percentage (`150 percent`, strictly `> 0`)
- **`rotate`** — spins a shape `left` or `right` by degrees (`deg`) or radians (`rad`)
- **`recolor`** — blends a specific color property (`background`, `border`, or `text`) to a new color string

```aniproc
shape A_circle is circle with position at (100, 100)
move A_circle 20 up and 10 left
move A_circle 20 down

shape Box is square with background "#1e293b" color, position at (140, 180)
recolor Box background "#ff0000" in 2 seconds
resize Box length 1.5
resize Box size 150 percent with pivot at up left
```

*(Notes on `resize`: When resizing wrapping-box `size`, add `with pivot at ...`—such as `up left`, `center`, or `(40, 20)`—to pin which spot stays still. On symmetrical shapes like `square` and `circle`, resizing `size width` or `size height` scales both axes equally so they keep their shape—use `rectangle` or `oval` when you want to stretch just one side. Rotated elements scale along their own local width/height without skewing.)*

#### Controlling speed and feel (`in` and `with`)

If you omit the time or curve, every animation runs in **`0.3 seconds`** at a steady **`linear`** speed by default. You can customize how long an animation takes (`milliseconds`, `seconds`, or `minutes`; `0 seconds` snaps immediately while negative times stop with an error) and pick a **transition curve**:

- `linear` — **(default)** steady, even speed
- `ease` — gentle start and gentle stop
- `ease-in` — starts slowly, then speeds up
- `ease-out` — starts briskly, then glides softly to a stop
- `ease-in-out` — smooth start, faster middle, soft landing

```aniproc
move A_circle 40 right in 2 seconds with ease-out
rotate A_circle 45deg left in 500 milliseconds with ease
```

> [!TIP]
> If you want two movements to use *different* motion curves, write them on two separate lines:
> ```aniproc
> move A_circle 20 left with ease-in
> move A_circle 10 right with ease-out
> ```

#### Gliding to match another shape (`to` and `offset`)

Instead of guessing pixel numbers, tell one shape to match another shape's position, rotation, dimensions (matching the same property or wrapping-box `size`), or active color using `to`. `move` aligns the moving shape's `position` (`anchor`) to the target's `position`—add `offset` (in pixels or canvas `percent`) if you want it to park right next to the target rather than directly on top of it:

```aniproc
move Square1 to Square2 with 10 up offset and ease-out
resize Square1 size width to Banner in 500 milliseconds
```

*(Trying to match a hidden shape, an empty `group`, a shape property the target doesn't have, or a color set to `none` stops playback with a clear explanation.)*

📖 *Detailed timing & transition specs: [Chapter 4 — Animations & Transitions](docs/04-Animations.md)*

---

### 5. Timing: Step-by-Step vs. All at Once

By default, `aniproc` plays animations **one after another**—each line finishes before the next line begins.

When you want an animation to start **without making the next line wait**, put **`async`** in front of it:

```aniproc
shape Spinner is square
async move Spinner 60 right in 2 seconds
async rotate Spinner 180deg right in 2 seconds
```

Here, `Spinner` glides right and rotates **at the exact same time**.

> [!IMPORTANT]
> `aniproc` prevents a shape from fighting with itself: if you run two `async move` steps (or two `async resize` steps) on the *same* shape, the second one politely waits in line until the first one finishes. Different channels—like `move` + `rotate`, or `recolor` on `background` + `recolor` on `border`—always run together in parallel.

#### Adding pauses or waiting for `async` animations (`wait`)

Use `wait` to hold the scene for a moment (defaulting to `0.3 seconds` if you omit the time), or write `wait async` to pause until every active `async` motion finishes before starting the next step:

```aniproc
async move CardA 180 right in 1 seconds
async move CardB 180 right in 2 seconds

wait async # Waits until both cards finish moving
wait 1 seconds # Holds the pose for 1 second
CardA contains "Done!"
```

#### Playback controls & friendly error messages

- **Play / Pause and Stop**: Every `aniproc` view uses just two simple controls—**Play / Pause** (to start, freeze in place, or resume) and **Stop** (to reset everything back to the beginning).
- **Clear, human-friendly errors**:
  - **Before playing (typos & formatting)**: If a line has a typo (such as forgetting quotes around `"#12aabb"` or indenting with spaces instead of `Tab`), `aniproc` catches it right away and shows a short summary with a **how-to-fix tip**.
  - **While playing (missing names or math issues)**: If something goes wrong mid-animation (like moving a shape name that hasn't been created yet or dividing by `0`), playback stops safely and tells you the exact line and reason in plain English—never cryptic code errors.

📖 *Concurrency, `wait`, canvas frame & error rules: [Chapter 9 — Execution Model, Canvas, Playback & Error Handling](docs/09-Execution-Model.md)*

---

### 6. Saving Numbers, Text & Random Values

If you use the same number or label in several places, save it under an initial-uppercase name with `number` or `string`, then plug it in anywhere using `$Name` (or `${Name}`). Numbers can be whole numbers, decimals, or negative (even in movements like `move Card -10 right`):

```aniproc
number StartSpot is 10.5
string Greeting is "Hello"

shape Card is square with position at (current, $StartSpot)
Card contains $Greeting

# Update (mutate) an existing variable later using 'is'
StartSpot is 40
```

*(Wrap text in double quotes `"..."` or single quotes `'...'`, and put `\` before a quote if you need one inside the text. Numbers follow standard JavaScript precision limits. Updating a variable with `is` always modifies that existing variable—`aniproc` never silently creates hidden local copies.)*

> [!WARNING]
> While `aniproc` lets you reassign a variable with `is`, avoid switching a variable from a `number` to a `string` (or vice versa) mid-script—changing a variable's kind can cause unexpected behavior in later steps that rely on it.

#### Joining pieces of text (`concatenate`)

To combine several text variables or words with a separator between them, use `concatenate ... with`:

```aniproc
string TitlePrefix is "Step"
string StepName is "One"
string FullCaption is concatenate $TitlePrefix, $StepName with ": "
Card contains $FullCaption # Shows "Step: One"
```

#### Calculating numbers (`operation` and math helpers)

To keep animation lines clean and easy to read, **inline math is not written inside motion commands**. Instead, compute math on its own line with `operation of`, or use built-in helpers like `sin`, `cos`, `pow`, `sqrt`, `log`, and `round`:

```aniproc
number BaseOffset is 15
number Gap is 4
number NextSpot is operation of (BaseOffset + 10 * 2) - Gap

number WaveHeight is sin of 45deg
number RoundedWave is round of WaveHeight
```

#### Picking random numbers (`random`)

Pick a random number (including decimals) within an inclusive closed range—both `from` and `to` are required and included:

```aniproc
number LuckySpot is random from -10.5 to 20.5
```

#### Automatic value conversions

`aniproc` converts compatible values automatically depending on what an instruction expects, so you never have to write conversion code:

- **Text → Number**: If the text represents a valid number, `aniproc` uses that number (`"42"` becomes `42`, `"-12.5"` becomes `-12.5`). If it cannot be read as a number, `aniproc` falls back to **how many characters long** the text is (`"Hello"` becomes `5`).
- **Number → Text**: Using a `number` inside `contains` or `concatenate` turns it into text automatically (`3` becomes `"3"`).
- **Collection (`set`) → Number**: Using a `set` where a `number` is expected gives **how many items** are in the collection (`0` when empty).
- **Collection (`set`) → Text**: Using a `set` inside `contains` or `concatenate` converts its items to text and joins them with `", "` (for example, `"Plan, Draw, Animate"`).
- **Shape → Point**: When working with `point` coordinates, using a visible `shape` where a `point` is expected snapshots the shape's current `position`.
- **Point → Collection (`set`) & Text**: Using a `point` as text formats it as `"(horizontal, vertical)"`, and using a `point` where a `set` is expected splits it into 1-based `[horizontal, vertical]` so you can loop through its two coordinates with `while {Value} in {Set}`.

> [!WARNING]
> **Incompatible type conversions stop playback with a runtime error.**
> Any conversion pair not listed above is rejected—for example, trying to use a `shape` directly as text or as a number, turning a number or text into a `shape`, extracting a `point` from a hidden shape (`none position`), or casting a `group` to another type will immediately stop the animation and display an explicit runtime error.

📖 *Precision bounds, all math helpers & type rules: [Chapter 2 — Types, Variables & Built-in Helpers](docs/02-Types-and-Values.md)*

---

### 7. Making Decisions & Repeating Steps

You can make your animation respond to where shapes currently are by indenting lines under **`when`** (for one-time decisions) or **`while`** (for repeating loops).

#### Making a decision (`when ... then ... else`)

```aniproc
number TargetY is 10
shape Marker is square with position at (current, $TargetY)
shape ArrowLeft is circle
shape ArrowUp is circle

when position vertical from Marker is ${TargetY} then
	move ArrowLeft 10 left
else
	move ArrowUp 10 up
```

#### Repeating while a condition holds (`while`)

Because `0` vertical is at the top of the canvas, starting at `(current, 50)` places `Block` lower down, and each `move Block 10 up` step reduces `position vertical` toward `TopLimit`:

```aniproc
number TopLimit is 10
shape Block is square with position at (current, 50)

while position vertical from Block is greater or equals than ${TopLimit}
	move Block 10 up
```

- Read a property from a shape with `from` (e.g., `position vertical from Block`). When you only compare plain variables, no `from` is needed.
- Compare values with plain words: `is`, `is not`, `is greater than`, `is less than`, `is greater or equals than`, `is less or equals than`.
- Combine multiple checks with `and` or `or`. They are always read **left to right**, and brackets for grouping are not allowed.
- Need more than two branches? Put another `when` inside the `else` block, indented one more tab.
- Loops that never stop are allowed (great for spinners), and you can also loop through every element of a collection using **`while {Element} in {Set}`** (see [Section 8](#8-grouping-shapes--reusable-actions) below). Every `when`, `else`, or `while` block must have at least one step inside it, indented with **tabs** only (not spaces).

> [!NOTE]
> **Good to know when comparing values (`is`, `greater`, `less`):**
> - **Comparing text to a number checks text length**: Because non-numeric text converts to its character count when compared against a number, `"Hello" is 5` is **`true`** (5 letters)! When checking what words a text variable holds, compare it against quoted text (`$Greeting is "Hello"` or `$Stage is "5"`).
> - **Comparing calculated decimals**: Decimal math follows standard computer floating-point precision, where `operation of 0.1 + 0.2` can leave a tiny rounding tail (`0.30000000000000004`) that does not match `is 0.3` exactly. Use `round` first or check ranges with `is greater than` / `is less than`.
> - **Comparing colors**: Color checks compare the exact text characters (`"#ff0000"` does not match `"#FF0000"` or `"rgb(255, 0, 0)"`), so write colors in one consistent format throughout your script.

> [!CAUTION]
> Nothing written after a never-ending loop will run, so put it at the end of your animation. Always include a timed animation (without `async`) or a positive `wait` inside such a loop—if a loop repeats more than `10,000` instant steps in a single frame without advancing time, `aniproc` halts playback safely with a friendly error instead of freezing the host application.

📖 *Full comparison & loop specs: [Chapter 5 — Expressions & Control Flow](docs/05-Control-Flow.md)*

---

### 8. Grouping Shapes & Reusable Actions

#### Grouping items into a collection (`set`) and looping with `while ... in`

Group several shapes (or numbers, or strings) together with `set ... of`, then step through every item in order using **`while {ElementName} in {SetName}`** (referencing the current item inside the tab-indented block as `$ElementName`). Across all of `aniproc`, **`while ... in` is the only instruction that creates a temporary local variable** (`ElementName`), which points directly to each item in the collection and disappears when the loop ends:

```aniproc
set Cards of Card1, Card2, Card3, Card4

while Card in Cards
	move $Card to DeckSpot with ease
```

*(Keep all items in a `set` of the same kind—for example, all shapes—so every item supports the same actions. When using `point` values, `while Coord in $MyPoint` also works automatically by splitting the point into `[horizontal, vertical]`.)*

You can change a collection in place at any time, and pick or replace an item by its **1-based position** (`1` is the first item, `2` is the second, and so on—using `0`, an out-of-range position, or removing an item not in the collection stops playback with an explicit error):

```aniproc
add Card5 to Cards
remove Card1 from Cards

shape FirstCard is get 1 item from Cards
item 1 from Cards is Card6
```

#### Combining shapes into one moving unit (`group`)

While a `set` is a checklist to loop through one item at a time, a **`group`** binds multiple shapes into **one combined visual object** that behaves just like a single shape—moving, rotating, resizing, hiding, and changing layers (`goes`) together while keeping their spacing intact:

```aniproc
shape Cabin is square with background "#3b82f6" color, position at (50, 40)
shape WheelLeft is circle with background "#111827" color, position at (45, 80)
shape WheelRight is circle with background "#111827" color, position at (85, 80)

group Car of Cabin, WheelLeft, WheelRight

# Move, rotate, or resize the whole Car together (pivots around its anchor by default, or use 'with pivot at ...' on resize)
move Car 150 right in 2 seconds with ease-in-out
rotate Car 15deg right
```

- **Dynamic members & empty groups**: Attach or detach shapes at any point with `add Trailer to Car` and `remove Trailer from Car`. If all members are removed so a `group` becomes empty, **the group is not displayed** (including any outer frame or caption, with `size` returning `0`) until a visible shape is added back.
- **Container-only styling (no inheritance)**: Styling a `group` (`Car have border "#94a3b8" color`) draws an outer frame around the group's container box without overriding the individual colors of its member shapes.

#### Saving reusable routines (`activity` and `do`)

If you repeat the same choreography in multiple places, define an **`activity`** once and trigger it whenever you want with **`do`**. Activities pass every input **by reference** and **never create local variables**—any change you make to a parameter or outer variable inside an `activity` updates that original variable directly (declare all variables in your main script outside `activity`):

```aniproc
activity AlignShapes with MovingShape, AnchorShape
	move $MovingShape to $AnchorShape with ease-out

shape BoxA is square with position at (current, 10)
shape BoxB is square with position at center

do AlignShapes with BoxA, BoxB
```

If an activity needs no inputs, leave out `with` and just write `do PulseBanner`.

📖 *Collections, composite groups & activity rules: [Chapter 6 — Collections & Activities](docs/06-Collections-and-Activities.md) · [Chapter 7 — Visual Hierarchy & Shape Grouping](docs/07-Hierarchy-and-Grouping.md)*

---

### 9. Points, Paths & Motion Routes

#### Named coordinates (`point`, `current`, compass spots) and `percent` positions

Save reusable **`(horizontal, vertical)`** coordinate pairs in explicit parentheses—or compass spots like `up left` and `down right`—with **`point`** (using pixels, proportional **`percent`** values, or `current` to leave one coordinate unchanged):

```aniproc
point CenterSpot is center
point CustomMid is (50 percent, 50 percent)
point ArchPeak is (160, 20)
ArchPeak is (current, 15) # Updates vertical to 15, keeping horizontal at 160
```

#### Drawing straight lines and smooth curves (`path`, `draw`, `erase`)

Create a single straight line on one line, or build a multi-segment route of straight lines and Bézier curves (`via` control points) inside a tab-indented **`path`** block. A `path` defaults to `position at up left` `(0, 0)` with its local `(0, 0)` aligned to `position`, and inline `(h, v)` / `point` steps are **relative to the path's `position`**:

```aniproc
path Divider is line from (0, 0) to (200, 0) with position at (20, 40)

path Trail with position at (40, 40), border "#2ec111" color and 2 weight and dashed style
	start at (0, 80)
	line to (100, 80)
	curve to (200, 20) via ArchPeak
	close
```

*(Note: Named `point` variables like `ArchPeak` store plain `(h, v)` local offsets relative to the path's `position` and stay **live**—moving `ArchPeak` later bends `Trail` in real time! By contrast, writing a `shape` name or lowercase compass spot directly inside a `path` step—such as `line to Box1` or `line to center`—snapshots that exact canvas spot into the path's local coordinates when the `path` is created.)*

- **Stroke & fill**: `border color` styles the stroke (`none border` disables it completely so the path acts as an invisible guide rail), and `background color` fills the shape only when the path ends with `close`.
- **Revealing & erasing**: `erase Trail in 1 seconds` retracts the line to `0 percent` and leaves it hidden (keeping its `border color` saved), and `draw Trail in 2 seconds` reveals the line to `100 percent` and leaves it visible (use `none draw` in `with` if you want a path to start hidden before its first `draw`).

#### Gliding along a path (`move ... along`)

Make any shape or `group` travel along a `path` using **`along`** (with optional `facing` to steer along curves, `reverse`, `offset`, or `from ... percent to ... percent` partial ranges):

```aniproc
shape Orb is circle with background "#38bdf8" color
move Orb along Trail in 4 seconds with ease-in-out and facing
```

📖 *Full point, Bézier path & motion-path specs: [Chapter 8 — Points, Paths & Motion Paths](docs/08-Points-and-Paths.md)*

---

## Technical Language Reference

The technical specification in **[`docs/`](docs/Home.md)** is structured flat for direct publishing to a **GitHub Wiki** (including [`Home.md`](docs/Home.md), [`_Sidebar.md`](docs/_Sidebar.md), and [`_Footer.md`](docs/_Footer.md)):

| Reference Chapter | What It Covers |
| :--- | :--- |
| **[Wiki Home & Notation](docs/Home.md)** | Grammar notation (`{}`, `\|`, `[]`, `,`) and specification layout |
| **[1. Lexical Structure & Formatting](docs/01-Lexical-Structure.md)** | Line rules, tab-only indentation, case sensitivity, initial-uppercase `[A-Z]` identifiers, literals, and `#` comments |
| **[2. Types, Variables & Built-in Helpers](docs/02-Types-and-Values.md)** | Core types, `is` mutation, `$Var` / `${Var}` substitution, math/string helpers, and the type compatibility matrix |
| **[3. Shapes & Properties](docs/03-Shapes-and-Properties.md)** | Top-left `(0, 0)` coordinates, `position at (h, v)`, `up`/`down` compass indicators, `current`, `anchor`, wrapping-box `size`, 5 shapes (SSS `triangle`), `with`/`have`, `none`, and built-in defaults |
| **[4. Animations & Transitions](docs/04-Animations.md)** | `move`, `resize`, `rotate`, `recolor`, duration units, curves, `pivot at`, and `to` / `offset` |
| **[5. Expressions & Control Flow](docs/05-Control-Flow.md)** | Property lookups with `from`, comparisons & type/float notes, `and`/`or`/`not`, `when`, and `while` |
| **[6. Collections & Activities](docs/06-Collections-and-Activities.md)** | 1-based `set` collections, `add`/`remove`, indexing, `while ... in` local items, and pass-by-reference `activity` / `do` routines |
| **[7. Visual Hierarchy & Shape Grouping](docs/07-Hierarchy-and-Grouping.md)** | Overlap ordering (`front`, `back`, `goes`), composite `group` objects (hidden when empty), container-only styling, and anchor-pivoted motion |
| **[8. Points, Paths & Motion Paths](docs/08-Points-and-Paths.md)** | Parenthesized `(horizontal, vertical)` `point` type, `up`/`down` compass indicators, `current`, general `percent` unit, Bézier/line `path` blocks, `draw`/`erase`, and `move ... along` |
| **[9. Execution Model, Canvas, Playback & Error Handling](docs/09-Execution-Model.md)** | Sequential playback, 7-channel `async` queues, `wait` / `wait async`, `640 × 360` clipped canvas, Play/Pause & Stop, and error tips |
| **[10. Keywords & Grammar Reference](docs/10-Keywords-and-Grammar.md)** | Complete 81-keyword catalog and consolidated syntax cheat sheet |
| **[11. Mathematical Structure & Automata (DFA / AFD)](docs/11-Mathematical-Structure-and-Automata.md)** | Formal 5-tuple DFA definitions, transition equations, and Mermaid state machine diagrams sectioned by feature |
| **[Specification Review](docs/Specification-Review.md)** | Complete audit log of all 24 implemented resolutions (**C1–C10**, **F1–F14**) and optional simplifications (**S1–S5**) |
| **[Proposal: Line Connectors *(Future Release)*](docs/Proposal-Line-Connectors.md)** | Live shape-to-shape `connector` lines (`line`, `elbow`, `curve`), wrapping-box anchors, and arrowheads |

---

## Package Development

`aniproc-core` is designed as a **zero-dependency, host-agnostic ES2022 TypeScript package** (no DOM or Node.js runtime dependencies) that can be shared across any host viewer or editor integration.

| Command | Description |
| :--- | :--- |
| `npm install` | Install development dependencies |
| `npm run typecheck` | Run TypeScript strict type-checking (`tsc --noEmit`) |
| `npm run build` | Emit ES module output and `.d.ts` declarations to `dist/` |
| `npm run lint` | Run ESLint checks across `src/` and `tests/` |
| `npm test` | Build `dist/` and run the `node:test` specification, unit, integration, and regression suites under `tests/` |

### Automated GitHub Wiki Sync

Pushes to `main` touching `docs/**` (or manual `workflow_dispatch` runs) trigger [`.github/workflows/sync-wiki.yml`](.github/workflows/sync-wiki.yml), which validates all flat Wiki page slugs and mirrors `docs/` (`rsync --delete`) to `https://github.com/maskla-dev/aniproc.wiki.git`:

1. **One-time Wiki initialization**: Ensure the **Wiki** feature is enabled on `maskla-dev/aniproc` and create its initial starter page once in the GitHub UI so GitHub provisions `aniproc.wiki.git`.
2. **Authentication**:
   - When running directly inside `maskla-dev/aniproc`, the default `GITHUB_TOKEN` (`contents: write`) authenticates automatically.
   - When running from a separate repository (such as `maskla-dev/aniproc-core`) pushing cross-repo to `maskla-dev/aniproc.wiki.git`, add a repository secret named **`WIKI_DEPLOY_TOKEN`** containing a Fine-Grained Personal Access Token with **Contents: Read and write** permission on `maskla-dev/aniproc`.
