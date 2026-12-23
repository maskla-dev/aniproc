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
| `{}` | **Variable / Placeholder** | `shape {name} is square` | Replace `{name}` with your own identifier, such as `box1`. |
| `\|` | **Interchangeable Choice** | `deg \| rad` | Pick one of the listed options (either `deg` or `rad`). |
| `[]` | **List / Repeated Group** | `[{item1}, {item2}]` | A sequence of items, or an optional repeatable part. |
| `,` | **Item Separator** | `square1, square2` | Separates items in a list or multiple property groups on one line. |

---

## Reference Chapters

| Chapter | Topic | Summary |
| :--- | :--- | :--- |
| **1** | **[Lexical Structure & Formatting](01-lexical-structure.md)** | Line rules, indentation blocks, case sensitivity, identifiers, numbers, and quoted strings. |
| **2** | **[Types, Variables & Built-in Helpers](02-types-and-values.md)** | Numbers (IEEE 754 bounds), `is` reassignment, `random`, `concatenate`, `operation` / math helpers, and the type compatibility matrix. |
| **3** | **[Shapes & Properties](03-shapes-and-properties.md)** | `square`, `circle`, `triangle`, and `oval` specs, visual properties, read-only rules, `with`/`have`, `contains`, and `none`. |
| **4** | **[Animations & Transitions](04-animations.md)** | `move`, `resize`, `rotate`, and `recolor`, time units, easing curves, and matching shapes with `to` and `offset`. |
| **5** | **[Expressions & Control Flow](05-control-flow.md)** | Reading properties with `from`, comparisons, `and`/`or`/`not`, `when ... then ... else`, and `while` loops. |
| **6** | **[Collections & Activities](06-collections-and-activities.md)** | Grouping items with `set ... of`, `add`/`remove`, indexing, and reusable routines with `activity` and `do`. |
| **7** | **[Visual Hierarchy & Shape Grouping](07-hierarchy-and-grouping.md)** | Overlap ordering (`front`, `back`, `goes`), composite `group` objects, container-only styling, and anchor-pivoted group motion. |
| **8** | **[Points, Paths & Motion Paths](08-points-and-paths.md)** | Named `point` type, general `percent` unit, relative Bézier/line `path` blocks, `draw`/`erase` stroke overrides, and `move ... along`. |
| **9** | **[Execution Model, Canvas, Playback & Error Handling](09-execution-model.md)** | Sequential playback, `async` queues, `wait` / `wait async`, `640 × 360` clipped canvas, **Play/Pause** & **Stop**, and plain-English diagnostics. |
| **10** | **[Keywords & Grammar Reference](10-keywords-and-grammar.md)** | Complete 59-keyword catalog and quick-reference summary of all instruction patterns. |

---

## Language Extension Proposals

Draft designs for upcoming language capabilities live in `docs/proposals/` and remain separate from the `v0.1.0` core specification until adopted:

| Proposal | Summary |
| :--- | :--- |
| **[Line Connectors *(Separate Release)*](proposals/line-connectors.md)** | Live shape-to-shape `connector` lines (`line`, `elbow`, `curve`), wrapping-box attachment anchors, and arrowheads. |

---

## Using This Reference as a Living Template

`aniproc` is currently at specification version **`0.1.0`**. Every chapter follows a consistent template:

1. **Plain-Language Summary** — What the feature does in everyday terms.
2. **Syntax Patterns** — How to write the instruction using the notation table above.
3. **Rules & Specifications** — Exact types, units, constraints, and visual behavior.
4. **Examples** — Ready-to-read `aniproc` snippets.
5. **Open Specifications (`[Pending]`)** — Pre-structured tables and placeholders for details not yet finalized in the parser/runtime (such as exact default numeric values or error diagnostics). As the engine evolves, fill those entries directly in place.
