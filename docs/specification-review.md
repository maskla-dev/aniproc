# Aniproc Language Specification Review: Contradictions, Evaluations & Simplicity Improvements

[← Back to Reference Index](README.md) · [Language Guide](../README.md)

This document tracks the two-pass specification audit of the 10-chapter `aniproc` reference ([Chapters 1–10](README.md)):

1. **[Implemented Resolutions (`C1–C10` & `F1–F14`)](#1-implemented-resolutions)** — All **24** first-pass and second-pass contradictions, flaws, and specification gaps now resolved and implemented across the specs and User Guide.
2. **[Simplicity Improvements (`S1–S5`)](#2-simplicity-improvements-for-non-technical-readers-optional-proposals)** — Optional ergonomic simplifications with tradeoffs for future versions.

---

## At-a-Glance Status

### Pass 2 — Resolved Flaws, Gaps & Contradictions (`F1–F14`, All Implemented)

| ID | Severity | Issue | Status | Implemented Resolution |
| :--- | :--- | :--- | :--- | :--- |
| **[F1](#f1-resolved-deterministic-built-in-default-property-values-table-option-1a)** | **Critical** | `[Pending]` default values in §3.8 blocked rendering and `(current, 50)` | **Implemented (Option 1A)** | Populated §3.8 with fixed, theme-independent defaults centered at `(320, 180)` (including equilateral `80/80/80` `triangle`) and scoped `none` to optional visual/placement/reveal properties ([Ch. 3 §3.4 & §3.7–3.8](03-shapes-and-properties.md#38-default-property-values-table), [README.md §3](../README.md#3-styling-placing--labeling-shapes)) |
| **[F2](#f2-resolved-3-side-sss-triangle-geometry-hypotenuse-adjacent-and-opposite)** | **Critical** | Over-determined `triangle` geometry (`base`, `width`, `height`) | **Implemented** | Replaced `base`, `width`, `height` on `triangle` with 3-side SSS **`hypotenuse`**, **`adjacent`**, and **`opposite`** (`adjacent` horizontal along bottom prior to rotation, strict triangle-inequality runtime validation; [Ch. 3 §3.4–3.8](03-shapes-and-properties.md#triangle), [Ch. 4 §4.2.2](04-animations.md#422-resizing-shapes-resize), [Ch. 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause), [Ch. 10 §10.3–10.4](10-keywords-and-grammar.md#103-additional-contextual-words-in-language-syntax)) |
| **[F3](#f3-resolved-live-point-reference-binding-vs-creation-time-landmark-snapshots-in-path-option-3a)** | **Critical** | Live `point` animation vs. static `shape` snapshot and `move along` inside `path` | **Implemented (Option 3A)** | Named `point` variables inside `path` steps bind live by reference (per **F6**) with per-frame arc-length LUT resampling during `move ... along`; direct `shape` and compass landmarks snapshot once at `path` creation ([Ch. 8 §8.1, §8.3.2 & §8.5](08-points-and-paths.md#832-multi-segment-path-tab-indented-block), [README.md §9](../README.md#drawing-straight-lines-and-smooth-curves-path-draw-erase)) |
| **[F4](#f4-resolved-pure-h-v-local-point-tuples-vs-canvas-compass-landmarks-in-moved-path-option-4a)** | **Critical** | `line to center` vs. `point P is center` + `line to P` inside a moved `path` | **Implemented (Option 4A)** | Kept `point` variables as pure `(h, v)` tuples (always local offsets inside `path`) and documented the distinction from lowercase canvas landmarks (`center`, `up left`) and `shape` targets ([Ch. 8 §8.1 & §8.3.2](08-points-and-paths.md#832-multi-segment-path-tab-indented-block), [README.md §9](../README.md#drawing-straight-lines-and-smooth-curves-path-draw-erase)) |
| **[F5](#f5-resolved-1-based-collection-indexing-out-of-range-runtime-errors--f6-reference-mutability)** | **Medium** | Pending collection indexing, bounds, `remove`, and iteration mutability | **Implemented** | Standardized **1-based indexing** (`1..N`), explicit runtime errors on out-of-range/non-integer indices and missing `remove` targets, first-match `remove` on duplicates, and **F6** reference mutability ([Ch. 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), [Ch. 6 §6.1–6.5](06-collections-and-activities.md#64-reading--replacing-items-by-position-get-item), [Ch. 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)) |
| **[F6](#f6-resolved-pass-by-reference-mutation-never-local-creation--sole-while--in-local-variable)** | **Medium** | Activity variable scoping, local creation vs. mutation, and pass-by-reference | **Implemented** | Specified **mutation only, never local creation** (`activity` parameters pass all types by reference; new declarations disallowed inside `activity`; `is` always mutates existing bindings; **only `while {Item} in {Set}`** creates a block-local variable; [Ch. 2 §2.3](02-types-and-values.md#variable-reassignment--scoping-rules-mutation-only-never-local-creation), [Ch. 6 §6.2 & §6.5](06-collections-and-activities.md#65-activities-activity-and-do), [Ch. 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)) |
| **[F7](#f7-resolved-cross-element-property-matching-rules-for-to-option-7a)** | **Medium** | Cross-shape `to` matching lacked anchor, geometry-type, and `none`-color rules | **Implemented (Option 7A)** | Defined anchor-to-anchor `position` matching on `move to`, shared-property or wrapping-box `size` (`min` on symmetrical shapes) matching on `resize to`, and explicit runtime errors on hidden/empty targets, missing geometry properties, or `none` colors ([Ch. 4 §4.5](04-animations.md#45-matching-another-shape-to-and-offset), [Ch. 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause), [Ch. 10 §10.4](10-keywords-and-grammar.md#104-master-instruction-pattern-summary)) |
| **[F8](#f8-resolved-7-channel-per-element-async-queues--split-curve-tip-alignment-option-8a)** | **Medium** | Ch. 4 split-curve `async` tip conflicted with Ch. 9 `position` queueing; resize/color channels unspecified | **Implemented (Option 8A)** | Enumerated 7 per-element queue channels (`position`, `dimensions`, `orientation`, `background color`, `border color`, `text color`, `stroke reveal`) and aligned Ch. 4 §4.4's split-curve tip ([Ch. 4 §4.4](04-animations.md#44-transition-curves-with), [Ch. 9 §9.3](09-execution-model.md#93-per-property-execution-stack-queueing-rule), [README.md §5](../README.md#5-timing-step-by-step-vs-all-at-once)) |
| **[F9](#f9-resolved-initial-uppercase-identifiers-eliminate-keyword-collisions)** | **Medium** | Lowercase §10.3 words collided with bare variable reads | **Implemented** | Required **initial uppercase (`[A-Z][A-Za-z0-9_]*`)** on all user-defined identifiers (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, `activity`, parameters, and loop variables), separating user names from all lowercase keywords ([Ch. 1 §1.3–1.4](01-lexical-structure.md#14-identifiers-custom-names), [Ch. 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip), [Ch. 10 §10.1](10-keywords-and-grammar.md#101-keyword--identifier-rules)) |
| **[F10](#f10-resolved-preserved-ieee-754-and-type-conversion-comparison-semantics)** | **Medium** | Mixed-type `is`, color comparisons, and IEEE 754 float precision | **Implemented** | Preserved raw IEEE 754 float semantics and §2.6 automatic conversions in comparisons, adding explicit User Guide callouts and technical notes (`"Hello" is 5` → `true`, exact color-string checks, `round` guidance; [README.md §7](../README.md#7-making-decisions--repeating-steps), [Ch. 2 §2.2 & §2.6](02-types-and-values.md#22-numbers-negatives-decimals--precision-bounds), [Ch. 5 §5.2](05-control-flow.md#technical-notes-equality-type-conversion--floating-point-precision)) |
| **[F11](#f11-resolved-canvas-axis-percent-basis-in-move--offset-disallowed-in-math--weights-option-11a)** | **Low** | `percent` basis undefined in `move` deltas, local `path` steps, `offset`, and `operation of` | **Implemented (Option 11A)** | Standardized all spatial `percent` values (coordinates, local `path` steps, `move` deltas, `offset`s) on the `640 × 360` canvas axes and disallowed `percent` in `operation of`, math helpers, weights, and static shape dimensions ([Ch. 2 §2.5.3](02-types-and-values.md#253-arithmetic-expressions-operation-of), [Ch. 4 §4.2.1 & §4.5](04-animations.md#421-moving-shapes-move), [Ch. 8 §8.2](08-points-and-paths.md#82-general-percent-unit), [Ch. 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)) |
| **[F12](#f12-resolved-empty-group-is-not-displayed)** | **Low** | Empty `group` display and container caption behavior | **Implemented** | When a `group` has zero visible members (all removed via `remove` or hidden), **the group is not displayed** (including container styles/caption) and `size` returns `0` ([Ch. 7 §7.2.2–7.2.4](07-hierarchy-and-grouping.md#membership--empty-group-visibility-rules), [README.md §8](../README.md#combining-shapes-into-one-moving-unit-group)) |
| **[F13](#f13-resolved-zero--negative-durations-strictly-positive-geometry--scales-zero-length-paths--loop-guard-option-13a)** | **Low** | Boundary behavior for `0` / `< 0` durations, `<= 0` scales, zero-time loops, and `0`-length paths | **Implemented (Option 13A)** | `0` durations complete in `0ms` in queue order (with a `10,000`-step zero-time `while` loop runtime guard); `< 0` durations and `<= 0` geometry/scales throw runtime errors; `0`-length paths hold at the point without tangent `NaN` ([Ch. 3 §3.4](03-shapes-and-properties.md#34-shape-catalog--geometry-specifications), [Ch. 4 §4.2.2 & §4.3](04-animations.md#422-resizing-shapes-resize), [Ch. 5 §5.5](05-control-flow.md#infinite-loops--empty-blocks), [Ch. 8 §8.5](08-points-and-paths.md#execution-deformation--edge-case-rules), [Ch. 9 §9.4 & §9.7.2](09-execution-model.md#94-pauses--synchronization-wait)) |
| **[F14](#f14-resolved-retired-top-and-bottom-standardized-on-up-and-down-81-core-keywords)** | **Low** | Asymmetric `down` keyword vs. `up`/`top`/`bottom` | **Implemented** | Retired `top` and `bottom` everywhere and standardized all vertical directions and compass indicators on **`up`** and **`down`** (`up left`, `down right`, rejecting `up down` / `down up`), promoting `down` into the **81 Core Reserved Keywords** ([Ch. 3 §3.2–3.3](03-shapes-and-properties.md#canvas-compass-indicators--unified-space-separated-pairs-position-at-and-anchor), [Ch. 8 §8.1–8.3](08-points-and-paths.md#81-named-points--horizontal-vertical-coordinates-point-current), [Ch. 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip), [Ch. 10 §10.2](10-keywords-and-grammar.md#102-core-reserved-keywords)) |

### Pass 1 — Resolved Contradictions (`C1–C10`, All Implemented)

| ID | Issue | Status | Resolution |
| :--- | :--- | :--- | :--- |
| **[C1](#c1-resolved-point-only-horizontal-vertical-coordinates-position-at-and-current)** | `and` collides between 2D coordinates and cubic Bézier control points | **Implemented** | Standardized parenthesized `(horizontal, vertical)` points + `position at` + `current` axis preservation; retired single-axis `none vertical`/`horizontal`; kept `horizontal`/`vertical` strictly for `from` property reads ([Ch. 3 §3.2–3.7](03-shapes-and-properties.md#32-common-visual-properties-all-shapes), [Ch. 8 §8.1](08-points-and-paths.md#81-named-points--horizontal-vertical-coordinates-point-current)) |
| **[C2](#c2-resolved-path-origin-at-0-0-and-unified-space-separated-compass-indicators)** | `path` default `anchor center` contradicts local `(0, 0)` at `position` | **Implemented** | `path` defaults to `(0, 0)` (`up left`, refined by **F14**) with local `(0, 0)` aligned to `position`; unified space-separated compass indicators across `position at`, `anchor`, `point`, `pivot at`, and `path` ([Ch. 3 §3.3](03-shapes-and-properties.md#canvas-compass-indicators--unified-space-separated-pairs-position-at-and-anchor), [Ch. 8 §8.3.2–8.3.3](08-points-and-paths.md#833-default-origin--relative-coordinate-rule)) |
| **[C3](#c3-resolved-context-sensitive-point-coordinates-vs-shape-to-point-inside-path)** | `shape` → `point` canvas coordinates shift off-target inside `path` | **Implemented (Option A)** | Direct `shape` targets in `path` steps subtract `path` `position` ([Ch. 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), [Ch. 8 §8.3.2](08-points-and-paths.md#832-multi-segment-path-tab-indented-block)) |
| **[C4](#c4-resolved-persistent-stroke-reveal-state-for-draw-and-erase)** | `draw` / `erase` returning to static `border` state causes pop-back | **Implemented (Option B)** | Persistent `0..100 percent` stroke reveal state + `none draw` initial option ([Ch. 8 §8.4](08-points-and-paths.md#84-animating-paths-draw-erase--standard-verbs)) |
| **[C5](#c5-resolved-symmetrical-axis-replication-local-axis-rotated-resize-and-rectangle-shape)** | Single-axis `resize ... size width` breaks `square` and `circle` geometry | **Implemented** | Added `rectangle` shape; `square`/`circle` replicate single-axis scale onto both axes; rotated shapes scale along local unrotated axes ([Ch. 3 §3.4](03-shapes-and-properties.md#rectangle), [Ch. 4 §4.2.2](04-animations.md#422-resizing-shapes-resize)) |
| **[C6](#c6-resolved-group-pivot-rule-and-with-pivot-at)** | Group pivot rule conflicted with shape-compatible `with pivot at` | **Implemented (Option A)** | Groups pivot around `anchor` by default and accept `with pivot at` overrides ([Ch. 7 §7.2.5](07-hierarchy-and-grouping.md#725-animating-a-group-together-pivots-around-group-anchor-by-default)) |
| **[C7](#c7-resolved-order-independent-with-modifiers-across-animations)** | Opposite `{curve}` placement across `move to`, `resize`, and `move along` | **Implemented (Option A)** | Animation `with` modifiers are order-independent ([Ch. 4 §4.2.2–4.5](04-animations.md#44-transition-curves-with), [Ch. 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along)) |
| **[C8](#c8-resolved-explicit-assignment-grammar-for-direct-properties)** | Missing `with` / `have` grammar for `length`, `radius`, `orientation` | **Implemented (Option A)** | Documented `{directProperty} {value}` alongside grouped sub-properties ([Ch. 3 §3.5](03-shapes-and-properties.md#35-assigning-properties-with-and-have)) |
| **[C9](#c9-resolved-statement-verbs--clauses-promoted-to-reserved-keywords)** | Unreserved §10.3 verbs (`item`, `wait`, `set`, `do`) collided with variables | **Implemented (Option A)** | Promoted verbs/clauses/helpers/compass words into the Core Reserved Keywords (now **81** after **F14**; [Ch. 10 §10.2](10-keywords-and-grammar.md#102-core-reserved-keywords)) |
| **[C10](#c10-resolved-typed-declarations-with-get)** | `shape TopCard is get 1 item...` mismatched Ch. 3 & Ch. 10 grammar | **Implemented (`get` only)** | Added `[type] {Id} is get {index} item from {Set}` (now 1-based via **F5**; [Ch. 2 §2.3](02-types-and-values.md#23-declaring--reassigning-variables-is), [Ch. 6 §6.4](06-collections-and-activities.md#64-reading--replacing-items-by-position-get-item)) |

---

## 1. Implemented Resolutions

### 1.1 Pass 1 Implemented Resolutions (`C1–C10`)

#### C1 Resolved: Point-Only `(horizontal, vertical)` Coordinates, `position at`, and `current`
Standardized all 2D coordinates on explicit parenthesized **`(horizontal, vertical)`** `point` literals and **`position at`**, added **`current`** to preserve an unchanged coordinate slot (e.g., `position at (current, 50)`), retired single-axis `none vertical` / `none horizontal` (while keeping `none position` to hide elements), updated `point` → `set` / `string` to `[horizontal, vertical]`, and restricted `horizontal` and `vertical` strictly to read-only `from` property access ([Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), [Chapter 3 §3.2–3.7](03-shapes-and-properties.md#32-common-visual-properties-all-shapes), [Chapter 8 §8.1](08-points-and-paths.md#81-named-points--horizontal-vertical-coordinates-point-current); also supersedes **S7**).

#### C2 Resolved: `path` Origin at `(0, 0)` and Unified Space-Separated Compass Indicators
Set `path` placement to default to `position at up left` `(0, 0)` with local `(0, 0)` aligned directly to `position` ([Chapter 8 §8.3.3](08-points-and-paths.md#833-default-origin--relative-coordinate-rule)). Unified `position at`, `anchor`, `point`, `pivot at`, `move ... to`, and `path` steps on **space-separated compass indicators** (subsequently standardized on `up`, `center`, `down`, `left`, `right` by **F14**), rejecting contradictory same-axis pairs (`up down`, `left right`) as syntax errors ([Chapter 3 §3.3](03-shapes-and-properties.md#canvas-compass-indicators--unified-space-separated-pairs-position-at-and-anchor), [Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)) and transforming compass indicators inside `path` steps into local path coordinates (`canvasLandmarkPos - pathPosition`; [Chapter 8 §8.3.2](08-points-and-paths.md#832-multi-segment-path-tab-indented-block)).

#### C3 Resolved: Context-Sensitive `point` Coordinates vs. `shape` to `point` Inside `path`
Direct `shape` references inside `path` steps convert the shape's canvas `position` into local path space (`shapePosition - pathPosition`) so `line to Box1` lands visually on `Box1` ([Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), [Chapter 8 §8.3.2](08-points-and-paths.md#832-multi-segment-path-tab-indented-block)).

#### C4 Resolved: Persistent Stroke Reveal State for `draw` and `erase`
Paths maintain a persistent stroke-reveal state (`0 percent` to `100 percent`, with `none draw` to start hidden while keeping `border color` ready); `erase` leaves the stroke hidden at `0 percent` and `draw` leaves it visible at `100 percent` ([Chapter 8 §8.4](08-points-and-paths.md#84-animating-paths-draw-erase--standard-verbs); also fulfills **S6**).

#### C5 Resolved: Symmetrical Axis Replication, Local-Axis Rotated `resize`, and `rectangle` Shape
Added **`rectangle`** (`width` and `height`) as the 5th built-in shape ([Chapter 3 §3.4](03-shapes-and-properties.md#rectangle)). Single-axis `resize ... size width` / `size height` replicates its scale factor onto both axes on symmetrical shapes (`square` and `circle`), and scales along the element's **unrotated local width or height axis** on `rectangle`, `oval`, `triangle`, and `group`s so rotated elements never shear into parallelograms ([Chapter 4 §4.2.2](04-animations.md#422-resizing-shapes-resize)).

#### C6 Resolved: Group Pivot Rule and `with pivot at`
`group` transforms pivot around `anchor` by default and accept `with pivot at {pivot}` on `resize` as a single-animation override, matching shapes ([Chapter 7 §7.2.5](07-hierarchy-and-grouping.md#725-animating-a-group-together-pivots-around-group-anchor-by-default)).

#### C7 Resolved: Order-Independent `with` Modifiers Across Animations
Modifiers inside animation `with` clauses (`{curve}`, `offset`, `pivot at`, `reverse`, `facing`) are order-independent across all verbs ([Chapter 4 §4.2.2–4.5](04-animations.md#44-transition-curves-with), [Chapter 8 §8.5](08-points-and-paths.md#85-motion-paths-move--along)).

#### C8 Resolved: Explicit Assignment Grammar for Direct Properties
Documented `{directProperty} {value}` (`length 80`, `radius 40`, `orientation 45deg`, `anchor up left`, `front`/`back`) explicitly alongside grouped sub-property assignments ([Chapter 3 §3.5](03-shapes-and-properties.md#35-assigning-properties-with-and-have), [Chapter 10 §10.4](10-keywords-and-grammar.md#104-master-instruction-pattern-summary)).

#### C9 Resolved: Statement Verbs & Clauses Promoted to Reserved Keywords
Promoted 17 statement verbs, clauses, and core helpers (`add`, `async`, `concatenate`, `do`, `else`, `get`, `item`, `of`, `operation`, `recolor`, `remove`, `resize`, `rotate`, `set`, `than`, `then`, `wait`), plus `rectangle` (C5), `at` and `current` (C1), and spatial indicators (refined to `up`, `down`, `center`, `left`, `right` = **81 Core Reserved Keywords** under **F14**; [Chapter 10 §10.2](10-keywords-and-grammar.md#102-core-reserved-keywords)).

#### C10 Resolved: Typed Declarations With `get`
Added `[shape | group | point | path | number | string] {Id} is get {index} item from {SetId}` across [Chapter 2 §2.3](02-types-and-values.md#23-declaring--reassigning-variables-is), [Chapter 3 §3.1](03-shapes-and-properties.md#31-declaring-shapes), [Chapter 6 §6.4](06-collections-and-activities.md#64-reading--replacing-items-by-position-get-item), and [Chapter 10 §10.4](10-keywords-and-grammar.md#104-master-instruction-pattern-summary), leaving `string` → `number` parsing untouched.

---

### 1.2 Pass 2 Implemented Resolutions (`F1–F14`)

#### F1 Resolved: Deterministic Built-In Default Property Values Table (Option 1A)
Populated [Chapter 3 §3.7–3.8](03-shapes-and-properties.md#38-default-property-values-table) and [README.md §3](../README.md#3-styling-placing--labeling-shapes) with fixed, theme-independent constants optimized for the `640 × 360` canvas:
- **Placement & orientation**: `position at (320, 180)` (`center`) for `shape`, `(0, 0)` (`up left`) for `path`, and member-derived wrapping-box `anchor` for `group`; `anchor center`; `orientation 0deg`.
- **Visual styling**: `background "#38bdf8"` (`none` on new `group` / open `path`), `border "#1e293b"` weight `2` `solid` (`none` on new `group`), `text "#ffffff"` weight `16` `normal`.
- **Shape geometry**: `square` `length 80`, `rectangle` `width 120` / `height 80`, `circle` `radius 40`, `triangle` `hypotenuse 80` / `adjacent 80` / `opposite 80` (equilateral, maximizing triangle-inequality headroom for single-side overrides), `oval` `major 60` / `minor 40`; scoped `have none ...` to optional visual/placement/reveal properties (`border`, `background`, `text`, `position`, `anchor`, `draw`).
- **Rationale over Option 1B (theme-adaptive CSS colors)**: Guarantees deterministic HEX string values in **F10** exact comparisons (`when background color from Box is "#38bdf8"`) across Light Mode, Dark Mode, and automated tests without DOM style probing.

#### F2 Resolved: 3-Side SSS `triangle` Geometry (`hypotenuse`, `adjacent`, and `opposite`)
Retired over-determined `base`, `width`, and `height` on `triangle` and replaced them with independent 3-side (SSS) properties **`hypotenuse`**, **`adjacent`**, and **`opposite`** ([Chapter 3 §3.4–3.8](03-shapes-and-properties.md#triangle), [Chapter 10 §10.3–10.4](10-keywords-and-grammar.md#103-additional-contextual-words-in-language-syntax), [README.md §3](../README.md#3-styling-placing--labeling-shapes)). Prior to rotation, `adjacent` lies horizontally along the bottom, with `hypotenuse` from the left vertex to the upper apex and `opposite` from the right vertex to the upper apex. All three sides must be positive (`> 0`) and satisfy the strict triangle inequality (`each side < sum of the other two`), throwing an explicit runtime error on impossible side lengths ([Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause)). Single-axis `resize Tri size width / height` scales local unrotated vertex coordinates and recomputes all three SSS side lengths without contradiction ([Chapter 4 §4.2.2](04-animations.md#422-resizing-shapes-resize)).

#### F3 Resolved: Live `point` Reference Binding vs. Creation-Time Landmark Snapshots in `path` (Option 3A)
Specified in [Chapter 8 §8.1, §8.3.2 & §8.5](08-points-and-paths.md#832-multi-segment-path-tab-indented-block) and [README.md §9](../README.md#drawing-straight-lines-and-smooth-curves-path-draw-erase) that named `point` variables referenced inside `path` steps (`start at`, `line to`, `curve to`, `via`) bind **live by reference** (consistent with **F6**): mutating `{PointId}` via `move` or `is` dynamically deforms the `path` and resamples its arc-length lookup table on dirty frames so `move ... along` smoothly tracks normalized percentage progress (`0 percent` to `100 percent`). Direct `shape` targets (`line to Box1`) and compass keywords (`line to center`) snapshot into static local coordinates at `path` creation, keeping live shape-to-shape tracking cleanly scoped to [Line Connectors (`connector`)](proposals/line-connectors.md).

#### F4 Resolved: Pure `(h, v)` Local `point` Tuples vs. Canvas Compass Landmarks in Moved `path` (Option 4A)
Specified in [Chapter 8 §8.1 & §8.3.2](08-points-and-paths.md#832-multi-segment-path-tab-indented-block) and [README.md §9](../README.md#drawing-straight-lines-and-smooth-curves-path-draw-erase) that `point` variables store **only raw numeric `(horizontal, vertical)` coordinates** (`point P is center` immediately stores `(320, 180)` without hidden coordinate-space metadata) and are always evaluated as local offsets relative to a `path`'s `position`, whereas lowercase compass keywords (`center`, `up left`) and direct `shape` targets transform from canvas space (`canvasLandmarkPos - pathPosition`). Preserves reusable positioned path templates and pairs cleanly with **F9**'s uppercase (`P`) vs. lowercase (`center`) lexical split.

#### F5 Resolved: 1-Based Collection Indexing, Out-of-Range Runtime Errors & F6 Reference Mutability
Finalized all collection rules across [Chapter 6 §6.1–6.4](06-collections-and-activities.md#64-reading--replacing-items-by-position-get-item), [Chapter 2 §2.6](02-types-and-values.md#26-automatic-type-conversion-type-compatibility), [Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause), and [README.md §8](../README.md#8-grouping-shapes--reusable-actions):
- **1-based positions**: First item is index `1` (`get 1 item from Deck`, `item 1 from Deck is Card4`; on `point` → `set`, item `1` is `horizontal` and item `2` is `vertical`).
- **Strict runtime errors**: Any index `< 1` (including `0`), `> item count`, or non-integer decimal on `get` or `item ... is`, as well as `remove` of a missing element from a `set` or `group`, throws an explicit runtime error. On duplicate items in a `set`, `remove` removes the first occurrence.
- **Reference mutability (per F6)**: `set` stores and exposes items by reference in `get`, `item ... is`, and `while {Item} in {Set}` (iterating directly over the live `set` reference without hidden snapshot copies).

#### F6 Resolved: Pass-by-Reference Mutation, Never Local Creation & Sole `while ... in` Local Variable
Established a single, uniform scoping and mutability model ([Chapter 2 §2.3](02-types-and-values.md#variable-reassignment--scoping-rules-mutation-only-never-local-creation), [Chapter 5 §5.4–5.6](05-control-flow.md#56-summary-of-control-flow-rules), [Chapter 6 §6.2 & §6.5](06-collections-and-activities.md#65-activities-activity-and-do), [Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)):
- **Pass by reference everywhere**: Every variable passed to `do {Activity} with {Arg1}, ...` (including `number`, `string`, `point`, `set`, `shape`, `group`, and `path`) passes **by reference**, so `Param is ...` or mutating `$Param` inside the `activity` mutates the caller's variable directly.
- **Mutation only, never local creation**: Typed declarations are disallowed inside `activity` bodies, parameter names cannot shadow outer identifiers, and `{Id} is ...` inside any `activity`, `when`, `else`, or `while` block always mutates an existing parameter or outer variable (throwing a runtime error if undeclared).
- **Sole local variable (`while ... in`)**: Across all of `aniproc`, **only `while {Item} in {Set}`** creates a block-local variable (`{Item}`), bound by reference to each collection element for the duration of that loop.

#### F7 Resolved: Cross-Element Property-Matching Rules for `to` (Option 7A)
Defined exact cross-element `to` semantics in [Chapter 4 §4.5](04-animations.md#45-matching-another-shape-to-and-offset), [Chapter 9 §9.7.2](09-execution-model.md#972-runtime-errors-explicit-plain-language-cause), [Chapter 10 §10.4](10-keywords-and-grammar.md#104-master-instruction-pattern-summary), and [README.md §4](../README.md#gliding-to-match-another-shape-to-and-offset):
- **Sampled at execution start**: Reference values are read when the animation starts executing at the head of its queue.
- **`move Source to Target`**: Animates `Source`'s `position` (`anchor`) to `Target`'s active `position` plus any `offset` (matching §2.6 `shape` → `point`); throws a runtime error if `Source` or `Target` has `none position` or is an empty `group`.
- **`rotate Source to Target`**: Animates `Source`'s `orientation` to `Target`'s numeric `orientation`.
- **`resize Source {prop} to Target`**: Intrinsic geometry properties require `Target` to define that exact property (otherwise throwing a runtime error suggesting `size`); wrapping-box `size width` / `size height` works across any visible element with `> 0` span, and `size` scales 2-axis targets along both local axes while scaling symmetrical `square`/`circle` uniformly to `min(Target.size.width, Target.size.height)`.
- **`recolor Source {channel} to Target`**: Matches `Target`'s active `{channel}` color and throws an explicit runtime error if `Target` has `none` on `{channel}` (avoiding silent `alpha = 0` states where `border weight` still pads `size`).

#### F8 Resolved: 7-Channel Per-Element `async` Queues & Split-Curve Tip Alignment (Option 8A)
Enumerated the **7 exact per-element queue channels** (`position`, `dimensions`, `orientation`, `background color`, `border color`, `text color`, and `stroke reveal` on `path`) in [Chapter 9 §9.3](09-execution-model.md#93-per-property-execution-stack-queueing-rule) and [README.md §5](../README.md#5-timing-step-by-step-vs-all-at-once), grouping all `resize` variants into `dimensions` while letting `background`, `border`, and `text` `recolor` animations run in parallel. Removed the contradictory `async` parenthetical from [Chapter 4 §4.4](04-animations.md#44-transition-curves-with)'s split-move tip, pointing authors to curved `path`s (`move ... along`) or `group` + member `async move` for simultaneous orthogonal curves.

#### F9 Resolved: Initial-Uppercase Identifiers Eliminate Keyword Collisions
Updated identifier syntax across [Chapter 1 §1.3–1.4](01-lexical-structure.md#14-identifiers-custom-names), [Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip), [Chapter 10 §10.1–10.4](10-keywords-and-grammar.md#101-keyword--identifier-rules), [proposals/line-connectors.md](proposals/line-connectors.md), and all examples in [README.md](../README.md) and Chapters 1–10: every user-defined identifier (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, `activity`, parameters, and loop variables) **must start with an uppercase ASCII letter (`[A-Z][A-Za-z0-9_]*`)**. Because all built-in keywords (§10.2) and contextual words (§10.3) start with a lowercase letter (`a-z`), user variables (`Size`, `Min`, `Down`, `Center`) and language syntax occupy completely disjoint lexical namespaces.

#### F10 Resolved: Preserved IEEE 754 and Type-Conversion Comparison Semantics
Kept standard JavaScript IEEE 754 floating-point comparisons and Chapter 2 §2.6 automatic type conversions unchanged in `is` and relational (`greater` / `less`) checks, and added explicit User Guide callouts ([README.md §7](../README.md#7-making-decisions--repeating-steps)) and Technical Notes ([Chapter 2 §2.2 & §2.6](02-types-and-values.md#22-numbers-negatives-decimals--precision-bounds), [Chapter 5 §5.2](05-control-flow.md#technical-notes-equality-type-conversion--floating-point-precision)) documenting mixed-type `string` vs. `number` length conversion (`"Hello" is 5` → `true`), exact case-sensitive color-string matching, numeric-only relational checks, and `round` / range-check guidance for decimal arithmetic (`0.1 + 0.2`).

#### F11 Resolved: Canvas-Axis `percent` Basis in `move` & `offset`, Disallowed in Math & Weights (Option 11A)
Standardized all spatial `percent` quantities—`position at` / `point` tuples, local `path` `(h, v)` steps, `move` deltas, and `offset` modifiers—against the corresponding **`640 × 360` canvas axis** (`horizontal` / `left` / `right` = `(n / 100) * 640`; `vertical` / `up` / `down` = `(n / 100) * 360`) so positions and movements add together predictably ([Chapter 4 §4.2.1 & §4.5](04-animations.md#421-moving-shapes-move), [Chapter 8 §8.2](08-points-and-paths.md#82-general-percent-unit), [Chapter 10 §10.4](10-keywords-and-grammar.md#104-master-instruction-pattern-summary)). Disallowed `percent` at syntax-check time inside `operation of`, math helpers, `border weight`, `text weight`, and static shape dimension assignments ([Chapter 2 §2.5.3](02-types-and-values.md#253-arithmetic-expressions-operation-of), [Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip)).

#### F12 Resolved: Empty `group` Is Not Displayed
Specified in [Chapter 7 §7.2.2–7.2.4](07-hierarchy-and-grouping.md#membership--empty-group-visibility-rules) and [README.md §8](../README.md#combining-shapes-into-one-moving-unit-group) that whenever a `group` has zero visible members (after detaching all members via `remove` or when all members have `none position`), **the `group` is not displayed on screen** (hiding any outer container `border`, `background`, and centered `contains` caption as well) and its read-only `size width` / `size height` return `0`, automatically reappearing if a visible member is later attached via `add`.

#### F13 Resolved: Zero & Negative Durations, Strictly Positive Geometry & Scales, Zero-Length Paths & Loop Guard (Option 13A)
Specified boundary-value semantics across [Chapter 3 §3.4](03-shapes-and-properties.md#34-shape-catalog--geometry-specifications), [Chapter 4 §4.2.2 & §4.3](04-animations.md#422-resizing-shapes-resize), [Chapter 5 §5.5](05-control-flow.md#infinite-loops--empty-blocks), [Chapter 8 §8.5](08-points-and-paths.md#execution-deformation--edge-case-rules), and [Chapter 9 §9.4 & §9.7.2](09-execution-model.md#94-pauses--synchronization-wait):
- **Durations & zero-time loop guard**: `in 0 seconds` and `wait 0 seconds` are valid and complete in `0ms` in queue order, guarded by a `10,000` consecutive zero-time iteration cap on `while` loops per frame (halting with a friendly runtime error instead of freezing Obsidian); negative or non-finite durations (`< 0`) throw an explicit runtime error.
- **Strictly positive dimensions & scales (`> 0`)**: Static shape geometry dimensions, `text weight`, and `resize` scale factors must be `> 0` (`border weight >= 0`); passing `<= 0` throws an explicit runtime error so shapes never collapse irreversibly to `0`.
- **Zero-length paths (`length == 0`)**: Valid `path`s whose vertices coincide (`length == 0`) hold traveling elements at that single path point for the duration without `0 / 0` division, skipping `facing` rotation updates when no tangent vector exists.

#### F14 Resolved: Retired `top` and `bottom`, Standardized on `up` and `down` (81 Core Keywords)
Retired `top` and `bottom` across the entire language and standardized all vertical directions, compass positions, anchors, pivots, path landmarks, and connector anchors on **`up`** and **`down`** (`up left` = `(0, 0)`, `down right` = `(640, 360)`, rejecting same-axis `up down` / `down up`; [Chapter 3 §3.2–3.3](03-shapes-and-properties.md#canvas-compass-indicators--unified-space-separated-pairs-position-at-and-anchor), [Chapter 4 §4.2.2](04-animations.md#422-resizing-shapes-resize), [Chapter 8 §8.1–8.3](08-points-and-paths.md#81-named-points--horizontal-vertical-coordinates-point-current), [Chapter 9 §9.7.1](09-execution-model.md#971-syntax-errors-condensed-summary--fix-tip), [proposals/line-connectors.md](proposals/line-connectors.md)). Promoted `down` from §10.3 into §10.2 while removing `top` and `bottom`, resulting in **81 Core Reserved Keywords** ([Chapter 10 §10.2](10-keywords-and-grammar.md#102-core-reserved-keywords)).

---

## 2. Simplicity Improvements for Non-Technical Readers (Optional Proposals)

### S1. Consistent Property Word Order (`{property} {value}` Everywhere)

- **Current Friction**: Grouped properties put the value in the middle (`border "#0343da" color`), whereas property reads (`position vertical from Box`), `recolor` (`recolor Box border "#0343da"`), and direct properties (`length 80`, `anchor up left`) put the property name before the value.
- **Simplicity Improvement**: Standardize on `{group} [{subProperty}] {value}` everywhere (e.g., `border color "#0343da" and weight 2`). *(With **C1**'s `position at {point}` already adopted, only `border`, `text`, and `background` use value-in-the-middle order!)*
- **Tradeoffs**: One universal word order across the entire language; rewrites existing `border`/`text`/`background` examples unless both orders are accepted.

---

### S2. One Rule for Variable References (Drop `$` Everywhere, or Require `$Var` Everywhere)

- **Current Friction**: Scripts currently mix `$Var` (`move Card $Shift right`), `${Var}` (`is ${TargetY}`), and bare `Var` (`when Lap is less than ${MaxLaps}`, `operation of (MyVar1 + 10)`).
- **Simplicity Improvement**: Pick one universal rule and retire `${Var}`:
  - **Variant 2A**: Require `$Name` on every variable read (including conditions and `operation of`).
  - **Variant 2B**: Drop `$` completely—**now 100% collision-free after F9** required all user-defined identifiers to start with an uppercase letter (`[A-Z][A-Za-z0-9_]*`) while all built-in keywords and contextual words remain lowercase!
- **Tradeoffs**: **2A** makes variable substitutions visually jump out with `$`; **2B** produces the cleanest plain-English prose with zero parser ambiguity thanks to **F9**'s uppercase/lowercase lexical split.

---

### S3. Replace `greater or equals than` With `at least` / `at most`

- **Current Friction**: `is greater or equals than` is awkward English and embeds the token `or` inside a comparison operator alongside logical `or` ([Chapter 5 §5.3](05-control-flow.md#53-combining-multiple-checks-and-or)).
- **Simplicity Improvement**: Use **`is at least`** (`≥`) and **`is at most`** (`≤`).
- **Tradeoffs**: Natural everyday English and removes `or` from comparison operators; introduces `least` and `most`.

---

### S4. Symmetric Collection Access Without `get` *(1-Based Indexing Now Adopted via F5)*

- **Current Friction**: **F5** adopted natural **1-based indexing** (`1..N`), but reading still uses `get 1 item from Deck` while writing uses `item 1 from Deck is Card4`.
- **Simplicity Improvement**: Allow `item {n} from {Set}` symmetrically on both sides of `is` (`shape FirstCard is item 1 from Deck` / `item 1 from Deck is Card4`), retiring `get`.
- **Tradeoffs**: Removes one keyword (`get`, reducing core keywords from `81` to `80`) and makes read/write syntax mirror images.

---

### S5. Allow Math Helpers Inside `operation of`

- **Current Friction**: Computing `round(sin(45deg) * 80)` currently requires three separate lines and intermediate variables ([Chapter 2 §2.5.4](02-types-and-values.md#254-standard-math-calculation-helpers)).
- **Simplicity Improvement**: Allow math functions (`sin(...)`, `cos(...)`, `pow(...)`, `round(...)`) directly inside `operation of` while keeping motion lines free of inline math.
- **Tradeoffs**: Eliminates throwaway global variables (especially helpful now that **F6** disallows local variable declarations inside `activity` bodies!); adds function-call parsing inside `operation of`.

---

### S6. Persistent Stroke Visibility for `draw` and `erase` *(Implemented via C4 Option B)*

- **Status**: **Adopted** in [Chapter 8 §8.4](08-points-and-paths.md#84-animating-paths-draw-erase--standard-verbs).

---

### S7. Flexible Axis Order *(Superseded by C1)*

- **Status**: **Superseded** by **C1**, which eliminated `vertical` and `horizontal` keywords from coordinate declarations in favor of standardized `(horizontal, vertical)` parenthesized `point` tuples.
