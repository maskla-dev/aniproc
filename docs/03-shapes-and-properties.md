# 3. Shapes & Properties

[← Types, Variables & Helpers](02-types-and-values.md) · [Reference Index](README.md) · [Next: Animations & Transitions →](04-animations.md)

## Plain-Language Summary

Shapes are the actors on an `aniproc` canvas. Every shape shares a common set of visual traits—like border, background color, text styling, position, and rotation—plus one or more geometry properties specific to its shape (such as `radius` for a circle or `length` for a square).

---

## 3.1 Declaring Shapes

### Syntax Pattern

```text
shape {Identifier} is {square | rectangle | circle | triangle | oval}
shape {Identifier} is {square | rectangle | circle | triangle | oval} with {propertyAssignments}
shape {Identifier} is get {index} item from {SetIdentifier}
```

*(Using `get {index} item from {SetIdentifier}` binds `{Identifier}` by reference to an existing shape at 1-based `{index}` inside a `set` collection; see [Chapter 6 §6.4](06-collections-and-activities.md#64-reading--replacing-items-by-position-get-item).)*

### Examples

```aniproc
shape My_shape1 is square
shape Banner is rectangle with width 160, height 60
shape MyShape2 is circle
shape HighlightedBox is square with border "#ff22ff" color
```

---

## 3.2 Common Visual Properties (All Shapes)

Every shape in `aniproc` has at least the following visual properties:

| Property Group | Sub-Property | Value Type | Accepted Formats / Options | Mutability |
| :--- | :--- | :--- | :--- | :--- |
| `border` | `color` | `String` | Quoted `HEX` (`"#12aabb"`), `RGB` (`"rgb(10, 20, 30)"`), or `RGBA` (`"rgba(10, 20, 30, 0.1)"`) | Editable |
| `border` | `weight` | `Number` | Stroke thickness | Editable |
| `text` | `color` | `String` | Quoted `HEX`, `RGB`, or `RGBA` string | Editable |
| `text` | `weight` | `Number` | Font/stroke weight | Editable |
| `text` | `format` | `String` *(keyword)* | `normal \| bold \| italics \| underline` | Editable |
| `background` | `color` | `String` | Quoted `HEX`, `RGB`, or `RGBA` string | Editable |
| `position` | `at` *(point / indicator)* | `Point` | `({horizontal}, {vertical})` (each axis accepts a number, `percent`, `$Var`, or `current`), named `point`, or compass indicator (`up`, `center`, `down`, `left`, `right`, or valid space-separated pairs such as `up left`, `down right`) | Editable |
| `position` | `horizontal` | `Number` | Horizontal pixel coordinate (`0` at left edge, grows rightward) | **Read-only (`from` access only)** |
| `position` | `vertical` | `Number` | Vertical pixel coordinate (`0` at top edge, grows downward) | **Read-only (`from` access only)** |
| `anchor` | *(direct)* | `String` *(compass indicator)* | `center \| up \| down \| left \| right` or valid space-separated pairs (`up left`, `up right`, `down left`, `down right`, `up center`, `down center`, `center left`, `center right`, `center center`, in either word order) | Editable |
| `orientation` | *(direct)* | `Number` *(angle)* | Degrees (`deg`) or Radians (`rad`) | Editable |
| `size` | `width` | `Number` | Wrapping-box width (horizontal first-to-last pixel delta) | **Read-only** |
| `size` | `height` | `Number` | Wrapping-box vertical length (vertical first-to-last pixel delta) | **Read-only** |

> [!NOTE]
> - All 2D positions are assigned through **`position at`** using an explicit parenthesized `(horizontal, vertical)` point literal, a named `point` ([Chapter 8](08-points-and-paths.md)), or a **compass coordinate indicator** (`up`, `center`, `down`, `left`, `right`, or space-separated pairs such as `up left` or `down right`). `top` and `bottom` are not used in `aniproc`—vertical directions and compass landmarks both standardize on **`up`** and **`down`**.
> - The words **`horizontal` and `vertical` are reserved strictly for reading coordinates** (e.g., `position vertical from MyShape` or `horizontal from MyPoint` inside conditions), never for setting coordinates. Use **`current`** inside `(horizontal, vertical)` when you want to leave one axis unchanged—for example, `position at (current, 50)`.
> - Viewport overlap ordering (`front` and `back`, plus `goes`) is specified in [Chapter 7 — Visual Hierarchy & Shape Grouping](07-hierarchy-and-grouping.md).

---

## 3.3 Graphical Representation: Canvas Coordinates, Anchors & Wrapping Box (`size`)

### Top-Left `(0, 0)` Coordinate System

`aniproc` places its coordinate origin at the **top-left corner** of the canvas, using standardized **`(horizontal, vertical)`** parenthesized coordinates:

- **`(0, 0)`** is the **top-left corner** of the drawing area (`0` horizontal at the left edge, `0` vertical at the top edge).
- **`horizontal` (first coordinate)** increases from **left to right** (`move ... right` increases `horizontal`; `move ... left` decreases it toward `0`).
- **`vertical` (second coordinate)** increases from **top to bottom** (`move ... down` increases `vertical`; `move ... up` decreases it toward `0`).
- **`current` axis preservation**: Writing `current` in either slot of `(horizontal, vertical)` keeps that coordinate at its existing (or default) value—for example, `Box have position at (current, 50)` updates only the vertical position to `50`.

```text
(0, 0) ───────────► horizontal (+)
  │
  │   ┌──────────────┐  ← first vertical pixel
  │   │      ●       │  ← default anchor: center (box center)
  │   └──────────────┘  ← last vertical pixel
  ▼
vertical (+)
      ▲              ▲
    first           last
  horizontal     horizontal
    pixel          pixel
```

### Canvas Compass Indicators & Unified Space-Separated Pairs (`position at` and `anchor`)

Both `position at` (across the `640 × 360` logical canvas) and `anchor` (across an element's wrapping box) share the **exact same space-separated compass vocabulary** built from **`up`, `center`, `down`, `left`, and `right`** *(matching `move` directions; `top` and `bottom` are retired)*:

| Compass Indicator (Single or Space-Separated Pair) | Canvas `(horizontal, vertical)` on `640 × 360` | Relative Percentage |
| :--- | :--- | :--- |
| `up left` *(or `left up`)* | `(0, 0)` | `(0 percent, 0 percent)` |
| `up` / `up center` *(or `center up`)* | `(320, 0)` | `(50 percent, 0 percent)` |
| `up right` *(or `right up`)* | `(640, 0)` | `(100 percent, 0 percent)` |
| `left` / `center left` *(or `left center`)* | `(0, 180)` | `(0 percent, 50 percent)` |
| `center` / `center center` | `(320, 180)` | `(50 percent, 50 percent)` |
| `right` / `center right` *(or `right center`)* | `(640, 180)` | `(100 percent, 50 percent)` |
| `down left` *(or `left down`)* | `(0, 360)` | `(0 percent, 100 percent)` |
| `down` / `down center` *(or `center down`)* | `(320, 360)` | `(50 percent, 100 percent)` |
| `down right` *(or `right down`)* | `(640, 360)` | `(100 percent, 100 percent)` |

> [!WARNING]
> **Same-axis compass pairs are rejected:**
> A two-word compass pair must combine **one vertical indicator** (`up`, `center`, `down`) with **one horizontal indicator** (`left`, `center`, `right`) separated by a space (no hyphens). Contradictory same-axis combinations such as `up down`, `down up`, `left right`, or `right left` (as well as `up up` or `left left`, or retired words `top` and `bottom`) are invalid and rejected at syntax-check time ([Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)).

### Shape `anchor` (Default: Wrapping-Box `center`)

A shape's `anchor` property determines **which point of its wrapping box** aligns with its `(horizontal, vertical)` `position`:

- **Default anchor (`center`)**: By default, `position at` places the **geometric center of the wrapping box** (box center). *(Note: On a `path`, placement defaults to local `(0, 0)` at `position at up left` `(0, 0)` while rotational/scaling transforms pivot around `anchor`; see [Chapter 8 §8.3.3](08-points-and-paths.md#833-default-origin--relative-coordinate-rule).)*
- **Edge & corner anchors**: Align a shape by an edge midpoint (`up`, `down`, `left`, `right`) or a space-separated corner pair (`up left`, `up right`, `down left`, `down right`).

```aniproc
# Default anchor is center (box center sits at horizontal 120, vertical 100)
shape Badge is circle with position at (120, 100)

# Tuck a card flush into the top-left corner (0, 0) of the canvas
shape CornerCard is square with position at up left, anchor up left
```

### Wrapping Box & Read-Only `size` Calculation

Every rendered element is enclosed by an axis-aligned rectangular **wrapping box** (bounding box). `size` defines the vertical length (`height`) and horizontal `width` of that wrapping box, calculated directly from the delta between the element's first and last rendered pixel coordinates:

$$\text{size width} = \text{last horizontal pixel} - \text{first horizontal pixel}$$

$$\text{size height} = \text{last vertical pixel} - \text{first vertical pixel}$$

Because `size` is measured from the actual rendered pixels on the canvas:

- **Strictly read-only**: You can read `size width from {Shape}` and `size height from {Shape}` inside conditions, but you **cannot** assign `size` directly with `with` or `have`. Set a shape's initial dimensions through its **shape-specific geometry properties** (Section 3.4) or animate them with `resize` ([Chapter 4](04-animations.md)).
- **Sensitive to rotation and borders**: Rotating a non-circular shape (for example, rotating a `square` by `45deg` or an `oval` by `90deg`) or changing `border weight` shifts its outermost drawn pixels, automatically updating `size width` and `size height` even when intrinsic properties like `length` remain unchanged.
- **Hidden shapes return `0`**: When a shape is hidden via `none position`, no pixels are rendered on screen, so reading `size width` or `size height` from that shape returns **`0`**.

---

## 3.4 Shape Catalog & Geometry Specifications

In addition to all common visual properties in Section 3.2, each built-in shape defines its own editable geometry properties. Every intrinsic geometry dimension must evaluate to a **strictly positive finite pixel number (`> 0`)**—`percent` units, `0`, and negative numbers are disallowed on static shape dimensions and `text weight` (`border weight` accepts `>= 0`, where `0` hides the stroke; passing `<= 0` to a geometry dimension or `text weight`, or `< 0` to `border weight`, throws an explicit runtime error per [Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)):

### square

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`length`** | `Number` | Equal length of all four sides of the square. |

### rectangle

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`width`** | `Number` | Intrinsic horizontal side length of the unrotated rectangle. |
| **`height`** | `Number` | Intrinsic vertical side length of the unrotated rectangle. |

> [!TIP]
> Use `rectangle` whenever you need independent horizontal `width` and vertical `height` (or single-axis stretching with `resize`), and `square` when all four sides should always remain equal (`length`).

### circle

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`radius`** | `Number` | Distance from the center of the circle to its edge. |

### triangle

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`hypotenuse`** | `Number` | Length of the side connecting the left vertex of `adjacent` to the upper apex (prior to rotation). |
| **`adjacent`** | `Number` | Length of the triangle's primary bottom horizontal edge from left to right (prior to rotation). |
| **`opposite`** | `Number` | Length of the side connecting the right vertex of `adjacent` to the upper apex (prior to rotation). |

> [!IMPORTANT]
> **General 3-Side (SSS) `triangle` Geometry & Wrapping-Box `size`:**
> - **Independent 3-side geometry**: `hypotenuse`, `adjacent`, and `opposite` define any valid 2D triangle by its three side lengths (SSS). Before `orientation` rotation, `adjacent` lies horizontally along the bottom, and the upper apex sits above `adjacent` at distance `hypotenuse` from the bottom-left corner and distance `opposite` from the bottom-right corner (forming a right triangle when $\text{adjacent}^2 + \text{opposite}^2 = \text{hypotenuse}^2$, an isosceles triangle when `hypotenuse` equals `opposite`, an equilateral triangle when all three sides are equal, or an overhanging apex when one side leans past the `adjacent` span).
> - **Triangle inequality rule**: All three side lengths must be positive (`> 0`) and satisfy the strict triangle inequality (`hypotenuse < adjacent + opposite`, `adjacent < hypotenuse + opposite`, and `opposite < hypotenuse + adjacent`). Assigning or resizing side lengths that violate the triangle inequality stops playback with an explicit runtime error ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)).
> - **Intrinsic `width` / `height` (`rectangle`) vs. Wrapping-Box `size width` / `size height`**: On a `rectangle`, `width` and `height` configure the shape's unrotated sides, whereas `size width` and `size height` on **every** shape report the read-only pixel delta of the axis-aligned wrapping box around the rendered shape (updating automatically when the shape rotates or changes border thickness).

### oval

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`major`** | `Number` | Length/radius along the longer axis of the oval. |
| **`minor`** | `Number` | Length/radius along the shorter axis of the oval. |

---

## 3.5 Assigning Properties (`with` and `have`)

Properties can be configured **inline** when declaring a shape (`with`) or **on a later line** (`have`). Both apply changes **instantly** (without animation delay).

### Syntax Patterns

`aniproc` uses two complementary property assignment patterns inside `with` and `have`:

1. **Grouped sub-properties** (`border`, `text`, `background`):
   ```text
   {propertyGroup} {value} {subProperty}
   {propertyGroup} {value1} {subProperty1} and {value2} {subProperty2}
   ```
2. **Position (`position at`), direct properties & layering** (`length`, `radius`, `hypotenuse`, `adjacent`, `opposite`, `height`, `width`, `major`, `minor`, `orientation`, `anchor`, `front`, `back`):
   ```text
   position at {({horizontal | current}, {vertical | current}) | $Point | PointId | compassIndicator}
   anchor {compassIndicator}
   {directProperty} {value}
   {front | back} [from {ReferenceElement}]
   ```
3. **Standalone update on an existing element**:
   ```text
   {TargetIdentifier} have {propertyAssignment}[, {propertyAssignment}, ...]
   ```

### Separators

- **`and`** bundles multiple sub-properties belonging to the **same** property group (e.g., `border "#0343da" color and 2 weight`).
- **`,`** (comma) separates **different** property groups or direct properties on the same line (e.g., `length 80, position at (100, 200), border "#2ec111" color`).

### Examples

```aniproc
shape Orb is circle with radius 40, border "#0343da" color and 2 weight, background "#234211" color, position at (10, 200)

shape Tile is square with length 80, anchor up left
Tile have orientation 15deg, border "#2ec111" color, position at (100, 200)
Tile have position at (current, 50) # Changes only vertical to 50, keeping horizontal at 100
```

---

## 3.6 Text Inside Shapes (`contains`)

To display text inside a shape, use the `contains` instruction with a quoted string (or string variable):

### Syntax Pattern

```text
{ShapeIdentifier} contains {string}
```

### Example

```aniproc
shape Banner is square
Banner contains "Text inside"
```

Visual styling of that caption (color, weight, bold/italics/underline) is controlled through the shape's `text` property group.

---

## 3.7 Default Values & Erasing Properties (`none`)

Every property starts with a concrete built-in default value (Section 3.8). If you declare `shape Dot is circle` without extra properties, `aniproc` immediately renders it centered on the `640 × 360` canvas at `(320, 180)` (`center`) with default sky-blue fill, slate border, and `radius 40` (so `position at (current, 50)` on a new shape keeps `horizontal` at `320` and places it at `(320, 50)`).

To explicitly remove or reset an optional visual, placement, or reveal property rather than showing its default, use `none`:

### Syntax Pattern

```text
{TargetIdentifier} have none {border | background | text | position | anchor | draw}
```

*(Note: `none` applies only to `border`, `background`, `text`, `position`, `anchor`, and `draw` on a `path`. Intrinsic shape geometry dimensions and `orientation` cannot be erased with `none`.)*

### Example

```aniproc
MyShape have none border
```

> [!CAUTION]
> **Special behavior of `none` on `position` (and `current` for single-axis resets):**
> - Erasing `position` (`none position`) **hides the shape**—the shape still exists in your script, no pixels are drawn on screen, and `size width` / `size height` both return `0`.
> - Single-axis `none vertical` / `none horizontal` is **not** used. To reset only one coordinate to `0` while keeping the other coordinate unchanged, use `current`: `MyShape have position at (0, current)` (snaps to the left edge) or `MyShape have position at (current, 0)` (snaps to the top edge).

---

## 3.8 Default Property Values Table

Every newly declared element initializes with these deterministic, theme-independent built-in defaults:

| Property | Sub-Property | Default Value | Behavior of `none` |
| :--- | :--- | :--- | :--- |
| `border` | `color` | `"#1e293b"` *(shapes & `path`)*; `none` *(new `group`)* | `none border` removes visible border stroke |
| `border` | `weight` | `2` *(shapes & `path`)*; `0` *(new `group`)* | `none border` sets stroke thickness to `0` / hidden |
| `border` *(on `path`)* | `style` | `solid` | `none border` hides the stroke (`draw` on a `path` starts at `100 percent` unless `none draw` is set) |
| `text` | `color` | `"#ffffff"` | `none text` clears visible caption and resets `text` styling to defaults |
| `text` | `weight` | `16` | `none text` resets `text weight` to `16` |
| `text` | `format` | `normal` | `none text` resets formatting to `normal` |
| `background` | `color` | `"#38bdf8"` *(shapes)*; `none` *(new `group` & open `path`)* | `none background` makes fill transparent / no fill |
| `position` | `at (horizontal, vertical)` | `(320, 180)` (`center`) for `shape`; `(0, 0)` (`up left`) for `path`; combined member wrapping-box `anchor` for `group` | `none position` keeps element in memory, **not displayed**, with `size` (`width`, `height`) returning `0` *(use `position at (0, current)` or `(current, 0)` for single-axis zeroing)* |
| `anchor` | *(direct)* | `center` *(box center; `path` placement aligns local `(0, 0)` to `position` per [Ch. 8 §8.3.3](08-points-and-paths.md#833-default-origin--relative-coordinate-rule))* | `none anchor` resets `anchor` to `center` |
| `orientation` | *(direct)* | `0deg` | *(`none` not applicable; set `orientation 0deg`)* |
| `square` | `length` | `80` | *(`none` not applicable; must remain `> 0`)* |
| `rectangle` | `width` / `height` | `width 120`, `height 80` | *(`none` not applicable; must remain `> 0`)* |
| `circle` | `radius` | `40` | *(`none` not applicable; must remain `> 0`)* |
| `triangle` | `hypotenuse` / `adjacent` / `opposite` | `hypotenuse 80`, `adjacent 80`, `opposite 80` *(equilateral)* | *(`none` not applicable; must remain `> 0` and satisfy triangle inequality)* |
| `oval` | `major` / `minor` | `major 60`, `minor 40` | *(`none` not applicable; must remain `> 0`)* |
