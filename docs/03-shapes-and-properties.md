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
shape highlightedBox is square with border #ff22ff color
```

---

## 3.2 Common Visual Properties (All Shapes)

Every shape in `aniproc` has at least the following visual properties:

| Property Group | Sub-Property | Value Type | Accepted Formats / Options | Mutability |
| :--- | :--- | :--- | :--- | :--- |
| `border` | `color` | `String` *(color token)* | `HEX` (e.g., `#ff22ff`), `RGB`, `RGBA` | Editable |
| `border` | `weight` | `Number` | Stroke thickness | Editable |
| `text` | `color` | `String` *(color token)* | `HEX`, `RGB`, `RGBA` | Editable |
| `text` | `weight` | `Number` | Font/stroke weight | Editable |
| `text` | `format` | `String` *(keyword)* | `normal \| bold \| italics \| underline` | Editable |
| `background` | `color` | `String` *(color token)* | `HEX`, `RGB`, `RGBA` | Editable |
| `position` | `vertical` | `Number` | Vertical coordinate | Editable |
| `position` | `horizontal` | `Number` | Horizontal coordinate | Editable |
| `orientation` | *(direct)* | `Number` *(angle)* | Degrees (`deg`) or Radians (`rad`) | Editable |
| `size` | `width` | `Number` | Computed bounding width | **Read-only** |
| `size` | `height` | `Number` | Computed bounding height | **Read-only** |

> [!NOTE]
> Named position presets such as `position center` may also be used when placing a shape at the center of the view.

---

## 3.3 Read-Only Properties (`size`)

`size`, `size` `width`, and `size` `height` are **read-only**:

- They exist so you can inspect a shape's computed dimensions (for example, inside `when` or `while` conditions).
- You **cannot** assign `size` directly with `with` or `have`.
- To control a shape's initial dimensions, set its **shape-specific geometry properties** (Section 3.4). To animate dimension changes over time, use `resize` (see [Chapter 4](04-animations.md)).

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
| **`base`** | `Number` | Length of the triangle's base edge. |
| **`height`** | `Number` | Perpendicular height of the triangle. |
| **`width`** | `Number` | Overall horizontal span of the triangle. |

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

- **`and`** bundles multiple sub-properties belonging to the **same** property group (e.g., `border #0343da color and 2 weight`).
- **`,`** (comma) separates **different** property groups on the same line (e.g., `border #2ec111 color, position 200 vertical and 100 horizontal`).

### Examples

```aniproc
shape orb is circle with border #0343da color and 2 weight, background #234211 color, position 200 vertical and 10 horizontal

shape tile is square
tile have border #2ec111 color, position 200 vertical and 100 horizontal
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
> - Erasing the entire `position` property (`none position`) **hides the shape**—the shape still exists in your script, but it is not displayed on screen.
> - Erasing `vertical` or `horizontal` individually sets that specific coordinate to `0`.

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
| `position` | `vertical` | `[Pending]` | Resets vertical coordinate to `0` |
| `position` | `horizontal` | `[Pending]` | Resets horizontal coordinate to `0` |
| `position` | *(whole group)* | `[Pending]` | Shape exists in memory but is **not displayed** |
| `orientation` | *(direct)* | `0deg` *(expected)* | Resets rotation to `0` |
| `square` | `length` | `[Pending]` | `[Pending]` |
| `circle` | `radius` | `[Pending]` | `[Pending]` |
| `triangle` | `base` / `height` / `width` | `[Pending]` | `[Pending]` |
| `oval` | `major` / `minor` | `[Pending]` | `[Pending]` |
