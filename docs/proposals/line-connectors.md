# Proposal: Line Connectors (`connector`)

**Status:** Draft proposal — Scheduled for a separate future release
**Builds on:** [Shapes & Properties](../03-shapes-and-properties.md), [Animations](../04-animations.md), [Visual Hierarchy & Shape Grouping](../07-hierarchy-and-grouping.md), [Points, Paths & Motion Paths](../08-points-and-paths.md), [Execution Model](../09-execution-model.md)

## Plain-Language Summary

A **`connector`** is a smart line attached to two shapes (or `group`s). Unlike a standalone `path` whose points belong to the path itself, a `connector` automatically follows its attached elements whenever either one moves, resizes, or rotates—making flowcharts, architecture diagrams, and linked node animations effortless to write.

---

## 1. Declaring Line Connectors (`connector`)

```aniproc
connector link is line from box1 to box2
connector bend is elbow from box1 bottom to box2 top
connector swoop is curve from circle1 right to circle2 left with arrow end
```

### 1.1 Syntax

```text
connector {id} is {line | elbow | curve} from {targetA} [{anchorA}] to {targetB} [{anchorB}] [with {properties}]
```

| Part | Options |
| :--- | :--- |
| **Routing** | `line` (straight segment), `elbow` (orthogonal right-angle segments), `curve` (automatic smooth Bézier). |
| **Anchor** | Wrapping-box anchors (`center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right`; see [Chapter 3](../03-shapes-and-properties.md#shape-anchor-default-wrapping-box-center)). Defaults to `center` when omitted. |
| **Arrowheads** | `arrow start`, `arrow end`, `arrow both`, or `none arrow`. |

---

## 2. Styling & Wrapping-Box `size`

Connectors reuse stroke styling from [Chapter 8 — Points, Paths & Motion Paths](../08-points-and-paths.md#834-path-styling-stroke-display-border-color--read-only-measurements) plus arrowhead options:

| Property | Mutability | Rules & Notes |
| :--- | :--- | :--- |
| `border color`, `border weight` | Editable | Controls connector stroke visibility, color, and thickness (`none border` hides the stroke). |
| `border style` | Editable | `solid \| dashed \| dotted` (default `solid`). |
| `arrow` | Editable | `start \| end \| both` (`none arrow` removes arrowheads). |
| `size` (`width`, `height`) | **Read-only** | Pixel delta between the connector's first and last rendered horizontal and vertical pixels (including stroke thickness and arrowheads; `0` when hidden). |

```aniproc
link have border "#ff22ff" color and 3 weight and dashed style
link have arrow both
```

---

## 3. Live Attachment & Behavior Rules

1. **Live tracking**: Endpoints stay attached to their target shapes (or groups) and recompute every frame during animations (`move`, `resize`, `rotate`).
2. **Indirect movement**: A connector cannot be moved directly with `move`; move its attached shapes instead. If either attached element is hidden via `none position`, the connector is also hidden (`size` returns `0`) until both endpoints are visible again.
3. **Re-attachment**: Endpoints can be reassigned mid-script with `link have from box3 to box2` (with optional anchors).
4. **Motion along a connector**: Extends `move {target} along ...` ([Chapter 8 §8.5](../08-points-and-paths.md#85-motion-paths-move--along)) to accept `{connector}`, allowing signal dots or packets to travel directly along a live connector link.
5. **Stroke reveal (`draw` / `erase`)**: Follows the same temporary display-state override rule as `path` (`draw link` / `erase link` overrides the connector's current `border color` stroke display state until the animation ends).

---

## 4. Summary of Proposed Reserved Keywords (Connector Release)

| Category | Proposed Keywords |
| :--- | :--- |
| **Declaration & Routing** | `connector`, `elbow` *(`line` and `curve` are already in [Chapter 8](../08-points-and-paths.md))* |
| **Arrowheads** | `arrow`, `both`, `end` *(`start` is already in [Chapter 8](../08-points-and-paths.md))* |

---

## 5. Open Questions (`[Pending]`)

| Topic | Status | Question / Decision Needed |
| :--- | :--- | :--- |
| **Connector Routing** | `[Pending]` | Define how `elbow` and `curve` connectors choose bend points and whether they route around obstacle shapes or use fixed geometric rules in their initial release. |
| **Default Connector Layer vs. `goes back`** | `[Pending]` | Connectors render behind shapes by default so labels and borders stay legible. Confirm whether `myShape goes back` ([Chapter 7](../07-hierarchy-and-grouping.md#712-reordering-elements-goes)) places `myShape` behind `connector` lines as well, or whether connectors occupy a dedicated background plane unless explicitly reordered with `goes`. |
