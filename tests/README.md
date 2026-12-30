# `aniproc-core` Test Suite Specification & Reconciled Suites (`v0.1.0`)

> **Reconciled Suite Status (`v0.1.0`):**
> This directory unifies the **461 deterministic `[TC-<Chapter>.<Section>-<NN>]` chapter specification cases** across Chapters 1–11 of the [`aniproc` Language Specification](../docs/Home.md) with classified **unit**, **integration**, and **regression** suites:
> - **Implemented `[TC-*]` cases + `it.todo` templates:** Verified tests covering core lexical, parser, geometry, type-conversion, animation, control-flow, collection/activity, hierarchy/group, path, execution-model, keyword/grammar, and DFA state-machine contracts are implemented in place inside `tests/01-*.test.ts` through `tests/11-*.test.ts`, while remaining cases stay marked as `it.todo(...)` templates for upcoming fixture authoring.
> - **Classified supplementary suites:** Direct module-API unit tests (`tests/unit/`), end-to-end documentation conformance examples (`tests/integration/`), and frame-step / group-scaling regressions (`tests/regression/`) are organized alongside the chapter templates.
> - **Fixtures directory:** [`tests/fixtures/`](./fixtures/) currently holds `.gitkeep` ready for `.aniproc` fixture authoring.

---

## 1. Chapter Specification Suites (Sections 1–11)

| Test Suite File | Specification Chapter | Covered Sections & Rules | Target Core Modules | Planned Fixture Namespace |
| :--- | :--- | :--- | :--- | :--- |
| [`01-lexical-structure.test.ts`](./01-lexical-structure.test.ts) | [1. Lexical Structure & Formatting](../docs/01-Lexical-Structure.md) | §§1.1–1.6 (one-step-per-line, tab-only blocks, case sensitivity, `[A-Z]` identifiers, literals/units, `#` comments) | `lexer`, `diagnostics` | `tests/fixtures/01-lexical/` |
| [`02-types-and-values.test.ts`](./02-types-and-values.test.ts) | [2. Types, Variables & Built-in Helpers](../docs/02-Types-and-Values.md) | §§2.1–2.6 (7 core types, IEEE 754 bounds, `is` mutation & scoping, `$`/`${}`, `random`, `concatenate`, `operation of`, 13 math helpers, 7×7 conversion matrix) | `parser`, `runtime`, `diagnostics` | `tests/fixtures/02-types/` |
| [`03-shapes-and-properties.test.ts`](./03-shapes-and-properties.test.ts) | [3. Shapes & Properties](../docs/03-Shapes-and-Properties.md) | §§3.1–3.8 (5 shapes incl. SSS `triangle`, `(0,0)` canvas, compass pairs, `current`, `anchor`, wrapping-box `size`, `with`/`have`, `contains`, `none`, Table §3.8 defaults) | `parser`, `geometry`, `runtime`, `diagnostics` | `tests/fixtures/03-shapes/` |
| [`04-animations.test.ts`](./04-animations.test.ts) | [4. Animations & Transitions](../docs/04-Animations.md) | §§4.1–4.5 (`move`, `resize` positivity/symmetry/local-axis/pivots, `rotate`, `recolor`, `in` units, 5 curves, cross-element `to` & `offset`) | `parser`, `geometry`, `runtime`, `diagnostics` | `tests/fixtures/04-animations/` |
| [`05-control-flow.test.ts`](./05-control-flow.test.ts) | [5. Expressions & Control Flow](../docs/05-Control-Flow.md) | §§5.1–5.6 (`from` property reads, 6 comparisons + `is not`, IEEE 754 & §2.6 equality, left-to-right `and`/`or`, `when`/`else`, `while`, `10,000` zero-time loop cap, non-empty blocks) | `parser`, `runtime`, `diagnostics` | `tests/fixtures/05-control-flow/` |
| [`06-collections-and-activities.test.ts`](./06-collections-and-activities.test.ts) | [6. Collections & Activities](../docs/06-Collections-and-Activities.md) | §§6.1–6.5 (`set ... of`, `while ... in` sole local ref variable, `add`/`remove`, 1-based `get`/`item`, pass-by-reference `activity`/`do`, recursion stack guard) | `parser`, `runtime`, `diagnostics` | `tests/fixtures/06-collections-activities/` |
| [`07-hierarchy-and-grouping.test.ts`](./07-hierarchy-and-grouping.test.ts) | [7. Visual Hierarchy & Shape Grouping](../docs/07-Hierarchy-and-Grouping.md) | §§7.1–7.2 (default overlap, `goes`/`front`/`back`, `group ... of`, `add`/`remove`, empty-group hiding, container-only styling, anchor-pivoted group motion, cross-boundary guard) | `parser`, `geometry`, `runtime`, `diagnostics` | `tests/fixtures/07-hierarchy-grouping/` |
| [`08-points-and-paths.test.ts`](./08-points-and-paths.test.ts) | [8. Points, Paths & Motion Paths](../docs/08-Points-and-Paths.md) | §§8.1–8.5 (`point` `(h,v)` tuples & `current`, general `percent`, single-line & block `path`, live `point` vs snapshotted `shape`/compass, `draw`/`erase` persistent reveal, `move ... along`) | `parser`, `geometry`, `runtime`, `diagnostics` | `tests/fixtures/08-points-paths/` |
| [`09-execution-model.test.ts`](./09-execution-model.test.ts) | [9. Execution Model, Canvas, Playback & Error Handling](../docs/09-Execution-Model.md) | §§9.1–9.7 (sequential execution, `async`, 7-channel per-element queues, `wait`/`wait async`, `640×360` clipped viewport, `Play`/`Pause`/`Stop`, non-technical syntax & runtime diagnostics) | `runtime`, `diagnostics` | `tests/fixtures/09-execution/` |
| [`10-keywords-and-grammar.test.ts`](./10-keywords-and-grammar.test.ts) | [10. Keywords & Grammar Reference](../docs/10-Keywords-and-Grammar.md) | §§10.1–10.4 (uppercase/lowercase disjoint namespaces, all 81 core reserved keywords, all 41 §10.3 contextual words, master instruction grammar patterns 1–7) | `lexer`, `parser`, `diagnostics` | `tests/fixtures/10-keywords-grammar/` |
| [`11-mathematical-structure-and-automata.test.ts`](./11-mathematical-structure-and-automata.test.ts) | [11. Mathematical Structure & Automata (DFA / AFD)](../docs/11-Mathematical-Structure-and-Automata.md) | §§11.1–11.11 (formal 5-tuple determinism & $q_{\text{err}}$ sink, $M_{\text{lex}}$, $M_{\text{coord}}$, $M_{\text{var}}$, $M_{\text{arith}}$, $M_{\text{shape}}$, $M_{\text{anim}}$/$M_{\text{with}}^{(K)}$ bitmask, $M_{\text{cond}}$, $M_{\text{coll}}$/$M_{\text{grp-vis}}$, $M_{\text{path}}$/$M_{\text{reveal}}$, $M_{\text{exec}}$/$M_{\text{player}}$) | `lexer`, `parser`, `geometry`, `runtime`, `diagnostics` | `tests/fixtures/11-automata/` |

---

## 2. Classified Supplementary Suites

| Suite File | Classification | Scope & Purpose |
| :--- | :--- | :--- |
| [`unit/geometry.test.ts`](./unit/geometry.test.ts) | **Unit** | Direct unit verification of exported `src/geometry` helpers: compass math, SSS triangle solver, rotated wrapping boxes, scale-factor solvers, analytical quadratic/cubic Bézier bounds, arc-length LUT sampling, color parsing/interpolation, and cubic-bezier easing. |
| [`unit/lexer-and-parser-api.test.ts`](./unit/lexer-and-parser-api.test.ts) | **Unit** | Public `isValidIdentifier`, operator punctuation tokenization, multi-line lexical error recovery, `parse()`/`validate()` multi-diagnostic parity, and exclusion of out-of-scope future proposals (`Proposal-Line-Connectors`, `S1–S5`). |
| [`integration/conformance-examples.test.ts`](./integration/conformance-examples.test.ts) | **Integration** | Multi-chapter end-to-end storyboard scripts from [`README.md`](../README.md) and `docs/01`–`09` (`Sun`/`Planet` orbit layering, `Car`/`Trailer` dynamic grouping, `Cards` `while ... in`, `Trail` Bézier motion path with `facing`, `async` + `wait async`, `AlignShapes` `activity`). |
| [`regression/challenger-regression.test.ts`](./regression/challenger-regression.test.ts) | **Regression** | Symmetrical `square`/`circle` member replication under `Group` `size height` / `size height to` resizing, plus frame-step invariance (`tick(1) × 1000` vs. `tick(1000)` vs. `0s`) across `Group` and `Path` off-center anchors and concurrent `async move` + `async rotate`. |

---

## 3. Test Case Design Conventions

1. **Deterministic Case IDs (`[TC-<Chapter>.<Section>-<NN>]`)**: Every chapter test entry (`it(...)` or `it.todo(...)`) carries a unique identifier mapping directly to its specification section (for example, `[TC-03.4-05]` maps to Chapter 3 §3.4).
2. **Four Verification Dimensions per Rule**:
   - **Valid / Canonical (`[Valid]`)**: Standard plain-English forms from the specification and examples.
   - **Boundary & Edge (`[Boundary]`)**: Exact thresholds (`0ms`, `10,000` zero-time loop cap, `640 × 360` edges, IEEE 754 limits, `0`-length paths, 1-based bounds `1` and `N`, symmetrical vs. 2-axis shapes).
   - **Syntax Rejection (`[SyntaxError]`)**: Pre-play static validation errors verifying `severity: "syntax"`, accurate 1-based `line` (and `column`), plain-language `message`, and actionable `fixTip` (zero partial execution).
   - **Runtime Rejection (`[RuntimeError]`)**: Mid-playback safety halts verifying `severity: "runtime"`, `state: "error"`, exact `line` (and `activity` call context when applicable), and plain-language root cause without raw JS stack traces.
3. **Planned Fixture Layout (`tests/fixtures/`)**:
   When fixture authoring begins in the next development phase, fixture files will populate:
   ```text
   tests/fixtures/
     .gitkeep
     01-lexical/{valid,invalid}/*.aniproc
     02-types/{valid,invalid,runtime-errors}/*.aniproc
     03-shapes/{valid,invalid,runtime-errors}/*.aniproc
     04-animations/{valid,invalid,runtime-errors}/*.aniproc
     05-control-flow/{valid,invalid,runtime-errors}/*.aniproc
     06-collections-activities/{valid,invalid,runtime-errors}/*.aniproc
     07-hierarchy-grouping/{valid,invalid,runtime-errors}/*.aniproc
     08-points-paths/{valid,invalid,runtime-errors}/*.aniproc
     09-execution/{valid,invalid,runtime-errors}/*.aniproc
     10-keywords-grammar/{valid,invalid}/*.aniproc
     11-automata/{dfa-traces,invalid-transitions}/*.aniproc
   ```
