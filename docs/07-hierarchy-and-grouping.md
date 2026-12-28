# 7. Visual Hierarchy & Shape Grouping

[← Collections & Activities](06-collections-and-activities.md) · [Reference Index](README.md) · [Next: Points, Paths & Motion Paths →](08-points-and-paths.md)

## Plain-Language Summary

As illustrations grow beyond a single shape, two composition features control how shapes overlap and move together:

1. **Visual Hierarchy (`front`, `back`, `goes`)**: determines which element draws on top when shapes overlap—defaulting to newer elements overlapping older ones, with plain-English reordering such as `MyShape1 goes back from MyShape2`.
2. **Shape Grouping (`group`)**: binds multiple shapes into one composite object that behaves like a single shape so its members move, spin, resize, hide, and change layers together.

---

## 7.1 Visual Hierarchy & Layering (`front` and `back`)

### 7.1.1 Default Overlap Rule (Newest Overlaps Oldest)

Every visible element occupies a slot in the viewport's back-to-front drawing order. By default, **newer declarations overlap older declarations**:

```aniproc
shape Card is square with background "#1e293b" color, position at (40, 40)
shape Badge is circle with background "#f59e0b" color, position at (40, 40)
# Badge was declared after Card, so Badge draws on top of Card
```

---

### 7.1.2 Reordering Elements (`goes`)

Use `goes` with `front` or `back` to change which element appears ahead of another in the viewport.

#### Syntax Patterns

```text
{Element} goes back from {ReferenceElement}
{Element} goes front from {ReferenceElement}
{Element} goes back
{Element} goes front
```

| Instruction | Viewport Effect |
| :--- | :--- |
| `{A} goes back from {B}` | Places `{A}` **immediately behind** `{B}` so `{B}` overlaps `{A}`. |
| `{A} goes front from {B}` | Places `{A}` **immediately in front of** `{B}` so `{A}` overlaps `{B}`. |
| `{A} goes back` | Sends `{A}` all the way to the **very back** of its current layer scope (behind all siblings). |
| `{A} goes front` | Brings `{A}` all the way to the **very front** of its current layer scope (in front of all siblings). |

#### Execution & Ordering Rules

1. **Targeted insertion**: `MyShape1 goes back from MyShape2` moves only `MyShape1`, placing it directly behind `MyShape2` without disturbing the relative order of unrelated background or foreground shapes.
2. **Instant sequential step**: Like `have` and `contains`, `goes` executes **instantly** when reached in top-to-bottom order. You can reorder layers mid-animation—for example, to make a planet pass in front of a sun on one pass and behind it on the return pass:

```aniproc
shape Sun is circle with background "#ffcc00" color, position at (140, 100)
shape Planet is circle with background "#38bdf8" color, position at (60, 100)

# Pass in front of Sun (Planet is newer, so it starts in front)
move Planet 160 right in 2 seconds with ease-in-out

# Slip behind Sun for the return pass
Planet goes back from Sun
move Planet 160 left in 2 seconds with ease-in-out
```

---

### 7.1.3 `front` and `back` as Shape Properties (`with`, `have`, and Conditions)

Because `front` and `back` describe an element's layer property in the viewport, they can also be set via `with` / `have` or checked inside `when` / `while` conditions:

#### Inline & Instant Assignment (`with` / `have`)

```aniproc
shape TitleBadge is circle with position at (80, 60)
shape Backdrop is square with background "#222222" color, position at (60, 40), back from TitleBadge

Backdrop have back
TitleBadge have front from Backdrop
```

#### Checking Layer Order in Conditions (`when` / `while`)

```aniproc
when MyShape1 is back from MyShape2 then
	MyShape1 goes front from MyShape2
```

---

## 7.2 Shape Grouping (`group`)

### 7.2.1 `group` vs. `set`

`aniproc` provides both `set` ([Chapter 6](06-collections-and-activities.md)) and `group` for different purposes:

| Feature | `set` (Collection) | `group` (Composite Shape) |
| :--- | :--- | :--- |
| **Mental model** | A checklist of separate items to loop through | One combined visual object made of multiple shapes |
| **Allowed members** | Shapes, numbers, or strings | Visual shapes (and nested `group`s) |
| **How it animates** | Loop through items one by one (`while Card in List`) | Direct shape commands (`move MyGroup 50 right`) animate all members **together in lockstep** |
| **Relative spacing** | `move $Card to Spot` stacks every item on the same spot | Members keep their exact layout and spacing relative to one another |

---

### 7.2.2 Declaring & Modifying a Group (`group`, `add`, `remove`)

Use `group {GroupId} of ...` to bind existing shapes (or nested groups) into a composite shape, and use `add ... to` and `remove ... from` to attach or detach members dynamically:

#### Syntax Patterns

```text
group {GroupId} of [{Member1}, {Member2}, ...] [with {propertyGroups}]
add {ShapeOrGroup} to {GroupId}
remove {ShapeOrGroup} from {GroupId}
```

#### Example

```aniproc
shape Cabin is square with background "#3b82f6" color, position at (50, 40)
shape WheelLeft is circle with background "#111827" color, position at (45, 80)
shape WheelRight is circle with background "#111827" color, position at (85, 80)
shape Trailer is square with background "#64748b" color, position at (10, 60)

group Car of Cabin, WheelLeft, WheelRight

# Attach and later detach a member dynamically
add Trailer to Car
move Car 120 right in 2 seconds
remove Trailer from Car
move Car 80 right in 1 seconds # Trailer stays behind at its current canvas spot
```

#### Membership & Empty-Group Visibility Rules

- **`add {Member} to {GroupId}`**: Joins `{Member}` into `{GroupId}` at its current canvas position (placed at the front of the group's internal draw order) and recomputes the group's combined wrapping-box `size`.
- **`remove {Member} from {GroupId}`**: Detaches `{Member}` back into the top-level viewport at its current rendered canvas position and orientation; the detached shape remains visible on screen and no longer moves with `{GroupId}`. Attempting to `remove` an element that is not currently a member of `{GroupId}` throws an explicit runtime error ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)).
- **Empty groups are not displayed**: If all members are detached from `{GroupId}` via `remove` (leaving zero members—or if every remaining member inside the group is hidden via `none position`), **the `group` is not displayed on the canvas** (including any outer container `border`, `background`, or `contains` caption). While empty, `size width` and `size height` both return `0`, and the group object remains in memory (retaining its configured styles, `anchor`, `orientation`, and last `position`) so attaching a visible member later with `add {Member} to {GroupId}` displays the group again.
- **Single-parent rule**: A shape (or child `group`) may belong to at most one parent `group` at a time. Adding a shape that already belongs to another group without removing it first throws an explicit runtime error.
- **Nesting allowed**: One `group` can include another `group` as a member (e.g., `group Wheels of WheelLeft, WheelRight` followed by `group Car of Cabin, Wheels`).
- **No implicit type casting**: A `group` never casts automatically to or from other types (see [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility)); attempting to cast a `group` throws an explicit runtime error.

---

### 7.2.3 Coordinates, `anchor`, & Wrapping-Box `size` of a Group

A `group` follows the exact same [top-left `(0, 0)` coordinate, `anchor`, and pixel-delta `size` rules](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size) as any shape:

- **Wrapping box (`size width` and `size height`, read-only)**:
  - `size width` is the horizontal pixel delta from the **leftmost rendered pixel** across the group container and all visible members to the **rightmost rendered pixel**.
  - `size height` is the vertical pixel delta from the **topmost rendered pixel** across the group container and all visible members to the **bottommost rendered pixel**.
  - When hidden via `none position` **or when the group is empty** (zero visible members), the group is not displayed and `size width` / `size height` both return `0`.
- **Default `center` anchor & no jump on creation**: Like any shape, a `group`'s `anchor` defaults to `center` (the geometric center of its combined wrapping box) and can be changed (`Car have anchor up left`). When declared without an explicit `with position at ...`, the group's initial `position` is set automatically to its combined wrapping-box anchor so member shapes do not jump on screen.
- **Relocating or hiding a group**:
  - `Car have position at (200, 120)` shifts the whole group to `(200, 120)` while keeping every member's relative offset intact (`Car have position at (current, 120)` updates only its vertical position).
  - `Car have none position` hides the group container and every member from display until a position is restored.

---

### 7.2.4 Container-Box Styling Only (No Style Inheritance)

Style inheritance is **not allowed** in `aniproc`:

- Applying visual properties (`border`, `background`, `text`, `contains`) or `recolor` to a `group` styles **only the group's outer container wrapping box** (drawn behind its member shapes as a surrounding frame or panel, with any `contains` caption centered inside that container box).
- Group styles **never propagate to or override member shapes**—each member keeps its own independent `border`, `background`, `text`, and `contains` caption.
- By default, a newly created `group` has an unstyled/transparent container box (`none border` and `none background`) so only its members are visible unless you explicitly style the group container. When a `group` becomes empty, the entire group—including any styled container box or caption—is **not displayed**:

```aniproc
# Draws a visible frame around the whole car without changing Cabin or wheel colors
Car have border "#94a3b8" color and 2 weight, background "rgba(15, 23, 42, 0.2)" color
recolor Car border "#38bdf8" in 1 seconds
```

---

### 7.2.5 Animating a Group Together (Pivots Around Group `anchor` by Default)

Every shape animation instruction works directly on a `group`, including `async` concurrency and the [per-property execution stack](09-execution-model.md#93-per-property-execution-stack-queueing-rule).

> [!IMPORTANT]
> **Group Pivot Rule:**
> By default, rotational and scaling transforms on a `group` (`rotate {Group}` and `resize {Group}`) **pivot around the group's current `anchor`** (which defaults to `center`, the wrapping-box geometric center). You can either change the group's persistent `anchor` (`Car have anchor up left`) or supply a single-animation override on `resize` using `with pivot at {pivot}` (`resize Car size 1.5 with pivot at up left`), identical to individual shapes.

| Instruction on `{Group}` | Group Behavior |
| :--- | :--- |
| `move {Group} ...` | Translates the container box and all members together by the same delta (or `to {Target}` / `along {Path}`; see [Chapter 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along)). |
| `rotate {Group} ...` | Rotates the entire arrangement as a rigid unit **around the group's `anchor`**, updating member positions, member orientations, and the group's wrapping-box `size`. |
| `resize {Group} size ...` | Scales the container box, member dimensions, and relative member offsets proportionally around the group's `anchor` (or around `{pivot}` when `with pivot at {pivot}` is specified). |
| `recolor {Group} {background \| border \| text} ...` | Smoothly transitions the color of the **group's outer container box only** (does not alter member colors). |

#### Composing Group Motion with Member Motion

While a shape is inside a `group`, animating the **group** moves the shared group frame, and animating an **individual member** adjusts that member locally within the group. Using `async`, both can play together cleanly:

```aniproc
# Drive the whole Car right while spinning both wheels in place
async move Car 180 right in 3 seconds with ease-in-out
async rotate WheelLeft 360deg right in 3 seconds with linear
async rotate WheelRight 360deg right in 3 seconds with linear
```

---

### 7.2.6 Hierarchy & Grouping Interaction Rules

1. **Atomic layer in the viewport**: In the main viewport, a `group` occupies **one shared layer slot** (its outer container box at the back of that slot, followed by its members in internal order). Writing `Car goes back from Tree` moves the container and all members behind `Tree` together—outside shapes never interleave between members of a group.
2. **Internal member order**: Inside `group Car of Cabin, WheelLeft, WheelRight`, members stack from back to front in the order listed (`Cabin` at the back, `WheelRight` at the front; newly `add`ed shapes join at the front of the group).
3. **Local reordering inside a group**: Running `goes` between two members of the **same** group (for example, `Cabin goes front from WheelLeft` or `Cabin goes front`) reorders them inside that group's internal stack without breaking the group.
4. **Cross-boundary guard**: Comparing or reordering a grouped child directly against an outside shape (`WheelLeft goes front from Tree` while `WheelLeft` is inside `Car`) throws a runtime error—reorder the enclosing group (`Car goes front from Tree`) instead.
