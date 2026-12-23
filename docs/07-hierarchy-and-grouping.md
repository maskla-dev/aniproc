# 7. Visual Hierarchy & Shape Grouping

[← Collections & Activities](06-collections-and-activities.md) · [Reference Index](README.md) · [Next: Points, Paths & Motion Paths →](08-points-and-paths.md)

## Plain-Language Summary

As illustrations grow beyond a single shape, two composition features control how shapes overlap and move together:

1. **Visual Hierarchy (`front`, `back`, `goes`)**: determines which element draws on top when shapes overlap—defaulting to newer elements overlapping older ones, with plain-English reordering such as `myShape1 goes back from myShape2`.
2. **Shape Grouping (`group`)**: binds multiple shapes into one composite object that behaves like a single shape so its members move, spin, resize, hide, and change layers together.

---

## 7.1 Visual Hierarchy & Layering (`front` and `back`)

### 7.1.1 Default Overlap Rule (Newest Overlaps Oldest)

Every visible element occupies a slot in the viewport's back-to-front drawing order. By default, **newer declarations overlap older declarations**:

```aniproc
shape card is square with background "#1e293b" color, position 40 vertical and 40 horizontal
shape badge is circle with background "#f59e0b" color, position 40 vertical and 40 horizontal
# badge was declared after card, so badge draws on top of card
```

---

### 7.1.2 Reordering Elements (`goes`)

Use `goes` with `front` or `back` to change which element appears ahead of another in the viewport.

#### Syntax Patterns

```text
{element} goes back from {referenceElement}
{element} goes front from {referenceElement}
{element} goes back
{element} goes front
```

| Instruction | Viewport Effect |
| :--- | :--- |
| `{a} goes back from {b}` | Places `{a}` **immediately behind** `{b}` so `{b}` overlaps `{a}`. |
| `{a} goes front from {b}` | Places `{a}` **immediately in front of** `{b}` so `{a}` overlaps `{b}`. |
| `{a} goes back` | Sends `{a}` all the way to the **very back** of its current layer scope (behind all siblings). |
| `{a} goes front` | Brings `{a}` all the way to the **very front** of its current layer scope (in front of all siblings). |

#### Execution & Ordering Rules

1. **Targeted insertion**: `myShape1 goes back from myShape2` moves only `myShape1`, placing it directly behind `myShape2` without disturbing the relative order of unrelated background or foreground shapes.
2. **Instant sequential step**: Like `have` and `contains`, `goes` executes **instantly** when reached in top-to-bottom order. You can reorder layers mid-animation—for example, to make a planet pass in front of a sun on one pass and behind it on the return pass:

```aniproc
shape sun is circle with background "#ffcc00" color, position 100 vertical and 140 horizontal
shape planet is circle with background "#38bdf8" color, position 100 vertical and 60 horizontal

# Pass in front of sun (planet is newer, so it starts in front)
move planet 160 right in 2 seconds with ease-in-out

# Slip behind sun for the return pass
planet goes back from sun
move planet 160 left in 2 seconds with ease-in-out
```

---

### 7.1.3 `front` and `back` as Shape Properties (`with`, `have`, and Conditions)

Because `front` and `back` describe an element's layer property in the viewport, they can also be set via `with` / `have` or checked inside `when` / `while` conditions:

#### Inline & Instant Assignment (`with` / `have`)

```aniproc
shape titleBadge is circle with position 60 vertical and 80 horizontal
shape backdrop is square with background "#222222" color, position 40 vertical and 60 horizontal, back from titleBadge

backdrop have back
titleBadge have front from backdrop
```

#### Checking Layer Order in Conditions (`when` / `while`)

```aniproc
when myShape1 is back from myShape2 then
	myShape1 goes front from myShape2
```

---

## 7.2 Shape Grouping (`group`)

### 7.2.1 `group` vs. `set`

`aniproc` provides both `set` ([Chapter 6](06-collections-and-activities.md)) and `group` for different purposes:

| Feature | `set` (Collection) | `group` (Composite Shape) |
| :--- | :--- | :--- |
| **Mental model** | A checklist of separate items to loop through | One combined visual object made of multiple shapes |
| **Allowed members** | Shapes, numbers, or strings | Visual shapes (and nested `group`s) |
| **How it animates** | Loop through items one by one (`while card in list`) | Direct shape commands (`move myGroup 50 right`) animate all members **together in lockstep** |
| **Relative spacing** | `move $card to spot` stacks every item on the same spot | Members keep their exact layout and spacing relative to one another |

---

### 7.2.2 Declaring & Modifying a Group (`group`, `add`, `remove`)

Use `group {identifier} of ...` to bind existing shapes (or nested groups) into a composite shape, and use `add ... to` and `remove ... from` to attach or detach members dynamically:

#### Syntax Patterns

```text
group {groupId} of [{member1}, {member2}, ...] [with {propertyGroups}]
add {shapeOrGroup} to {groupId}
remove {shapeOrGroup} from {groupId}
```

#### Example

```aniproc
shape cabin is square with background "#3b82f6" color, position 40 vertical and 50 horizontal
shape wheelLeft is circle with background "#111827" color, position 80 vertical and 45 horizontal
shape wheelRight is circle with background "#111827" color, position 80 vertical and 85 horizontal
shape trailer is square with background "#64748b" color, position 60 vertical and 10 horizontal

group car of cabin, wheelLeft, wheelRight

# Attach and later detach a member dynamically
add trailer to car
move car 120 right in 2 seconds
remove trailer from car
move car 80 right in 1 seconds # trailer stays behind at its current canvas spot
```

#### Membership Rules

- **`add {member} to {groupId}`**: Joins `{member}` into `{groupId}` at its current canvas position (placed at the front of the group's internal draw order) and recomputes the group's combined wrapping-box `size`.
- **`remove {member} from {groupId}`**: Detaches `{member}` back into the top-level viewport at its current rendered canvas position and orientation; the detached shape remains visible on screen and no longer moves with `{groupId}`.
- **Single-parent rule**: A shape (or child `group`) may belong to at most one parent `group` at a time. Adding a shape that already belongs to another group without removing it first throws an explicit runtime error.
- **Nesting allowed**: One `group` can include another `group` as a member (e.g., `group wheels of wheelLeft, wheelRight` followed by `group car of cabin, wheels`).
- **No implicit type casting**: A `group` never casts automatically to or from other types (see [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility)); attempting to cast a `group` throws an explicit runtime error.

---

### 7.2.3 Coordinates, `anchor`, & Wrapping-Box `size` of a Group

A `group` follows the exact same [top-left `(0, 0)` coordinate, `anchor`, and pixel-delta `size` rules](03-shapes-and-properties.md#33-graphical-representation-canvas-coordinates-anchors--wrapping-box-size) as any shape:

- **Wrapping box (`size width` and `size height`, read-only)**:
  - `size width` is the horizontal pixel delta from the **leftmost rendered pixel** across the group container and all visible members to the **rightmost rendered pixel**.
  - `size height` is the vertical pixel delta from the **topmost rendered pixel** across the group container and all visible members to the **bottommost rendered pixel**.
  - When hidden via `none position`, `size width` and `size height` both return `0`.
- **Default `center` anchor & no jump on creation**: Like any shape, a `group`'s `anchor` defaults to `center` (the geometric center of its combined wrapping box) and can be changed (`car have anchor top-left`). When declared without an explicit `with position ...`, the group's initial `position` is set automatically to its combined wrapping-box anchor so member shapes do not jump on screen.
- **Relocating or hiding a group**:
  - `car have position 120 vertical and 200 horizontal` shifts the whole group to `(120, 200)` while keeping every member's relative offset intact.
  - `car have none position` hides the group container and every member from display until a position is restored.

---

### 7.2.4 Container-Box Styling Only (No Style Inheritance)

Style inheritance is **not allowed** in `aniproc`:

- Applying visual properties (`border`, `background`, `text`, `contains`) or `recolor` to a `group` styles **only the group's outer container wrapping box** (drawn behind its member shapes as a surrounding frame or panel).
- Group styles **never propagate to or override member shapes**—each member keeps its own independent `border`, `background`, `text`, and `contains` caption.
- By default, a newly created `group` has an unstyled/transparent container box (`none border` and `none background`) so only its members are visible unless you explicitly style the group container:

```aniproc
# Draws a visible frame around the whole car without changing cabin or wheel colors
car have border "#94a3b8" color and 2 weight, background "rgba(15, 23, 42, 0.2)" color
recolor car border "#38bdf8" in 1 seconds
```

---

### 7.2.5 Animating a Group Together (Always Pivots Around Group `anchor`)

Every shape animation instruction works directly on a `group`, including `async` concurrency and the [per-property execution stack](09-execution-model.md#93-per-property-execution-stack-queueing-rule).

> [!IMPORTANT]
> **Group Pivot Rule:**
> Rotational and scaling transforms on a `group` (`rotate {group}` and `resize {group}`) **always pivot around the group's current `anchor`** (which defaults to `center`, the wrapping-box geometric center). To pivot around a corner or edge instead, update the group's `anchor` property (e.g., `car have anchor top-left`).

| Instruction on `{group}` | Group Behavior |
| :--- | :--- |
| `move {group} ...` | Translates the container box and all members together by the same delta (or `to {target}` / `along {path}`; see [Chapter 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along)). |
| `rotate {group} ...` | Rotates the entire arrangement as a rigid unit **around the group's `anchor`**, updating member positions, member orientations, and the group's wrapping-box `size`. |
| `resize {group} size ...` | Scales the container box, member dimensions, and relative member offsets proportionally **around the group's `anchor`**. |
| `recolor {group} {background \| border \| text} ...` | Smoothly transitions the color of the **group's outer container box only** (does not alter member colors). |

#### Composing Group Motion with Member Motion

While a shape is inside a `group`, animating the **group** moves the shared group frame, and animating an **individual member** adjusts that member locally within the group. Using `async`, both can play together cleanly:

```aniproc
# Drive the whole car right while spinning both wheels in place
async move car 180 right in 3 seconds with ease-in-out
async rotate wheelLeft 360deg right in 3 seconds with linear
async rotate wheelRight 360deg right in 3 seconds with linear
```

---

### 7.2.6 Hierarchy & Grouping Interaction Rules

1. **Atomic layer in the viewport**: In the main viewport, a `group` occupies **one shared layer slot** (its outer container box at the back of that slot, followed by its members in internal order). Writing `car goes back from tree` moves the container and all members behind `tree` together—outside shapes never interleave between members of a group.
2. **Internal member order**: Inside `group car of cabin, wheelLeft, wheelRight`, members stack from back to front in the order listed (`cabin` at the back, `wheelRight` at the front; newly `add`ed shapes join at the front of the group).
3. **Local reordering inside a group**: Running `goes` between two members of the **same** group (for example, `cabin goes front from wheelLeft` or `cabin goes front`) reorders them inside that group's internal stack without breaking the group.
4. **Cross-boundary guard**: Comparing or reordering a grouped child directly against an outside shape (`wheelLeft goes front from tree` while `wheelLeft` is inside `car`) throws a runtime error—reorder the enclosing group (`car goes front from tree`) instead.
