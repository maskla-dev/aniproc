# 8. Points, Paths & Motion Paths

[← Visual Hierarchy & Shape Grouping](07-hierarchy-and-grouping.md) · [Reference Index](README.md) · [Next: Execution Model, Canvas, Playback & Error Handling →](09-execution-model.md)

## Plain-Language Summary

Every 2D location in `aniproc` is expressed as a **`point`** written in explicit parentheses as **`(horizontal, vertical)`**. You can save reusable coordinate pairs (`point`), keep one coordinate unchanged with `current`, place elements with `position at`, use proportional `percent` values, draw freeform routes made of straight lines and Bézier curves (`path`), animate stroke reveals (`draw` and `erase`), and glide any shape or `group` smoothly along a route (`move ... along`).

---

## 8.1 Named Points & `(horizontal, vertical)` Coordinates (`point`, `current`)

A `point` stores a **`(horizontal, vertical)`** coordinate pair, always enclosed in explicit parentheses `(...)`.

### Syntax Patterns

```text
point {Id} is {({horizontal | current}, {vertical | current}) | compassIndicator}
{PointId} is {({horizontal | current}, {vertical | current}) | compassIndicator}
```

```aniproc
point OriginSpot is up left # Resolves to (0, 0) on the 640 x 360 canvas
point PeakControl is (160, 10)
point FinishSpot is down right # Resolves to (640, 360)

# Update only vertical to 40, keeping horizontal at 160
PeakControl is (current, 40)
```

### Capabilities & Rules

- **Pure `(horizontal, vertical)` tuple storage & mandatory parentheses**:
  - A `point` stores **only raw numeric `(horizontal, vertical)` coordinates**—never hidden coordinate-space metadata. Initializing or reassigning a `point` from a compass indicator (`point CenterSpot is center`) or a `shape` (`shape` → `point`) immediately resolves to those numeric coordinates (`(320, 180)`).
  - The first value is always **`horizontal`** (`0` at the left edge, growing rightward) and the second value is always **`vertical`** (`0` at the top edge, growing downward), matching the `640 × 360` canvas ([Chapter 3 §3.3](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size)).
  - Parentheses `(...)` are **always required** on coordinate pair literals—both in `point` declarations and inline after `position at`, `start at`, `line to`, `curve to`, `via`, and `pivot at`.
- **Preserving an axis with `current`**:
  - Writing `current` in either slot of `(horizontal, vertical)` leaves that coordinate unchanged (for example, `Box have position at (current, 50)` updates only the vertical coordinate to `50`, and `PeakControl is (200, current)` updates only the horizontal coordinate to `200`; on a brand-new `point`, `current` defaults to `0`).
- **Reading coordinates (`horizontal` and `vertical` are property-access only)**:
  - `horizontal` and `vertical` are never used when declaring or setting points/positions; they are reserved strictly for reading coordinates via `from` (`horizontal from {PointId}`, `vertical from {PointId}`, `position horizontal from {ShapeId}`, `position vertical from {ShapeId}`).
- **Animating points & live `path` deformation**:
  - Smoothly translate a point over time with `[async] move {PointId} {amount} {direction} [in {time} {unit}] [with {curve}]` (where `{amount}` accepts logical pixels or canvas-axis `percent`). Because `point` variables mutate by reference ([Chapter 6 §6.5](06-collections-and-activities.md#65-activities-activity-and-do)), animating or reassigning `{PointId}` dynamically deforms any `path` step bound to `{PointId}` on every frame (Section 8.3.2).
- **Automatic type compatibility**: Follows [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility) (`shape` → `point` snapshots active `(horizontal, vertical)` `position`; `point` → `set` splits into 1-based `[horizontal, vertical]`; `point` → `string` formats as `"({horizontal}, {vertical})"`).
- **Canvas compass indicators**: A `point` or `position at` target also accepts any single or space-separated pair from `up`, `center`, `down`, `left`, `right` (such as `center`, `up left`, `down right`; contradictory same-axis pairs like `up down` or `left right` are rejected—see [Chapter 3 §3.3](03-shapes-and-properties.md#canvas-compass-indicators--unified-space-separated-pairs-position-at-and-anchor)).
- **Where points are used**:
  - Element placement (`shape Orb is circle with position at OriginSpot`, `Orb have position at up right`, `Orb have position at (120, 80)`, or `move Orb to FinishSpot`).
  - Inside `path` steps (`start at`, `line to`, `curve to`, `via`) and `resize` pivots (`with pivot at (40, 20)` or `with pivot at up left`).
  - Inside `set` collections and `activity` parameters (passed by reference and referenced as `$Param`).
- **Context sensitivity**: When referenced inside a `path` block, a `point` variable's `(horizontal, vertical)` coordinates are always evaluated **relative to that path's `position`** (Section 8.3.2–8.3.3). When used directly on the canvas, they are relative to the canvas top-left `(0, 0)`.

---

## 8.2 General `percent` Unit

`percent` is a general-purpose proportional unit across coordinates, movement deltas/offsets, `resize` scale factors, and motion paths, written as `{number} percent`:

| Context | Meaning of `{n} percent` | Example |
| :--- | :--- | :--- |
| **Canvas positions, `point`s & local `path` `(h, v)` steps** | Percentage of the `640 × 360` canvas horizontal (`(n / 100) * 640`) or vertical (`(n / 100) * 360`) span | `point MidCanvas is (50 percent, 50 percent)`<br>`line to (50 percent, 0)` |
| **`move` distances & `offset` modifiers** | Percentage of the corresponding `640 × 360` canvas axis (`left`/`right` against `640`; `up`/`down` against `360`; [Chapter 4 §4.2.1 & §4.5](04-animations.md#421-moving-shapes-move)) | `move Box 25 percent right`<br>`move A to B with 10 percent up offset` |
| **`resize` scale factors** | Strictly positive proportional scale multiplier (`n / 100 > 0`; [Chapter 4 §4.2.2](04-animations.md#422-resizing-shapes-resize)) | `resize Box size 150 percent in 1 seconds with ease` |
| **Motion paths (`move ... along`)** | Percentage of total path arc `length` from start (`0 percent`) to end (`100 percent`) | `move Orb along Trail from 25 percent to 75 percent in 2 seconds` |

> [!WARNING]
> **Where `percent` is disallowed (syntax error):**
> `percent` cannot be used inside `operation of` arithmetic expressions, math calculation helpers (`sin`, `pow`, `round`, etc.), `border weight`, `text weight`, or static shape geometry assignments (`with length ...`, `with radius ...`—assign initial dimensions in logical pixels and scale proportionally with `resize`).

---

## 8.3 Paths (`path`)

### 8.3.1 Simple Line Shortcut

Declare a single-segment straight path on one line:

```text
path {Id} is line from {startPoint} to {endPoint} [with {propertyAssignments}]
```

```aniproc
path Ruler is line from (0, 0) to (180, 0) with position at (20, 40)
```

---

### 8.3.2 Multi-Segment Path (Tab-Indented Block)

A `path` header followed by **tab-indented** steps defines a multi-segment route. Each segment begins where the previous segment ended.

```text
path {Id} [with {propertyAssignments}]
	start at {target}
	{line to ... | curve to ...}
	[close]
```

```aniproc
point C1 is (160, 80)
point EndSpot is (300, 80)

path Trail with position at (20, 20)
	start at (0, 80)
	line to (100, 80)
	curve to (200, 20) via C1
	curve to EndSpot via (230, 0) and (280, 0)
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
- An explicit parenthesized coordinate pair `({horizontal}, {vertical})` (using numbers, `$Vars`, canvas-axis `percent`, or `current`), evaluated once at `path` creation as a local offset relative to the path's `position`,
- A named `point` identifier (or `$PointParam`), **live-bound by reference** and evaluated on every frame as a local offset relative to the path's `position`,
- A **canvas compass indicator** (`up`, `center`, `down`, `left`, `right`, or a valid space-separated pair such as `up left` or `down right`), snapshotted at `path` creation into local path coordinates, or
- A named `shape` identifier, snapshotted at `path` creation into local path coordinates.

> [!NOTE]
> **Live `point` References vs. Creation-Time Canvas Landmark Snapshots (`shape` Targets & Compass Words):**
> - **Named `point` variables (`PointId` / `$PointParam`) are live local references**: Referencing `C1` or `EndSpot` binds to that `point` variable by reference ([Chapter 6 §6.5](06-collections-and-activities.md#65-activities-activity-and-do)). Mutating `C1` later (`move C1 40 up` or `C1 is (current, 20)`) dynamically reshapes the `path` and updates its read-only `size` and arc `length` on every frame. Because a `point` stores raw `(h, v)` numbers rather than a landmark tag, `point P is center` stores `(320, 180)`—so inside `path Trail with position at (40, 40)`, `line to P` draws to local offset `(320, 180)` (canvas `(360, 220)`).
> - **Direct `shape` targets & lowercase compass keywords are creation-time canvas snapshots**: Writing a `shape` (`line to Box1`) or a lowercase compass word (`line to center`, `curve to down right via up`) directly in a `path` step resolves its absolute `640 × 360` canvas coordinate **once** when the `path` is created and subtracts the path's `position` (`canvasLandmarkPos - pathPosition`, throwing a runtime error if `Box1` has `none position`)—so `line to center` always reaches canvas `(320, 180)` and `line to Box1` lands where `Box1` stood at `path` creation. Moving `Box1` later does **not** deform the `path` *(live shape-to-shape tracking belongs exclusively to [Line Connectors (`connector`)](proposals/line-connectors.md))*.

> [!TIP]
> `via` reads as "passing near", explaining Bézier control points naturally without vector-math jargon—and because inline points are enclosed in parentheses `(h, v)`, `via (230, 0) and (280, 0)` separates the two control points cleanly without any ambiguity.

---

### 8.3.3 Default Origin & Relative Coordinate Rule

- **Default `path` origin at `(0, 0)` (`up left`)**: By default, a newly declared `path` has `position at up left` (`(0, 0)` on the `640 × 360` canvas), and placement aligns the path's **local `(0, 0)` origin** directly to its `position` (`anchor up left` for placement, so adding new segments never shifts earlier segments sideways). Rotational and scaling animations (`rotate {Path}`, `resize {Path}`) still pivot around the path's `anchor` (or `with pivot at` on `resize`).
- **Relative offsets**: All inline `(horizontal, vertical)` tuples and named `point` steps inside a `path` are **relative to the path's own `position`**:
  - A step at `(0, 0)` sits directly at the path's `position`.
  - Positive `horizontal` offsets extend to the **right** of the path's `position`; positive `vertical` offsets extend **downward** from the path's `position`.
  - Moving the path (`Trail have position at (40, 60)` or `move Trail 50 right in 1 seconds`) translates every segment together without modifying its internal step coordinates.

---

### 8.3.4 Path Styling, Stroke Display (`border color`), & Read-Only Measurements

Static stroke visibility on a `path` is controlled directly through its **`border` (`border color`)** property—no separate `progress` property exists:

| Property | Mutability | Rules & Notes |
| :--- | :--- | :--- |
| `border color`, `border weight` | Editable | Controls static stroke display, color, and thickness. Setting `none border` hides the stroke (for example, to use the path purely as an invisible motion guide). |
| `border style` | Editable | `solid \| dashed \| dotted` (default `solid`). |
| `background color` | Editable | **Requires `close`**. Fills the interior of a closed path. On an open path (without `close`), `background color` has no visual effect. |
| `position at`, `anchor`, `orientation` | Editable | Translates (default `position at up left` `(0, 0)` with local `(0, 0)` aligned to `position`), sets transform `anchor`, or rotates the entire path; also supports `front`, `back`, and `goes` layering ([Chapter 7](07-hierarchy-and-grouping.md)). |
| `size` (`width`, `height`) | **Read-only** | Standard wrapping bounding box: pixel delta between the path's first and last rendered horizontal and vertical pixels (`0` when hidden via `none position`). |
| `length` | **Read-only** | Total arc length along all segments of the path (distinct from `size width` / `size height`). |

```aniproc
Trail have border "#2ec111" color and 2 weight and dashed style, background "#102a15" color
```

---

## 8.4 Animating Paths (`draw`, `erase`, & Standard Verbs)

### Syntax Patterns

```text
[async] draw {PathId} [in {duration} {unit}] [with {curve}]
[async] erase {PathId} [in {duration} {unit}] [with {curve}]
```

### Persistent Stroke Reveal State (`draw` and `erase`)

Every `path` tracks an internal **stroke reveal state** (`0 percent` hidden to `100 percent` drawn) alongside its `border` styling (`border color`, `border weight`, `border style`):

- **Initial reveal state**: A path with a visible `border` starts at **`100 percent` (drawn)** by default. To start a path hidden so it can be revealed later by `draw` without clearing its `border color`, include `none draw` in its initial `with` properties (or `{PathId} have none draw`).
- **`erase {PathId}`**: Progressively retracts the path's stroke down to **`0 percent` and leaves it hidden** when the animation ends, while **preserving its `border color`, `border weight`, and `border style`** so a subsequent `draw {PathId}` can reveal it again in the same style.
- **`draw {PathId}`**: Progressively reveals the path's stroke up to **`100 percent` in its `border` style and leaves it visible** when the animation ends. (If `none border` was explicitly set, `draw` renders using the default border style unless a `border color` is assigned.)
- **Disabling stroke completely (`none border`)**: `{PathId} have none border` removes the border stroke styling altogether (for example, when using a path permanently as an invisible motion guide).
- **Other animations & queueing**: `move`, `rotate`, `resize` (on `size`), and `recolor` (`border` or `background`) work the same way as on shapes. Multiple `draw` / `erase` calls on the same path stack sequentially in the path's stroke-reveal queue ([Chapter 9 §9.3](09-execution-model.md#93-per-property-execution-stack-queueing-rule)) while running in parallel with `async move` or `async rotate`.

```aniproc
# Start hidden while keeping green border styling ready, then reveal and later erase
path Trail with position at (20, 20), border "#2ec111" color and 2 weight, none draw
	start at (0, 80)
	line to (180, 80)

draw Trail in 2 seconds with ease-in-out # Reveals to 100% and stays visible
wait 1 seconds
erase Trail in 1 seconds with ease-in # Retracts to 0% and stays hidden
```

---

## 8.5 Motion Paths (`move ... along`)

Use `along` to glide a shape or `group` along any `path` (even when the path's stroke is hidden via `none border` or `erase`).

### Syntax Pattern

```text
[async] move {TargetId} along {PathId} [from {start} percent to {end} percent] [in {time} {unit}] [with {alongModifiers}]
```

`{alongModifiers}` accepts `{curve}`, `reverse`, `facing`, and `{distance} {direction} offset` in **any order**, joined by `and` or `,` (at most one transition curve per instruction).

| Option | Meaning |
| :--- | :--- |
| `reverse` | Travels from the end of the path (`100 percent`) back to the start (`0 percent`). |
| `facing` | Continuously rotates the moving shape or group so its `orientation` follows the path's forward tangent. |
| `from {start} percent to {end} percent` | Travels only the specified slice of the path using the general `percent` unit. |
| `{distance} {direction} offset` | Keeps a constant pixel or canvas-axis `percent` offset away from the path (e.g., `with 10 up offset` or `with 5 percent up offset`). |

### Examples

```aniproc
shape Orb is circle
move Orb along Trail in 4 seconds with ease-in-out

async move Car along Trail in 6 seconds with linear and facing
move Marker along Trail from 0 percent to 50 percent in 3 seconds with ease-out
```

### Execution, Deformation & Edge-Case Rules

- **Queueing**: `move ... along` animates `position`, so it participates in the [per-property execution stack](09-execution-model.md#93-per-property-execution-stack-queueing-rule): it queues behind active `position` animations on the same shape or group, while running in parallel with `async recolor` or `async resize`. Adding `facing` also animates `orientation` (updating the element's rendered `size` wrapping box as it turns) and **queues against `rotate`** on the same target.
- **Path transform applied first**: The path's own `position`, `anchor`, and `orientation` are applied first so the moving element follows the path where it currently sits on the canvas.
- **Live `point` deformation mid-travel**: Travel progress is parameterized by normalized arc-length fraction (`0 percent` to `100 percent`) against `{PathId}`'s current-frame geometry. Whenever a live-bound `point` control point or vertex mutates during `move ... along`, `{PathId}`'s arc-length lookup table resamples for that frame and `{TargetId}` smoothly tracks that current-frame percentage along the deformed curve.
- **Zero-length paths (`length == 0`)**: Every valid `path` contains at least one segment by syntax. If all segment endpoints coincide so total arc `length` is `0`, `move {TargetId} along {PathId}` holds `{TargetId}` at that single path coordinate (plus any `offset`) for the duration without dividing by zero, and leaves `{TargetId}`'s `orientation` unchanged even when `facing` is specified (since a zero-length path has no tangent vector).
