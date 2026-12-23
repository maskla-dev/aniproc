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
shape orb is circle
move orb 50 right in 2 seconds
rotate orb 90deg right in 1 seconds
```

In the example above, `orb` moves right for 2 seconds first, and **only after stopping** does it rotate for 1 second (total time: 3 seconds).

---

## 9.2 Non-Blocking Animations (`async`)

Prefixing an animation instruction with `async` enables **"start and don't wait"** behavior: `aniproc` begins the animation and immediately advances to the next line.

### Syntax Pattern

```text
async {move | resize | rotate | recolor | draw | erase} ...
```

### Example: Simultaneous Motion

```aniproc
shape orb is circle
async move orb 50 right in 2 seconds
async rotate orb 90deg right in 2 seconds
```

Because `move` changes `position` and `rotate` changes `orientation`, both animations run **at the exact same time** over the same 2-second window.

---

## 9.3 Per-Property Execution Stack (Queueing Rule)

To prevent two animations from pulling the exact same property in conflicting directions at once, `aniproc` enforces a **per-property execution stack** on each shape, `group`, `point`, or `path`:

| Scenario on the Same Target | Affected Properties | Runtime Behavior |
| :--- | :--- | :--- |
| `async move` followed by `async rotate` | Different (`position` vs. `orientation`) | **Runs in parallel** — neither waits for the other. |
| `async move ... along ... with facing` followed by `async rotate` | Overlapping (`orientation` used by `facing`) | **Stacked in queue** — `rotate` waits until `facing` travel finishes. |
| `async draw` followed by `async move` *(on a `path`)* | Different (stroke display vs. `position`) | **Runs in parallel** — path reveals while gliding. |
| `async draw` followed by `async erase` *(on a `path`)* | Same (stroke display override) | **Stacked in queue** — `erase` waits for `draw` to finish. |
| `async move` followed by `async move` | Same (`position`) | **Stacked in queue** — the second `move` automatically waits for the first `move` to finish. |
| `async move` followed by regular `move` | Same (`position`) | **Stacked in queue** — the regular `move` waits for the `async move` to finish, and blocks later lines until done. |

> [!WARNING]
> Even with `async`, animations targeting the **same property** of the **same target** always execute one after the other in the order they were scheduled.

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
| **`wait {duration} {unit}`** | Pauses script progression for the specified duration (any already-running `async` animations continue playing during the wait). |
| **`wait`** | Pauses script progression for the default duration of **`0.3 seconds`** (`300 milliseconds`). |
| **`wait async`** | Pauses script progression until **all currently active and queued `async` animations complete**, then immediately advances to the next line. |

### Example

```aniproc
shape cardA is square with position 120 vertical and 100 horizontal
shape cardB is circle with position 240 vertical and 100 horizontal

# Start two parallel motions of different lengths
async move cardA 200 right in 1 seconds with ease-out
async move cardB 200 right in 2.5 seconds with ease-out

# Wait until both async movements finish, then hold for 1 second
wait async
wait 1 seconds
cardA contains "Done!"
```

> [!WARNING]
> Inside an infinite `while` loop ([Chapter 5 §5.5](05-control-flow.md#infinite-loops--empty-blocks)), `wait 0 seconds` (or `wait async` when no `async` animations are active) advances zero time and must be avoided so the view does not freeze.

---

## 9.5 Canvas Viewport & Edge Clipping

### Responsive `640 × 360` Logical Viewport

Every `aniproc` block renders inside a standard **`640 × 360` (`16:9`) logical pixel coordinate grid** that scales responsively to fit **`100%` of the Obsidian note column**:

- **Logical range**: `0` to `640` `horizontal` (left to right) and `0` to `360` `vertical` (top to bottom), with `position center` resolving to `(180 vertical, 320 horizontal)` (see [Chapter 3 §3.3](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size)).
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
| `shape card is Square` | **Line 1:** `Square` looks like a custom name rather than a built-in shape. | Write built-in shapes in lowercase: `shape card is square` |
| `card have border #12aabb color` | **Line 2:** Color values must be wrapped in quotes (`#` alone starts a comment). | Put quotes around the color: `card have border "#12aabb" color` |
| Spaces used to indent a block | **Line 4:** Indented step uses spaces instead of a tab. | Indent lines inside `when`, `else`, `while`, `activity`, or `path` using the `Tab` key. |
| `recolor card "#ff0000"` | **Line 5:** `recolor` needs to know which part of `card` to color. | Add `background`, `border`, or `text`: `recolor card background "#ff0000"` |

---

### 9.7.2 Runtime Errors (Explicit Plain-Language Cause)

Runtime errors happen **while** an animation is playing (for example, using a name that was never created, dividing by zero, attempting an incompatible type conversion, reading a missing collection position, or exceeding the activity call limit).

When a runtime error occurs, playback halts safely and displays an **explicit** explanation—never failing silently:

1. **Exact stopping point**: The line number (and `activity` name, if inside one) where playback stopped.
2. **Explicit reason**: Names the exact shape, group, point, path, variable, collection, or value that caused the stop and states why it could not continue in plain words.
3. **What to check**: Direct guidance on what to add or adjust in the script.

| Runtime Situation | Explicit Message Shown to Reader |
| :--- | :--- |
| Undeclared target (`move ghost 20 up`) | **Stopped at Line 6:** Cannot move `ghost` because no element named `ghost` exists yet. Check the spelling or declare it earlier. |
| Division by zero (`x is operation of 10 / 0`) | **Stopped at Line 9:** Cannot divide by `0` in `operation of 10 / 0`. Make sure the number after `/` is not zero. |
| Recursive `activity` hits call-stack limit | **Stopped at Line 14 (in `spinLoop`):** Activity `spinLoop` called itself too many times without stopping. Add a `when` check so it eventually finishes. |
