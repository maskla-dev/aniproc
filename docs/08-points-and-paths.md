# 8. Points, Paths & Motion Paths

[← Visual Hierarchy & Shape Grouping](07-hierarchy-and-grouping.md) · [Reference Index](README.md) · [Next: Execution Model, Canvas, Playback & Error Handling →](09-execution-model.md)

## Plain-Language Summary

Beyond standard geometric shapes, `aniproc` lets you save reusable coordinate pairs (`point`), place elements proportionally with `percent`, draw freeform routes made of straight lines and Bézier curves (`path`), animate stroke reveals (`draw` and `erase`), and glide any shape or `group` smoothly along a route (`move ... along`).

---

## 8.1 Named Points (`point`)

A `point` stores a `vertical` and `horizontal` coordinate pair under a reusable identifier.

### Syntax Pattern

```text
point {id} is {v} vertical and {h} horizontal
```

```aniproc
point originSpot is 0 vertical and 0 horizontal
point peakControl is 10 vertical and 160 horizontal
point finishSpot is 80 vertical and 300 horizontal
```

### Capabilities & Rules

- **Coordinate axes**: Follows the standard top-left `(0, 0)` system—`vertical` increases downward and `horizontal` increases rightward ([Chapter 3 §3.3](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size)).
- **Readable & editable sub-properties**:
  - Read `vertical from {pointId}` or `horizontal from {pointId}` inside `when` / `while` conditions.
  - Update instantly with `{pointId} have {v} vertical and {h} horizontal`.
  - Animate smoothly with `[async] move {pointId} {amount} {direction} [in {time} {unit}] [with {curve}]`.
- **Automatic type compatibility**: Follows [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility) (`shape` → `point` snapshots active `position`; `point` → `set` splits into `[vertical, horizontal]`; `point` → `string` formats as `"({vertical}, {horizontal})"`).
- **Where named points can be used**:
  - Inside `path` steps (`start at`, `line to`, `curve to`, `via`) to share vertices or animate Bézier control points dynamically.
  - In shape placement (`shape orb is circle with position $originSpot` or `move orb to finishSpot`).
  - Inside `set` collections and `activity` parameters (referenced as `$param`).
- **Context sensitivity**: When referenced inside a `path` block, a point's coordinates are evaluated **relative to that path's `position`** (Section 8.3.3). When used directly on the canvas, they are relative to the canvas top-left `(0, 0)`.

---

## 8.2 General `percent` Unit

`percent` is a general-purpose proportional unit across coordinates, `resize` scale factors, and motion paths, written as `{number} percent`:

| Context | Meaning of `{n} percent` | Example |
| :--- | :--- | :--- |
| **Canvas positions & points** | Percentage of the `640 × 360` canvas horizontal or vertical span from top-left `(0, 0)` | `point midCanvas is 50 percent vertical and 50 percent horizontal` |
| **Shape geometry & `resize`** | Proportional scale factor ([Chapter 4 §4.2.2](04-animations.md#422-resizing-shapes-resize)) | `resize box size 150 percent in 1 seconds with ease` |
| **Motion paths** | Percentage of total path arc `length` from start (`0 percent`) to end (`100 percent`) | `move orb along trail from 25 percent to 75 percent in 2 seconds` |

---

## 8.3 Paths (`path`)

### 8.3.1 Simple Line Shortcut

Declare a single-segment straight path on one line:

```text
path {id} is line from {startTarget} to {endTarget} [with {propertyGroups}]
```

```aniproc
path ruler is line from 0 vertical and 0 horizontal to 0 vertical and 180 horizontal with position 40 vertical and 20 horizontal
```

---

### 8.3.2 Multi-Segment Path (Tab-Indented Block)

A `path` header followed by **tab-indented** steps defines a multi-segment route. Each segment begins where the previous segment ended.

```text
path {id} [with {propertyGroups}]
	start at {target}
	{line to ... | curve to ...}
	[close]
```

```aniproc
point c1 is 80 vertical and 160 horizontal
point endSpot is 80 vertical and 300 horizontal

path trail with position 20 vertical and 20 horizontal
	start at 80 vertical and 0 horizontal
	line to 80 vertical and 100 horizontal
	curve to 20 vertical and 200 horizontal via c1
	curve to endSpot via 0 vertical and 230 horizontal and 0 vertical and 280 horizontal
	close
```

| Step | Meaning |
| :--- | :--- |
| `start at {target}` | Sets where the path begins (required as the first step; non-empty block required). |
| `line to {target}` | Adds a straight line segment to `{target}`. |
| `curve to {target} via {c1}` | **Quadratic** Bézier segment with one control point `{c1}`. |
| `curve to {target} via {c1} and {c2}` | **Cubic** Bézier segment with two control points `{c1}` and `{c2}`. |
| `close` | Adds a closing segment back to the `start at` point, forming a closed region. |

Each `{target}`, `{c1}`, or `{c2}` accepts:
- An inline coordinate pair (`{v} vertical and {h} horizontal`, using numbers, `$vars`, or `percent`),
- A named `point` identifier (or `$pointParam`), or
- A named `shape` identifier (converted automatically via `shape` → `point` using the shape's active `position`; see [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), resolved relative to the path's origin).

> [!TIP]
> `via` reads as "passing near", explaining Bézier control points naturally without vector-math jargon.

---

### 8.3.3 Relative Coordinate Rule

All segment coordinates inside a `path` are **relative to the path's own `position`**:

- A step at `0 vertical and 0 horizontal` sits directly at the path's `position`.
- Positive `horizontal` offsets extend to the **right** of the path's `position`; positive `vertical` offsets extend **downward** from the path's `position`.
- Moving the path (`trail have position 60 vertical and 40 horizontal` or `move trail 50 right in 1 seconds`) translates every segment together without modifying its internal step coordinates.

---

### 8.3.4 Path Styling, Stroke Display (`border color`), & Read-Only Measurements

Static stroke visibility on a `path` is controlled directly through its **`border` (`border color`)** property—no separate `progress` property exists:

| Property | Mutability | Rules & Notes |
| :--- | :--- | :--- |
| `border color`, `border weight` | Editable | Controls static stroke display, color, and thickness. Setting `none border` hides the stroke (for example, to use the path purely as an invisible motion guide). |
| `border style` | Editable | `solid \| dashed \| dotted` (default `solid`). |
| `background color` | Editable | **Requires `close`**. Fills the interior of a closed path. On an open path (without `close`), `background color` has no visual effect. |
| `position`, `anchor`, `orientation` | Editable | Translates, anchors (default `center`), or rotates the entire path; also supports `front`, `back`, and `goes` layering ([Chapter 7](07-hierarchy-and-grouping.md)). |
| `size` (`width`, `height`) | **Read-only** | Standard wrapping bounding box: pixel delta between the path's first and last rendered horizontal and vertical pixels (`0` when hidden via `none position`). |
| `length` | **Read-only** | Total arc length along all segments of the path (distinct from `size width` / `size height`). |

```aniproc
trail have border "#2ec111" color and 2 weight and dashed style, background "#102a15" color
```

---

## 8.4 Animating Paths (`draw`, `erase`, & Standard Verbs)

### Syntax Patterns

```text
[async] draw {pathId} [in {duration} {unit}] [with {curve}]
[async] erase {pathId} [in {duration} {unit}] [with {curve}]
```

### Temporary Display-State Override Rule (`draw` and `erase`)

- **Static display via `border color`**: Outside of a `draw` or `erase` animation, whether a path's stroke appears on screen is determined by its `border` (`border color` displays the full stroke; `none border` hides it).
- **Override while animating**: When a `draw` or `erase` instruction is consumed, it **overrides the path's current stroke display state until the animation ends**:
  - **`draw {pathId}`** temporarily overrides the current state to progressively reveal the stroke from start (`0 percent`) to end (`100 percent`) over the animation duration (default `0.3 seconds`, `linear` curve).
  - **`erase {pathId}`** temporarily overrides the current state to progressively retract the stroke from `100 percent` down to `0 percent` over the animation duration.
- **When the animation ends**: Once `draw` or `erase` finishes, the temporary override ends and the path returns to its normal `border` property state. Set `{pathId} have border "#2ec111" color` before or after `draw` to keep the stroke visible, or follow `erase {pathId}` with `{pathId} have none border` to keep the stroke hidden afterward.
- **Other animations & queueing**: `move`, `rotate`, `resize` (on `size`), and `recolor` (`border` or `background`) work the same way as on shapes. Multiple `draw` / `erase` calls on the same path stack sequentially in the path's stroke queue ([Chapter 9 §9.3](09-execution-model.md#93-per-property-execution-stack-queueing-rule)) while running in parallel with `async move` or `async rotate`.

```aniproc
# Reveal a visible green trail, then later retract and hide it
trail have border "#2ec111" color and 2 weight
draw trail in 2 seconds with ease-in-out
wait 1 seconds
erase trail in 1 seconds with ease-in
trail have none border
```

---

## 8.5 Motion Paths (`move ... along`)

Use `along` to glide a shape or `group` along any `path` (even when the path's stroke is hidden with `none border`).

### Syntax Pattern

```text
[async] move {targetId} along {pathId} [from {start} percent to {end} percent] [in {time} {unit}] [with {curve} [and {options}]]
```

| Option | Meaning |
| :--- | :--- |
| `reverse` | Travels from the end of the path (`100 percent`) back to the start (`0 percent`). |
| `facing` | Continuously rotates the moving shape or group so its `orientation` follows the path's forward tangent. |
| `from {start} percent to {end} percent` | Travels only the specified slice of the path using the general `percent` unit. |
| `{distance} {direction} offset` | Keeps a constant pixel offset away from the path (e.g., `with 10 up offset`). |

### Examples

```aniproc
shape orb is circle
move orb along trail in 4 seconds with ease-in-out

async move car along trail in 6 seconds with linear and facing
move marker along trail from 0 percent to 50 percent in 3 seconds with ease-out
```

### Execution & Concurrency Rules

- `move ... along` animates `position`, so it participates in the [per-property execution stack](09-execution-model.md#93-per-property-execution-stack-queueing-rule): it queues behind active `position` animations on the same shape or group, while running in parallel with `async recolor` or `async resize`.
- Adding `facing` also animates `orientation` (which dynamically updates the element's rendered `size` wrapping box as it turns) and **queues against `rotate`** on the same target.
- The path's own `position`, `anchor`, and `orientation` are applied first so the moving element follows the path where it currently sits on the canvas.
