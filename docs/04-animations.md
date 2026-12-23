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
| **`move`** | *(implicit `position`)* | Distance + direction (`up \| down \| left \| right`), combinable with `and`; `to {target}`; or `along {path}` ([Chapter 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along)) |
| **`resize`** | Shape geometry property (`length`, `radius`, `base`, `height`, `width`, `major`, `minor`) **or** wrapping-box `size` (`size`, `size width`, `size height`) | `{scaleFactor}` as a decimal (`1.5`, `0.5`) or percentage (`150 percent`); supports `with pivot at {pivot}` on wrapping-box `size` |
| **`rotate`** | *(implicit `orientation`)* | Angle (`{number}deg \| {number}rad`) + direction (`left \| right`) |
| **`recolor`** | Color property (`background \| border \| text`) | Quoted color string (`HEX`, `RGB`, `RGBA`) or `$colorVar`; or `to {targetShape}` |

*(Path stroke reveal and retraction animations—`draw` and `erase`—are specified in [Chapter 8 §8.4](08-points-and-paths.md#84-animating-paths-draw-erase--standard-verbs).)*

---

### 4.2.1 Moving Shapes (`move`)

```text
[async] move {shapeId} {distance} {up | down | left | right} [and {distance} {direction}] [in {duration} {unit}] [with {curve}]
```

Because the canvas origin `(0, 0)` is at the **top-left corner** (see [Chapter 3 — Graphical Representation](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size)):

| Direction | Axis Changed | Coordinate Effect |
| :--- | :--- | :--- |
| `right` | `position horizontal` | **Increases** `horizontal` (`+`) |
| `left` | `position horizontal` | **Decreases** `horizontal` (`-`, toward `0` at the left edge) |
| `down` | `position vertical` | **Increases** `vertical` (`+`) |
| `up` | `position vertical` | **Decreases** `vertical` (`-`, toward `0` at the top edge) |

> [!TIP]
> Negative distances are supported and reverse the named direction—for example, `move a_circle -10 right` decreases `horizontal` by `10` (moving left).

```aniproc
shape a_circle is circle with position 100 vertical and 100 horizontal
move a_circle 20 up and 10 left
move a_circle 20 down
```

---

### 4.2.2 Resizing Shapes (`resize`)

`resize` **requires an explicit property target**—either one of the shape's intrinsic geometry properties (such as `length` on a `square` or `radius` on a `circle`) or the element's wrapping-box `size` (`size`, `size width`, `size height`):

```text
[async] resize {shapeId} {geometryProperty} {scaleFactor} [in {duration} {unit}] [with {curve}]
[async] resize {shapeId} {size | size width | size height} {scaleFactor} [in {duration} {unit}] [with pivot at {pivot} [and {curve}]]
```

> [!NOTE]
> **Scale Factors & Wrapping-Box Pivots (`with pivot at`):**
> - **Scale factor values**: `{scaleFactor}` accepts both **decimal multipliers** (e.g., `1.5` for 1.5×, `0.5` for half) and **percentages** (e.g., `150 percent`, `50 percent`).
> - **Pivot points for wrapping-box `size`**: When resizing wrapping-box `size` (`size`, `size width`, or `size height`), you can include `with pivot at {anchor}` (such as `center`, `top-left`, `bottom-right`, `left`, `top`, or a coordinate pair `{v} vertical and {h} horizontal`) to choose which point stays fixed while the box scales. Combine `pivot at` with a transition curve using `and`. When `pivot at` is omitted, scaling pivots around the shape's current `anchor` (default `center`).

```aniproc
shape card is square with position 120 vertical and 160 horizontal
resize card length 1.5 in 1 seconds with ease-out
resize card size 150 percent in 500 milliseconds with pivot at top-left and ease-in-out
resize card size width 0.5 with pivot at left
```

---

### 4.2.3 Rotating Shapes (`rotate`)

```text
[async] rotate {shapeId} {angle}{deg | rad} {left | right} [in {duration} {unit}] [with {curve}]
```

```aniproc
rotate a_circle 10deg left in 300 milliseconds with ease
```

---

### 4.2.4 Recoloring Shapes (`recolor`)

`recolor` **requires an explicit color property target** (`background`, `border`, or `text`) followed by the target color string (or string variable):

```text
[async] recolor {shapeId} {background | border | text} {colorString | $colorVar} [in {duration} {unit}] [with {curve}]
```

```aniproc
shape box is square with background "#1e293b" color, border "#38bdf8" color
recolor box background "#ff0000" in 2 seconds
recolor box border "rgb(255, 204, 0)" in 500 milliseconds with ease-out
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
> Write the explicit keyword **`milliseconds`** (with double `l`); abbreviations or single-`l` spellings are not used.

```aniproc
move myCustomShape 20 left and 10 up in 10 seconds with ease-out
rotate myCustomShape 10deg left in 250 milliseconds with ease
```

---

## 4.4 Transition Curves (`with`)

Transition curves control the pacing (acceleration and deceleration) of an animation. When `with {curve}` is omitted, the **default transition curve is `linear`**.

| Curve Keyword | Visual Feel |
| :--- | :--- |
| `linear` | **(Default)** Moves at an even, constant speed from start to finish. |
| `ease` | Gently speeds up from rest, moves briskly, and settles smoothly at the end. |
| `ease-in` | Starts slowly and accelerates into the finish. |
| `ease-out` | Starts quickly and glides softly to a stop. |
| `ease-in-out` | Symmetric slow start, fast middle, and soft landing. |

> [!TIP]
> **Need different curves for different directions?**
> One animation line shares a single transition curve. Split movements across two lines when you want each step to use its own curve (or combine with `async` in [Chapter 9](09-execution-model.md)):
> ```aniproc
> move myCustomShape 20 left with ease-in
> move myCustomShape 10 right with ease-out
> ```

---

## 4.5 Matching Another Shape (`to` and `offset`)

Instead of calculating exact values by hand, use `to` so one shape animates to match the corresponding property of another shape. Add `offset` inside `with` on `move` to stop at a deliberate margin away from the target.

### Syntax Pattern

```text
[async] move {sourceShape} to {targetShape} [in {duration} {unit}] [with {distance} {up | down | left | right} offset [and {curve}]]
[async] rotate {sourceShape} to {targetShape} [in {duration} {unit}] [with {curve}]
[async] resize {sourceShape} {propertyTarget} to {targetShape} [in {duration} {unit}] [with {curve}]
[async] recolor {sourceShape} {background | border | text} to {targetShape} [in {duration} {unit}] [with {curve}]
```

### Examples

```aniproc
move square1 to square2 with 10 up offset and ease-out
recolor square1 background to square2 in 1 seconds with ease
```
