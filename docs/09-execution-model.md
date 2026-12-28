# 9. Execution Model, Canvas, Playback & Error Handling

[← Points, Paths & Motion Paths](08-points-and-paths.md) · [Reference Index](README.md) · [Next: Keywords & Grammar Reference →](10-keywords-and-grammar.md)

## Plain-Language Summary

By default, `aniproc` plays your script like a movie storyboard—**one instruction finishes before the next one begins**, `async` lets multiple animations run side by side, and `wait` adds timed pauses or waits for parallel animations to settle. Every animation renders on a responsive **`640 × 360` logical canvas** with clean frame clipping, simple **Play / Pause** and **Stop** controls, and plain-English error messages.

---

## 9.1 The Sequential Rule (Default)

Every instruction in `aniproc` runs in top-to-bottom order:

1. Instant instructions (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, `have`, `contains`, `goes`, `add`, `remove`) complete immediately.
2. Timed instructions (`move`, `resize`, `rotate`, `recolor`, `draw`, `erase`, `wait`) run for their full duration before the next line starts.

```aniproc
shape Orb is circle
move Orb 50 right in 2 seconds
rotate Orb 90deg right in 1 seconds
```

In the example above, `Orb` moves right for 2 seconds first, and **only after stopping** does it rotate for 1 second (total time: 3 seconds).

---

## 9.2 Non-Blocking Animations (`async`)

Prefixing an animation instruction with `async` enables **"start and don't wait"** behavior: `aniproc` begins the animation and immediately advances to the next line.

### Syntax Pattern

```text
async {move | resize | rotate | recolor | draw | erase} ...
```

### Example: Simultaneous Motion

```aniproc
shape Orb is circle
async move Orb 50 right in 2 seconds
async rotate Orb 90deg right in 2 seconds
```

Because `move` changes `position` and `rotate` changes `orientation`, both animations run **at the exact same time** over the same 2-second window.

---

## 9.3 Per-Property Execution Stack (Queueing Rule)

To prevent two animations from pulling the exact same property in conflicting directions at once, `aniproc` enforces a **per-property execution stack** on each shape, `group`, `point`, or `path`, organized into **7 independent queue channels**:

1. **`position`**: All `move` instructions (`move ... {direction}`, `move ... to`, `move ... along`), plus `resize ... with pivot at {pivot}` whenever `{pivot}` differs from the element's `anchor` (because off-anchor pivot scaling translates `position`).
2. **`dimensions`**: All `resize` instructions on that target—whether targeting an intrinsic geometry property (`length`, `radius`, `width`, `height`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`) or wrapping-box `size` (`size`, `size width`, `size height`).
3. **`orientation`**: `rotate` instructions, plus `move ... along ... with facing` (which occupies both `position` and `orientation`).
4. **`background color`**: `recolor {Target} background ...`
5. **`border color`**: `recolor {Target} border ...`
6. **`text color`**: `recolor {Target} text ...`
7. **`stroke reveal`** *(on `path` only)*: `draw {Path}` and `erase {Path}`.

| Scenario on the Same Target | Affected Queue Channels | Runtime Behavior |
| :--- | :--- | :--- |
| `async move` followed by `async rotate` | Different (`position` vs. `orientation`) | **Runs in parallel** — neither waits for the other. |
| `async recolor ... background` followed by `async recolor ... border` | Different (`background color` vs. `border color`) | **Runs in parallel** — each color channel has its own queue. |
| `async resize ... length` followed by `async resize ... size` | Same (`dimensions`) | **Stacked in queue** — all geometry and `size` resizes share one `dimensions` queue. |
| `async move ... along ... with facing` followed by `async rotate` | Overlapping (`orientation` used by `facing`) | **Stacked in queue** — `rotate` waits until `facing` travel finishes. |
| `async draw` followed by `async move` *(on a `path`)* | Different (`stroke reveal` vs. `position`) | **Runs in parallel** — path reveals while gliding. |
| `async draw` followed by `async erase` *(on a `path`)* | Same (`stroke reveal`) | **Stacked in queue** — `erase` waits for `draw` to finish. |
| `async move` followed by `async move` | Same (`position`) | **Stacked in queue** — the second `move` automatically waits for the first `move` to finish. |
| `async move` followed by regular `move` | Same (`position`) | **Stacked in queue** — the regular `move` waits for the `async move` to finish, and blocks later lines until done. |

> [!WARNING]
> Even with `async`, animations targeting the **same queue channel** of the **same target** always execute one after the other in the order they were scheduled (including `in 0 seconds` instant transitions).

---

## 9.4 Pauses & Synchronization (`wait`)

Use `wait` either to hold the current scene for a timed beat or to wait until all active `async` animations have finished before moving on to the next step.

### Syntax Patterns

```text
wait {duration} {milliseconds | seconds | minutes}
wait
wait async
```

| Form | Behavior |
| :--- | :--- |
| **`wait {duration} {unit}`** | Pauses script progression for `{duration}` (`0` completes immediately in `0ms`; any negative or non-finite `{duration} < 0` throws an explicit runtime error). Already-running `async` animations continue playing during the wait. |
| **`wait`** | Pauses script progression for the default duration of **`0.3 seconds`** (`300 milliseconds`). |
| **`wait async`** | Pauses script progression until **all currently active and queued `async` animations complete**, then immediately advances to the next line. |

### Example

```aniproc
shape CardA is square with position at (100, 120)
shape CardB is circle with position at (100, 240)

# Start two parallel motions of different lengths
async move CardA 200 right in 1 seconds with ease-out
async move CardB 200 right in 2.5 seconds with ease-out

# Wait until both async movements finish, then hold for 1 second
wait async
wait 1 seconds
CardA contains "Done!"
```

> [!WARNING]
> Inside an infinite `while` loop ([Chapter 5 §5.5](05-control-flow.md#infinite-loops--empty-blocks)), `wait 0 seconds` (or `wait async` when no `async` animations are active) advances zero time. If any `while` loop runs more than **`10,000` consecutive zero-time iterations** in a single animation frame without advancing time, playback halts safely with an explicit runtime error so Obsidian never freezes.

---

## 9.5 Canvas Viewport & Edge Clipping

### Responsive `640 × 360` Logical Viewport

Every `aniproc` block renders inside a standard **`640 × 360` (`16:9`) logical pixel coordinate grid** that scales responsively to fit **`100%` of the Obsidian note column**:

- **Logical range**: `0` to `640` horizontal (left to right) and `0` to `360` vertical (top to bottom) using `(horizontal, vertical)` coordinates, with compass indicators mapping across the 3×3 canvas grid (`up left` = `(0, 0)`, `center` = `(320, 180)`, `down right` = `(640, 360)`; see [Chapter 3 §3.3](03-shapes-and-properties.md#canvas-compass-indicators--unified-space-separated-pairs-position-at-and-anchor)).
- **Device consistency**: Because the logical grid scales proportionally to the pane width, pixel positions and movements look identical across wide desktop monitors and narrow mobile screens.

### Hard Frame Clipping

- **Clipped at canvas borders**: Elements (or portions of elements) that move past `0` or beyond `640` horizontal / `360` vertical are cleanly clipped at the viewport frame (`overflow: hidden`), preventing elements from spilling over surrounding Markdown text or causing page layout shifts.
- **Coordinates preserved off-screen**: Clipped elements keep updating their coordinates normally off-stage so they can glide into or back into the visible frame smoothly.

---

## 9.6 Viewer Playback Controls

Rendered `aniproc` blocks in Obsidian include a minimal two-control playback bar designed for simplicity:

| Control | Behavior |
| :--- | :--- |
| **Play / Pause** *(toggle)* | **Play** starts the script from line 1 (or smoothly resumes all active timers, `wait` beats, loops, and `async` queues from the exact moment it was paused). **Pause** freezes all motion in place without losing progress. |
| **Stop** | Halts playback immediately, clears all active or queued `async` animations, `wait` timers, and loops, and resets every shape, group, point, path, and variable back to the initial pre-play state. |

> [!NOTE]
> **Only Play / Pause and Stop are supported.** Timeline scrubbing sliders, speed multipliers, and frame-stepping controls are intentionally omitted so procedural scripts (such as `random` values and `while` loops) always behave predictably.

---

## 9.7 Error Handling & Non-Technical Diagnostics

`aniproc` is built for everyday note-takers, not programmers. **Every error—syntax or runtime—must be caught by the engine** and displayed directly inside the `aniproc` block. Raw JavaScript exceptions, stack traces, or technical parser terms (such as *"AST error"* or *"Unexpected token EOF"*) must never leak to the reader, and an error must never crash Obsidian's reading view.

### 9.7.1 Syntax Errors (Condensed Summary + Fix Tip)

Syntax checks run across the entire code block **before** playback begins. If a syntax mistake is found, the animation does not start partially; instead, it shows a **condensed summary** paired with an actionable **fix tip**:

1. **Line reference**: The exact line number (and highlighted word) where the issue appears.
2. **Condensed explanation**: One short sentence stating what could not be understood, in plain language.
3. **Fix tip**: A concrete example showing how to write the line properly.

| Common Mistake | Condensed Message | Fix Tip Shown to Reader |
| :--- | :--- | :--- |
| `shape card is square` | **Line 1:** Custom name `card` must start with an uppercase letter (`A-Z`). | Start all variable and element names with a capital letter: `shape Card is square` |
| `shape Card is Square` | **Line 1:** `Square` looks like a custom name rather than a built-in shape. | Write built-in shapes in lowercase: `shape Card is square` |
| `Card have border #12aabb color` | **Line 2:** Color values must be wrapped in quotes (`#` alone starts a comment). | Put quotes around the color: `Card have border "#12aabb" color` |
| Spaces used to indent a block | **Line 4:** Indented step uses spaces instead of a tab. | Indent lines inside `when`, `else`, `while`, `activity`, or `path` using the `Tab` key. |
| `recolor Card "#ff0000"` | **Line 5:** `recolor` needs to know which part of `Card` to color. | Add `background`, `border`, or `text`: `recolor Card background "#ff0000"` |
| `Card have position at up down`<br>`Card have anchor left right` | **Line 6:** `up down` (or `left right`) combines two words from the same axis. | Pair one vertical word (`up`, `center`, `down`) with one horizontal word (`left`, `center`, `right`), such as `position at up left` or `anchor down right` *(use `up` and `down`, not `top` or `bottom`)*. |
| `X is operation of 10 + 50 percent` | **Line 7:** `percent` cannot be used inside `operation of` formulas. | Use plain numbers in `operation of`, and use `percent` directly in positions, `move`, `resize`, or `along`. |
| `number Temp is 1` *(inside `activity`)* | **Line 8:** New variables cannot be declared inside an `activity`. | Declare `number Temp is 1` outside the `activity` and update it inside with `Temp is ...`. |

> [!WARNING]
> **Contradictory compass pairs (and retired `top` / `bottom` words) are caught before playback:**
> Both `position at` and `anchor` standardize on space-separated compass words (`up`, `center`, `down`, `left`, `right`). Any same-axis pair—specifically `up down`, `down up`, `left right`, `right left`, or repeated edges like `up up` and `left left`—as well as retired words `top` or `bottom`, must be rejected during syntax checking with a fix tip rather than silently picking one word.

---

### 9.7.2 Runtime Errors (Explicit Plain-Language Cause)

Runtime errors happen **while** an animation is playing (for example, using a name that was never created, dividing by zero, attempting an incompatible type conversion, reading an out-of-range 1-based collection position, setting impossible triangle side lengths, or exceeding the activity call limit).

When a runtime error occurs, playback halts safely and displays an **explicit** explanation—never failing silently:

1. **Exact stopping point**: The line number (and `activity` name, if inside one) where playback stopped.
2. **Explicit reason**: Names the exact shape, group, point, path, variable, collection, or value that caused the stop and states why it could not continue in plain words.
3. **What to check**: Direct guidance on what to add or adjust in the script.

| Runtime Situation | Explicit Message Shown to Reader |
| :--- | :--- |
| Undeclared target (`move Ghost 20 up`) | **Stopped at Line 6:** Cannot move `Ghost` because no element named `Ghost` exists yet. Check the spelling or declare it earlier. |
| Out-of-range 1-based index (`get 0 item from Deck`) | **Stopped at Line 8:** Cannot read item `0` from `Deck` because collection positions start at `1` (`Deck` currently has `3` items: `1` to `3`). |
| Triangle inequality violated (`Tri have hypotenuse 200, adjacent 40, opposite 40`) | **Stopped at Line 9:** Triangle `Tri` sides (`200`, `40`, `40`) cannot form a closed triangle because every side must be shorter than the other two added together. |
| Cross-shape property or `none` match (`resize SquareA length to CircleB` or `recolor BoxA border to BoxB` with `none border`) | **Stopped at Line 10:** `CircleB` is a `circle` and has no `length` property to match. Use `resize SquareA size width to CircleB` (or `size`) instead. |
| Division by zero (`X is operation of 10 / 0`) | **Stopped at Line 11:** Cannot divide by `0` in `operation of 10 / 0`. Make sure the number after `/` is not zero. |
| Non-positive scale or negative duration (`resize Box size 0` or `wait -1 seconds`) | **Stopped at Line 12:** `resize` scale factor must be greater than `0` (got `0`). To hide `Box`, use `Box have none position`. |
| Zero-time infinite `while` loop (> `10,000` instant iterations) | **Stopped at Line 13:** `while` loop repeated over `10,000` times without advancing animation time. Add a positive timed animation or `wait` inside the loop. |
| Recursive `activity` hits call-stack limit | **Stopped at Line 14 (in `SpinLoop`):** Activity `SpinLoop` called itself too many times without stopping. Add a `when` check so it eventually finishes. |
