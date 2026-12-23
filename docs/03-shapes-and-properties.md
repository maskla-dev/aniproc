# 3. Shapes & Properties

[← Types, Variables & Helpers](02-types-and-values.md) · [Reference Index](README.md) · [Next: Animations & Transitions →](04-animations.md)

## Plain-Language Summary

Shapes are the actors on an `aniproc` canvas. Every shape shares a common set of visual traits—like border, background color, text styling, position, and rotation—plus one or more geometry properties specific to its shape (such as `radius` for a circle or `length` for a square).

---

## 3.1 Declaring Shapes

### Syntax Pattern

```text
shape {identifier} is {square | circle | triangle | oval}
shape {identifier} is {square | circle | triangle | oval} with {propertyAssignments}
```

### Examples

```aniproc
shape my_shape1 is square
shape myShape2 is circle
shape highlightedBox is square with border "#ff22ff" color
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
| `position` | `vertical` | `Number` | Vertical pixel coordinate (`0` at top edge, grows downward) | Editable |
| `position` | `horizontal` | `Number` | Horizontal pixel coordinate (`0` at left edge, grows rightward) | Editable |
| `anchor` | *(direct)* | `String` *(keyword)* | `center \| top \| bottom \| left \| right \| top-left \| top-right \| bottom-left \| bottom-right` | Editable |
| `orientation` | *(direct)* | `Number` *(angle)* | Degrees (`deg`) or Radians (`rad`) | Editable |
| `size` | `width` | `Number` | Wrapping-box width (horizontal first-to-last pixel delta) | **Read-only** |
| `size` | `height` | `Number` | Wrapping-box vertical length (vertical first-to-last pixel delta) | **Read-only** |

> [!NOTE]
> - Named position presets such as `position center` place a shape at the center of the standard `640 × 360` logical canvas (`180 vertical` and `320 horizontal`; see [Chapter 9 §9.5](09-execution-model.md#95-canvas-viewport--edge-clipping)). Positions also accept `percent` values and named `point` values ([Chapter 8](08-points-and-paths.md)).
> - Viewport overlap ordering (`front` and `back`, plus `goes`) is specified in [Chapter 7 — Visual Hierarchy & Shape Grouping](07-hierarchy-and-grouping.md).

---

## 3.3 Graphical Representation: Canvas Coordinates, Anchors & Wrapping Box (`size`)

### Top-Left `(0, 0)` Coordinate System

`aniproc` places its coordinate origin at the **top-left corner** of the canvas, matching standard screen graphics:

- **`0 horizontal` and `0 vertical`** is the **top-left corner** of the drawing area.
- **`horizontal`** increases from **left to right** (`move ... right` increases `horizontal`; `move ... left` decreases it toward `0`).
- **`vertical`** increases from **top to bottom** (`move ... down` increases `vertical`; `move ... up` decreases it toward `0`).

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

### Shape `anchor` (Default: Wrapping-Box `center`)

A shape's `anchor` property determines **which point of its wrapping box** aligns with its `(vertical, horizontal)` `position`:

- **Default anchor (`center`)**: By default, `position` places the **geometric center of the wrapping box** (box center).
- **Edge & corner anchors**: You can align a shape by an edge midpoint (`top`, `bottom`, `left`, `right`) or a corner (`top-left`, `top-right`, `bottom-left`, `bottom-right`).

```aniproc
# Default anchor is center (box center sits at 100, 120)
shape badge is circle with position 100 vertical and 120 horizontal

# Tuck a card flush into the top-left corner (0, 0) of the canvas
shape cornerCard is square with position 0 vertical and 0 horizontal, anchor top-left
```

### Wrapping Box & Read-Only `size` Calculation

Every rendered element is enclosed by an axis-aligned rectangular **wrapping box** (bounding box). `size` defines the vertical length (`height`) and horizontal `width` of that wrapping box, calculated directly from the delta between the element's first and last rendered pixel coordinates:

$$\text{size width} = \text{last horizontal pixel} - \text{first horizontal pixel}$$

$$\text{size height} = \text{last vertical pixel} - \text{first vertical pixel}$$

Because `size` is measured from the actual rendered pixels on the canvas:

- **Strictly read-only**: You can read `size width from {shape}` and `size height from {shape}` inside conditions, but you **cannot** assign `size` directly with `with` or `have`. Set a shape's initial dimensions through its **shape-specific geometry properties** (Section 3.4) or animate them with `resize` ([Chapter 4](04-animations.md)).
- **Sensitive to rotation and borders**: Rotating a non-circular shape (for example, rotating a `square` by `45deg` or an `oval` by `90deg`) or changing `border weight` shifts its outermost drawn pixels, automatically updating `size width` and `size height` even when intrinsic properties like `length` remain unchanged.
- **Hidden shapes return `0`**: When a shape is hidden via `none position`, no pixels are rendered on screen, so reading `size width` or `size height` from that shape returns **`0`**.

---

## 3.4 Shape Catalog & Geometry Specifications

In addition to all common visual properties in Section 3.2, each built-in shape defines its own editable geometry properties:

### square

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`length`** | `Number` | Length of each side of the square. |

### circle

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`radius`** | `Number` | Distance from the center of the circle to its edge. |

### triangle

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`base`** | `Number` | Intrinsic length of the triangle's base edge (prior to rotation). |
| **`height`** | `Number` | Intrinsic perpendicular altitude of the triangle (prior to rotation). |
| **`width`** | `Number` | Intrinsic horizontal span of the unrotated triangle geometry. |

> [!IMPORTANT]
> **Triangle `width` / `height` vs. Wrapping-Box `size width` / `size height`:**
> On a `triangle`, `width` and `height` configure the shape's own unrotated geometry, whereas `size width` and `size height` always report the read-only pixel delta of the axis-aligned wrapping box around the rendered shape (which changes when the triangle rotates or changes border thickness).

### oval

| Geometry Property | Value Type | Description |
| :--- | :--- | :--- |
| **`major`** | `Number` | Length/radius along the longer axis of the oval. |
| **`minor`** | `Number` | Length/radius along the shorter axis of the oval. |

---

## 3.5 Assigning Properties (`with` and `have`)

Properties can be configured **inline** when declaring a shape (`with`) or **on a later line** (`have`). Both apply changes **instantly** (without animation delay).

### Syntax Pattern

```text
{propertyGroup} {value} {subProperty}
{propertyGroup} {value1} {subProperty1} and {value2} {subProperty2}
{shapeIdentifier} have {propertyGroupAssignment}, {propertyGroupAssignment}
```

### Separators

- **`and`** bundles multiple sub-properties belonging to the **same** property group (e.g., `border "#0343da" color and 2 weight`).
- **`,`** (comma) separates **different** property groups on the same line (e.g., `border "#2ec111" color, position 200 vertical and 100 horizontal`).

### Examples

```aniproc
shape orb is circle with border "#0343da" color and 2 weight, background "#234211" color, position 200 vertical and 10 horizontal

shape tile is square
tile have border "#2ec111" color, position 200 vertical and 100 horizontal
```

---

## 3.6 Text Inside Shapes (`contains`)

To display text inside a shape, use the `contains` instruction with a quoted string (or string variable):

### Syntax Pattern

```text
{shapeIdentifier} contains {string}
```

### Example

```aniproc
shape banner is square
banner contains "Text inside"
```

Visual styling of that caption (color, weight, bold/italics/underline) is controlled through the shape's `text` property group.

---

## 3.7 Default Values & Erasing Properties (`none`)

Every property starts with a built-in default value behind the scenes. If you declare `shape dot is circle` without extra properties, `aniproc` still gives it default styling and placement so it displays right away.

To explicitly remove or zero out a property rather than showing its default, use `none`:

### Syntax Pattern

```text
{shapeIdentifier} have none {property}
```

### Example

```aniproc
myShape have none border
```

> [!CAUTION]
> **Special behavior of `none` on `position`:**
> - Erasing the entire `position` property (`none position`) **hides the shape**—the shape still exists in your script, no pixels are drawn on screen, and `size width` / `size height` both return `0`.
> - Erasing `vertical` individually resets the vertical coordinate to `0` (the **top edge** of the canvas); erasing `horizontal` individually resets the horizontal coordinate to `0` (the **left edge** of the canvas).

---

## 3.8 Default Property Values Table (`[Pending]`)

Use this specification table to record exact engine defaults as the renderer is finalized:

| Property | Sub-Property | Default Value | Behavior of `none` |
| :--- | :--- | :--- | :--- |
| `border` | `color` | `[Pending]` | Removes visible border stroke |
| `border` | `weight` | `[Pending]` | Sets border stroke thickness to `0` / hidden |
| `text` | `color` | `[Pending]` | `[Pending]` |
| `text` | `weight` | `[Pending]` | `[Pending]` |
| `text` | `format` | `normal` | Resets formatting to `normal` |
| `background` | `color` | `[Pending]` | Transparent / no fill |
| `position` | `vertical` | `[Pending]` | Resets vertical coordinate to `0` (top edge) |
| `position` | `horizontal` | `[Pending]` | Resets horizontal coordinate to `0` (left edge) |
| `position` | *(whole group)* | `[Pending]` | Shape exists in memory, is **not displayed**, and `size` (`width`, `height`) returns `0` |
| `anchor` | *(direct)* | `center` *(box center)* | Resets anchor to `center` |
| `orientation` | *(direct)* | `0deg` *(expected)* | Resets rotation to `0` |
| `square` | `length` | `[Pending]` | `[Pending]` |
| `circle` | `radius` | `[Pending]` | `[Pending]` |
| `triangle` | `base` / `height` / `width` | `[Pending]` | `[Pending]` |
| `oval` | `major` / `minor` | `[Pending]` | `[Pending]` |
