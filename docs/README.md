# The Aniproc Language Reference

Welcome to the technical specification and reference manual for **`aniproc`**, a declarative, natural-language procedural animation language for Obsidian.

This documentation is split into two complementary parts—modeled after Rust's *Book* and *Reference*—so you can read at the level of detail you need:

1. **[The Language Guide (`README.md`)](../README.md)** — A friendly, step-by-step introduction written for everyday, non-technical readers who want to draw shapes and animate ideas in their notes.
2. **The Language Reference (`docs/`)** *(you are here)* — The structured specification covering exact language rules, shape property tables, timing curves, execution behavior, reserved keywords, and open template slots for upcoming engine features.

---

## Specification Notation Conventions

Throughout this reference, syntax patterns use four lightweight symbols to show how instructions are formed without dense compiler jargon:

| Symbol | Meaning | Example | Plain-English Reading |
| :--- | :--- | :--- | :--- |
| `{}` | **Variable / Placeholder** | `shape {Name} is square` | Replace `{Name}` with your own initial-uppercase identifier, such as `Box1`. |
| `\|` | **Interchangeable Choice** | `deg \| rad` | Pick one of the listed options (either `deg` or `rad`). |
| `[]` | **List / Repeated Group** | `[{item1}, {item2}]` | A sequence of items, or an optional repeatable part. |
| `,` | **Item Separator** | `Square1, Square2` | Separates items in a list or multiple property groups on one line. |

---

## Reference Chapters

| Chapter | Topic | Summary |
| :--- | :--- | :--- |
| **1** | **[Lexical Structure & Formatting](01-lexical-structure.md)** | Line rules, indentation blocks, case sensitivity, initial-uppercase `[A-Z]` identifiers, numbers, and quoted strings. |
| **2** | **[Types, Variables & Built-in Helpers](02-types-and-values.md)** | Numbers (IEEE 754 bounds), `is` mutation, `random`, `concatenate`, `operation` / math helpers, and the type compatibility matrix. |
| **3** | **[Shapes & Properties](03-shapes-and-properties.md)** | 5 shapes (including SSS `triangle`), `position at` & `anchor` (`up`/`down`/`left`/`right`/`center`), `current`, wrapping-box `size`, `with`/`have`, `contains`, `none`, and built-in defaults. |
| **4** | **[Animations & Transitions](04-animations.md)** | `move`, `resize`, `rotate`, and `recolor`, time units, easing curves, and matching shapes with `to` and `offset`. |
| **5** | **[Expressions & Control Flow](05-control-flow.md)** | Reading properties with `from`, comparisons & type/float notes, `and`/`or`/`not`, `when ... then ... else`, and `while` loops. |
| **6** | **[Collections & Activities](06-collections-and-activities.md)** | 1-based `set ... of` collections, `add`/`remove`, indexing, `while ... in` local items, and pass-by-reference `activity` / `do` routines. |
| **7** | **[Visual Hierarchy & Shape Grouping](07-hierarchy-and-grouping.md)** | Overlap ordering (`front`, `back`, `goes`), composite `group` objects (hidden when empty), container-only styling, and anchor-pivoted group motion. |
| **8** | **[Points, Paths & Motion Paths](08-points-and-paths.md)** | `(horizontal, vertical)` `point` type, `up`/`down` compass indicators, `current`, `percent`, `(0, 0)`-origin Bézier/line `path` blocks, `draw`/`erase`, and `move ... along`. |
| **9** | **[Execution Model, Canvas, Playback & Error Handling](09-execution-model.md)** | Sequential playback, `async` queues, `wait` / `wait async`, `640 × 360` clipped canvas, **Play/Pause** & **Stop**, and plain-English diagnostics. |
| **10** | **[Keywords & Grammar Reference](10-keywords-and-grammar.md)** | Complete 81-keyword catalog and quick-reference summary of all instruction patterns. |

---

## Language Extension Proposals

Draft designs for upcoming language capabilities live in `docs/proposals/` and remain separate from the `v0.1.0` core specification until adopted:

| Proposal | Summary |
| :--- | :--- |
| **[Line Connectors *(Separate Release)*](proposals/line-connectors.md)** | Live shape-to-shape `connector` lines (`line`, `elbow`, `curve`), wrapping-box attachment anchors, and arrowheads. |

---

## Design Reviews & Audits

- **[Specification Review: Contradictions & Simplicity Improvements](specification-review.md)** — Complete audit log of all **24 implemented specification resolutions** (first-pass **C1–C10** and second-pass **F1–F14**, including design rationale and tradeoffs evaluated), plus optional simplification proposals (**S1–S5**).

---

## Using This Reference as a Living Template

`aniproc` is currently at specification version **`0.1.0`**. Every chapter follows a consistent structure:

1. **Plain-Language Summary** — What the feature does in everyday terms.
2. **Syntax Patterns** — How to write the instruction using the notation table above.
3. **Rules & Specifications** — Exact types, units, constraints, built-in defaults, and visual behavior.
4. **Examples** — Ready-to-read `aniproc` snippets.
5. **Extension Open Questions (`[Pending]`)** — Future-release proposals in `docs/proposals/` track open design questions in `[Pending]` tables until adopted into a core release.
