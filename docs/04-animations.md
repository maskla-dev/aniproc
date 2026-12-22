# 4. Animations & Transitions

[← Shapes & Properties](03-shapes-and-properties.md) · [Reference Index](README.md) · [Next: Expressions & Control Flow →](05-control-flow.md)

## Plain-Language Summary

Once a shape exists, animation instructions smoothly transition its position, size, rotation, or color over time. You can control **how long** an animation takes, **how its speed feels** (transition curves), and even tell one shape to glide directly **to another shape's location**.

---

## 4.1 Instant Updates vs. Animated Changes

`aniproc` separates instant setup from timed motion:

| Feature | `with` / `have` | `move` / `resize` / `rotate` / `recolor` |
| :--- | :--- | :--- |
| **When it takes effect** | Instantly | Smoothly over a duration |
| **Scope per line** | Can set any mix of visual properties at once | Focuses on one specific category of change |
| **Duration (`in ...`)** | Not supported | Supported |
| **Transition curve (`with ...`)** | Not supported | Supported |

---

## 4.2 Animation Instructions

`aniproc` provides four built-in animation verbs:

| Instruction | Target Property Domain | Direction / Value Specifiers |
| :--- | :--- | :--- |
| **`move`** | Position (`vertical`, `horizontal`) | Distance + direction (`up \| down \| left \| right`), combinable with `and`; or `to {targetShape}` |
| **`resize`** | Shape dimensions | Size target / delta *(see Section 4.6)* |
| **`rotate`** | `orientation` | Angle (`{number}deg \| {number}rad`) + direction (`left \| right`) |
| **`recolor`** | Color properties (`background`, `border`, `text`) | Target color *(see Section 4.6)* |

### Examples

```aniproc
shape a_circle is circle
move a_circle 20 up and 10 left
move a_circle 20 down
rotate a_circle 10deg left in 10 miliseconds with ease
```

---

## 4.3 Timing & Duration (`in`)

Add `in {duration} {unit}` to specify how long an animation takes to complete:

```text
in {number} {miliseconds | seconds | minutes}
```

| Unit Keyword | Meaning |
| :--- | :--- |
| `miliseconds` | One thousandth of a second *(note single-`l` spelling in `v0.1.0` keywords)* |
| `seconds` | Standard seconds |
| `minutes` | Sixty seconds |

```aniproc
move myCustomShape 20 left and 10 up in 10 seconds with ease-out
rotate myCustomShape 10deg left in 10 miliseconds with ease
```

---

## 4.4 Transition Curves (`with`)

Transition curves control the pacing (acceleration and deceleration) of an animation so motion feels natural rather than robotic:

| Curve Keyword | Visual Feel |
| :--- | :--- |
| `linear` | Moves at an even, constant speed from start to finish. |
| `ease` | Gently speeds up from rest, moves briskly, and settles smoothly at the end. |
| `ease-in` | Starts slowly and accelerates into the finish. |
| `ease-out` | Starts quickly and glides softly to a stop. |
| `ease-in-out` | Symmetric slow start, fast middle, and soft landing. |

> [!TIP]
> **Need different curves for different directions?**
> One animation line shares a single transition curve. Split movements across two lines when you want each step to use its own curve (or combine with `async` in [Chapter 7](07-execution-model.md)):
> ```aniproc
> move myCustomShape 20 left with ease-in
> move myCustomShape 10 right with ease-out
> ```

---

## 4.5 Matching Another Shape (`to` and `offset`)

Instead of calculating exact coordinates by hand, use `to` so one shape animates to match the corresponding property of another shape. Add `offset` inside the `with` clause to stop at a deliberate margin away from the target.

### Syntax Pattern

```text
{move | resize | rotate | recolor} {sourceShape} to {targetShape}
move {sourceShape} to {targetShape} with {distance} {up | down | left | right} offset [and {curve}]
```

### Example

```aniproc
move square1 to square2 with 10 up offset and ease-out
```

---

## 4.6 Open Specifications (`[Pending]`)

| Topic | Current Status | Notes / Decisions Needed |
| :--- | :--- | :--- |
| **Default Duration & Curve** | `[Pending]` | Define default duration (e.g., `500 miliseconds` or `1 seconds`) and default curve (e.g., `linear` or `ease`) when `in` or `with` is omitted. |
| **`resize` Argument Grammar** | `[Pending]` | Formalize exact phrasing for `resize` (e.g., relative scale vs. shape geometry keywords like `length`/`radius`, and `resize shape1 to shape2`). |
| **`recolor` Argument Grammar** | `[Pending]` | Formalize how `recolor` targets `background`, `border`, or `text` color (e.g., `recolor box background #ff0000 in 2 seconds`). |
| **`milliseconds` Alias** | `[Pending]` | Decide whether both `miliseconds` and `milliseconds` (double `l`) should be accepted by the parser. |
