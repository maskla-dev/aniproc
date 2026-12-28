# 4. Animations & Transitions

[← Shapes & Properties](03-shapes-and-properties.md) · [Reference Index](README.md) · [Next: Expressions & Control Flow →](05-control-flow.md)

## Plain-Language Summary

Once a shape exists, animation instructions smoothly transition its position, dimensions, rotation, or colors over time. Every animation uses a **`0.3 seconds`** duration and a **`linear`** pace by default, and you can customize **how long** it runs, **how its speed feels**, **which pivot it scales from**, or tell one shape to match **another shape's property**.

---

## 4.1 Instant Updates vs. Animated Changes

`aniproc` separates instant setup from timed motion:

| Feature | `with` / `have` | `move` / `resize` / `rotate` / `recolor` |
| :--- | :--- | :--- |
| **When it takes effect** | Instantly | Smoothly over a duration (default: `0.3 seconds`) |
| **Scope per line** | Can set any mix of visual properties at once | Targets one specific animation domain |
| **Duration (`in ...`)** | Not supported | Optional (`0.3 seconds` when omitted) |
| **Transition curve (`with ...`)** | Not supported | Optional (`linear` when omitted) |

---

## 4.2 Animation Instructions

`aniproc` provides four built-in animation verbs:

| Instruction | Required Target | Value / Specifiers |
| :--- | :--- | :--- |
| **`move`** | *(implicit `position`)* | Distance (pixels or canvas-axis `percent`) + direction (`up \| down \| left \| right`), combinable with `and`; `to {Target}`; or `along {Path}` ([Chapter 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along)) |
| **`resize`** | Shape geometry property (`length`, `radius`, `width`, `height`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`) **or** wrapping-box `size` (`size`, `size width`, `size height`) | Strictly positive `{scaleFactor}` (`> 0`) as a decimal (`1.5`, `0.5`) or percentage (`150 percent`), or `to {ReferenceTarget}`; supports `with pivot at {pivot}` on wrapping-box `size` |
| **`rotate`** | *(implicit `orientation`)* | Angle (`{number}deg \| {number}rad`) + direction (`left \| right`), or `to {ReferenceTarget}` |
| **`recolor`** | Color property (`background \| border \| text`) | Quoted color string (`HEX`, `RGB`, `RGBA`) or `$ColorVar`; or `to {ReferenceTarget}` |

*(Path stroke reveal and retraction animations—`draw` and `erase`—are specified in [Chapter 8 §8.4](08-points-and-paths.md#84-animating-paths-draw-erase--standard-verbs).)*

---

### 4.2.1 Moving Shapes (`move`)

```text
[async] move {ShapeId} {distance} {up | down | left | right} [and {distance} {direction}] [in {duration} {unit}] [with {curve}]
```

Because the canvas origin `(0, 0)` is at the **top-left corner** (see [Chapter 3 — Graphical Representation](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size)):

| Direction | Axis Changed | Coordinate Effect |
| :--- | :--- | :--- |
| `right` | `position horizontal` | **Increases** `horizontal` (`+`) |
| `left` | `position horizontal` | **Decreases** `horizontal` (`-`, toward `0` at the left edge) |
| `down` | `position vertical` | **Increases** `vertical` (`+`) |
| `up` | `position vertical` | **Decreases** `vertical` (`-`, toward `0` at the top edge) |

- **Pixel and `percent` distances**: `{distance}` accepts either a logical pixel value (`40`, `-10`, `$Shift`) or `{number} percent` resolved against the `640 × 360` canvas axis (`left`/`right` against `640` width; `up`/`down` against `360` height—so starting at `(25 percent, 50 percent)` and running `move Box 25 percent right` lands at `(50 percent, 50 percent)` `center`; see [Chapter 8 §8.2](08-points-and-paths.md#82-general-percent-unit)).
- **Hidden targets**: Moving an element whose `position` is currently `none` (`none position`) throws an explicit runtime error—assign a starting position with `have position at ...` first.

> [!TIP]
> Negative distances are supported and reverse the named direction—for example, `move A_circle -10 right` decreases `horizontal` by `10` (moving left).

```aniproc
shape A_circle is circle with position at (100, 100)
move A_circle 20 up and 10 left
move A_circle 25 percent right
```

---

### 4.2.2 Resizing Shapes (`resize`)

`resize` **requires an explicit property target**—either one of the shape's intrinsic geometry properties (such as `length` on a `square`, `radius` on a `circle`, or `hypotenuse` / `adjacent` / `opposite` on a `triangle`) or the element's wrapping-box `size` (`size`, `size width`, `size height`):

```text
[async] resize {ShapeId} {geometryProperty} {scaleFactor} [in {duration} {unit}] [with {curve}]
[async] resize {TargetId} {size | size width | size height} {scaleFactor} [in {duration} {unit}] [with {resizeModifiers}]
```

> [!NOTE]
> **Scale Factors, Strict Positivity, Wrapping-Box Pivots & Single-Axis Scaling Rules:**
> - **Strictly positive scale factors (`> 0`)**: `{scaleFactor}` accepts both **decimal multipliers** (e.g., `1.5` for 1.5×, `0.5` for half) and **percentages** (e.g., `150 percent`, `50 percent`), and **must be strictly greater than `0` (`> 0` and finite)**. Passing `0` or a negative scale factor (such as `resize Card size 0` or `resize Card length -1.5`) halts playback with an explicit runtime error so dimensions never collapse irreversibly to `0` *(to hide an element, use `have none position`)*.
> - **Single-side `triangle` resize**: Scaling a single `triangle` side (`resize Tri hypotenuse 1.2`) scales that side length and recomputes the SSS vertices; if the new side lengths violate the triangle inequality ([Chapter 3 §3.4](03-shapes-and-properties.md#triangle)), playback stops with a runtime error.
> - **Symmetrical-shape exception (`square` and `circle`)**: Single-axis `resize {Shape} size width {scaleFactor}` and `resize {Shape} size height {scaleFactor}` are valid on every shape, **but on symmetrical shapes (`square` and `circle`) the scale factor automatically replicates onto the other axis**—updating intrinsic `length` or `radius` uniformly so a `square` always stays a square and a `circle` always stays a circle. Use `rectangle` or `oval` when you want independent single-axis stretching.
> - **Rotated elements scale along local unrotated axes (no shear)**: On non-symmetrical shapes (`rectangle`, `oval`, `triangle`) and `group`s, `resize {Target} size width {scaleFactor}` and `resize {Target} size height {scaleFactor}` scale along the element's **unrotated local width or height axis** (updating intrinsic `width` / `height` on `rectangle`, horizontal / vertical axis radii on `oval`, local horizontal / vertical vertex coordinates and derived `adjacent` / `opposite` / `hypotenuse` side lengths on `triangle`, and local X / Y span on a `group` around its pivot)—never shearing a rotated element's corners into a skewed parallelogram. The read-only axis-aligned wrapping-box `size` then recomputes from the new rendered pixels.
> - **Pivot points for wrapping-box `size`**: When resizing wrapping-box `size` (`size`, `size width`, or `size height`) on a shape or `group`, you can include `pivot at {pivot}` inside `with` (where `{pivot}` is a space-separated compass indicator such as `center`, `up left`, `down right`, `left`, `up`, a named `point`, or an explicit parenthesized point literal `({horizontal}, {vertical})`).
> - **Order-independent `with` modifiers**: `pivot at {pivot}` and `{curve}` can appear in **either order** inside `with`, joined by `and` or `,` (e.g., `with pivot at up left and ease-in-out` or `with ease-in-out and pivot at (40, 20)`). When `pivot at` is omitted, scaling pivots around the element's current `anchor` (default `center`).

```aniproc
shape Card is square with length 80, position at (160, 120)
resize Card length 1.5 in 1 seconds with ease-out
resize Card size 150 percent in 500 milliseconds with pivot at up left and ease-in-out
resize Card size width 0.5 # Symmetrical square exception: scales both axes uniformly by 0.5

shape Panel is rectangle with width 160, height 90, orientation 30deg, position at (320, 220)
resize Panel size width 0.5 with pivot at left # Scales local width to 80 without shearing 90-degree corners
```

---

### 4.2.3 Rotating Shapes (`rotate`)

```text
[async] rotate {ShapeId} {angle}{deg | rad} {left | right} [in {duration} {unit}] [with {curve}]
```

```aniproc
rotate A_circle 10deg left in 300 milliseconds with ease
```

---

### 4.2.4 Recoloring Shapes (`recolor`)

`recolor` **requires an explicit color property target** (`background`, `border`, or `text`) followed by the target color string (or string variable):

```text
[async] recolor {ShapeId} {background | border | text} {colorString | $ColorVar} [in {duration} {unit}] [with {curve}]
```

```aniproc
shape Box is square with background "#1e293b" color, border "#38bdf8" color
recolor Box background "#ff0000" in 2 seconds
recolor Box border "rgb(255, 204, 0)" in 500 milliseconds with ease-out
```

---

## 4.3 Timing & Duration (`in`)

Add `in {duration} {unit}` to specify how long an animation takes to complete. When `in ...` is omitted, the **default duration is `0.3 seconds`** (`300 milliseconds`).

```text
in {number} {milliseconds | seconds | minutes}
```

| Unit Keyword | Meaning |
| :--- | :--- |
| `milliseconds` | One thousandth of a second (`1000 milliseconds` = `1 seconds`) |
| `seconds` | Standard seconds *(default: `0.3 seconds`)* |
| `minutes` | Sixty seconds |

> [!IMPORTANT]
> - Write the explicit keyword **`milliseconds`** (with double `l`); abbreviations or single-`l` spellings are not used.
> - **Zero and negative durations**: A duration of **`0`** (such as `in 0 seconds`) is valid and completes immediately in `0ms` while still respecting its per-property queue order ([Chapter 9 §9.3](09-execution-model.md#93-per-property-execution-stack-queueing-rule)). Any negative or non-finite duration (`< 0`, such as `in -2 seconds`) stops playback with an explicit runtime error.

```aniproc
move MyCustomShape 20 left and 10 up in 10 seconds with ease-out
rotate MyCustomShape 10deg left in 250 milliseconds with ease
```

---

## 4.4 Transition Curves (`with`)

Transition curves control the pacing (acceleration and deceleration) of an animation. When `with {curve}` is omitted, the **default transition curve is `linear`**.

When an animation instruction accepts additional `with` modifiers (such as `{distance} {direction} offset`, `pivot at {pivot}`, `reverse`, or `facing`), **modifiers inside `with` are order-independent** and may be joined with `and` or `,` (at most one transition curve per instruction).

| Curve Keyword | Visual Feel |
| :--- | :--- |
| `linear` | **(Default)** Moves at an even, constant speed from start to finish. |
| `ease` | Gently speeds up from rest, moves briskly, and settles smoothly at the end. |
| `ease-in` | Starts slowly and accelerates into the finish. |
| `ease-out` | Starts quickly and glides softly to a stop. |
| `ease-in-out` | Symmetric slow start, fast middle, and soft landing. |

> [!TIP]
> **Need different curves for different steps or axes?**
> One animation line shares a single transition curve. Split sequential movements across two lines when you want each step to use its own curve:
> ```aniproc
> move MyCustomShape 20 left with ease-in
> move MyCustomShape 10 right with ease-out
> ```
> *(Because all `move` commands on the same target share a single `position` queue in [Chapter 9 §9.3](09-execution-model.md#93-per-property-execution-stack-queueing-rule), two `async move` lines on the same shape still play one after the other. To combine independent horizontal and vertical curves **simultaneously**—such as a curved jump—either glide along a curved `path` with `move ... along` in [Chapter 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along) or place the shape inside a `group` and `async move` the `group` horizontally while `async move`-ing the member shape vertically!)*

---

## 4.5 Matching Another Shape (`to` and `offset`)

Instead of calculating exact values by hand, use `to` so one element animates to match the corresponding property of another element. Add `offset` inside `with` on `move` to stop at a deliberate margin away from the target.

### Syntax Pattern

```text
[async] move {SourceTarget} to {ReferenceTarget | compassIndicator} [in {duration} {unit}] [with {moveToModifiers}]
[async] rotate {SourceTarget} to {ReferenceTarget} [in {duration} {unit}] [with {curve}]
[async] resize {SourceTarget} {propertyTarget} to {ReferenceTarget} [in {duration} {unit}] [with {resizeModifiers}]
[async] recolor {SourceTarget} {background | border | text} to {ReferenceTarget} [in {duration} {unit}] [with {curve}]
```

`{moveToModifiers}` accepts `{distance} {up | down | left | right} offset` (where `{distance}` accepts logical pixels or canvas-axis `percent`) and/or `{curve}` in **either order**, joined by `and` or `,` (e.g., `with 10 up offset and ease-out` or `with ease-out and 10 percent right offset`).

### Cross-Element Matching Rules

1. **Sampled when the animation starts**: `{ReferenceTarget}`'s target property value is read at the moment the animation **begins executing** at the front of its property queue.
2. **Anchor-to-anchor `move {SourceTarget} to {ReferenceTarget}`**:
   - Animates `{SourceTarget}`'s `position` (its own `anchor`) directly to `{ReferenceTarget}`'s active `(horizontal, vertical)` `position` (or to the named `point` / canvas compass coordinate), plus any `offset`—matching [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility) `shape` → `point` (`move BoxA to BoxB` lands at the exact same pixel as `point P is BoxB` followed by `move BoxA to P`).
   - Throws an explicit **runtime error** if `{SourceTarget}` or `{ReferenceTarget}` has `none position`, or if `{ReferenceTarget}` is an empty `group` ([Chapter 7 §7.2.2](07-hierarchy-and-grouping.md#membership--empty-group-visibility-rules)).
3. **Orientation matching (`rotate {SourceTarget} to {ReferenceTarget}`)**:
   - Animates `{SourceTarget}`'s `orientation` directly to `{ReferenceTarget}`'s current numeric `orientation` (`{ReferenceTarget}` must be a `shape`, `group`, or `path` with `orientation`).
4. **Geometry vs. wrapping-box `resize {SourceTarget} {propertyTarget} to {ReferenceTarget}`**:
   - **Intrinsic geometry property** (`length`, `radius`, `width`, `height`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`): Both `{SourceTarget}` and `{ReferenceTarget}` **must define that exact property** (e.g., `resize SquareA length to SquareB`, or `resize TriA hypotenuse to TriB` subject to `triangle`'s strict triangle inequality). If `{ReferenceTarget}` does not possess `{propertyTarget}` (such as `resize SquareA length to CircleB`), playback stops with an explicit runtime error advising `size`, `size width`, or `size height`.
   - **Wrapping-box `size` (`size`, `size width`, `size height`)**: Works across **any** visible `shape`, `group`, or `path` whose target `size` span is `> 0` (throws a runtime error if `{ReferenceTarget}` is hidden, an empty `group`, or has `0` pixel span on the matched axis):
     - `size width` / `size height`: Scales `{SourceTarget}` so its wrapping-box `size width` or `size height` matches `{ReferenceTarget}`'s corresponding pixel span (replicating uniformly onto both axes when `{SourceTarget}` is a `square` or `circle`).
     - `size`: Scales 2-axis targets (`rectangle`, `oval`, `triangle`, `group`, `path`) along their local width and height axes to match `{ReferenceTarget}`'s `size width` and `size height`; scales symmetrical `square` and `circle` uniformly to `min(size width from ReferenceTarget, size height from ReferenceTarget)` so `{SourceTarget}` fits cleanly inside `{ReferenceTarget}`'s wrapping box without distorting symmetry.
5. **Color channel matching (`recolor {SourceTarget} {background | border | text} to {ReferenceTarget}`)**:
   - Smoothly blends `{SourceTarget}`'s specified color channel to `{ReferenceTarget}`'s active color on that same channel.
   - Throws an explicit **runtime error** if `{ReferenceTarget}` currently has `none` on that color channel (such as `none border`, `none background`, or `none text`)—use `{SourceTarget} have none {channel}` to clear a style instantly, or `recolor` to an explicit `"rgba(..., 0)"` color string.

### Examples

```aniproc
move Square1 to Square2 with 10 up offset and ease-out
resize Square1 size width to Banner in 500 milliseconds with ease-in-out
recolor Square1 background to Square2 in 1 seconds with ease
```
