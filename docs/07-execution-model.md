# 7. Execution Model & Concurrency

[← Collections & Activities](06-collections-and-activities.md) · [Reference Index](README.md) · [Next: Keywords & Grammar Reference →](08-keywords-and-grammar.md)

## Plain-Language Summary

By default, `aniproc` plays your script like a movie storyboard—**one instruction finishes before the next one begins**. When you want multiple animations to happen at the same time (like a shape spinning while it glides across the screen), prefix an animation with `async`.

---

## 7.1 The Sequential Rule (Default)

Every instruction in `aniproc` runs in top-to-bottom order:

1. Instant instructions (`shape`, `number`, `string`, `set`, `have`, `contains`) complete immediately.
2. Animated instructions (`move`, `resize`, `rotate`, `recolor`) play for their full duration before the next line starts.

```aniproc
shape orb is circle
move orb 50 right in 2 seconds
rotate orb 90deg right in 1 seconds
```

In the example above, `orb` moves right for 2 seconds first, and **only after stopping** does it rotate for 1 second (total time: 3 seconds).

---

## 7.2 Non-Blocking Animations (`async`)

Prefixing an animation instruction with `async` enables **"start and don't wait"** behavior: `aniproc` begins the animation and immediately advances to the next line.

### Syntax Pattern

```text
async {move | resize | rotate | recolor} ...
```

### Example: Simultaneous Motion

```aniproc
shape orb is circle
async move orb 50 right in 2 seconds
async rotate orb 90deg right in 2 seconds
```

Because `move` changes `position` and `rotate` changes `orientation`, both animations run **at the exact same time** over the same 2-second window.

---

## 7.3 Per-Property Execution Stack (Queueing Rule)

To prevent two animations from pulling the exact same property in conflicting directions at once, `aniproc` enforces a **per-property execution stack** on each shape:

| Scenario on the Same Shape | Affected Properties | Runtime Behavior |
| :--- | :--- | :--- |
| `async move` followed by `async rotate` | Different (`position` vs. `orientation`) | **Runs in parallel** — neither waits for the other. |
| `async move` followed by `async recolor` | Different (`position` vs. color) | **Runs in parallel** — neither waits for the other. |
| `async move` followed by `async move` | Same (`position`) | **Stacked in queue** — the second `move` automatically waits for the first `move` to finish. |
| `async move` followed by regular `move` | Same (`position`) | **Stacked in queue** — the regular `move` waits for the `async move` to finish, and blocks later lines until done. |

> [!WARNING]
> Even with `async`, animations targeting the **same property** of the **same shape** always execute one after the other in the order they were scheduled.

---

## 7.4 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **Canvas Coordinate System** | `[Pending]` | Define canvas origin (`(0, 0)` at top-left vs. center), default canvas dimensions in Obsidian reading view, and pixel/unit scaling. |
| **Pause / Delay Instruction** | `[Pending]` | Decide whether a dedicated pause instruction (e.g., `wait 2 seconds`) or barrier (waiting for all active `async` tasks) will be included. |
| **Playback Controls** | `[Pending]` | Specify Obsidian viewer controls (autoplay, replay, pause/scrub, or loop playback). |
| **Error & Diagnostic Model** | `[Pending]` | Define how syntax or runtime errors (such as referencing an undeclared shape) are shown inside an Obsidian `aniproc` code block. |
